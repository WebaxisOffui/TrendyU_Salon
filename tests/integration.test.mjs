import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPair,SignJWT} from 'jose';
import jpeg from 'jpeg-js';
import {start} from '../scripts/local.mjs';
import {quotation} from '../src/quotation.mjs';
import {verifyOwner} from '../src/admin.mjs';
import {checkChallenge} from '../src/appointments.mjs';
import {routes} from '../src/pages.mjs';

test('Access verification validates issuer, audience, identity and expiry',async()=>{
  const {privateKey,publicKey}=await generateKeyPair('RS256');
  const make=(email,expiry,issuer='https://test.cloudflareaccess.com')=>new SignJWT({email}).setProtectedHeader({alg:'RS256'}).setIssuedAt().setSubject('test-user').setIssuer(issuer).setAudience('salon').setExpirationTime(expiry).sign(privateKey);
  const verify=token=>verifyOwner(token,publicKey,'https://test.cloudflareaccess.com','salon','owner@example.org');
  await verify(await make('owner@example.org','5m'));
  for(const token of [await make('other@example.org','5m'),await make('owner@example.org',1),await make('owner@example.org','5m','https://elsewhere.invalid')])await assert.rejects(verify(token),e=>e.status===403);
  await assert.rejects(checkChallenge(new Request('https://example.org'),{},'',''),e=>e.status===503);
});

