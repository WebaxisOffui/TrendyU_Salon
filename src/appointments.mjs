import {all,first,getBusiness,int,str,tel,minute,localTime,reject,json} from './common.mjs';
function future(value){
  const now=Date.now()/60000;
  if(value<=now||value>now+366*1440)reject(400,'Choose a future date within the next year.');
}
export async function availability(db,days,start){
  const firstMin=minute(start,'00:00'),last=firstMin+days*1440;
  if(firstMin<Date.now()/60000-1440||last>Date.now()/60000+398*1440)reject(400,'Choose an upcoming month.');
  const [biz,blocks,booked]=await Promise.all([getBusiness(db),all(db,'SELECT start_min,end_min FROM blocked_periods WHERE start_min<? AND end_min>?',last,firstMin),all(db,"SELECT start_min,end_min,exclusive_slot FROM appointments WHERE status='confirmed' AND start_min<? AND end_min>?",last,firstMin)]);
  const dates=[];
  for(let d=0;d<days;d++){
    const day=firstMin+1440*d,slots=[];let full=0,blocked=0;
    for(let m=biz.opening_minute;m<biz.closing_minute;m+=30){
      const t=day+m;if(t<=Date.now()/60000||t>Date.now()/60000+366*1440)continue;
      if(blocks.some(b=>b.start_min<=t&&b.end_min>t)){blocked++;continue;}
      const active=booked.filter(b=>b.start_min<=t&&b.end_min>t);
      if(active.some(b=>b.exclusive_slot)||active.length>=biz.capacity){full++;continue;}
      slots.push(localTime(t).slice(11));
    }
    const state=slots.length?'available':full?'full':blocked?'unavailable':'past';
    dates.push({date:localTime(day).slice(0,10),slots,state});
  }
  return dates;
}
export async function checkChallenge(req,env,token,key){
  if(!env.TURNSTILE_SECRET||!env.TURNSTILE_HOST)reject(503,'Online requests are temporarily unavailable. Please contact the salon.');
  if(typeof token!=='string'||!token||token.length>2048)reject(400,'Please complete the booking security check.');
  const result=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token,idempotency_key:key})});
  if(!result.ok)reject(503,'The security check is temporarily unavailable.');
  const data=await result.json();
  if(data.success!==true||data.hostname!==env.TURNSTILE_HOST||data.action!=='booking')reject(400,'Please repeat the booking security check.');
}
async function rateLimit(req,env){
  if(!env.RATE_SALT)reject(503,'Online requests are temporarily unavailable.');
  const window=Math.floor(Date.now()/600000);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(env.RATE_SALT+'|'+window+'|'+(req.headers.get('CF-Connecting-IP')||'local')));
  const key=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
  const expires=(window+1)*600;
  const [_,result]=await env.DB.batch([env.DB.prepare('DELETE FROM request_limits WHERE expires<unixepoch()'),env.DB.prepare('INSERT INTO request_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(key,expires)]);
  if(result.results[0].count>35)reject(429,'Too many requests. Please try again later or call the salon.');
}
export async function requestBooking(req,env,data,verify=checkChallenge){
  const key=str(data.key,36);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key))reject(400,'Refresh the booking form.');
  const id=int(data.service,1,2147483647),t=minute(data.date,data.time),name=str(data.customer,100),phone=tel(data.phone),notes=str(data.notes??'',600,false);
  await rateLimit(req,env);
  const previous=()=>first(env.DB,'SELECT * FROM appointments WHERE request_key=?',key);
  const receipt=row=>{
    if(row.service_id!==id||row.preferred_min!==t||row.phone!==phone||row.customer!==name||row.notes!==notes)reject(409,'This submission has changed. Start a new request.');
    return json({reference:row.ref,service:row.service_name,requested:localTime(t),status:row.status,price:row.price,from_price:row.from_price},200);
  };
  const existing=await previous();if(existing)return receipt(existing);
  future(t);
  const biz=await getBusiness(env.DB);
  if(((t+330)%1440-biz.opening_minute)%30!==0)reject(400,'Select a listed preferred time.');
  await verify(req,env,data.token,key);
  const ref='TU-'+crypto.randomUUID().slice(0,8).toUpperCase()+'-'+crypto.randomUUID().slice(0,4).toUpperCase();
  try {
    const result=await env.DB.prepare('INSERT INTO appointments(ref,request_key,service_id,service_name,price,from_price,preferred_min,customer,phone,notes) SELECT ?,?,id,name,price,from_price,?,?,?,? FROM services WHERE id=? AND published=1').bind(ref,key,t,name,phone,notes,id).run();
    if(!result.meta.changes)reject(409,'This service is unavailable.');
  } catch(error){
    const retry=await previous();if(retry)return receipt(retry);
    if(/unique|constraint|capacity|blocked|outside hours|past time|unavailable/i.test(error.message))reject(409,'Check your existing request or choose another time.');
    throw error;
  }
  return receipt(await previous());
}
