// D9-A4 synthetic worksheet: existing common compose remains the only publish path.
import {buildSynthesisWorksheet,prepareSynthesisDraft,suggestSynthesisTasks} from '../analysis/shared-synthesis-review.mjs';
export function attachSynthesisWorksheet({get,onChange,onApply}){
 const root=get('skSynthesis'),sources=get('skSynthesisSources'),status=get('skSynStatus');
 const fields=['skSynCommon','skSynDifferences','skSynIssues','skSynHypothesis','skSynPlan'];
 let worksheet=null,dirty=false;
 const text=(parent,tag,value)=>{const el=parent.ownerDocument.createElement(tag);el.textContent=value;parent.append(el);return el;};
 function reset(){worksheet=null;dirty=false;root.hidden=true;sources.replaceChildren();get('skSynthesisSummary').textContent='';status.textContent='';for(const id of fields)get(id).value='';}
 function open(records,ids){
  reset();worksheet=buildSynthesisWorksheet(records,ids);root.hidden=false;
  get('skSynthesisSummary').textContent='선택 자료 '+worksheet.selectedCount+'건 · 고유 원본 '+worksheet.distinctRootCount+'건 · 독립 증거 미확인';
  for(const s of worksheet.sources){
   const item=text(sources,'article','');item.className='claim';
   text(item,'h4',s.title||'제목 미지정');text(item,'p',s.body);
   const groups=s.rootIds.map(id=>worksheet.rootGroups.findIndex(g=>g.rootId===id)+1);
   text(item,'p','원본 그룹 '+groups.join(', ')+' · 미검증');
  }
  const tasks=text(sources,'div','');tasks.dataset.synthesisTasks='true';refreshTasks();

 }
 function refreshTasks(){
  const target=sources.querySelector('[data-synthesis-tasks]');if(!worksheet||!target)return;
  target.replaceChildren();text(target,'p','검토 과제 제안 · 입력과 원본 관계 기준 · 자동 판단 아님');
  const tasks=suggestSynthesisTasks(worksheet,{differences:get('skSynDifferences').value,openIssues:get('skSynIssues').value,hypothesis:get('skSynHypothesis').value});
  for(const task of tasks)text(target,'p','후속 연구: '+task);
 }
 for(const id of fields)get(id).addEventListener('input',()=>{dirty=true;refreshTasks();onChange();status.textContent='변경된 작업 초안을 본문에 반영해 주세요.';});
 get('skSynApply').onclick=()=>{
  try{
   if(!worksheet)throw Error('선택 원본을 먼저 확인해 주세요');
   const [commonPoints,differences,openIssues,hypothesis,verificationPlan]=fields.map(id=>get(id).value);
   const draft=prepareSynthesisDraft(worksheet,{requestId:crypto.randomUUID(),commonPoints,differences,openIssues,hypothesis,verificationPlan,consent:true});
   // Internal draft staging only; actual consent is still required by common compose.
   onApply(draft);dirty=false;status.textContent='본문에 반영했습니다. 실제 등록 전 기존 미리보기·공개 동의가 필요합니다.';
  }catch(e){status.textContent=e.message;}
 };
 get('skSynClose').onclick=()=>{reset();onChange();};
 function assertReady(){if(dirty)throw Error('변경된 종합 연구 초안을 본문에 반영하거나 작업 초안을 닫아 주세요.');}
 return {open,reset,assertReady};
}