test('local Worker, D1 and R2 journeys',async t=>{
  const pass=crypto.randomUUID();
  const {mf,db,r2,url}=await start({port:0,persist:await mkdtemp(join(tmpdir(),'trendy-qa-')),password:pass});
  t.after(()=>mf.dispose());
  const get=async(path,headers={})=>fetch(url+path,{headers,redirect:'manual'});
  let cookie='';
  const post=(path,data,headers={})=>fetch(url+path,{method:'POST',headers:{Origin:url,'Content-Type':'application/json',Cookie:cookie,...headers},body:JSON.stringify(data)});
  const login=p=>fetch(url+'/local-sign-in',{method:'POST',redirect:'manual',headers:{Origin:url},body:new URLSearchParams({password:p})});
  await t.test('local authentication and CSRF boundary',async()=>{
    assert.equal((await get('/owner/api/content')).status,403);
    assert.equal((await login('invalid')).status,403);
    const ok=await login(pass);assert.equal(ok.status,303);cookie=ok.headers.get('set-cookie').split(';')[0];
    assert.equal((await get('/owner',{Cookie:cookie})).status,200);
    assert.equal((await post('/owner/api/content',{}, {Origin:'https://unrelated.invalid'})).status,403);
  });
  const content=async()=> (await get('/owner/api/content',{Cookie:cookie})).json();
  let catalog=await content();
  await t.test('crawl all published routes and check schema, titles, sitemap and 404',async()=>{
    const urls=[...Object.keys(routes),...catalog.services.map(s=>'/services/'+s.slug)];
    const sitemap=await (await get('/sitemap.xml')).text(),titles=new Set(),descs=new Set();
    for(const p of urls){const res=await get(p);assert.equal(res.status,200,p);const html=await res.text();
      assert.equal((html.match(/<h1[ >]/g)||[]).length,1,p);titles.add(html.match(/<title>(.*?)<\/title>/)[1]);descs.add(html.match(/name="description" content="([^"]+)"/)[1]);
      assert.ok(html.includes('rel="canonical" href="'+url+p+'"'));assert.ok(sitemap.includes('<loc>'+url+p+'</loc>'));JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);assert.doesNotMatch(html,/Kegalle|wart removal/i);
    }
    assert.equal(titles.size,urls.length);assert.equal(descs.size,urls.length);
    assert.equal((await get('/missing')).status,404);assert.equal((await get('/about/')).status,308);assert.match(await (await get('/robots.txt')).text(),/Disallow: \//);
    assert.equal((await get('/media/bridal-portrait/medium')).status,200);
  });
  await t.test('quote catalog and live price editing',async()=>{
    for(const p of catalog.bridal_packages)for(const b of [0,1,3,999])for(const f of [0,1,5,999])for(let mask=0;mask<4;mask++){const extras=catalog.bridal_extras.filter((_,i)=>mask&(1<<i));const q=quotation(catalog.bridal_packages,catalog.bridal_extras,{packageId:p.id,bridesmaid:b,flower_girl:f,extras:extras.map(x=>x.id)});assert.equal(q.total,p.bride+p.bridesmaid*b+p.flower_girl*f+extras.reduce((s,x)=>s+x.price,0));}
    assert.equal((await post('/owner/api/content',{table:'bridal_packages',id:'standard',values:{bride:120123}})).status,200);
    assert.match(await (await get('/bridal/packages')).text(),/120,123/);
  });
  await t.test('service publication, persistence and sitemap synchronization',async()=>{
    const values={slug:'qa-service',name:'Test service',category:'Hair',description:'Integration fixture',price:1234,from_price:1,sort_order:99,published:1};
    assert.equal((await post('/owner/api/content',{table:'services',id:null,values})).status,200);
    assert.match(await (await get('/services/qa-service')).text(),/1,234/);
    const row=(await content()).services.find(s=>s.slug===values.slug);
    await post('/owner/api/content',{table:'services',id:row.id,values:{price:4321}});assert.match(await (await get('/services/qa-service')).text(),/4,321/);
    await post('/owner/api/content',{table:'services',id:row.id,values:{published:0}});assert.equal((await get('/services/qa-service')).status,404);assert.doesNotMatch(await (await get('/sitemap.xml')).text(),/qa-service/);
  });
  await t.test('upload, publish, caption change, object deletion and invalid upload',async()=>{
    const upload=bytes=>fetch(url+'/owner/api/upload',{method:'POST',headers:{Origin:url,Cookie:cookie,'Content-Type':'image/jpeg'},body:bytes});
    assert.equal((await upload(new Uint8Array(20))).status,400);
    assert.equal((await upload(new Uint8Array(4*1024*1024+1))).status,413);
    const bytes=await readFile('tests/fixtures/salon.jpg');const response=await upload(bytes);assert.equal(response.status,201,await response.clone().text());const {id}=await response.json();
    assert.ok(await r2.head('uploads/'+id+'-large'));assert.equal((await get('/media/'+id+'/large')).status,404);
    await post('/owner/api/content',{table:'media',id,values:{published:1,rights_cleared:1,category:'Salon interior',alt:'Salon room',caption:'Test caption'}});
    assert.equal((await get('/media/'+id+'/large')).status,200);assert.match(await (await get('/gallery')).text(),/Test caption/);
    await post('/owner/api/content',{table:'media',id,values:{caption:'Revised caption'}});assert.match(await (await get('/gallery')).text(),/Revised caption/);
    assert.equal((await post('/owner/api/delete-photo',{id})).status,200);assert.equal(await r2.head('uploads/'+id+'-medium'),null);assert.equal((await get('/media/'+id+'/large')).status,404);
  });
  await t.test('pending bookings, retries, reference, owner actions, availability and rate limit',async()=>{
    const date=new Date(Date.now()+3*864e5).toISOString().slice(0,10);
    const req={key:crypto.randomUUID(),service:1,date,time:'09:00',customer:'QA Customer',phone:'0771234567',notes:''};
    assert.equal((await post('/api/bookings',{...req,phone:'123'})).status,400);
    const a=await post('/api/bookings',req);assert.equal(a.status,200,await a.clone().text());const r=await a.json();assert.equal(r.status,'pending');assert.equal((await (await post('/api/bookings',req)).json()).reference,r.reference);
    assert.equal((await post('/api/bookings',{...req,customer:'Changed'})).status,409);
    const change=(status,revision,start='09:00',end='10:00')=>post('/owner/api/bookings',{ref:r.reference,status,revision,date,start,end});
    assert.equal((await change('confirmed',0)).status,200);assert.equal((await change('confirmed',0)).status,409);assert.equal((await change('confirmed',1,'10:00','10:30')).status,200);assert.equal((await change('completed',2)).status,200);
    assert.equal((await post('/owner/api/blocks',{date,start:'08:00',end:'09:00'})).status,200);
    const slots=await (await get('/api/availability?start='+date)).json();assert.ok(!slots[0].slots.includes('08:30'));assert.ok(slots[0].slots.includes('09:00'));
    assert.equal((await post('/api/bookings',{...req,key:crypto.randomUUID(),time:'08:30'})).status,409);
    const exclusive=await (await post('/api/bookings',{...req,key:crypto.randomUUID(),time:'12:00'})).json();
    const period={ref:exclusive.reference,date,start:'12:00',end:'13:00',status:'confirmed',revision:0,exclusive_slot:1};
    assert.equal((await post('/owner/api/bookings',period)).status,200);
    const overlap={...req,key:crypto.randomUUID(),time:'12:30'};
    assert.equal((await post('/api/bookings',overlap)).status,409);
    assert.equal((await post('/owner/api/bookings',{...period,status:'cancelled',revision:1})).status,200);
    assert.equal((await post('/api/bookings',overlap)).status,200);
    for(let i=0;i<36;i++)await post('/api/bookings',req);
    assert.equal((await post('/api/bookings',req)).status,429);
  });
  await t.test('expired and logged-out sessions lose access',async()=>{
    await db.prepare('UPDATE dev_sessions SET expires=0').run();assert.equal((await get('/owner',{Cookie:cookie})).status,403);
    cookie=(await login(pass)).headers.get('set-cookie').split(';')[0];await get('/cdn-cgi/access/logout',{Cookie:cookie});assert.equal((await get('/owner/api/content',{Cookie:cookie})).status,403);
  });
});
