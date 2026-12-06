import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
const origin='https://trendy-u-salon-staging.webaxisoffui.workers.dev';
const password=await readFile('.local/staging-review-password','utf8');
const get=async p=>fetch(origin+p);
const home=await get('/');assert.equal(home.status,200);assert.match(home.headers.get('x-robots-tag'),/noindex/);assert.ok((await home.text()).includes(origin+'/'));
const unauth=await get('/owner/api/content');assert.equal(unauth.status,403);
const signed=await fetch(origin+'/review-sign-in',{method:'POST',redirect:'manual',headers:{Origin:origin},body:new URLSearchParams({password})});
assert.equal(signed.status,303);const cookie=signed.headers.get('set-cookie').split(';')[0];
const admin=async(path,data)=>{const r=await fetch(origin+path,{method:data?'POST':'GET',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});assert.ok(r.ok,path+' '+r.status);return r.json();};
const catalog=await admin('/owner/api/content');assert.equal(catalog.services.length,11);assert.equal(catalog.bridal_packages.length,3);
const sha=b=>createHash('sha256').update(b).digest('hex');
const photos=JSON.parse(await readFile('media-seed/catalog.json','utf8'));
for(const p of photos){await Promise.all(['small','medium','large'].map(async size=>{const r=await get('/media/'+p.id+'/'+size);assert.equal(r.status,200,p.id);assert.equal(r.headers.get('content-type'),'image/webp');assert.equal(sha(Buffer.from(await r.arrayBuffer())),sha(await readFile('media-seed/'+p.id+'-'+size+'.webp')));}));}
const sitemap=await (await get('/sitemap.xml')).text();const routes=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);assert.equal(routes.length,22);
for(const u of routes){const r=await fetch(u);assert.equal(r.status,200);assert.match(await r.text(),/rel="canonical"/);}
const file=await readFile('tests/fixtures/salon.jpg');
const up=await fetch(origin+'/owner/api/upload',{method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'image/jpeg'},body:file});assert.equal(up.status,201,await up.clone().text());const {id}=await up.json();
try{
 await admin('/owner/api/content',{table:'media',id,values:{alt:'QA salon room',category:'Salon interior',caption:'Staging synchronization check',rights_cleared:1,published:1}});
 assert.equal((await get('/media/'+id+'/large')).status,200);assert.match(await (await get('/gallery')).text(),/Staging synchronization check/);
 await admin('/owner/api/content',{table:'media',id,values:{caption:'Revised staging synchronization check'}});assert.match(await (await get('/gallery')).text(),/Revised staging synchronization check/);
}finally{await admin('/owner/api/delete-photo',{id});}
assert.equal((await get('/media/'+id+'/large')).status,404);
const b=await chromium.launch({channel:'chrome',headless:true});try{const p=await b.newPage({viewport:{width:390,height:844}});await p.goto(origin);await p.locator('.cover img').evaluate(i=>i.decode());await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:'review/hosted-mobile.jpg'});await p.goto(origin+'/bridal/packages');await p.locator('#bridesmaid').fill('1');assert.match(await p.locator('#estimate').innerText(),/140,000/);}finally{await b.close();}
await fetch(origin+'/review-sign-out',{headers:{Cookie:cookie}});assert.equal((await fetch(origin+'/owner/api/content',{headers:{Cookie:cookie}})).status,403);
console.log('Hosted staging passed: 22 routes, 36 image checksums, owner login/logout, R2 upload, D1 publish/edit/delete, mobile homepage and quotation.');
