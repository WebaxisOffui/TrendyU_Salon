const $=s=>document.querySelector(s),notice=$('#notice'),area=$('#workspace');
let data,section='bookings',query='',filter='',offset=0,render=0,dirty=false;
const tabs={bookings:'Appointments',blocked_periods:'Availability',services:'Services',media:'Photographs',bridal_packages:'Bridal packages',bridal_extras:'Bridal extras',business:'Business settings',audit:'Recent changes'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fieldName=s=>({opening_minute:'Opening time',closing_minute:'Closing time',sort_order:'Display order',from_price:'Starting price',image_id:'Service photograph',bride:'Bride price (LKR)',bridesmaid:'Bridesmaid price (LKR)',flower_girl:'Flower girl price (LKR)',capacity:'Simultaneous customers (1–3)',rights_cleared:'Publication rights confirmed',alt:'Alternative text'}[s]||s.replaceAll('_',' '));
const t=n=>new Date((n+330)*60000).toISOString().slice(0,16);
const byId=(id)=>data[section].find(r=>String(r.id)===id);
const alertMsg=e=>notice.textContent=e.message||String(e);
async function api(path,values){
  const res=await fetch('/owner/api/'+path,values===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
  if(res.status===403)throw Error('Your owner session has ended. Sign in again.');
  const result=await res.json();if(!res.ok)throw Error(result.error||'The change failed.');return result;
}
async function load(msg=''){
  data=await api('content');
  $('#overview').innerHTML=Object.entries(data.counts).map(([k,v])=>'<div><strong>'+v+'</strong> '+esc(k)+'</div>').join('');
  $('.tabs').innerHTML=Object.entries(tabs).map(([k,v])=>'<button data-section="'+k+'" aria-pressed="'+(section===k)+'">'+v+'</button>').join('');
  await display();notice.textContent=msg;
}
const btn=(text,act,id='')=>'<button type="button" data-act="'+act+'" data-id="'+esc(id)+'">'+esc(text)+'</button>';
function bookingRow(r){
  const active=['pending','confirmed'].includes(r.status),when=t(r.start_min??r.preferred_min),end=r.end_min?t(r.end_min).slice(11):'';
  const statusActions=(r.status==='pending'?['confirmed','declined','cancelled']:['confirmed','cancelled','completed','no-show']);
  const msg={confirmed:'Your appointment has been confirmed for '+when.replace('T',' ')+'.',cancelled:'Your appointment has been cancelled.',declined:'We are unable to accept your appointment request.',pending:'We received your appointment request.',completed:'Thank you for visiting the salon.','no-show':'Please contact us about your missed appointment.'}[r.status];
  return '<article class="record"><h3>'+esc(r.customer)+' · '+esc(r.service_name)+'</h3><p>'+esc(r.ref)+' · '+esc(r.status)+'<br>Preferred '+esc(t(r.preferred_min).replace('T',' '))+' · '+esc(r.phone)+'</p>'+(r.start_min?'<p>Scheduled '+esc(when.replace('T',' '))+' – '+esc(end)+'</p>':'')+(r.notes?'<p>'+esc(r.notes)+'</p>':'')+(active?'<form data-form="booking" data-ref="'+esc(r.ref)+'" data-revision="'+r.revision+'"><div class="form-row"><label>Date<input name="date" type="date" value="'+when.slice(0,10)+'"></label><label>Start<input name="start" type="time" value="'+when.slice(11)+'"></label><label>End<input name="end" type="time" value="'+end+'"></label></div><label class="choice"><input type="checkbox" name="exclusive_slot" '+(r.exclusive_slot?'checked':'')+'>Reserve this entire period for this client</label><div class="actions">'+statusActions.map(s=>'<button value="'+s+'">'+esc(s==='confirmed'?(r.status==='confirmed'?'Save reschedule':'Approve'):s)+'</button>').join('')+'</div></form>':'')+'<a class="under" href="https://wa.me/'+r.phone.replace(/\D/g,'')+'?text='+encodeURIComponent('Hello '+r.customer+', '+msg+' '+r.service_name+' · '+r.ref+' · '+data.business[0].name)+'">Open WhatsApp message ↗</a></article>';
}
async function display(){
  const turn=++render;dirty=false;
  if(section==='bookings'){
    const rows=await api('bookings?'+new URLSearchParams({q:query,status:filter,offset}));if(turn!==render)return;
    area.innerHTML='<h2>Appointments</h2><form data-form="search" class="form-row"><label>Search name, phone or reference<input name="q" value="'+esc(query)+'"></label><label>Status<select name="status">'+['','pending','confirmed','cancelled','declined','completed','no-show'].map(s=>'<option value="'+s+'" '+(filter===s?'selected':'')+'>'+esc(s||'All statuses')+'</option>').join('')+'</select></label><button>Search</button></form>'+rows.map(bookingRow).join('')+(rows.length?'':'<p>No matching appointments.</p>')+'<div class="actions">'+(offset?btn('Previous','previous'):'')+(rows.length===50?btn('Next','next'):'')+'</div>';return;
  }
  if(section==='audit'){area.innerHTML='<h2>Recent changes</h2>'+data.audit.map(x=>'<p>'+esc(new Date(x.created_at*1000).toLocaleString())+' · '+esc(x.action)+' · '+esc(x.entity)+'</p>').join('');return;}
  if(section==='blocked_periods'){area.innerHTML='<h2>Block a date or period</h2><p>Times are in Sri Lanka. For a full day, select midnight to midnight on the following date.</p><form data-form="block"><div class="form-row">'+[['date','Start date','date',''],['start','Start time','time','00:00'],['endDate','End date','date',''],['end','End time','time','00:00']].map(([n,l,type,v])=>'<label>'+l+'<input required type="'+type+'" name="'+n+'" value="'+v+'"></label>').join('')+'</div><button>Block period</button></form>'+data.blocked_periods.map(b=>'<p>'+t(b.start_min).replace('T',' ')+' – '+t(b.end_min).replace('T',' ')+' '+btn('Remove block','unblock',b.id)+'</p>').join('');return;}
  if(section==='business'){edit(data.business[0]);return;}
  area.innerHTML='<h2>'+tabs[section]+'</h2>'+(section==='media'?'<label>Choose photos<input id="files" type="file" multiple accept="image/jpeg,image/png,image/webp"></label><div id="queue"></div>':['services','bridal_extras'].includes(section)?btn('Add '+(section==='services'?'service':'extra'),'new'):'')+'<div class="owner-list">'+data[section].map(r=>'<div><span>'+esc(r.name||r.caption||r.alt)+' <small>'+('published'in r?(r.published?'Published':'Draft'):'')+'</small></span>'+btn('Edit','edit',r.id)+'</div>').join('')+'</div>';
}
const editable={business:'name address phone whatsapp email intro opening_minute closing_minute capacity instagram facebook tiktok bridal_policy',services:'name slug category description price from_price sort_order published image_id seo_title seo_description',media:'category caption alt sort_order rights_cleared published',bridal_packages:'name description bride bridesmaid flower_girl sort_order',bridal_extras:'name price published'};
function input(key,row){
  const v=row[key]??'',name='name="'+key+'"';
  if(['from_price','rights_cleared','published'].includes(key))return '<label class="choice"><input '+name+' type="checkbox" '+(v?'checked':'')+'>'+fieldName(key)+'</label>';
  let el;
  if(key==='image_id')el='<select '+name+'><option value="">Use salon interior</option>'+data.media.filter(x=>x.published).map(x=>'<option value="'+esc(x.id)+'" '+(v===x.id?'selected':'')+'>'+esc(x.alt)+'</option>').join('')+'</select>';
  else if(['opening_minute','closing_minute'].includes(key))el='<input '+name+' type="time" required value="'+String(Math.floor(v/60)%24).padStart(2,'0')+':'+String(v%60).padStart(2,'0')+'">';
  else if(['description','intro','bridal_policy','seo_description','alt'].includes(key))el='<textarea '+name+'>'+esc(v)+'</textarea>';
  else el='<input '+name+' type="'+(['price','capacity','sort_order','bride','bridesmaid','flower_girl'].includes(key)?'number':'text')+'" value="'+esc(v)+'">';
  return '<label>'+fieldName(key)+el+'</label>';
}
function edit(row={}){
  area.innerHTML='<h2>'+esc(row.name||tabs[section])+'</h2><form data-form="edit" data-record="'+esc(row.id??'')+'">'+editable[section].split(' ').map(k=>input(k,row)).join('')+'<div class="actions"><button class="action">Save changes</button>'+btn('Back to list','list')+(section==='media'?btn('Delete photograph','delete',row.id):'')+'</div></form>';
}
$('.tabs').onclick=e=>{const target=e.target.closest('[data-section]');if(!target)return;if(dirty&&!confirm('Discard unsaved changes?'))return;section=target.dataset.section;load().catch(alertMsg);};
area.oninput=e=>{if(e.target.closest('[data-form=edit]'))dirty=true;};
area.onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const {act,id}=b.dataset;try{
  if(act==='edit')edit(byId(id));if(act==='new')edit({sort_order:0,price:0});if(act==='list')await display();
  if(act==='delete'&&confirm('Delete this photograph and its stored files?')){await api('delete-photo',{id});await load('Photograph deleted.');}
  if(act==='unblock'){await api('blocks',{remove:Number(id)});await load('Availability updated.');}
  if(act==='next'||act==='previous'){offset+=act==='next'?50:-50;await display();}
}catch(err){alertMsg(err);}};
area.onsubmit=async e=>{
  e.preventDefault();const f=e.target,kind=f.dataset.form;const values=Object.fromEntries(new FormData(f)),button=e.submitter;button.disabled=true;
  try{
    if(kind==='search'){query=values.q;filter=values.status;offset=0;await display();return;}
    if(kind==='block')await api('blocks',values);
    if(kind==='booking')await api('bookings',{...values,exclusive_slot:Number(f.elements.exclusive_slot.checked),ref:f.dataset.ref,revision:Number(f.dataset.revision),status:button.value});
    if(kind==='edit'){
      for(const el of f.elements){if(el.type==='checkbox')values[el.name]=Number(el.checked);if(el.type==='number')values[el.name]=el.valueAsNumber;if(el.type==='time'){const [h,m]=el.value.split(':').map(Number);values[el.name]=h*60+m;}}
      await api('content',{table:section,id:f.dataset.record||null,values});
    }
    await load('Changes saved.');
  }catch(err){alertMsg(err);}finally{button.disabled=false;}
};
async function upload(file,container){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error('Use a JPEG, PNG or WebP under 15 MB.');
  const bitmap=await createImageBitmap(file);const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));if(!blob)throw Error('Image conversion failed.');
  const preview=new Image();const objectURL=URL.createObjectURL(blob);preview.src=objectURL;preview.alt=file.name;preview.width=100;
  const progress=document.createElement('progress');progress.max=100;progress.setAttribute('aria-label','Upload progress for '+file.name);container.append(preview,progress);
  try{await new Promise((resolve,reject)=>{const xhr=new XMLHttpRequest();xhr.open('POST','/owner/api/upload');xhr.setRequestHeader('Content-Type','image/jpeg');xhr.upload.onprogress=e=>{if(e.lengthComputable)progress.value=100*e.loaded/e.total;};xhr.onerror=()=>reject(Error('Upload interrupted. Retry this photograph.'));xhr.onload=()=>xhr.status===201?resolve():reject(Error('Upload failed. Check the file and your session.'));xhr.send(blob);});}finally{URL.revokeObjectURL(objectURL);}
}
area.onchange=async e=>{if(e.target.id!=='files')return;const files=[...e.target.files];let count=0;const failures=[];e.target.disabled=true;for(const file of files){try{await upload(file,$('#queue'));count++;}catch(err){failures.push(file.name+' — '+err.message);}}try{await load(count+' draft photo(s) uploaded. Review descriptions and rights before publishing. '+failures.join(' '));}catch(err){alertMsg(err);}};
load().catch(alertMsg);
