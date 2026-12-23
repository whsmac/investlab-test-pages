import {researchIndexLabel,researchModelLabel} from './phase2-research-display.mjs';
// Local synthetic review only; no network or persistent storage.
import {createHypothesisReviewHistory} from '../analysis/shared-hypothesis-history-review.mjs';
export function attachHypothesisReview({get}){
 const history=createHypothesisReviewHistory(),root=get('skHypothesisReview'),status=get('skHvStatus'),files=get('skHvFiles'),plans=get('skHvPlans');
 let entry=null,generation=0,busy=false;
 const text=(parent,tag,value)=>{const el=parent.ownerDocument.createElement(tag);el.textContent=value;parent.append(el);return el;};
 const clearFields=()=>{for(const id of ['skHvText','skHvModel','skHvVersion','skHvFrom','skHvTo','skHvFiles'])get(id).value='';get('skHvConsent').checked=false;get('skHvMin').value='20';get('skHvRate').value='70';get('skHvTicker').value='NDX';get('skHvMetric').value='direction';get('skHvError').value='';get('skHvError').disabled=true;status.textContent='';};
 get('skHvMetric').onchange=()=>{get('skHvError').disabled=get('skHvMetric').value==='direction';get('skHvConsent').checked=false;};
 function render(selectedPlan){
  const rows=entry?history.list(entry.id):[],out=get('skHvHistory');out.replaceChildren();plans.replaceChildren();
  for(const {plan,runs} of rows){
   plans.append(new Option(plan.recordedAt+' · '+researchIndexLabel(plan.ticker)+' · '+researchModelLabel(plan.modelId)+' '+plan.modelVersion,plan.planId));
   const a=text(out,'article','');a.className='claim';
   text(a,'h4',plan.hypothesis);text(a,'p','계획 보존 '+plan.recordedAt+' · 사후 연구 · '+researchIndexLabel(plan.ticker)+' · '+researchModelLabel(plan.modelId)+' '+plan.modelVersion);
   text(a,'p',plan.from+' ~ '+plan.to+' · 최소 '+plan.minCases+'건 · 목표 '+(plan.requiredRate*100).toFixed(1)+'% · '+(plan.criterion.metric==='direction'?'방향 적중':'절대오차 '+plan.criterion.maxAbsErrorPctPoints+'%p 이하'));
   for(const run of runs){const r=run.result;const issued=r.cases.filter(c=>c.mode==='declared-issued'),sim=r.cases.filter(c=>c.mode==='historical-simulation');const label={'criterion-met':'기준 충족','criterion-not-met':'기준 미충족',insufficient:'검증자료 또는 기간 부족'}[r.descriptiveResult];
    text(a,'p','평가 v'+run.version+' · '+run.asOf+' · '+r.metCount+'/'+r.caseCount+'건 · '+(r.rate===null?'미산정':(r.rate*100).toFixed(1)+'%')+' · '+label+' · 전체 사례 확보 여부 미확인');
    text(a,'p','발행 선언 '+issued.filter(c=>c.criterionMet).length+'/'+issued.length+'건 · 사후 모의 '+sim.filter(c=>c.criterionMet).length+'/'+sim.length+'건 · 합산 결과는 입력 사례 기술통계');
    for(const c of r.cases)text(a,'p',c.targetDate+' · '+(c.mode==='declared-issued'?'발행 선언':'사후 모의')+' · '+(c.criterionMet?'충족':'미충족')+' · 오차 '+c.errorPctPoints.toFixed(2)+'%p');
   }
   text(a,'p','미검증 · 모델 반영 불가');
  }
  if(selectedPlan&&rows.some(x=>x.plan.planId===selectedPlan))plans.value=selectedPlan;
  get('skHvEvaluate').disabled=busy||!rows.length;
 }
 function open(r){generation++;busy=false;entry=r?.entry_kind==='derived'?r:null;clearFields();root.hidden=!entry;root.open=false;render();}
 function reset(){history.reset();open(null);}
 get('skHvRegister').onclick=()=>{
  try{
   if(!entry||busy)throw Error('파생 연구자료 선택 필요');
   const metric=get('skHvMetric').value,raw=get('skHvError').value;if(metric==='absolute-error'&&(!raw||!Number.isFinite(Number(raw))))throw Error('허용 절대오차 입력 필요');
   const asOf=new Date().toISOString(),plan={hypothesisId:entry.id,planId:crypto.randomUUID(),hypothesis:get('skHvText').value,recordedAt:asOf,ticker:get('skHvTicker').value,modelId:get('skHvModel').value,modelVersion:get('skHvVersion').value,from:get('skHvFrom').value,to:get('skHvTo').value,studyMode:'retrospective',criterion:{metric,maxAbsErrorPctPoints:metric==='direction'?null:Number(raw)},minCases:Number(get('skHvMin').value),requiredRate:Number(get('skHvRate').value)/100};
   history.register(entry,plan,{asOf,consent:get('skHvConsent').checked});render(plan.planId);get('skHvConsent').checked=false;status.textContent='현재 탭에 검증계획 보존 · 영구 저장 없음';
  }catch(e){status.textContent=e.message;}
 };
 function invalidateRead(){
  if(!busy)return;
  generation++;busy=false;
  get('skHvConsent').checked=false;
  get('skHvEvaluate').disabled=!plans.options.length;
  status.textContent='평가 보류 · 자료, 검증계획 또는 동의가 변경됐습니다. 다시 확인하세요.';
 }
 files.addEventListener('change',invalidateRead);
 plans.addEventListener('change',invalidateRead);
 get('skHvConsent').addEventListener('change',invalidateRead);
 get('skHvEvaluate').onclick=async()=>{
  if(busy)return;
  const g=generation,planId=plans.value,selected=Array.from(files.files||[]);
  try{
   if(!entry||!planId||!get('skHvConsent').checked)throw Error('등록 계획과 합성 사례 확인 필요');
   if(!selected.length||selected.length>100||selected.some(f=>f.size>65536)||selected.reduce((n,f)=>n+f.size,0)>2097152)throw Error('사례 파일 수 또는 용량 한도 초과');
   busy=true;get('skHvEvaluate').disabled=true;const packets=[];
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
