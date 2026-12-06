import {Miniflare} from 'miniflare';
import {build} from 'esbuild';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
export async function start({port=Number(process.env.PORT||8787),persist='.local',password}={}){
  await mkdir(persist,{recursive:true,mode:0o700});
  if(!password){const file=resolve(persist,'owner-password');try{password=(await readFile(file,'utf8')).trim();}catch(e){if(e.code!=='ENOENT')throw e;password=randomBytes(24).toString('base64url');await writeFile(file,password+'\n',{flag:'wx',mode:0o600});}}
  const result=await build({entryPoints:['scripts/dev-worker.mjs'],bundle:true,format:'esm',platform:'browser',target:'es2022',write:false,external:['node:buffer']});
  const mf=new Miniflare({name:'trendy-u-local',host:'127.0.0.1',port,modules:true,compatibilityDate:'2026-07-30',compatibilityFlags:['nodejs_compat'],script:result.outputFiles[0].text,d1Databases:['DB'],r2Buckets:['PHOTOS'],d1Persist:resolve(persist,'d1'),r2Persist:resolve(persist,'r2'),assets:{workerName:'trendy-u-local',binding:'ASSETS',directory:resolve('public'),routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true}},bindings:{DEV_HASH:createHash('sha256').update(password).digest('hex'),RATE_SALT:randomBytes(32).toString('hex'),INDEXABLE:'no'}});
  try{
    const db=await mf.getD1Database('DB'),r2=await mf.getR2Bucket('PHOTOS');
    await db.prepare('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY)').run();
    for(const name of (await readdir('db/migrations')).sort()){
      if(await db.prepare('SELECT 1 FROM migrations WHERE name=?').bind(name).first())continue;
      const pieces=JSON.parse(execFileSync('python3',['-c',`import sqlite3,sys,json
sql=open(sys.argv[1]).read()
out=[]; buf=''
for char in sql:
 buf+=char
 if char==';' and sqlite3.complete_statement(buf):
  out.append(buf.strip());buf=''
assert not buf.strip()
print(json.dumps(out))`,'db/migrations/'+name],{encoding:'utf8'}));
      await db.batch([...pieces.filter(s=>!s.startsWith('PRAGMA')).map(s=>db.prepare(s)),db.prepare('INSERT INTO migrations VALUES(?)').bind(name)]);
    }
    await db.prepare('CREATE TABLE IF NOT EXISTS dev_sessions(token TEXT PRIMARY KEY,expires INTEGER NOT NULL)').run();
    if(!await db.prepare("SELECT 1 FROM migrations WHERE name='media-v1'").first()){
      const photos=JSON.parse(await readFile('media-seed/catalog.json','utf8')),statements=[];
      for(const [i,p] of photos.entries()){
        const key='salon/'+p.id;
        for(const s of ['small','medium','large'])await r2.put(key+'-'+s,await readFile('media-seed/'+p.id+'-'+s+'.webp'),{httpMetadata:{contentType:'image/webp'}});
        statements.push(db.prepare('INSERT INTO media(id,storage_key,category,alt,caption,sort_order,rights_cleared,published,width,height) VALUES(?,?,?,?,?,?,1,1,?,?)').bind(p.id,key,p.category,p.alt,p.caption,i,p.width,p.height));
      }
      await db.batch([...statements,db.prepare("INSERT INTO migrations VALUES('media-v1')")]);
    }
    return {mf,db,r2,url:(await mf.ready).origin};
  }catch(e){await mf.dispose();throw e;}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const {url,mf}=await start();console.log('Salon website '+url+' · Local owner sign-in '+url+'/local-sign-in');
  for(const sig of ['SIGINT','SIGTERM'])process.once(sig,async()=>{await mf.dispose();process.exit(0);});
}
