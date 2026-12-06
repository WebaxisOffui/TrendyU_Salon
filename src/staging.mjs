// Separate deployment entry. Production continues to require a verified Access identity.
import {application} from './worker.mjs';
import {first,body,reject} from './common.mjs';
const host='trendy-u-salon-staging.webaxisoffui.workers.dev';
async function digest(text){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),n=>n.toString(16).padStart(2,'0')).join('');
}
const token=req=>req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-salon_review=([a-f0-9-]{36})/)?.[1]||'';
const app=application({verifyOwner:async(req,env)=>{
  const row=await first(env.DB,'SELECT 1 FROM staging_sessions WHERE digest=? AND expires>unixepoch()',await digest(token(req)));
  if(!row)reject(403,'Sign in at /review-sign-in to review the staging dashboard.');
}});
const headers={'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; style-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
export default {async fetch(req,env){
  const url=new URL(req.url);
  if(env.STAGING!=='yes'||url.hostname!==host||!env.REVIEW_HASH)return new Response('Staging unavailable',{status:503});
  if(url.pathname==='/cdn-cgi/access/logout'||url.pathname==='/review-sign-out'){
    await env.DB.prepare('DELETE FROM staging_sessions WHERE digest=?').bind(await digest(token(req))).run();
    return new Response(null,{status:303,headers:{...headers,Location:'/review-sign-in','Set-Cookie':'__Host-salon_review=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'}});
  }
  if(url.pathname!=='/review-sign-in')return app.fetch(req,env);
  if(req.method==='GET')return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/site.css"><title>Staging reviewer sign-in</title><main class="owner"><h1>Staging review</h1><p>Use the review password supplied by WebAxis. Enter only test customer details in this environment.</p><form method="post"><label>Review password<input type="password" name="password" required autocomplete="current-password"></label><button>Sign in</button></form></main></html>',{headers});
  if(req.method!=='POST'||req.headers.get('Origin')!==url.origin)return new Response('Forbidden',{status:403,headers});
  const window=Math.floor(Date.now()/600000),key=await digest(env.RATE_SALT+'|review|'+window+'|'+req.headers.get('CF-Connecting-IP'));
  const limit=await env.DB.prepare('INSERT INTO request_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(key,(window+1)*600).first();
  if(limit.count>10)return new Response('Try again later.',{status:429,headers});
  let buffer;try{buffer=await body(req,512);}catch{return new Response('Invalid request',{status:400,headers});}
  const value=new URLSearchParams(new TextDecoder().decode(buffer)).get('password')||'';
  const encoder=new TextEncoder();
  if(!crypto.subtle.timingSafeEqual(encoder.encode(await digest(value)),encoder.encode(env.REVIEW_HASH)))return new Response('Invalid review password.',{status:403,headers});
  const id=crypto.randomUUID();await env.DB.batch([env.DB.prepare('DELETE FROM staging_sessions WHERE expires<=unixepoch()'),env.DB.prepare('INSERT INTO staging_sessions VALUES(?,unixepoch()+3600)').bind(await digest(id))]);
  return new Response(null,{status:303,headers:{...headers,Location:'/owner','Set-Cookie':'__Host-salon_review='+id+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=3600'}});
},scheduled:app.scheduled};
