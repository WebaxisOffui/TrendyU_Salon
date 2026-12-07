// This entry is exclusively bundled by the loopback development runner.
import {application} from '../src/worker.mjs';
import {first,reject} from '../src/common.mjs';
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');
const session=req=>req.headers.get('Cookie')?.match(/(?:^|;\s*)tu_dev=([a-f0-9-]+)/)?.[1]||'';
const app=application({verifyOwner:async(req,env)=>{if(!await first(env.DB,'SELECT 1 FROM dev_sessions WHERE token=? AND expires>unixepoch()',await hash(session(req))))reject(403,'Sign in at /local-sign-in.');},verifyChallenge:async()=>{}});
export default {async fetch(req,env){
  const u=new URL(req.url);if(!['127.0.0.1','localhost','[::1]'].includes(u.hostname))return new Response('Loopback only',{status:403});
  if(u.pathname==='/local-sign-in'){
    if(req.method==='GET')return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Local owner sign-in</title><link rel="stylesheet" href="/site.css"><main class="owner"><h1>Local owner sign-in</h1><p>Use the development password in .local/owner-password. This account belongs to the local workspace.</p><form method="post"><label>Development password<input type="password" name="password" required autocomplete="current-password"></label><button>Sign in</button></form></main></html>',{headers:{'Content-Type':'text/html','Cache-Control':'no-store'}});
    if(req.method!=='POST'||req.headers.get('origin')!==u.origin)return new Response('Forbidden',{status:403});
    if(await hash(String((await req.formData()).get('password')))!==env.DEV_HASH)return new Response('Invalid local password',{status:403});
    const token=crypto.randomUUID();await env.DB.prepare('INSERT INTO dev_sessions VALUES(?,unixepoch()+3600)').bind(await hash(token)).run();
    return new Response(null,{status:303,headers:{Location:'/owner','Set-Cookie':'tu_dev='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=3600','Cache-Control':'no-store'}});
  }
  if(u.pathname==='/cdn-cgi/access/logout'){await env.DB.prepare('DELETE FROM dev_sessions WHERE token=?').bind(await hash(session(req))).run();return new Response(null,{status:303,headers:{Location:'/local-sign-in','Set-Cookie':'tu_dev=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'}});}
  return app.fetch(req,env);
}};
