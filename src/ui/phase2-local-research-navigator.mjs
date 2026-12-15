// Coordinates only the five local research panels. Existing per-panel reset owns data and epoch.
const $=id=>document.getElementById(id);
const names=[['creditIssuerStudy','ciClear'],['aiEconomyStudy','aeClear'],['aiInflationStudy','apClear'],['aiLaborStudy','alClear'],['policyScenarioStudy','psClear']];
const panels=names.map(([id,clearId])=>({id,details:$(id)?.querySelector(':scope > details'),clear:$(clearId)}));
const select=$('lrnChoose'),status=$('lrnStatus'),tab=$('evtPanel3');
if(!select||!status||!tab||panels.some(p=>!p.details||!p.clear))throw Error('local research navigator DOM');
const clear=p=>p.clear.click();
function close(p){clear(p);if(p.details.open)p.details.open=false;}
function closeAll(){for(const p of panels)close(p);status.textContent='개인 연구 자료 미연결';}
function activate(p,{focus=false}={}){
 if(tab.hidden)return;
 for(const q of panels)if(q!==p)close(q);
 if(!p.details.open)p.details.open=true;select.value=p.id;
 status.textContent='선택 연구: '+select.selectedOptions[0].textContent;
 if(focus)p.details.querySelector(':scope > summary').focus();
}
$('lrnOpen').addEventListener('click',()=>{const p=panels.find(p=>p.id===select.value);if(p)activate(p,{focus:true});});
$('lrnClear').addEventListener('click',closeAll);
for(const p of panels){
 const summary=p.details.querySelector(':scope > summary');
 // Cancel native toggle so clearing is synchronous, including keyboard-generated clicks.
 summary.addEventListener('click',e=>{e.preventDefault();if(p.details.open){close(p);status.textContent='개인 연구 자료 미연결';}else activate(p);});
 // Also clear if collapsed programmatically, including a same-task close/reopen.
 new MutationObserver(records=>{
  if(records.some(r=>r.oldValue!==null)||!p.details.open)clear(p);
  if(p.details.open&&!tab.hidden&&select.value!==p.id)activate(p);
  else if(!p.details.open&&select.value===p.id&&!panels.some(q=>q.details.open))status.textContent='개인 연구 자료 미연결';
 }).observe(p.details,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
}
new MutationObserver(records=>{if(tab.hidden||records.some(r=>r.oldValue===null))closeAll();}).observe(tab,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
window.addEventListener('pagehide',closeAll);
