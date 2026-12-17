// D9-A4 synthetic worksheet: existing common compose remains the only publish path.
import {reviewSelectedSourceIdentities,formatSelectedSourceIdentitySummary} from '../analysis/shared-source-identity-review.mjs';
import {buildSynthesisWorksheet,prepareSynthesisDraft,suggestSynthesisTasks,summarizeSynthesisStances,SYNTHESIS_STANCES} from '../analysis/shared-synthesis-review.mjs';
export function attachSynthesisWorksheet({get,onChange,onApply,getEvidenceByEntry}){
 const root=get('skSynthesis'),sources=get('skSynthesisSources'),status=get('skSynStatus');
 const fields=['skSynCommon','skSynDifferences','skSynIssues','skSynHypothesis','skSynPlan'];
 let worksheet=null,dirty=false,recordSnapshot=null,selectedIds=[],appliedBody=null,revisionOf=null,sourceReview=null,sourceReviewError=null;const controls=new Map();
 const text=(parent,tag,value)=>{const el=parent.ownerDocument.createElement(tag);el.textContent=value;parent.append(el);return el;};
 function reset(){worksheet=null;dirty=false;recordSnapshot=null;selectedIds=[];appliedBody=null;revisionOf=null;sourceReview=null;sourceReviewError=null;controls.clear();root.hidden=true;sources.replaceChildren();get('skSynthesisSummary').textContent='';status.textContent='';for(const id of fields)get(id).value='';}
 function open(records,ids,{revisionOf:prior=null}={}){
  reset();recordSnapshot=records;selectedIds=[...ids];revisionOf=prior;worksheet=buildSynthesisWorksheet(recordSnapshot,selectedIds,{revisionOf});root.hidden=false;
  get('skSynthesisSummary').textContent='선택 자료 '+worksheet.selectedCount+'건 · 고유 원본 '+worksheet.distinctRootCount+'건 · 독립 증거 미확인';
  for(const s of worksheet.sources){
   const item=text(sources,'article','');item.className='claim';
   text(item,'h4',(s.id===revisionOf?'이전 연구기록 · ':'')+(s.title||'제목 미지정'));text(item,'p',s.body);
   const groups=s.rootIds.map(id=>worksheet.rootGroups.findIndex(g=>g.rootId===id)+1);
   text(item,'p','원본 그룹 '+groups.join(', ')+' · 미검증');
   const stanceLabel=text(item,'label','검토 의견');stanceLabel.htmlFor='skSynStance-'+s.id;
   const stance=text(item,'select','');stance.id=stanceLabel.htmlFor;stance.dataset.synthesisStance=s.id;
   for(const [value,label] of Object.entries(SYNTHESIS_STANCES)){const option=text(stance,'option',label);option.value=value;}stance.value='unclassified';
   const noteLabel=text(item,'label','의견 근거·반증 메모 (선택)');noteLabel.htmlFor='skSynNote-'+s.id;
   const note=text(item,'textarea','');note.id=noteLabel.htmlFor;note.dataset.synthesisNote=s.id;note.rows=2;note.maxLength=2000;controls.set(s.id,{stance,note});
   stance.addEventListener('change',annotationChanged);note.addEventListener('input',annotationChanged);
  }
  if(getEvidenceByEntry){
   const section=text(sources,'details','');section.id='skSynSourceReview';text(section,'summary','선택 원본의 출처 중복 확인');
   try{sourceReview=reviewSelectedSourceIdentities(recordSnapshot,selectedIds,getEvidenceByEntry(),{asOf:new Date().toISOString()});
    const counts=text(section,'p',formatSelectedSourceIdentitySummary(sourceReview,selectedIds));counts.id='skSynSourceCounts';
    text(section,'p','선택 원본과 상위 원본만 포함하며 다른 후속·형제 자료를 추가하지 않습니다. 같은 참조를 줄여 집계하더라도 모든 선택 원본과 반론은 유지합니다.');
    for(const [title,items] of [['반복 참조',sourceReview.duplicates],['충돌 보류',sourceReview.conflicts]]){const d=text(section,'details','');text(d,'summary',title+' '+items.length+'개');for(const x of items.slice(0,20)){const names=x.entryIds.map(id=>{const r=recordSnapshot.find(y=>y.id===id);return r?.title||id;});text(d,'p',x.kind+' · '+x.identity+' · 연결 원본 '+names.join(' / '));}if(items.length>20)text(d,'p','처음 20개 표시 · 집계 전체 포함');}
   }catch(e){text(section,'p','출처 대조 보류: '+e.message);sourceReview=null;sourceReviewError=e.message;}
  }
  const summary=text(sources,'p','');summary.dataset.synthesisStances='true';summary.setAttribute('aria-live','polite');const tasks=text(sources,'div','');tasks.dataset.synthesisTasks='true';refreshTasks();if(revisionOf){dirty=true;status.textContent='이전 연구기록을 보존합니다. 차이점·반론에 재검토 이유를 작성해 주세요.';}

 }
 function annotationChanged(){
  dirty=true;onChange();
  try{worksheet=buildSynthesisWorksheet(recordSnapshot,selectedIds,{revisionOf,annotations:[...controls].map(([entryId,{stance,note}])=>({entryId,stance:stance.value,note:note.value}))});refreshTasks();status.textContent='변경된 작업 초안을 본문에 반영해 주세요.';}
  catch(e){status.textContent=e.message;}
 }
 function refreshTasks(){
  const target=sources.querySelector('[data-synthesis-tasks]');if(!worksheet||!target)return;
  const stanceSummary=summarizeSynthesisStances(worksheet),c=stanceSummary.counts,summary=sources.querySelector('[data-synthesis-stances]');
  summary.textContent='검토자 선언: 지지 '+c.support+' · 반대 '+c.challenge+' · 혼합 '+c.mixed+' · 미분류 '+c.unclassified+' · '+(stanceSummary.opposedDeclarations?'지지·반대 함께 검토 필요':stanceSummary.needsCounterReview?'반론·혼합 검토 필요':'상충 여부 미확인')+' · 미분류는 합의 또는 반론 없음이 아닙니다.';
  target.replaceChildren();text(target,'p','검토 과제 제안 · 입력과 원본 관계 기준 · 자동 판단 아님');
  const tasks=suggestSynthesisTasks(worksheet,{differences:get('skSynDifferences').value,openIssues:get('skSynIssues').value,hypothesis:get('skSynHypothesis').value});
  for(const task of tasks)text(target,'p','후속 연구: '+task);
 }
 for(const id of fields)get(id).addEventListener('input',()=>{dirty=true;refreshTasks();onChange();status.textContent='변경된 작업 초안을 본문에 반영해 주세요.';});
 get('skSynApply').onclick=()=>{
  try{
   if(!worksheet)throw Error('선택 원본을 먼저 확인해 주세요');if(sourceReviewError!==null)throw Error('출처 대조 오류 · 선택 원본을 다시 확인하세요: '+sourceReviewError);
   const [commonPoints,differences,openIssues,hypothesis,verificationPlan]=fields.map(id=>get(id).value);
   worksheet=buildSynthesisWorksheet(recordSnapshot,selectedIds,{revisionOf,annotations:[...controls].map(([entryId,{stance,note}])=>({entryId,stance:stance.value,note:note.value}))});
   const draft=prepareSynthesisDraft(worksheet,{requestId:crypto.randomUUID(),commonPoints,differences,openIssues,hypothesis,verificationPlan,sourceIdentityReview:sourceReview,consent:true});
   // Internal draft staging only; actual consent is still required by common compose.
   onApply(draft);appliedBody=draft.body;dirty=false;status.textContent='본문에 반영했습니다. 실제 등록 전 기존 미리보기·공개 동의가 필요합니다.';
  }catch(e){status.textContent=e.message;}
 };
 get('skSynClose').onclick=()=>{reset();onChange();};
 function assertReady(){if(dirty||(appliedBody!==null&&get('skBody').value!==appliedBody))throw Error('변경된 종합 연구 초안을 본문에 반영하거나 작업 초안을 닫아 주세요.');}
 return {open,reset,assertReady};
}

