import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../scripts/local.mjs';
const pass=crypto.randomUUID(),persist=await mkdtemp(join(tmpdir(),'salon-browser-'));
const {url,mf,db}=await start({port:0,persist,password:pass});
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  const customer=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),owner=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await customer.newPage(),admin=await owner.newPage(),errors=[];
  for(const p of [page,admin])p.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/book?service=ladies-haircut');
  await page.getByRole('button',{name:'Continue'}).click();
  await page.locator('button.day.available').last().click();
  await page.getByRole('button',{name:'Continue'}).click();
  await page.locator('[data-kind=time]').first().click();
  await page.getByRole('button',{name:'Continue'}).click();
  await page.getByLabel('Your name').fill('Browser QA');await page.getByLabel('Telephone').fill('0771234589');
  await page.getByRole('button',{name:'Continue'}).click();await page.getByRole('button',{name:'Send request'}).click();
  await page.getByRole('heading',{name:'Request received'}).waitFor();
  const row=await db.prepare('SELECT * FROM appointments').first();assert.equal(row.status,'pending');
  await admin.goto(url+'/local-sign-in');await admin.getByLabel('Development password').fill(pass);await admin.getByRole('button',{name:'Sign in'}).click();
  await admin.getByRole('heading',{name:/Browser QA/}).waitFor();await admin.getByLabel('End',{exact:true}).fill('09:00');await admin.getByRole('button',{name:'Approve',exact:true}).click();
  await admin.getByRole('button',{name:'Save reschedule'}).waitFor();assert.equal((await db.prepare('SELECT status FROM appointments').first()).status,'confirmed');
  await admin.getByRole('button',{name:'Photographs',exact:true}).click();
  const file={name:'salon-room.jpg',mimeType:'image/jpeg',buffer:await (await import('node:fs/promises')).readFile('tests/fixtures/salon.jpg')};
  await admin.locator('#files').setInputFiles([file,{...file,name:'salon-room-second.jpg'}]);
  await admin.getByText(/2 draft photo\(s\) uploaded/).waitFor();
  const draft=admin.locator('.owner-list > div').filter({hasText:'Photograph awaiting description'}).first();
  await draft.getByRole('button',{name:'Edit'}).click();await admin.getByLabel('Alternative text').fill('QA styling room');await admin.getByLabel('caption',{exact:true}).fill('QA salon photograph');await admin.getByLabel('Publication rights confirmed').check();await admin.getByLabel('published',{exact:true}).check();await admin.getByRole('button',{name:'Save changes'}).click();
  await admin.getByText('Changes saved.',{exact:true}).waitFor();await page.goto(url+'/gallery');await page.getByText('QA salon photograph',{exact:true}).waitFor();await page.reload();await page.getByText('QA salon photograph',{exact:true}).waitFor();
  const published=admin.locator('.owner-list > div').filter({hasText:'QA salon photograph'});await published.getByRole('button',{name:'Edit'}).click();await admin.getByLabel('caption',{exact:true}).fill('Updated salon caption');await admin.getByRole('button',{name:'Save changes'}).click();await admin.getByText('Updated salon caption',{exact:false}).first().waitFor();await page.reload();await page.getByText('Updated salon caption',{exact:true}).waitFor();
  await admin.locator('.owner-list > div').filter({hasText:'Updated salon caption'}).getByRole('button',{name:'Edit'}).click();admin.once('dialog',d=>d.accept());await admin.getByRole('button',{name:'Delete photograph'}).click();await admin.getByText('Photograph deleted.',{exact:true}).waitFor();await page.reload();assert.equal(await page.getByText('Updated salon caption',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Salon interior',exact:true}).click();const trigger=page.locator('figure:not([hidden]) .photo-button').first();await trigger.click();await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');assert.equal(await trigger.evaluate(e=>e===document.activeElement),true);
  await page.goto(url+'/bridal/packages');await page.locator('#bridesmaid').fill('2');await page.locator('#flower_girl').fill('1');await page.getByLabel(/Homecoming/).check();assert.match(await page.locator('#estimate').innerText(),/235,000/);assert.match(decodeURIComponent(await page.locator('#send-quote').getAttribute('href')),/235,000/);await page.getByRole('button',{name:'Reset selections'}).click();assert.match(await page.locator('#estimate').innerText(),/120,000/);
  const urls=[...new Set([...((await (await fetch(url+'/sitemap.xml')).text()).matchAll(/<loc>(.*?)<\/loc>/g))].map(x=>new URL(x[1]).pathname))];
  const internal=new Set(),external=new Set();
  for(const path of urls){await page.goto(url+path,{waitUntil:'domcontentloaded'});for(const w of [320,375,390,430,768,1024,1280,1440,1920]){await page.setViewportSize({width:w,height:860});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' width '+w);}
    const links=await page.locator('a[href]').evaluateAll(items=>items.map(a=>a.href));for(const l of links){if(l.startsWith(url))internal.add(l.split('#')[0]);else external.add(l);}}
  for(const l of internal)assert.ok((await fetch(l)).ok,l);
  await mkdir('review',{recursive:true});
  for(const [name,w,h] of [['desktop',1440,950],['mobile',390,844]]){await page.setViewportSize({width:w,height:h});await page.goto(url);await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'review/site-'+name+'.jpg',type:'jpeg',quality:85});}
  assert.deepEqual(errors,[]);
  const result={browser:browser.version(),routes:urls.length,viewportChecks:urls.length*9,internalDestinations:internal.size,externalLinks:[...external],pageErrors:errors};
  await writeFile('review/browser-results.json',JSON.stringify(result,null,2));console.log('Browser QA passed',result.routes,'routes;',result.viewportChecks,'width checks;',result.internalDestinations,'internal destinations.');
}finally{await browser?.close();await mf.dispose();}
