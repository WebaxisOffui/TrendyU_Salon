import {esc as e,price,rupees,wa} from './common.mjs';
export const routes={'/':'Home','/about':'About Trendy U','/services':'Services','/bridal':'Bridal experience','/bridal/packages':'Bridal packages','/gallery':'Gallery','/book':'Appointments','/contact':'Contact','/faq':'Frequently asked questions','/privacy':'Privacy policy','/booking-terms':'Booking terms'};
const descriptions={'/':'Explore hair, beauty and bridal dressing at Trendy U Salon in Kurunegala. See salon work, service prices and request an appointment.','/about':'Meet the Kurunegala salon established on 2 February 2012 and see inside the styling room.','/services':'Find haircut, colour, dressing and beauty services with prices in Sri Lankan rupees.','/bridal':'Browse bridal dressing, hairstyles and wedding party options from Trendy U Salon in Kurunegala.','/bridal/packages':'Compare three bridal packages and estimate dressing for the bride, bridesmaids and flower girls.','/gallery':'Browse real bridal portraits, hair details and photographs from the Kurunegala salon.','/book':'Choose a service and preferred time. Trendy U reviews each appointment request before confirming.','/contact':'Contact the Kurunegala salon by telephone, WhatsApp or email and check daily opening hours.','/faq':'Find answers about same-day appointments, service prices, bridal consultations and visiting the salon.','/privacy':'Learn how Trendy U uses the contact details supplied for your salon appointment.','/booking-terms':'Read how the salon reviews appointment requests, estimates prices and handles changes.'};
const attr=e;
const link=(href,label,cls='under')=>`<a class="${cls}" href="${attr(href)}">${e(label)}</a>`;
const action=(url,text)=>link(url,text+' ↗','action');
const eyebrow=text=>`<div class="eyebrow"><span></span>${e(text)}</div>`;
const strip=(title,content)=>`<section class="lower"><h2>${e(title)}</h2>${content}</section>`;
const faqList=pairs=>pairs.map(([q,a])=>`<details><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join('');
const safeJSON=value=>JSON.stringify(value).replace(/</g,'\\u003c');
export const clockText=minute=>{const h=Math.floor(minute/60)%24,m=String(minute%60).padStart(2,'0');return (h%12||12)+(m==='00'?'':':'+m)+(h>=12?' PM':' AM');};
const hours=b=>clockText(b.opening_minute)+'–'+clockText(b.closing_minute);
const photoUrl=(m,s)=>'/media/'+encodeURIComponent(m.id)+'/'+s;
function img(m,sizes='(max-width:759px) 100vw, 46vw',hero=false){
  if(!m)return '';
  const variants=[['small',Math.min(m.width,420)],['medium',Math.min(m.width,800)],['large',m.width]];
  const set=[...new Map(variants.map(([v,w])=>[w,photoUrl(m,v)+' '+w+'w'])).values()].join(', ');
  return `<img src="${photoUrl(m,'large')}" srcset="${set}" sizes="${sizes}" width="${m.width}" height="${m.height}" alt="${attr(m.alt)}" ${hero?'fetchpriority="high"':'loading="lazy"'}>`;
}
const heading=(label,title,body)=>`<section class="page-intro">${eyebrow(label)}<h1>${e(title)}</h1><p>${e(body)}</p></section>`;
const servicesList=items=>items.map(s=>`<a class="menu-row" href="/services/${attr(s.slug)}"><span>${e(s.name)}</span><strong>${e(price(s))} ↗</strong></a>`).join('');
const waButton=(b,msg,txt)=>link(wa(b.whatsapp,msg),txt+' ↗');
const defaultFAQs=b=>[['Can I request an appointment today?','Yes. Choose a preferred time that is still available to request. The salon will contact you to confirm.'],['When is the salon open?','The salon opens daily, '+hours(b)+', in Kurunegala.'],['How do I change a request?','Call or message the salon with your booking reference and preferred change.'],['Can I get an estimate for my wedding party?','The bridal calculator itemizes dressing for the bride, bridesmaids and flower girls. The salon confirms the final quotation.']];
const googlePlaceId='ChIJp2TY5xk54zoRPu0-RwMRFEs';
const googleReviews='https://search.google.com/local/reviews?placeid='+googlePlaceId;
const salonMap='https://www.google.com/maps/search/?api=1&query=Trendy+U+Salon+Kurunegala&query_place_id='+googlePlaceId;
const facebookReviews='https://www.facebook.com/trendyUsalon/reviews/';

function workPreview(photos){
  if(!photos.length)return '';
  return `<section class="work-preview" aria-labelledby="work-heading">
    <div class="section-head"><h2 id="work-heading">From our <i>chair.</i></h2>${link('/gallery','Open gallery ↗')}</div>
    <div class="work-track" tabindex="0" role="region" aria-label="Selected salon photographs" id="work-track">
      ${photos.map(m=>`<figure>${img(m,'(max-width:759px) 74vw, 36vw')}<figcaption>${e(m.caption||m.alt)}</figcaption></figure>`).join('')}
    </div>
    <div class="work-controls" hidden><button type="button" data-step="-1" aria-controls="work-track" aria-label="Previous photograph">←</button><button type="button" data-step="1" aria-controls="work-track" aria-label="Next photograph">→</button></div>
  </section>`;
}

export function renderPublic(path,data,env){
  const {biz:b,services,media,packages,extras}=data;
  const getImg=id=>media.find(m=>m.id===id);
  const hero=getImg('bridal-portrait')||media.find(m=>m.category==='Bridal'),studio=getImg('styling-room')||media.find(m=>m.category==='Salon interior');
  const bridal=media.filter(m=>m.category==='Bridal'||m.category==='Hair styling');
  const portfolio=bridal.filter(m=>m!==hero).slice(0,8);
  const service=services.find(s=>path==='/services/'+s.slug);
  const title=service?.name||routes[path]||'Page unavailable',status=routes[path]||service?200:404;
  const desc=service?.seo_description||service?.description||descriptions[path]||'Choose a page to continue exploring the salon.';
  const base=env.PUBLIC_ORIGIN,canonical=base+path,contact=link('/contact','Contact the salon');
  const book=action('/book','Request an appointment'),consult=waButton(b,'Hello Trendy U, I would like to arrange a bridal consultation.','Request a bridal consultation');
  const galleryGrid=items=>items.map((m,i)=>`<figure data-category="${attr(m.category)}"><button class="photo-button" type="button" data-photo="${i}" aria-label="Open photograph: ${attr(m.alt)}">${img(m)}</button><figcaption>${e(m.caption||m.category)}</figcaption></figure>`).join('');
  let content='',script='',extraSchema=[],share=hero,crumbs=[];
  if(path==='/'){
    script='home';
    content=`<section class="hero home-hero"><div class="intro">${eyebrow('TRENDY U · KURUNEGALA')}
      <h1>Come in.<br> Take a seat.</h1>
      <p>Upstairs on Dambulla Road, we’ve been cutting hair and dressing brides since 2012. Tell us what you have in mind.</p>
      <div class="actions">${action('/book','Book an appointment')}${link('/bridal/packages','Get a bridal quote ↗')}</div>
      <a class="salon-door" href="/contact">${img(studio,'84px')}<span><strong>Visit the salon</strong><small>Open daily · ${e(hours(b))}</small></span><span aria-hidden="true">↗</span></a>
    </div><figure class="cover">${img(hero,undefined,true)}</figure></section>
    <aside class="reviews-band" aria-label="Client reviews"><strong>Client reviews</strong>
      <a href="${googleReviews}"><span>Google reviews ↗</span><small>4.8 / 5 · checked <time datetime="2026-12-07">7 Dec 2026</time></small></a>
      ${link(facebookReviews,'Facebook recommendations ↗','review-link')}
    </aside>
    ${workPreview(portfolio)}
    ${strip('At the salon',servicesList(services.slice(0,4))+link('/services','View all services'))}<section class="studio">${img(studio)}<div>${eyebrow('ESTABLISHED IN 2012')}<h2>The <i>salon.</i></h2><p>${e(b.intro)}</p>${link('/about','Our story ↗')}</div></section>`;
  }else if(path==='/services'){
    content=heading('SERVICE MENU','Hair & beauty','Explore services and prices. Select a treatment for details or request a preferred time.')+[...new Set(services.map(s=>s.category))].map(c=>strip(c,servicesList(services.filter(s=>s.category===c)))).join('');
  }else if(service){
    crumbs=[['/services','Services']];share=getImg(service.image_id)||studio;
    const related=services.filter(s=>s.id!==service.id).sort((x,y)=>Number(y.category===service.category)-Number(x.category===service.category)).slice(0,3);
    const q=[[ 'What is the price for '+service.name.toLowerCase()+'?',service.from_price?'The starting price is '+rupees(service.price)+'. The salon will confirm a final price for your request.':'The listed price is '+rupees(service.price)+'.'],['How do I arrange this service?','Choose a preferred date and time online or message the salon. The team will confirm availability with you.']];
    content=`<section class="service-feature"><div>${eyebrow(service.category+' · KURUNEGALA')}<h1>${e(service.name)}</h1><p>${e(service.description)}</p><strong class="service-price">${e(price(service))}</strong><div class="actions">${action('/book?service='+service.slug,'Request this service')}${waButton(b,'Hello Trendy U, I would like to ask about '+service.name+'.','Ask on WhatsApp')}</div></div>${share?`<figure>${img(share,undefined,true)}<figcaption>${e(share.caption||share.category)}</figcaption></figure>`:''}</section>${strip('Before your visit',faqList(q))}${strip('Related services',servicesList(related))}`;
    extraSchema.push({'@type':'Service',name:service.name,description:service.description,provider:{'@id':base+'/#salon'},areaServed:'Kurunegala',url:canonical,offers:{'@type':'Offer',priceCurrency:'LKR',...(service.from_price?{priceSpecification:{'@type':'PriceSpecification',minPrice:service.price,priceCurrency:'LKR'}}:{price:service.price})}});
  }else if(path==='/bridal'){
    content=`<section class="service-feature"><div>${eyebrow('BRIDAL AT TRENDY U')}<h1>For your <i>wedding.</i></h1><p>Plan your dressing, hairstyle and wedding party with the Kurunegala salon. Bring your outfit and the details of your ceremony to the consultation.</p>${action('/bridal/packages','Estimate your bridal package')}</div>${img(getImg('white-bouquet')||hero,undefined,true)}</section>`+strip('The bridal party','<p>Choose a package for the bride and add dressing for each bridesmaid and flower girl. Hairstyle rehearsals and dressing for the bride’s mother are complimentary.</p>'+consult)+`<section class="folio"><div class="folio-grid">${bridal.slice(0,3).map(m=>'<figure>'+img(m)+'</figure>').join('')}</div>${link('/gallery','Visit the gallery')}</section>`;
  }else if(path==='/bridal/packages'){
    crumbs=[['/bridal','Bridal']];script='quote';
    content=heading('WEDDING PARTY','Your bridal quotation','Select a package, add your wedding party and send the itemized estimate to the salon.')+`<section class="tool-layout" id="quote"><div><fieldset><legend>Bridal package</legend>${packages.map((p,i)=>`<label class="choice"><input type="radio" name="package" value="${attr(p.id)}" ${i?'':'checked'}><span><b>${e(p.name)}</b> · ${rupees(p.bride)}<small>${e(p.description)} Bridesmaid ${rupees(p.bridesmaid)} · Flower girl ${rupees(p.flower_girl)}</small></span></label>`).join('')}</fieldset><fieldset><legend>Your wedding party</legend>${[['bridesmaid','Bridesmaids'],['flower_girl','Flower girls']].map(([id,label])=>`<div class="stepper"><label for="${id}">${label}</label><button data-step="-1" data-target="${id}" aria-label="Remove one ${label.toLowerCase()}">−</button><input id="${id}" type="number" min="0" max="999" value="0"><button data-step="1" data-target="${id}" aria-label="Add one ${label.toLowerCase()}">+</button></div>`).join('')}</fieldset><fieldset><legend>Additional dressing</legend>${extras.map(x=>`<label class="choice"><input type="checkbox" name="extra" value="${attr(x.id)}">${e(x.name)} · ${rupees(x.price)}</label>`).join('')}</fieldset><button id="reset">Reset selections</button></div><aside><h2>Estimated quotation</h2><div id="estimate" aria-live="polite"></div><p>Subject to final confirmation by the salon.</p>${b.bridal_policy?'<p>'+e(b.bridal_policy)+'</p>':''}<a id="send-quote" class="action" hidden>Send quotation via WhatsApp ↗</a><p>${consult}</p></aside></section><script type="application/json" id="quote-data">${safeJSON({packages,extras,whatsapp:b.whatsapp})}</script>`;
  }else if(path==='/gallery'){
    script='gallery';content=heading('PORTFOLIO','The gallery','Bridal dressing, hair details and a look inside the salon.')+`<section class="folio"><div class="filters" role="group" aria-label="Gallery category">${['All',...new Set(media.map(m=>m.category))].map((c,i)=>`<button data-filter="${attr(c)}" aria-pressed="${i===0}">${e(c)}</button>`).join('')}</div><div class="gallery-grid">${galleryGrid(media)||'<p>New salon photographs will appear here.</p>'}</div><dialog id="lightbox"><button id="close">Close</button><img id="large-photo" alt=""><p id="caption"></p><div class="actions"><button id="prev" aria-label="Previous photograph">← Previous</button><button id="next" aria-label="Next photograph">Next →</button></div></dialog></section>`;
  }else if(path==='/book'){
    script='booking';content=heading('SALON APPOINTMENTS','Request a visit','Choose a service and a preferred time in Sri Lanka. The salon reviews each request before confirming.')+`<section class="booking-wrap"><form id="booking" data-whatsapp="${attr(b.whatsapp)}"><div id="book-stage"></div><p role="alert" id="booking-error"></p><div id="challenge" data-key="${attr(env.TURNSTILE_SITEKEY||'')}"></div><div class="actions"><button type="button" id="back">Back</button><button class="action" type="submit" id="forward">Continue</button></div></form><noscript>Enable JavaScript to use the calendar, or contact the salon directly.</noscript>${waButton(b,'Hello Trendy U, I would like to request an appointment.','Book by WhatsApp')}</section><script type="application/json" id="booking-data">${safeJSON(services.map(({id,slug,name,price:p,from_price})=>({id,slug,name,price:p,from_price})))}</script>`;
  }else if(path==='/about'){
    content=`<section class="service-feature"><div>${eyebrow('OUR STORY')}<h1>Trendy U <i>Salon.</i></h1><p>${e(b.intro)}</p><p>Established on 2 February 2012. Business registration 01/7940.</p>${link('/services','Explore the service menu')}</div>${img(studio,undefined,true)}</section>`+strip('Visit us','<p>'+e(b.address)+'</p>'+contact);
  }else if(path==='/contact'){
    content=heading('KURUNEGALA','Visit the salon',b.address)+strip('Opening hours','<p>Monday–Sunday · '+hours(b)+'</p>'+book)+strip('Get in touch',`<div class="contact-list">${link('tel:'+b.phone,b.phone)}${waButton(b,'Hello Trendy U, I have an enquiry.','WhatsApp the salon')}${link('mailto:'+b.email,b.email)}${link(salonMap,'Open the salon in Google Maps ↗')}</div>`)+strip('Social',`<div class="actions">${link(b.instagram,'Instagram ↗')}${link(b.facebook,'Facebook ↗')}${link(b.tiktok,'TikTok ↗')}</div>`);
  }else if(path==='/faq'){
    content=heading('VISITING TRENDY U','Questions & answers','Practical details for salon visits and bridal consultations.')+strip('Appointments and weddings',faqList(defaultFAQs(b)));
  }else if(path==='/privacy'){
    content=heading('CUSTOMER INFORMATION','Privacy policy','Trendy U uses your booking details to review and manage your appointment.')+strip('Booking information','<p>The salon records your name, phone number, selected service, requested time and any notes you choose to provide. Please leave sensitive personal information out of your notes.</p><p>Authorized salon staff use these details to contact you and maintain an appointment history. Cloudflare provides website hosting, storage and booking abuse protection.</p>')+strip('Contact and choices','<p>WhatsApp opens when you choose a messaging link. You can review the message before sending it. Contact the salon to request access, correction or deletion of your appointment information.</p>'+contact);
  }else if(path==='/booking-terms'){
    content=heading('APPOINTMENT INFORMATION','Booking terms','Submitting a request gives the salon your preferred service, date and time.')+strip('Manual confirmation','<p>Please wait for the salon to confirm before travelling. Same-day requests depend on availability. To cancel or reschedule, contact the salon with your booking reference.</p>')+strip('Estimates and payments','<p>Starting prices and bridal quotations are estimates. The salon confirms the final service, inclusions, terms and price directly with you. Online booking does not collect payment.</p>'+contact);
  }else{
    content=heading('404','Page unavailable','This address may have changed. Explore the service menu or return to the homepage.')+strip('Explore the salon',link('/','Home')+' · '+link('/services','Services'));
  }
  const trail=[['/','Home'],...crumbs,...(path!=='/'?[[path,title]]:[])];
  const schema=[{'@type':'BeautySalon','@id':base+'/#salon',name:b.name,url:base,telephone:b.phone,email:b.email,foundingDate:'2012-02-02',address:{'@type':'PostalAddress',streetAddress:b.address,addressLocality:'Kurunegala',addressCountry:'LK'},openingHoursSpecification:{'@type':'OpeningHoursSpecification',dayOfWeek:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'],opens:new Date(b.opening_minute*60000).toISOString().slice(11,16),closes:new Date(b.closing_minute*60000).toISOString().slice(11,16)},sameAs:[b.instagram,b.facebook,b.tiktok]}, {'@type':'WebSite','@id':base+'/#website',name:b.name,url:base},{'@type':'WebPage',name:title,url:canonical,isPartOf:{'@id':base+'/#website'}},{'@type':'BreadcrumbList',itemListElement:trail.map(([p,n],i)=>({'@type':'ListItem',position:i+1,name:n,item:base+p}))},...extraSchema];
  const fullTitle=service?.seo_title||(path==='/'?'Trendy U Salon | Hair, Beauty & Bridal in Kurunegala':title+' | '+b.name+' Kurunegala');
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(fullTitle)}</title><meta name="description" content="${attr(desc)}"><link rel="canonical" href="${attr(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="${attr(fullTitle)}"><meta property="og:description" content="${attr(desc)}"><meta property="og:url" content="${attr(canonical)}">${share?'<meta property="og:image" content="'+base+photoUrl(share,'large')+'">':''}<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/site.css?v=20261207"><script type="application/ld+json">${safeJSON({'@context':'https://schema.org','@graph':schema})}</script>${script?'<script type="module" src="/'+script+'.mjs?v=20261207"></script>':''}</head><body>${env.STAGING==='yes'?'<div class="preview-note">Salon preview · Use test details for appointment requests.</div>':''}<a class="skip" href="#main">Skip to content</a><header><a class="wordmark" href="/" aria-label="Trendy U Salon home">Trendy <i>U</i><span>S A L O N</span></a><nav aria-label="Main">${link('/bridal','Bridal','')}${link('/services','Services','')}${link('/gallery','Gallery','')}${link('/about','The salon','')}</nav>${action('/book','Appointments')}</header><main id="main">${path==='/'?'':'<div class="breadcrumbs">'+trail.map(([p,n],i)=>i===trail.length-1?e(n):link(p,n,'')).join(' / ')+'</div>'}${content}</main><footer><div><strong>${e(b.name)}</strong><br>${e(b.address)}<br>Daily · ${hours(b)}</div><div class="footer-links">${[['/book','Appointments'],['/contact','Contact'],['/faq','FAQ'],['/privacy','Privacy'],['/booking-terms','Booking terms']].map(([p,n])=>link(p,n,'')).join('')}</div></footer></body></html>`,{status,headers:{'Content-Type':'text/html;charset=UTF-8'}});
}
