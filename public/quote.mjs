import {quotation} from './quotation.mjs';
const {packages,extras,whatsapp}=JSON.parse(document.querySelector('#quote-data').textContent);
const root=document.querySelector('#quote'), estimate=document.querySelector('#estimate'),send=document.querySelector('#send-quote');
const money=n=>'LKR '+n.toLocaleString('en-US');
function update(){
  try {
    const result=quotation(packages,extras,{packageId:root.querySelector('[name=package]:checked').value,bridesmaid:document.querySelector('#bridesmaid').valueAsNumber,flower_girl:document.querySelector('#flower_girl').valueAsNumber,extras:[...root.querySelectorAll('[name=extra]:checked')].map(el=>el.value)});
    const lines=result.lines.map(l=>l.name+' × '+l.quantity+' @ '+money(l.unitPrice)+' = '+money(l.quantity*l.unitPrice));
    estimate.replaceChildren(...lines.map(text=>{let p=document.createElement('p');p.textContent=text;return p;}));
    const total=document.createElement('strong');total.className='service-price';total.textContent=money(result.total);estimate.append(total);
    send.href='https://wa.me/'+whatsapp.replace(/\D/g,'')+'?text='+encodeURIComponent(['Hello Trendy U, please review my estimated bridal quotation.',...lines,'Estimated total '+money(result.total),'Subject to final salon confirmation.'].join('\n'));send.hidden=false;
  }catch(error){estimate.textContent=error.message;send.hidden=true;send.removeAttribute('href');}
}
root.addEventListener('input',update);
root.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.id==='reset'){root.querySelector('[name=package]').checked=true;root.querySelectorAll('input[type=number]').forEach(el=>el.value=0);root.querySelectorAll('input[type=checkbox]').forEach(el=>el.checked=false);}
  if(button.dataset.step){let input=document.getElementById(button.dataset.target);input.value=Math.max(0,Math.min(999,(input.valueAsNumber||0)+Number(button.dataset.step)));}
  update();
});
update();
