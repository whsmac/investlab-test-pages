// Navigation only. The original selector remains available on small screens.
const header=document.querySelector('main>header');
const view=document.querySelector('#view');
const current=view?.value??'08';
const names=['시장 예측','유사패턴','전략','이벤트·위험','성과 검증','자료 공유','뉴스·전망'];
const nav=document.createElement('nav');
nav.className='screen-links';
nav.setAttribute('aria-label','2.5 화면 이동');
const picker=document.createElement('select');
picker.className='forecast-picker';
picker.setAttribute('aria-label','화면 선택');
for(const [i,name] of names.entries()){
 const id=String(i+8).padStart(2,'0');
 const a=document.createElement('a');
 a.href=id==='08'?'market-forecast.html':'phase25.html#'+id;
 a.textContent=id+' '+name;
 if(current===id)a.setAttribute('aria-current','page');
 nav.append(a);
 picker.add(new Option(a.textContent,a.getAttribute('href')));
}
header.children[1].after(nav);
if(!view){
 picker.onchange=()=>location.assign(picker.value);
 nav.after(picker);
}
