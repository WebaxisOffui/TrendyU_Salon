const dialog=document.querySelector('#lightbox'),large=document.querySelector('#large-photo'),caption=document.querySelector('#caption');
let current=0,trigger,down;
const visible=()=>[...document.querySelectorAll('figure[data-category]:not([hidden]) button')];
function show(index){
  const list=visible();if(!list.length)return;current=(index+list.length)%list.length;
  const btn=list[current],img=btn.querySelector('img');large.src=img.src;large.alt=img.alt;
  caption.textContent=img.alt+' · '+(current+1)+' / '+list.length;
}
for(const el of document.querySelectorAll('[data-filter]'))el.onclick=()=>{
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
  document.querySelectorAll('[data-category]').forEach(f=>f.hidden=el.dataset.filter!=='All'&&f.dataset.category!==el.dataset.filter);
};
for(const el of document.querySelectorAll('[data-photo]'))el.onclick=()=>{trigger=el;show(visible().indexOf(el));dialog.showModal();document.querySelector('#close').focus();};
document.querySelector('#close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>trigger?.focus());
document.querySelector('#prev').onclick=()=>show(current-1);
document.querySelector('#next').onclick=()=>show(current+1);
dialog.onkeydown=event=>{if(event.key==='ArrowLeft')show(current-1);if(event.key==='ArrowRight')show(current+1);};
large.ontouchstart=event=>down=event.touches[0].clientX;
large.ontouchend=event=>{const dx=event.changedTouches[0].clientX-down;if(Math.abs(dx)>50)show(current+(dx<0?1:-1));};
