const $=id=>document.getElementById(id);
export function activateEventTab(i,{focus=false}={}){
 if(![1,2,3,4].includes(i))return;
 for(let n=1;n<=4;n++){const b=$('evtTab'+n),p=$('evtPanel'+n);if(!b||!p)return;b.setAttribute('aria-selected',String(n===i));b.tabIndex=n===i?0:-1;p.hidden=n!==i;}
 if(focus)$('evtTab'+i).focus();
}
export function setEventDetailSelected(selected){const empty=$('evtDetailEmpty');if(empty)empty.hidden=selected;}
for(let i=1;i<=4;i++){const b=$('evtTab'+i);b?.addEventListener('click',()=>activateEventTab(i));b?.addEventListener('keydown',e=>{let n=null;if(e.key==='ArrowRight')n=i%4+1;if(e.key==='ArrowLeft')n=(i+2)%4+1;if(e.key==='Home')n=1;if(e.key==='End')n=4;if(n!==null){e.preventDefault();activateEventTab(n,{focus:true});}});}
for(const b of document.querySelectorAll('[data-event-tab]'))b.addEventListener('click',()=>activateEventTab(Number(b.dataset.eventTab),{focus:true}));
