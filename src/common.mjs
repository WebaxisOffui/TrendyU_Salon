export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const reject = (status, message) => { throw new HttpError(status, message); };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export const rupees = value => 'LKR ' + Number(value).toLocaleString('en-US');
export const price = item => (item.from_price ? 'From ' : '') + rupees(item.price);
export const wa = (phone, message) => 'https://wa.me/' + phone.replace(/\D/g,'') + '?text=' + encodeURIComponent(message);
export const json = (data, status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export const all = async (db,sql,...values) => (await db.prepare(sql).bind(...values).all()).results;
export const first = (db,sql,...values) => db.prepare(sql).bind(...values).first();
export function str(val, max, required=true) {
  if (typeof val!=='string' || val.trim().length>max || (required&&!val.trim())) reject(400,'Check the text fields and their length.');
  return val.trim();
}
export function int(val, min, max) {
  if (typeof val!=='number'||!Number.isSafeInteger(val)||val<min||val>max) reject(400,'Enter a valid whole number.');
  return val;
}
export function tel(val) {
  let n=str(val,35).replace(/[\s().-]/g,'');
  if (/^07\d{8}$/.test(n)) n='+94'+n.slice(1);
  if (/^00/.test(n)) n='+'+n.slice(2);
  if (!/^\+[1-9]\d{7,14}$/.test(n)||n.startsWith('+94')&&!/^\+947\d{8}$/.test(n)) reject(400,'Use a Sri Lankan mobile number or include the international country code.');
  return n;
}
export async function body(req,max) {
  if (Number(req.headers.get('content-length'))>max) reject(413,'This upload is too large.');
  const reader=req.body?.getReader(); if(!reader) reject(400,'The request is empty.');
  const chunks=[];let size=0;
  for (;;) {const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();reject(413,'This request is too large.')}chunks.push(value);}
  const buffer=new Uint8Array(size);let offset=0;for(const chunk of chunks){buffer.set(chunk,offset);offset+=chunk.length;}return buffer;
}
export async function readJSON(req) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) reject(415,'JSON is required.');
  const bytes=await body(req,12288);
  try {const data=JSON.parse(new TextDecoder().decode(bytes));if(data&&typeof data==='object'&&!Array.isArray(data))return data;}catch{}
  reject(400,'Invalid request.');
}
export function minute(date,time) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))reject(400,'Choose a valid date and time.');
  const parsed=Date.parse(date+'T'+time+':00+05:30');
  if(!Number.isFinite(parsed)||new Date(parsed+19800000).toISOString().slice(0,10)!==date)reject(400,'Choose a valid calendar date.');
  return parsed/60000;
}
export const localTime = n => new Date(n*60000+19800000).toISOString().slice(0,16).replace('T',' ');
export const getBusiness = db => first(db,'SELECT * FROM business WHERE id=1');
