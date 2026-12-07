const $=s=>document.querySelector(s),services=JSON.parse($('#booking-data').textContent);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const state={service:services.find(s=>s.slug===new URLSearchParams(location.search).get('service'))?.id,date:'',time:'',customer:'',phone:'',notes:'',key:crypto.randomUUID()};
let step=0,month=today().slice(0,7),days=[],busy=false,widget=null,challengeScript,renderNumber=0;
const form=$('#booking'),stage=$('#book-stage'),error=$('#booking-error'),forward=$('#forward'),back=$('#back'),challenge=$('#challenge');
const labels=['Select a service','Choose your day and time','Your details','Review your request'];
function button(label,kind,value,checked=false,disabled=false){return '<button type="button" data-kind="'+kind+'" data-value="'+esc(value)+'" aria-pressed="'+checked+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';}
function showError(msg){error.textContent=msg;}
function resetWidget(){if(widget!==null&&window.turnstile){window.turnstile.remove(widget);widget=null;}}
function prepareChallenge(){
  if(!challenge.dataset.key)return;
  if(!challengeScript){challengeScript=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.onload=resolve;script.onerror=()=>{script.remove();challengeScript=null;reject(Error('Security check could not load. Try again.'));};document.head.append(script);});}
  return challengeScript.then(()=>{if(step===3&&widget===null)widget=window.turnstile.render(challenge,{sitekey:challenge.dataset.key,action:'booking'});});
}
async function draw(){
  const turn=++renderNumber;resetWidget();showError('');back.hidden=step===0;forward.disabled=false;forward.textContent=step===3?'Send request':'Continue';challenge.hidden=step!==3;
  stage.innerHTML='<p class="progress-text">Step '+(step+1)+' of 4</p><h2 tabindex="-1">'+labels[step]+'</h2><div id="controls"></div><p id="selection" aria-live="polite"></p>';
  summary();const c=$('#controls');stage.querySelector('h2').focus({preventScroll:true});
  if(step===0){c.className='options';c.innerHTML=services.map(s=>button(s.name+' · '+(s.from_price?'From ':'')+'LKR '+s.price.toLocaleString('en-US'),'service',s.id,state.service===s.id)).join('')||'<p>No services are available. Please contact the salon.</p>';forward.disabled=!state.service;}
  if(step===1){
    c.innerHTML='<p role="status">Checking preferred times…</p>';forward.disabled=true;
    try{
      const start=month+'-01'>today()?month+'-01':today(),end=new Date(Date.parse(month+'-01T00:00:00Z'));end.setUTCMonth(end.getUTCMonth()+1);const length=Math.round((end-Date.parse(start+'T00:00:00Z'))/86400000);
      const res=await fetch('/api/availability?start='+start+'&days='+length);if(!res.ok)throw Error('Availability could not be loaded.');const list=await res.json();if(turn!==renderNumber)return;days=list;
      const offset=new Date(month+'-01T00:00:00Z').getUTCDay(),daysInMonth=new Date(end-1).getUTCDate();
      c.innerHTML='<div class="calendar-pair"><div><div class="month">'+button('←','month',-1,false,month<=today().slice(0,7))+'<strong>'+new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z'))+'</strong>'+button('→','month',1,false,month>=new Date(Date.now()+365*864e5).toISOString().slice(0,7))+'</div><div class="calendar">'+['Su','Mo','Tu','We','Th','Fr','Sa'].map(x=>'<span>'+x+'</span>').join('')+'<i></i>'.repeat(offset)+Array.from({length:daysInMonth},(_,i)=>{const date=month+'-'+String(i+1).padStart(2,'0'),d=list.find(v=>v.date===date),status=d?.state||'past';return '<button type="button" class="day '+status+'" aria-label="'+date+' '+status+'" data-kind="date" data-value="'+date+'" aria-pressed="'+(state.date===date)+'" '+(status==='available'?'':'disabled')+'>'+String(i+1)+(status==='full'?'<small>Full</small>':status==='unavailable'?'<small>Closed</small>':'')+'</button>';}).join('')+'</div><p class="hint">Choose an available date. All times are in Sri Lanka.</p></div><section class="time-panel"><h3>Available times</h3><div id="times"></div></section></div>';
      if(!list.some(d=>d.date===state.date&&d.slots.length)){state.date='';state.time='';}
      renderTimes();summary();
    }catch(e){if(turn!==renderNumber)return;c.innerHTML=button('Retry availability','retry','');showError(e.message);}
  }
  if(step===2)c.innerHTML='<label>Your name<input name="customer" autocomplete="name" maxlength="100" required value="'+esc(state.customer)+'"></label><label>Telephone<input name="phone" type="tel" autocomplete="tel" maxlength="35" required value="'+esc(state.phone)+'"></label><label>Appointment notes (optional)<textarea name="notes" maxlength="600">'+esc(state.notes)+'</textarea></label>';
  if(step===3){const s=services.find(s=>s.id===state.service);c.innerHTML='<dl>'+Object.entries({'Service':s.name,'Price':(s.from_price?'From ':'')+'LKR '+s.price.toLocaleString('en-US'),'Preferred time':state.date+' · '+state.time+' (Sri Lanka)','Name':state.customer,'Telephone':state.phone,'Notes':state.notes||'—'}).map(([a,b])=>'<dt>'+a+'</dt><dd>'+esc(b)+'</dd>').join('')+'</dl><p>The salon will contact you after reviewing your request. <a class="under" href="/booking-terms" target="_blank" rel="noopener">Booking terms</a></p>';try{await prepareChallenge();}catch(e){showError(e.message);}}
}
function longDate(date){return new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));}
function renderTimes(){
  const slots=days.find(d=>d.date===state.date)?.slots||[];
  if(!slots.includes(state.time))state.time='';
  $('#times').innerHTML=state.date?'<p>'+longDate(state.date)+'</p><div class="slot-grid">'+slots.map(t=>button(t,'time',t,state.time===t)).join('')+'</div>':'<p>Pick a day to see its available times.</p>';
  forward.disabled=!state.time;
}
function summary(){
  const s=services.find(item=>item.id===state.service);
  $('#selection').textContent=[s?.name,state.date&&longDate(state.date),state.time&&state.time+' · Sri Lanka time'].filter(Boolean).join(' · ');
}
function mark(kind,value){state.key=crypto.randomUUID();if(kind==='service')state.service=Number(value);if(kind==='date'){state.date=value;state.time='';}if(kind==='time')state.time=value;stage.querySelectorAll('[data-kind="'+kind+'"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===value)));forward.disabled=false;if(kind==='date')renderTimes();summary();}
stage.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const {kind,value}=b.dataset;if(kind==='month'){let d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+Number(value));month=d.toISOString().slice(0,7);draw();}else if(kind==='retry'){draw();}else mark(kind,value);});
form.addEventListener('input',e=>{if(step===2&&e.target.name){state[e.target.name]=e.target.value;state.key=crypto.randomUUID();}});
back.onclick=()=>{if(!busy&&step){step--;draw();}};
form.onsubmit=async e=>{
  e.preventDefault();if(busy||forward.disabled)return;showError('');
  if(step===2&&!/^(07\d{8}|(?:\+|00)94[7]\d{8}|(?:\+|00)(?!94)[1-9]\d{7,14})$/.test(state.phone.replace(/[\s().-]/g,''))){showError('Check your mobile number and include a country code for international numbers.');form.elements.phone.focus();return;}
  if(step<3){step++;await draw();return;}
  busy=true;forward.disabled=true;back.disabled=true;
  try{
    await prepareChallenge();const token=widget===null?'':window.turnstile.getResponse(widget);
    const r=await fetch('/api/bookings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...state,token})});const v=await r.json();if(!r.ok){if(r.status===409){step=1;state.time='';await draw();}throw Error(v.error||'Unable to submit your request.');}
    const message=['Hello Trendy U, please confirm my appointment request.', 'Reference: '+v.reference,'Service: '+v.service,'Date: '+longDate(state.date),'Time: '+state.time+' (Sri Lanka)','Price: '+(v.from_price?'From ':'')+'LKR '+v.price.toLocaleString('en-US'),'Name: '+state.customer,'Phone: '+state.phone,state.notes&&'Notes: '+state.notes].filter(Boolean).join('\n');
    const handoff='https://wa.me/'+form.dataset.whatsapp.replace(/\D/g,'')+'?text='+encodeURIComponent(message);
    resetWidget();form.innerHTML='<h2 tabindex="-1">Request received</h2><p>Booking reference <strong>'+esc(v.reference)+'</strong></p><p>'+esc(v.service)+' · '+esc(v.requested)+' (Sri Lanka)</p><p>Status: '+esc(v.status)+'. The salon will contact you about your appointment.</p><a class="action" href="'+esc(handoff)+'">Send summary on WhatsApp ↗</a><p>Tap Send in WhatsApp to share these details with the salon.</p>';form.querySelector('h2').focus();
  }catch(e){showError(e instanceof TypeError?'Connection lost. Retry this request when you are online.':e.message);if(widget!==null)window.turnstile.reset(widget);}
  finally{busy=false;forward.disabled=step===1&&!state.time;back.disabled=false;}
};
draw();
