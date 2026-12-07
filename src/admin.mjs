import {createRemoteJWKSet,jwtVerify} from 'jose';
import jpeg from 'jpeg-js';
import {all,first,int,str,minute,reject,json,body,readJSON} from './common.mjs';
const keyCache=new Map();
export async function authenticate(req,env){
  const issuer=env.ACCESS_ISSUER, audience=env.ACCESS_AUD, owner=env.OWNER_EMAIL;
  if(!issuer||!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!audience||!owner)reject(403,'Owner access is unavailable.');
  const token=req.headers.get('Cf-Access-Jwt-Assertion');if(!token)reject(403,'Owner sign-in required.');
  let keys=keyCache.get(issuer);if(!keys){keys=createRemoteJWKSet(new URL(issuer+'/cdn-cgi/access/certs'));keyCache.set(issuer,keys);}
  await verifyOwner(token,keys,issuer,audience,owner);
}
export async function verifyOwner(token,keys,issuer,audience,owner){
  try {const {payload}=await jwtVerify(token,keys,{issuer,audience,algorithms:['RS256'],requiredClaims:['exp','iat','sub','email']});if(payload.email.toLowerCase()===owner.toLowerCase())return;}catch{}
  reject(403,'Owner sign-in required.');
}
const fields={
  services:{slug:'slug',name:100,category:60,description:1500,price:'money',from_price:'bool',sort_order:'order',published:'bool',image_id:'image',seo_title:-160,seo_description:-400},
  bridal_packages:{name:100,description:1000,bride:'money',bridesmaid:'money',flower_girl:'money',sort_order:'order'},
  bridal_extras:{name:100,price:'money',published:'bool'},
  business:{name:100,address:350,phone:'contact',whatsapp:'contact',email:'email',intro:600,opening_minute:'open',closing_minute:'close',capacity:'capacity',instagram:'social',facebook:'social',tiktok:'social',bridal_policy:-800},
  media:{caption:-350,alt:300,category:60,sort_order:'order',published:'bool',rights_cleared:'bool'}
};
function validate(type,value){
  if(typeof type==='number')return str(value,Math.abs(type),type>0);
  if(type==='slug'){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(str(value,90)))reject(400,'Use a lowercase URL slug.');return value;}
  if(type==='image')return value?str(value,100):null;
  if(type==='bool')return int(value,0,1);
  if(type==='email'){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(value,150)))reject(400,'Check the email address.');return value;}
  if(type==='social'){let u;try{u=new URL(value);}catch{}if(!u||u.protocol!=='https:'||u.username||u.password)reject(400,'Use a secure website address.');return str(value,400);}
  if(type==='contact'){if(!/^\+[1-9]\d{7,14}$/.test(str(value,20)))reject(400,'Include the international country code.');return value;}
  const range={money:[0,100000000],order:[-100000,100000],open:[0,1439],close:[1,1440],capacity:[1,3]}[type];return int(value,...range);
}
async function save(db,data){
  const table=data.table,config=Object.hasOwn(fields,table)?fields[table]:null;if(!config)reject(400,'Unknown content type.');
  if(!data.values||Array.isArray(data.values)||typeof data.values!=='object')reject(400,'Check the selected record.');
  const cols=Object.keys(data.values);if(!cols.length||cols.some(c=>!Object.hasOwn(config,c)))reject(400,'Unexpected content fields.');
  const values=cols.map(c=>validate(config[c],data.values[c]));
  if(table==='services'&&[data.values.name,data.values.slug].some(v=>typeof v==='string'&&/wart[\s-]*removal/i.test(v)))reject(400,'This procedure requires separate authorization.');
  const create=data.id==null;if(create&&!['services','bridal_extras'].includes(table))reject(400,'Select a record to update.');
  if(!create&&!await first(db,'SELECT id FROM '+table+' WHERE id=?',data.id))reject(404,'Record no longer exists.');
  if(create&&table==='bridal_extras'){cols.push('id');values.push(crypto.randomUUID());}
  const stmt=create?db.prepare('INSERT INTO '+table+' ('+cols.join(',')+') VALUES ('+cols.map(()=>'?').join(',')+')').bind(...values):db.prepare('UPDATE '+table+' SET '+cols.map(c=>c+'=?').join(',')+' WHERE id=?').bind(...values,data.id);
  await db.batch([stmt,db.prepare('INSERT INTO audit(action,entity) VALUES(?,?)').bind(create?'Created':'Updated',table)]);return json({saved:true});
}
async function changeBooking(db,data){
  const {ref,status,revision}=data;str(ref,40);int(revision,0,2147483647);
  const states=['confirmed','declined','cancelled','completed','no-show'];if(!states.includes(status))reject(400,'Choose a booking status.');
  const row=await first(db,'SELECT * FROM appointments WHERE ref=?',ref);if(!row)reject(404,'Booking not found.');
  let start=row.start_min,end=row.end_min;
  if(status==='confirmed'){start=minute(data.date,data.start);end=minute(data.date,data.end);if(end<=start)reject(400,'End time must follow the start time.');}
  const exclusive=int(data.exclusive_slot??row.exclusive_slot,0,1);
  const r=await db.prepare('UPDATE appointments SET status=?,start_min=?,end_min=?,exclusive_slot=?,revision=revision+1 WHERE ref=? AND revision=?').bind(status,start,end,exclusive,ref,revision).run();
  if(!r.meta.changes)reject(409,'This booking changed. Refresh and try again.');
  return json({saved:true});
}
async function storePhoto(req,env){
  if(req.headers.get('content-type')!=='image/jpeg')reject(415,'Upload a JPEG image.');
  const bytes=await body(req,4*1024*1024);
  let raster;try{raster=jpeg.decode(bytes,{useTArray:true,maxResolutionInMP:2,maxMemoryUsageInMB:48,tolerantDecoding:false});}catch{reject(400,'The photograph is invalid or too large after decoding.');}
  const id=crypto.randomUUID(),key='uploads/'+id,variants=['small','medium','large'];
  // Decode and re-encode each stored variant to discard private metadata and trailing data.
  try{
    for(const [index,limit] of [420,800,1200].entries()){
      const w=Math.min(limit,raster.width),h=Math.max(1,Math.round(raster.height*w/raster.width));
      const pixels=new Uint8Array(w*h*4);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const src=(Math.floor(y*raster.height/h)*raster.width+Math.floor(x*raster.width/w))*4,dst=(y*w+x)*4;
        pixels[dst]=raster.data[src];pixels[dst+1]=raster.data[src+1];pixels[dst+2]=raster.data[src+2];pixels[dst+3]=255;
      }
      const encoded=jpeg.encode({data:pixels,width:w,height:h},82);
      await env.PHOTOS.put(key+'-'+variants[index],encoded.data,{httpMetadata:{contentType:'image/jpeg'}});
    }
    const w=Math.min(1200,raster.width),h=Math.round(raster.height*w/raster.width);
    await env.DB.batch([env.DB.prepare("INSERT INTO media(id,storage_key,category,alt,width,height) VALUES(?,?,'Unsorted','Photograph awaiting description',?,?)").bind(id,key,w,h),env.DB.prepare("INSERT INTO audit(action,entity) VALUES('Uploaded draft','media')")]);
  }catch(err){await env.PHOTOS.delete(variants.map(v=>key+'-'+v));throw err;}
  return json({id},201);
}
export async function drainCleanup(env){
  const rows=await all(env.DB,'SELECT storage_key FROM storage_cleanup LIMIT 25');
  for(const r of rows){await env.PHOTOS.delete(['small','medium','large'].map(v=>r.storage_key+'-'+v));await env.DB.prepare('DELETE FROM storage_cleanup WHERE storage_key=?').bind(r.storage_key).run();}
}
export async function ownerAPI(req,env,path){
  const db=env.DB;
  if(req.method==='GET'&&path==='/owner/api/content'){
    const data={};
    for(const [table,order] of [['business','id'],['services','sort_order,id'],['bridal_packages','sort_order'],['bridal_extras','id'],['media','sort_order,id'],['blocked_periods','start_min']])data[table]=await all(db,'SELECT * FROM '+table+' ORDER BY '+order);
    data.audit=await all(db,'SELECT * FROM audit ORDER BY id DESC LIMIT 15');
    data.counts=await first(db,"SELECT count(*) FILTER(WHERE status='pending') pending,count(*) FILTER(WHERE status='confirmed' AND end_min>unixepoch()/60) upcoming,count(*) FILTER(WHERE status='completed') completed FROM appointments");
    return json(data);
  }
  if(req.method==='GET'&&path==='/owner/api/bookings'){
    const params=new URL(req.url).searchParams,query=str(params.get('q')||'',100,false),status=str(params.get('status')||'',20,false),offset=int(Number(params.get('offset')||0),0,10000000);
    return json(await all(db,"SELECT * FROM appointments WHERE (?='' OR status=?) AND (instr(lower(customer),lower(?)) OR instr(phone,?) OR instr(lower(ref),lower(?))) ORDER BY created_at DESC,ref LIMIT 50 OFFSET ?",status,status,query,query,query,offset));
  }
  if(req.method!=='POST')reject(405,'Use the supported request method.');
  if(path==='/owner/api/upload')return storePhoto(req,env);
  const data=await readJSON(req);
  if(path==='/owner/api/content')return save(db,data);
  if(path==='/owner/api/bookings')return changeBooking(db,data);
  if(path==='/owner/api/blocks'){
    if(data.remove){await db.batch([db.prepare('DELETE FROM blocked_periods WHERE id=?').bind(int(data.remove,1,2147483647)),db.prepare("INSERT INTO audit(action,entity) VALUES('Removed block','availability')")]);}
    else{const start=minute(data.date,data.start),end=minute(data.endDate||data.date,data.end);if(end<=start)reject(400,'End time must follow start time.');await db.batch([db.prepare('INSERT INTO blocked_periods(start_min,end_min) VALUES(?,?)').bind(start,end),db.prepare("INSERT INTO audit(action,entity) VALUES('Blocked period','availability')")]);}
    return json({saved:true});
  }
  if(path==='/owner/api/delete-photo'){
    const id=str(data.id,100);await db.batch([db.prepare('DELETE FROM media WHERE id=?').bind(id),db.prepare("INSERT INTO audit(action,entity) VALUES('Deleted photograph','media')")]);await drainCleanup(env);return json({deleted:true});
  }
  reject(404,'Unknown management action.');
}
