// Presentation only. The six chart nodes, their range controls and all tables stay mounted.
export function mountCaseChartGroups(detail,media){
 const choices=[...detail.querySelectorAll('[data-case-chart-choice]')];
 const groups=[...detail.querySelectorAll('[data-case-chart-group]')];
 let selected=choices.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.caseChartChoice;
 function select(key){
  const choice=choices.find(b=>b.dataset.caseChartChoice===key);
  if(!choice)return;
  selected=key;
  for(const b of choices)b.setAttribute('aria-pressed',String(b===choice));
  for(const g of groups)g.toggleAttribute('data-case-chart-selected',g.dataset.caseChartGroup===key);
  return choice;
 }
 function syncFocus(){
  const active=detail.ownerDocument.activeElement;
  if(media.matches){
   if(groups.some(g=>g.dataset.caseChartGroup!==selected&&g.contains(active)))choices.find(b=>b.dataset.caseChartChoice===selected)?.focus();
  }else if(choices.includes(active)){
   // The buttons are hidden at desktop widths; move focus to the visible detail heading.
   const title=detail.querySelector('#caseTitle');title?.setAttribute('tabindex','-1');title?.focus();
  }
 }
 for(const b of choices)b.addEventListener('click',()=>{select(b.dataset.caseChartChoice);syncFocus();});
 media.addEventListener('change',syncFocus);
 select(selected);
 return {get selected(){return selected;}};
}
if(typeof document!=='undefined'){
 const detail=document.getElementById('caseDetail');
 if(detail)mountCaseChartGroups(detail,window.matchMedia('(max-width:650px)'));
}
