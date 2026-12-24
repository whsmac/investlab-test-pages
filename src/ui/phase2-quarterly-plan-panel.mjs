import {mountTrackerClosurePanel} from './phase2-tracker-closure-panel.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {mountPlanComparison} from './phase2-plan-comparison-panel.mjs';
import {mountPlanCycle,mountPeriodEvidence} from './phase2-plan-cycle.mjs';
import {mountPrivateBrief} from './phase2-private-brief-review.mjs';
import {mountQuarterAlternatives,mountQuarterOutcome} from './phase2-quarter-alternatives.mjs';
import {LINKED_PLAN_FORMAT,PLAN_VIEWS,linkedStepReview,PLAN_FORMAT,REVIEW_FORMAT,CONDITION_IDS,validateQuarterPlan,reviewQuarterPlan,publicDiscussionTopics,regimeResearchQuestions} from '../analysis/phase2-quarterly-plan.mjs';
import {STRATEGY_IDS} from '../analysis/phase2-allocation-strategies.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={hold:'장기보유','fixed-cash':'일정 현금','risk-cash':'위험 상태 연동','dip-staged':'분할매수',periodic:'리밸런싱',earnings:'기업 실적',liquidity:'유동성',credit:'신용위험',unknown:'미확인',tightening:'긴축 지속 가설',easing:'완화·회복 가설',mixed:'혼합·기타 가설',met:'충족','not-met':'미충족'};
mountTrackerClosurePanel($('quarterlyPlan'));
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:6}):'미확인';
let current=null,epoch=0;
function clear(){++epoch;current=null;$('qpOutput').replaceChildren();$('qpReviewOutput').replaceChildren();$('qpFile').value='';$('qpReviewFile').value='';$('qpExport').disabled=true;$('qpReviewFile').disabled=true;$('qpStatus').textContent='개인 계획 미등록';}
function num(e){if(e.value.trim()===''||!e.validity.valid||!Number.isFinite(Number(e.value)))throw Error('숫자 입력 확인');return Number(e.value);}
function field(parent,label,type='text'){const l=add(parent,'label',label),n=add(l,type==='textarea'?'textarea':'input');if(type!=='textarea')n.type=type;n.maxLength=500;if(type==='number'){n.step='any';n.min='0';}return n;}
const roleNames={personal:'내 전략',discussion:'공동 토의',ai:'외부 AI 분석'};
const strategyName=k=>k==='mixed'?'성장·방어 혼합':labels[k];
const viewBox=add($('qpDraft'),'details');
$('qpConditions').after(viewBox);
add(viewBox,'summary','내 전략과 토의·AI 의견 비교 (선택)');
add(viewBox,'p','위에서 선택한 전략 대안 중 하나와 근거를 함께 적으세요. 직접 입력한 내용은 개인 계획 파일에만 포함됩니다. 외부 전송은 없습니다.');
const controls=PLAN_VIEWS.map(key=>{
 const section=add(viewBox,'div');section.className='wave-controls';
 const select=add(add(section,'label',roleNames[key]),'select');select.id='qpView-'+key;
 add(select,'option','미입력').value='';
 for(const k of STRATEGY_IDS)add(select,'option',strategyName(k)).value=k;
 const note=field(section,roleNames[key]+' 근거 또는 반대 의견','textarea');note.id='qpViewNote-'+key;
 return {key,select,note};
});
function attachResearch(p){
 const views=Object.fromEntries(controls.map(({key,select,note})=>[key,
  select.value||note.value.trim()?{strategy:select.value,note:note.value.trim()}:null]));
 const steps=p.steps.map((s,i)=>{
  const group=$('qpSteps').children[i];
  const opening=group.querySelector('[data-opening]');
  return {...s,links:[...group.querySelectorAll('[data-link]:checked')].map(x=>x.value),
   decline:group.querySelector('textarea').value.trim()||null,openingQuantity:opening.value===''?null:num(opening)};
 });
 if(!Object.values(views).some(Boolean)&&!steps.some(x=>x.links.length||x.decline||x.openingQuantity!==null))return p;
 return {...p,format:LINKED_PLAN_FORMAT,views,steps};
}
function stepOptions(d){
 const box=add(d,'details');add(box,'summary','연결 조건·보유수량·추가 하락 대응 (선택)');
 add(box,'p','기간 시작 보유수량은 같은 종목에 한 번만 입력해도 됩니다. 매도와 다른 거래는 반영하지 않습니다.');
 field(box,'시작 보유수량','number').dataset.opening='';
 field(box,'추가 하락 시 대응','textarea');
 for(const key of CONDITION_IDS){
  const label=add(box,'label'),c=add(label,'input');
  c.type='checkbox';c.value=key;c.dataset.link=key;label.append(' '+labels[key]+' 조건 연결');
 }
}
function renderResearch(root,v){
 if(v.plan.format!==LINKED_PLAN_FORMAT)return;
 const box=add(root,'section');box.dataset.planResearch='';box.style.overflowWrap='anywhere';
 const own=v.plan.views.personal;
 if(Object.values(v.plan.views).some(Boolean)){
  add(box,'h4','전략별 검토 근거');
  for(const key of PLAN_VIEWS){
   const view=v.plan.views[key];
   if(!view){add(box,'p',roleNames[key]+' · 미입력');continue;}
   const match=own&&key!=='personal'?(view.strategy===own.strategy?' · 내 전략과 동일':' · 내 전략과 다름'):'';
   add(box,'strong',roleNames[key]+' · '+strategyName(view.strategy)+match);
   add(box,'p',view.note);
  }
  if(v.review)add(box,'p','수익률과 낙폭은 기간 전체에 입력한 값입니다. 전략별 실적이나 토의·AI 의견의 성과는 별도로 확인해야 합니다.');
 }
 const steps=linkedStepReview(v);
 if(!steps.length)return;
 add(box,'h4','단계별 목표와 변경조건');
 add(box,'p','시작 보유수량에 계획한 추가 수량을 누적합니다.'+(v.review?' 판정은 기간 종료 후 입력한 것으로 예정일 당시의 충족 여부는 알 수 없습니다.':''));
 for(const x of steps){
  const s=v.plan.steps[x.index],row=add(box,'article');row.dataset.linkedStep=x.index;
  add(row,'h5',(x.index+1)+'단계 · '+s.date+' · '+s.instrument);
  add(row,'p','누적 추가 '+fmt(x.quantity)+' · 목표 보유수량 '+fmt(x.target)+' · 단계 예산 '+fmt(s.budgetKrw)+'원');
  add(row,'p','검토조건 · '+s.condition);
  for(const link of x.links){
   add(row,'p',labels[link.key]+' · '+link.condition+(link.status?' · 종료 검토 '+labels[link.status]:''));
   if(link.evidence)add(row,'p','근거 · '+link.evidence);
  }
  if(x.decline)add(row,'p','추가 하락 시 · '+x.decline);
  if(v.review)add(row,'p',x.execution?'입력 수량 '+fmt(x.execution.quantity)+' · 지출 '+fmt(x.execution.spentKrw)+'원':'결과 미입력');
 }
}
function step(){if($('qpSteps').children.length>=6)return;const d=add($('qpSteps'),'fieldset');add(d,'legend','추가매수 단계 '+$('qpSteps').children.length);d.className='wave-controls';field(d,'계획일','date');field(d,'가상 종목 ID');field(d,'추가 목표수량','number');field(d,'예산 원','number');field(d,'실행 전 검토조건');stepOptions(d);}
function showPlan(v){current=v.plan;const root=$('qpOutput');root.replaceChildren();add(root,'p',v.plan.id+' · 버전 '+v.plan.version+' · '+researchIndexLabel(v.plan.ticker)+' · '+v.period.start+' ~ '+v.period.end+' · 선언시각 '+v.plan.recordedAt);add(root,'p','시장 가설: '+labels[v.plan.regime]+' · 연구 참조 '+(v.plan.researchRef??'미연결')+' (사용자 선언)');add(root,'p','시장환경: '+v.plan.environment+' · 취약점: '+v.plan.vulnerability);add(root,'p','전략 대안: '+v.plan.alternatives.map(k=>k==='mixed'?'성장·방어 혼합':labels[k]).join(', '));for(const k of CONDITION_IDS)add(root,'p',labels[k]+' 검토조건: '+v.plan.conditions[k]);add(root,'p','가상 배정 예산 '+fmt(v.plannedBudgetKrw)+'원 · 미배정 '+fmt(v.unallocatedBudgetKrw)+'원 · 목표 수익률 '+fmt(v.plan.goalPct)+'% · 허용낙폭 '+fmt(v.plan.lossLimitPct)+'%');for(const s of v.plan.steps)add(root,'p',s.date+' · '+s.instrument+' · '+fmt(s.quantity)+' · '+fmt(s.budgetKrw)+'원 · '+s.condition);for(const s of v.targets)add(root,'p',s.instrument+' 추가 목표수량 합계 '+fmt(s.additionalQuantity));renderResearch(root,v);const topics=add(root,'details');add(topics,'summary','선언한 시장 가설별 7개 전략 연구 질문');for(const t of regimeResearchQuestions(v.plan.regime)){add(topics,'h3',t.label);add(topics,'p',t.question);}mountPlanComparison(root,v.plan,labels,()=>$('qpConsent').checked&&current===v.plan);mountPlanCycle(root,v,labels,()=>$("qpConsent").checked&&current===v.plan);mountPrivateBrief(root,v,()=>$("qpConsent").checked&&current===v.plan);mountQuarterAlternatives(root,current,labels,()=>$('qpConsent').checked&&current===v.plan);mountManualReview(root,v);$('qpExport').disabled=false;$('qpReviewFile').disabled=false;$('qpStatus').textContent='개인 로컬 계획 · 선언시각/시장자료 미검증 · 자동매매 없음';}
function create(){clear();try{if(!$('qpConsent').checked)throw Error('개인자료 이용조건 확인');const p={format:PLAN_FORMAT,id:$('qpId').value.trim(),version:num($('qpVersion')),recordedAt:new Date().toISOString(),ticker:$('qpTicker').value,start:$('qpStart').value,months:Number($('qpMonths').value),regime:$('qpRegime').value,researchRef:$('qpRef').value.trim()||null,environment:$('qpEnvironment').value.trim(),vulnerability:$('qpVulnerability').value.trim(),alternatives:[...$('qpAlternatives').querySelectorAll('input:checked')].map(x=>x.value),conditions:Object.fromEntries(CONDITION_IDS.map(k=>[k,$('qp-'+k).value.trim()])),budgetKrw:num($('qpBudget')),goalPct:num($('qpGoal')),lossLimitPct:num($('qpLoss')),steps:[...$('qpSteps').children].map(d=>{const [date,instrument,quantity,budget,condition]=d.querySelectorAll('input');return {date:date.value,instrument:instrument.value.trim(),quantity:num(quantity),budgetKrw:num(budget),condition:condition.value.trim()};})};showPlan(validateQuarterPlan(attachResearch(p),{consent:true,asOf:new Date().toISOString()}));}catch(e){$('qpStatus').textContent='계획 보류: '+e.message;}}
function exportPlan(){if(!current||!$('qpConsent').checked)return;const u=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-private-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('qpFile').onchange=async()=>{const f=$('qpFile').files[0];clear();const n=epoch;try{if(!f||f.size>65536||!$('qpConsent').checked)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('qpConsent').checked)return;showPlan(validateQuarterPlan(p,{consent:true,asOf:new Date().toISOString()}));}catch(e){if(n===epoch)$('qpStatus').textContent='계획 보류: '+e.message;}};
function mountManualReview(root,v){
 const box=add(root,'details');box.id='qpManual';
 add(box,'summary','기간 종료 후 검토 결과 직접 입력');
 add(box,'p','검토 가능일 '+v.period.next+' 00시(UTC)부터 입력할 수 있습니다. 빈칸은 미확인입니다. 실행하지 않은 단계는 수량과 지출에 모두 0을 입력하세요.');
 const source=add(box,'p');source.id='qpReviewOrigin';
 let original=null;
 const form=add(box,'div');form.className='wave-controls';
 const metric=(caption,id,min,max)=>{
  const x=field(form,caption,'number');x.id=id;x.min=String(min);x.max=String(max);return x;
 };
 const gain=metric('기간 수익률 (%)','qpActualReturn',-100,10000);
 const loss=metric('최대 낙폭 (%, 0 또는 음수)','qpActualLoss',-100,0);
 const conditions=CONDITION_IDS.map(key=>{
  const label=add(form,'label',labels[key]+' · '+v.plan.conditions[key]);
  const select=add(label,'select');select.id='qpStatus-'+key;
  for(const status of ['unknown','met','not-met'])add(select,'option',labels[status]).value=status;
  const note=field(form,labels[key]+' 검토 근거','textarea');note.id='qpNote-'+key;
  return {key,select,note};
 });
 const steps=v.plan.steps.map((s,i)=>{
  const title=(i+1)+'단계 · '+s.date+' · '+s.instrument;
  return {quantity:metric(title+' 실행 수량','qpQty'+i,0,1e15),
   spent:metric(title+' 지출 (원)','qpSpent'+i,0,1e15)};
 });
 const button=add(box,'button','검토 결과 확인');button.type='button';button.id='qpManualApply';
 const message=add(box,'p');message.setAttribute('role','status');
 const valid=()=>box.isConnected&&current===v.plan&&$('qpConsent').checked;
 function invalidate(){
  if(!valid())return;
  ++epoch;$('qpReviewFile').value='';$('qpReviewOutput').replaceChildren();message.textContent='';
 }
 // Importing a file never silently replaces a separate draft.
 box.loadReviewCopy=review=>{
  if(!valid())return;
  invalidate();
  original=structuredClone(review);
  gain.value=review.returnPct??'';loss.value=review.maxDrawdownPct??'';
  for(const {key,select,note} of conditions){
   select.value=review.conditions[key].status;
   note.value=review.conditions[key].evidence??'';
  }
  steps.forEach(({quantity,spent},i)=>{
   quantity.value=review.executions[i]?.quantity??'';
   spent.value=review.executions[i]?.spentKrw??'';
  });
  source.textContent='원본 검토 '+review.reviewedAt+' · 확인하면 현재 시각의 새 검토가 됩니다. 원본 파일은 유지됩니다.';
  box.open=true;gain.focus();
 };
 form.addEventListener('input',invalidate);
 form.addEventListener('change',invalidate);
 const read=x=>x.value===''&&!x.validity.badInput?null:num(x);
 button.onclick=()=>{
  if(!valid())return;
  invalidate();
  try{
   const review={format:REVIEW_FORMAT,planId:current.id,planVersion:current.version,
    reviewedAt:new Date().toISOString(),returnPct:read(gain),maxDrawdownPct:read(loss),
    conditions:Object.fromEntries(conditions.map(({key,select,note})=>{
     const evidence=note.value.trim()||null;
     if(select.value!=='unknown'&&!evidence)throw Error(labels[key]+' 검토 근거를 입력하세요.');
     return [key,{status:select.value,evidence}];
    })),
    executions:steps.map(({quantity,spent},i)=>{
     const q=read(quantity),s=read(spent);
     if(q===null&&s===null)return null;
     if(q===null||s===null)throw Error((i+1)+'단계 수량과 지출을 함께 입력하세요.');
     return {quantity:q,spentKrw:s};
    })};
   showReview(review,epoch,original);
   message.textContent='직접 입력한 검토를 아래에 표시했습니다. 입력을 바꾸면 다시 확인하세요.';
  }catch(e){message.textContent='검토 보류 · '+e.message;}
 };
}
function showReview(p,n,original=null){
 const root=$('qpReviewOutput');
 const r=reviewQuarterPlan(current,p,{consent:true,asOf:new Date().toISOString()});add(root,'p','기간 종료 후 선언 실적 · 실제 계좌 미검증 · 수익률 '+fmt(r.review.returnPct)+'% · 최대낙폭 '+fmt(r.review.maxDrawdownPct)+'%');add(root,'p','목표 '+(r.goalMet===null?'미확인':r.goalMet?'충족':'미충족')+' · 허용낙폭 '+(r.lossLimitExceeded===null?'미확인':r.lossLimitExceeded?'초과':'이내'));for(const k of CONDITION_IDS)add(root,'p',labels[k]+': '+labels[r.review.conditions[k].status]+' · '+(r.review.conditions[k].evidence??'근거 미입력'));for(const s of r.steps)add(root,'p',s.instrument+' · 수량차 '+fmt(s.quantityDifference)+' · 예산차 '+fmt(s.budgetDifferenceKrw)+'원');const x=r.executionSummary;const summary=add(root,'section');add(summary,'h3','기간 전체 선언 결과');add(summary,'p','입력 '+x.reportedCount+'/'+x.stepCount+'단계 · 미확인 '+x.unknownCount+'단계 · 입력된 지출 합계 '+fmt(x.spentKnownKrw)+'원');add(summary,'p','전체 지출 '+fmt(x.totalSpentKrw)+'원 · 계획 배정 예산 대비 차이 '+fmt(x.planBudgetDifferenceKrw)+'원 · 전체 기간 예산 잔액(가정) '+fmt(x.remainingPeriodBudgetKrw)+'원'+(x.knownAlreadyExceedsPeriodBudget?' · 입력된 지출만으로 기간 예산 초과':''));for(const t of x.targets)add(summary,'p',t.instrument+' · 목표 '+fmt(t.plannedQuantity)+' · 입력 수량 합계 '+fmt(t.knownQuantity)+' · 전체 수량 '+fmt(t.totalQuantity)+' · 목표 대비 '+fmt(t.quantityDifference)+' · 미확인 '+t.unknownCount+'단계');if(x.stepCount){
  const detail=add(summary,'details');
  const exceeded=x.byInstrument.filter(g=>g.minimumExcessKrw>0).length;
  add(detail,'summary','종목·예정일별 지출 비교 · 배정 초과 '+exceeded+'종목'+(x.unknownCount?' · 일부 미입력':''));
  add(detail,'p','같은 지출을 두 기준으로 나누어 봅니다. 날짜는 계획에 적은 매수 예정일입니다.');
  for(const [title,groups] of [['종목별',x.byInstrument],['매수 예정일별',x.byPlannedDate]]){
   add(detail,'h5',title);
   for(const g of groups){
    const result=g.unknownCount?'미입력 '+g.unknownCount+'단계'+(g.minimumExcessKrw?' · 최소 '+fmt(g.minimumExcessKrw)+'원 초과':' · 차이 미확인'):
     g.differenceKrw===0?'배정 일치':fmt(Math.abs(g.differenceKrw))+'원 '+(g.differenceKrw>0?'초과':'미사용');
    add(detail,'p',(g.instrument??g.date)+' · 배정 '+fmt(g.allocatedKrw)+'원 · '+(g.unknownCount?'입력분 합계 ':'입력 지출 ')+fmt(g.knownKrw)+'원 · '+result);
   }
  }
 }
 add(summary,'p','미입력은 0으로 간주하지 않습니다. 선언 결과이며 실제 계좌 잔액·거래 실적이 아닙니다.');renderResearch(root,r);mountQuarterOutcome(root,r,labels,()=>$('qpConsent').checked&&n===epoch);mountPeriodEvidence(root,r,labels,()=>$('qpConsent').checked&&n===epoch);mountPlanComparison(root,current,labels,()=>$('qpConsent').checked&&n===epoch,r.review);
 add(root,'p','검토 시각 '+r.review.reviewedAt+' · 입력 기록이며 작성 시각은 인증되지 않았습니다.');
 if(original){
  const changes=[];
  if(original.returnPct!==p.returnPct)changes.push('수익률');
  if(original.maxDrawdownPct!==p.maxDrawdownPct)changes.push('최대낙폭');
  for(const k of CONDITION_IDS){
   const old=original.conditions[k],now=p.conditions[k];
   if(old.status!==now.status)changes.push(labels[k]+' 판정');
   if(old.evidence!==now.evidence)changes.push(labels[k]+' 근거');
  }
  p.executions.forEach((x,i)=>{
   const old=original.executions[i];
   if(old?.quantity!==x?.quantity||old?.spentKrw!==x?.spentKrw)changes.push((i+1)+'단계 실행');
  });
  const diff=add(root,'p','원본 검토 '+original.reviewedAt+' → 새 검토 '+p.reviewedAt+' · 변경 항목 '+(changes.join(', ')||'없음'));
  diff.id='qpReviewChanges';
  add(root,'p','다음 계획과 대조할 때 새 검토 시각을 사용합니다. 원본과의 차이는 이 화면에서만 표시합니다.');
 }
 const save=add(root,'button','개인 검토 JSON 저장 (공유 금지)');save.type='button';save.id='qpReviewSave';
 save.onclick=()=>{
  if(!save.isConnected||n!==epoch||!$('qpConsent').checked)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(r.review,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=original?'INVESTLAB-private-review-revised.json':'INVESTLAB-private-review.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
}
$('qpReviewFile').onchange=async()=>{const f=$('qpReviewFile').files[0],n=++epoch;const root=$('qpReviewOutput');root.replaceChildren();try{if(!current||!f||f.size>65536||!$('qpConsent').checked)throw Error('계획과 검토 파일 확인');const p=JSON.parse(await f.text());if(n!==epoch||!current||!$('qpConsent').checked)return;showReview(p,n);
 const edit=add(root,'button','파일 내용으로 직접 입력칸을 교체해 수정');edit.type='button';edit.id='qpReviewEdit';
 edit.onclick=()=>{
  if(n===epoch&&edit.isConnected&&$('qpConsent').checked)$('qpManual')?.loadReviewCopy(p);
 };
 const manual=$('qpManual');
 if(manual){manual.open=false;manual.querySelector('[role=status]').textContent='파일 검토 결과가 표시 중입니다. 직접 입력한 내용은 별도입니다.';}
 }catch(e){if(n===epoch)add(root,'p','검토 보류: '+e.message);}};
function reset(){clear();viewBox.open=false;for(const x of controls)x.select.value='';$('qpConsent').checked=false;$('qpFile').disabled=true;for(const e of $('qpDraft').querySelectorAll('input,textarea')){if(e.type==='checkbox')e.checked=false;else e.value='';}$('qpVersion').value='1';$('qpMonths').value='3';$('qpTicker').value='NDX';$('qpRegime').value='unknown';$('qpSteps').replaceChildren();}
for(const k of STRATEGY_IDS){const l=add($('qpAlternatives'),'label'),i=add(l,'input');i.type='checkbox';i.value=k;l.append(document.createTextNode(' '+(k==='mixed'?'성장·방어 혼합':labels[k])));}
for(const k of CONDITION_IDS){const n=field($('qpConditions'),labels[k]+' 전략 변경조건','textarea');n.id='qp-'+k;}
for(const t of publicDiscussionTopics()){add($('qpPublic'),'h3',t.label);add($('qpPublic'),'p',t.question);}
$('qpDraft').addEventListener('input',clear);$('qpDraft').addEventListener('change',clear);$('qpConsent').onchange=()=>{resetConsent();};function resetConsent(){if(!$('qpConsent').checked)reset();else{$('qpFile').disabled=false;clear();}}
$('qpAdd').onclick=()=>{step();clear();};$('qpRemove').onclick=()=>{$('qpSteps').lastElementChild?.remove();clear();};$('qpCreate').onclick=create;$('qpExport').onclick=exportPlan;$('qpClear').onclick=reset;reset();
