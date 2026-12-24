import {researchIndexLabel,researchModelLabel} from './phase2-research-display.mjs';
// Local synthetic review only; no network or persistent storage.
import {createHypothesisReviewHistory,compareHypothesisRuns,REVIEW_ARCHIVE_LIMIT} from '../analysis/shared-hypothesis-history-review.mjs';
export function attachHypothesisReview({get}){
 const history=createHypothesisReviewHistory(),root=get('skHypothesisReview'),status=get('skHvStatus'),files=get('skHvFiles'),plans=get('skHvPlans');
 let entry=null,generation=0,busy=false,available=[];
 const text=(parent,tag,value)=>{const el=parent.ownerDocument.createElement(tag);el.textContent=value;parent.append(el);return el;};
 const clearFields=()=>{for(const id of ['skHvText','skHvModel','skHvVersion','skHvFrom','skHvTo','skHvFiles'])get(id).value='';get('skHvConsent').checked=false;get('skHvMin').value='20';get('skHvRate').value='70';get('skHvTicker').value='NDX';get('skHvMetric').value='direction';get('skHvError').value='';get('skHvError').disabled=true;status.textContent='';};
 const fields=['Text','Ticker','Model','Version','From','To','Min','Rate','Metric','Error'];
 function draft(){
  return {hypothesis:get('skHvText').value.trim(),ticker:get('skHvTicker').value,modelId:get('skHvModel').value,
   modelVersion:get('skHvVersion').value,from:get('skHvFrom').value,to:get('skHvTo').value,
   minCases:Number(get('skHvMin').value),requiredRate:Number(get('skHvRate').value)/100};
 }
 const selectedPlan=()=>available.find(x=>x.plan.planId===plans.value);
 function describeSelection(){
  const current=selectedPlan(),out=get('skHvSelected');
  out.replaceChildren();get('skHvCopy').disabled=!current;
  if(!current)return;
  const {plan:p,runs}=current,metric=p.criterion.metric;
  const raw=get('skHvError').value;
  const matches=Object.entries(draft()).every(([k,v])=>v===p[k])&&metric===get('skHvMetric').value&&
   (metric==='direction'||(raw!==''&&Number(raw)===p.criterion.maxAbsErrorPctPoints));
  text(out,'p','평가 대상 · '+p.hypothesis+' · '+researchIndexLabel(p.ticker)+' · '+researchModelLabel(p.modelId)+' '+p.modelVersion);
  text(out,'p','목표일 범위 '+p.from+' ~ '+p.to+' · '+(metric==='direction'?'방향 적중':'절대오차 '+p.criterion.maxAbsErrorPctPoints+'%p 이하')+
   ' · 최소 '+p.minCases+'건 · 목표 '+Number((p.requiredRate*100).toFixed(8))+'% · 기존 평가 '+runs.length+'회 · 모델 반영 불가');
  if(!matches)text(out,'p','작성란과 평가 대상이 다릅니다. 작성한 조건을 평가하려면 새 계획으로 보존하세요.');
 }
 function changedDraft(){
  get('skHvError').disabled=get('skHvMetric').value==='direction';
  if(busy)invalidateRead();
  else status.textContent='작성란 변경 · 보존한 계획과 이력 유지';
  describeSelection();
 }
 for(const key of fields)get('skHv'+key).addEventListener('input',changedDraft);
 get('skHvMetric').onchange=()=>{get('skHvConsent').checked=false;changedDraft();};
 get('skHvCopy').onclick=()=>{
  const p=selectedPlan()?.plan;if(!p)return;
  const values=[p.hypothesis,p.ticker,p.modelId,p.modelVersion,p.from,p.to,p.minCases,Number((p.requiredRate*100).toFixed(8)),p.criterion.metric,p.criterion.maxAbsErrorPctPoints??''];
  fields.forEach((key,i)=>{get('skHv'+key).value=values[i];});
  files.value='';get('skHvConsent').checked=false;changedDraft();
 };
 function renderTiming(parent,cases,version){
  if(!cases.length)return;
  const pane=text(parent,'details','');pane.dataset.hypothesisTiming=String(version);
  const count=key=>cases.filter(x=>x.timing===key).length;
  text(pane,'summary','평가 v'+version+' 시점 대조 · 발행·기록 일치 '+count('at-issue')+'건 · 지연 기록 '+count('delayed')+'건 · 사후 모의 '+count('simulation')+'건');
  const when={'outcome-available':'목표 관측값 가용 시점 이후 또는 동시','after-cutoff':'입력 마감 후, 목표 관측값 가용 전','by-cutoff':'입력 마감 이전 또는 동시'};
  const timing={'at-issue':'발행·기록 일치',delayed:'지연 기록',simulation:'사후 모의'};
  const select=text(text(pane,'label','예측 목표일 '),'select','');
  select.style.cssText='max-width:100%;min-height:48px';
  for(const c of cases)select.add(new Option(c.targetDate,c.targetDate));
  const body=text(pane,'div','');
  select.onchange=()=>{
   const x=cases[select.selectedIndex];
   body.replaceChildren();
   text(body,'p','예측 기준일 '+x.baseDate+' → 목표일 '+x.targetDate+' · '+timing[x.timing]);
   text(body,'p','입력 마감 '+x.inputAvailableThrough+' · 발행 '+x.issuedAt+' · 기록 '+x.recordedAt);
   text(body,'p','목표 관측값 가용 '+x.targetAvailableAt+' · 계획 보존은 '+when[x.planTiming]);
   text(body,'p','입력된 시각을 대조한 결과입니다. 실제 최초 가용 시점과 사전 검증 여부는 미확인입니다.');
  };
  select.onchange();
 }
 function renderChanges(parent,before,after){
  const {counts:c,rows}=compareHypothesisRuns(before,after);
  const pane=text(parent,'details','');
  pane.dataset.hypothesisChanges=String(after.version);
  text(pane,'summary','평가 v'+before.version+' 대비 · 동일 '+c.same+'건 · 추가 '+c.added+'건 · 제외 '+c.removed+'건 · 버전 변경 '+c.revised+'건 · 사례 교체 '+c.replaced+'건');
  text(pane,'p','같은 목표일에 입력한 사례를 비교합니다. 표본이나 버전이 바뀐 경우 충족률 차이를 모델 개선으로 해석할 수 없습니다.');
  const names={added:'추가',removed:'제외',revised:'버전 변경',replaced:'사례 교체'};
  const show=x=>x?(x.mode==='declared-issued'?'발행 선언':'사후 모의')+' '+x.seriesId+' v'+x.version+' · '+(x.met?'충족':'미충족'):'없음';
  pane.style.overflowWrap='anywhere';
  pane.ontoggle=()=>{
   if(!pane.open||pane.childElementCount>2)return;
   for(const r of rows)text(pane,'p',r.date+' · '+names[r.kind]+' · '+show(r.previous)+' → '+show(r.current));
  };
 }
 const transfer=get('skHvTransferConsent'),restore=get('skHvRestore'),save=get('skHvExport'),message=get('skHvTransferStatus');
 let transferId=0,reading=false;
 function syncTransfer(){
  const off=!entry||!transfer.checked||reading||busy;
  restore.disabled=off||!!available.length;save.disabled=off||!available.length;
 }
 function resetTransfer(){
  transferId++;reading=false;transfer.checked=false;restore.value='';message.textContent='';syncTransfer();
 }
 transfer.onchange=()=>{
  transferId++;reading=false;restore.value='';message.textContent='';syncTransfer();
 };
 save.onclick=()=>{
  try{
   const raw=history.export(entry,{consent:transfer.checked,asOf:new Date().toISOString()});
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
   link.download='investlab-hypothesis-reviews.json';
   document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(link.href),1000);
   message.textContent='검증 이력 다운로드 요청 · 개인 파일 보관 여부를 확인하세요.';
  }catch(e){message.textContent=e.message;}
  finally{transfer.checked=false;syncTransfer();}
 };
 restore.onchange=async()=>{
  const token=++transferId,file=restore.files[0],target=entry;
  reading=true;syncTransfer();
  try{
   if(!target||!transfer.checked||!file||file.size>REVIEW_ARCHIVE_LIMIT)throw Error('선택한 연구와 8MB 이하 파일 확인 필요');
   const bytes=await file.arrayBuffer();
   if(token!==transferId||target!==entry||!transfer.checked)return;
   const archive=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   const r=history.restore(entry,archive,{asOf:new Date().toISOString(),consent:true});
   files.value='';get('skHvConsent').checked=false;status.textContent='';render();
   message.textContent='계획 '+r.restoredCount+'건 복원 · 평가 '+r.evaluationCount+'회 재계산 · 미검증 · 모델 반영 불가';
  }catch(e){if(token===transferId)message.textContent='복원 보류 · '+e.message;}
  finally{if(token===transferId){reading=false;transfer.checked=false;restore.value='';syncTransfer();}}
 };
 function render(selectedPlan){
  const rows=entry?history.list(entry.id):[],out=get('skHvHistory');available=rows;out.replaceChildren();plans.replaceChildren();
  for(const {plan,runs} of rows){
   plans.append(new Option(plan.recordedAt+' · '+researchIndexLabel(plan.ticker)+' · '+researchModelLabel(plan.modelId)+' '+plan.modelVersion,plan.planId));
   plans.lastElementChild.textContent+=' · '+(plan.criterion.metric==='direction'?'방향 적중':'절대오차 '+plan.criterion.maxAbsErrorPctPoints+'%p 이하');
   const a=text(out,'article','');a.className='claim';
   text(a,'h4',plan.hypothesis);text(a,'p','계획 보존 '+plan.recordedAt+' · 사후 연구 · '+researchIndexLabel(plan.ticker)+' · '+researchModelLabel(plan.modelId)+' '+plan.modelVersion);
   text(a,'p','목표일 범위 '+plan.from+' ~ '+plan.to+' · 최소 '+plan.minCases+'건 · 목표 '+(plan.requiredRate*100).toFixed(1)+'% · '+(plan.criterion.metric==='direction'?'방향 적중':'절대오차 '+plan.criterion.maxAbsErrorPctPoints+'%p 이하'));
   for(const run of runs){const r=run.result;const issued=r.cases.filter(c=>c.mode==='declared-issued'),sim=r.cases.filter(c=>c.mode==='historical-simulation');const label={'criterion-met':'기준 충족','criterion-not-met':'기준 미충족',insufficient:'검증자료 또는 기간 부족'}[r.descriptiveResult];
    text(a,'p','평가 v'+run.version+' · '+run.asOf+' · '+r.metCount+'/'+r.caseCount+'건 · '+(r.rate===null?'미산정':(r.rate*100).toFixed(1)+'%')+' · '+label+' · 전체 사례 확보 여부 미확인');
    text(a,'p','발행 선언 '+issued.filter(c=>c.criterionMet).length+'/'+issued.length+'건 · 사후 모의 '+sim.filter(c=>c.criterionMet).length+'/'+sim.length+'건 · 합산 결과는 입력 사례 기술통계');
    renderTiming(a,r.cases,run.version);
    if(run.version>1)renderChanges(a,runs[run.version-2],run);
    for(const c of r.cases)text(a,'p',c.targetDate+' · '+(c.mode==='declared-issued'?'발행 선언':'사후 모의')+' · '+(c.criterionMet?'충족':'미충족')+' · 오차 '+c.errorPctPoints.toFixed(2)+'%p');
   }
   text(a,'p','미검증 · 모델 반영 불가');
  }
  if(selectedPlan&&rows.some(x=>x.plan.planId===selectedPlan))plans.value=selectedPlan;
  get('skHvEvaluate').disabled=busy||!rows.length;describeSelection();syncTransfer();
 }
 function open(r){generation++;busy=false;entry=r?.entry_kind==='derived'?r:null;clearFields();resetTransfer();get('skHvTransfer').open=false;root.hidden=!entry;root.open=false;render();}
 function reset(){history.reset();open(null);}
 get('skHvRegister').onclick=()=>{
  try{
   if(!entry||busy)throw Error('파생 연구자료 선택 필요');
   const metric=get('skHvMetric').value,raw=get('skHvError').value;if(metric==='absolute-error'&&(!raw||!Number.isFinite(Number(raw))))throw Error('허용 절대오차 입력 필요');
   const asOf=new Date().toISOString(),plan={hypothesisId:entry.id,planId:crypto.randomUUID(),...draft(),recordedAt:asOf,studyMode:'retrospective',criterion:{metric,maxAbsErrorPctPoints:metric==='direction'?null:Number(raw)}};
   history.register(entry,plan,{asOf,consent:get('skHvConsent').checked});resetTransfer();render(plan.planId);files.value='';get('skHvConsent').checked=false;status.textContent='현재 탭에 검증계획 보존 · 영구 저장 없음';
  }catch(e){status.textContent=e.message;}
 };
 function invalidateRead(){
  if(!busy)return;
  generation++;busy=false;
  get('skHvConsent').checked=false;
  get('skHvEvaluate').disabled=!plans.options.length;
  status.textContent='평가 보류 · 자료, 검증계획 또는 동의가 변경됐습니다. 다시 확인하세요.';
 }
 files.addEventListener('change',()=>{if(busy)invalidateRead();else status.textContent='사례 파일 변경 · 새 평가 전';});
 plans.addEventListener('change',()=>{
  invalidateRead();files.value='';get('skHvConsent').checked=false;describeSelection();
  status.textContent='보존 계획 변경 · 사례 파일을 다시 선택하고 확인하세요.';
 });
 get('skHvConsent').addEventListener('change',invalidateRead);
 get('skHvEvaluate').onclick=async()=>{
  if(busy)return;
  const g=generation,planId=plans.value,selected=Array.from(files.files||[]);
  try{
   if(!entry||!planId||!get('skHvConsent').checked)throw Error('등록 계획과 합성 사례 확인 필요');
   if(!selected.length||selected.length>100||selected.some(f=>f.size>65536)||selected.reduce((n,f)=>n+f.size,0)>2097152)throw Error('사례 파일 수 또는 용량 한도 초과');
   busy=true;resetTransfer();get('skHvEvaluate').disabled=true;const packets=[];
   for(const f of selected){
    const bytes=await f.arrayBuffer();
    if(g!==generation)return;
    packets.push(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
   }
   if(g!==generation||!get('skHvConsent').checked||plans.value!==planId)throw Error('선택 또는 동의 변경 · 다시 평가');
   const snapshot=history.evaluate(planId,packets,{asOf:new Date().toISOString(),consent:true});
   render(planId);status.textContent='평가 v'+snapshot.version+' 현재 탭 보존 · 미검증 · 모델 반영 불가';
  }catch(e){if(g===generation)status.textContent=e.message;}
  finally{if(g===generation){busy=false;files.value='';get('skHvConsent').checked=false;get('skHvEvaluate').disabled=!plans.options.length;}}
 };
 return {open,reset};
}
