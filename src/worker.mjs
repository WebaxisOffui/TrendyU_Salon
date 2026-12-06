import {all,first,getBusiness,json,reject,readJSON,HttpError,esc,int} from './common.mjs';
import {availability,requestBooking} from './appointments.mjs';
import {authenticate,ownerAPI,drainCleanup} from './admin.mjs';
import {renderPublic,routes} from './pages.mjs';
import {ownerPage} from './owner-page.mjs';

export function application({verifyOwner=authenticate,verifyChallenge}={}){
  async function route(req,env){
    const url=new URL(req.url),p=url.pathname,db=env.DB;
    const siteOrigin=env.PUBLIC_ORIGIN||url.origin;
    if(req.method==='POST'&&req.headers.get('origin')!==url.origin)reject(403,'Open this form on the salon website.');
    if(!['GET','HEAD','POST'].includes(req.method))reject(405,'Unsupported request method.');
    if(p==='/owner'||p.startsWith('/owner/')){
      await verifyOwner(req,env);
      if((p==='/owner'||p==='/owner/')&&req.method==='GET')return ownerPage(env.STAGING==='yes');
      return ownerAPI(req,env,p);
    }
    if(p==='/api/bookings'&&req.method==='POST')return requestBooking(req,env,await readJSON(req),verifyChallenge);
    if(req.method==='POST')reject(405,'Unsupported request method.');
    if(p==='/api/availability')return json(await availability(db,int(Number(url.searchParams.get('days')||1),1,31),url.searchParams.get('start')||''));
    if(p.startsWith('/api/'))reject(404,'Unknown endpoint.');
    if(p.startsWith('/media/')){
      const m=/^\/media\/([a-zA-Z0-9-]+)\/(small|medium|large)$/.exec(p);
      if(!m)reject(404,'Photograph unavailable.');
      const row=await first(db,'SELECT storage_key FROM media WHERE id=? AND published=1 AND rights_cleared=1',m[1]);
      const file=row&&await env.PHOTOS.get(row.storage_key+'-'+m[2]);if(!file)reject(404,'Photograph unavailable.');
      return new Response(file.body,{headers:{'Content-Type':row.storage_key.startsWith('salon/')?'image/webp':'image/jpeg','Cache-Control':'private,max-age=0,must-revalidate','ETag':file.httpEtag}});
    }
    if(p==='/robots.txt')return new Response(env.INDEXABLE==='yes'?'User-agent: *\nDisallow: /owner\nDisallow: /api/\nSitemap: '+siteOrigin+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain'}});
    if(p==='/sitemap.xml'){
      const sv=await all(db,'SELECT slug FROM services WHERE published=1 ORDER BY slug');
      return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...Object.keys(routes),...sv.map(s=>'/services/'+s.slug)].map(x=>'<url><loc>'+esc(siteOrigin)+esc(x)+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml'}});
    }
    if(/\.(?:css|mjs|svg|ttf|woff2)$/.test(p)){
      if(env.ASSETS)return env.ASSETS.fetch(req);
      const object=await env.PHOTOS.get('site'+p);
      if(!object)reject(404,'Asset unavailable.');
      const mime={css:'text/css',mjs:'text/javascript',svg:'image/svg+xml',ttf:'font/ttf',woff2:'font/woff2'};
      return new Response(object.body,{headers:{'Content-Type':mime[p.split('.').pop()], 'Cache-Control':'public,max-age=300'}});
    }
    if(p!=='/'&&p.endsWith('/')){url.pathname=p.slice(0,-1);return Response.redirect(url.href,308);}
    const [biz,services,media,packages,extras]=await Promise.all([getBusiness(db),all(db,'SELECT * FROM services WHERE published=1 ORDER BY sort_order,id'),all(db,'SELECT id,category,alt,caption,width,height FROM media WHERE published=1 AND rights_cleared=1 ORDER BY sort_order,id'),all(db,'SELECT * FROM bridal_packages ORDER BY sort_order'),all(db,'SELECT * FROM bridal_extras WHERE published=1 ORDER BY rowid')]);
    return renderPublic(p,{biz,services,media,packages,extras},{...env,PUBLIC_ORIGIN:siteOrigin});
  }
  return {async fetch(req,env){
    let result;try{result=await route(req,env);}catch(err){
      const conflict=/constraint|capacity|appointments in period|invalid transition|outside hours|outside new hours|past time|blocked/i.test(err.message);
      const status=err instanceof HttpError?err.status:conflict?409:503;
      if(status===503)console.error(JSON.stringify({event:'request_failed',status}));
      result=json({error:err instanceof HttpError?err.message:conflict?'The change conflicts with an existing record, opening hours or capacity.':'Temporarily unavailable. Please retry or call the salon.'},status);
    }
    const res=new Response(req.method==='HEAD'?null:result.body,result);
    const headers=res.headers;
    if(!headers.has('Cache-Control'))headers.set('Cache-Control','no-store');
    headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self'; img-src 'self' blob:; font-src 'self'; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','strict-origin-when-cross-origin');headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    if(new URL(req.url).protocol==='https:')headers.set('Strict-Transport-Security','max-age=31536000');
    if(env.INDEXABLE!=='yes'||new URL(req.url).pathname.startsWith('/owner')||res.status>=400)headers.set('X-Robots-Tag','noindex, nofollow');
    return res;
  },async scheduled(_,env){await drainCleanup(env);}};
}
export default application();
