import {regimeAgeReview} from '../analysis/phase2-regime-checkpoints.mjs';
import {REGIME_LABELS,REGIME_STRATEGY_TOPICS,reviewRegimeHistory} from '../analysis/phase2-regime-review.mjs';
import {parseResearchInstant as time} from '../analysis/phase2-common-contracts.mjs';
import {CONDITION_IDS,regimeResearchQuestions} from '../analysis/phase2-quarterly-plan.mjs';

let source=null;
export function setCycleSource(review){
 source=review;
 document.getElementById('qpPeriodEvidence')?.replaceChildren();
 document.getElementById('qpCycleOutput')?.replaceChildren();
}

// A research lens is chosen explicitly. Five observed labels cannot select seven strategy topics.
const topics={
 'recovery-start':'growth',growth:'profit',maturity:'allocation',overheated:'reserve',
 slowing:'defense',recession:'survival','recovery-preparation':'quantity'
};
export function planCycleReview(v,id,review,consent){
 if(consent!==true)throw Error('개인 계획 사용 동의가 필요합니다.');
 const lens=REGIME_STRATEGY_TOPICS.find(x=>x.id===id);
 if(!lens)throw Error('연구할 국면을 선택하세요.');
 const {plan}=v;
 const question=regimeResearchQuestions(plan.regime).find(x=>x.id===topics[id]).question;
 const context={
  'recovery-start':()=>['미배정 계획 예산 '+v.unallocatedBudgetKrw.toLocaleString('ko-KR')+'원',plan.conditions.liquidity],
  growth:()=>['수익 목표 '+plan.goalPct+'%',plan.conditions.earnings],
  maturity:()=>[plan.vulnerability,plan.environment],
  overheated:()=>[plan.conditions.credit,plan.conditions.liquidity],
  slowing:()=>['허용낙폭 '+plan.lossLimitPct+'%',plan.vulnerability],
  recession:()=>[plan.conditions.earnings,plan.conditions.credit],
  'recovery-preparation':()=>plan.steps.map(s=>s.date+' · '+s.instrument+' 추가 목표 '+s.quantity+' · '+s.condition)
 }[id]();
 let assessment=null,grounds=[];
 if(review?.ticker===plan.ticker){
  const prior=reviewRegimeHistory(review.records,{ticker:plan.ticker,methodVersion:review.methodVersion,asOf:plan.recordedAt});
  grounds=conditionSnapshot(prior.latest);
  if(prior.latest)assessment={date:prior.latest.asOf,label:REGIME_LABELS[prior.suppliedCandidate]??'미확정',conflict:prior.conflict,method:prior.methodVersion};
 }
 return {lens,question,context,assessment,grounds,alternatives:[...plan.alternatives]};
}

export function focusCycleControl(target){
 for(let node=target.parentElement;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
 target.focus({preventScroll:true});
 target.scrollIntoView({block:'center'});
}
export function mountPlanCycle(root,v,labels,allowed){
 function add(p,tag,text=''){const e=document.createElement(tag);e.textContent=text;p.append(e);return e;}
 add(root,'h4','시장 국면별 전략 연구');
 add(root,'p','가정할 국면을 직접 선택하세요. 입력된 시장 후보와 별개이며 실제 국면 판정이나 매매 지시가 아닙니다.');
 const select=add(add(root,'label','연구 국면 '),'select');select.id='qpCycle';
 add(select,'option','선택하세요').value='';
 for(const lens of REGIME_STRATEGY_TOPICS)add(select,'option',lens.label).value=lens.id;
 const button=add(root,'button','국면별 계획 대조');button.type='button';button.id='qpCycleCompare';
 const back=add(root,'button','국면별 연구 주제로 돌아가기');back.type='button';
 back.id='qpCycleBack';back.style.minHeight='44px';
 back.onclick=()=>{
  const choices=[...document.querySelectorAll('#rgStrategyTopics [data-plan-topic]')];
  const target=choices.find(x=>x.dataset.planTopic===select.value)??choices[0];
  if(target)focusCycleControl(target);
 };
 const out=add(root,'div');out.id='qpCycleOutput';out.setAttribute('role','status');
 select.onchange=()=>{
  out.replaceChildren();
  document.getElementById('qpPeriodEvidence')?.replaceChildren();
 };
 button.onclick=()=>{
  out.replaceChildren();
  try{
   const result=planCycleReview(v,select.value,source,allowed()),a=result.assessment;
   add(out,'p',a?'계획 작성 당시 마지막 입력 후보 · '+a.label+' · '+a.date+' · '+a.method+(a.conflict?' · 판단 근거 상충':''):'계획 작성 시각까지 같은 지수의 입력 후보 자료 미연결');
   for(const g of result.grounds){
    add(out,'p',labels[g.id]+' 조건 · '+v.plan.conditions[g.id]);
    add(out,'p',describe(g.input));
   }
   if(a&&time(a.date)>=Date.UTC(2000,0,1))mountPlanGroundReview(out,v,select.value,labels,allowed,add);
   add(out,'h5',result.lens.label+' · '+result.lens.topic);
   add(out,'p',result.question);
   for(const line of result.context)add(out,'p',line);
   add(out,'p','비교할 계획 대안 · '+result.alternatives.map(k=>k==='mixed'?'성장·방어 혼합':labels[k]).join(' / '));
  }catch(e){out.textContent=e.message;}
 };
}

const directions={improving:'개선',unchanged:'보합',worsening:'악화',mixed:'상충'};
function conditionSnapshot(record){
 return CONDITION_IDS.map(id=>({id,input:record?.evidence.find(e=>e.ground===id)??null}));
}
function describe(e){
 return e?directions[e.direction]+' · '+e.source+' · 발표 '+e.publishedAt+' · 가용 '+e.availableAt+' · '+e.note:'해당 판단의 근거 미확인';
}

// Called with a validated period-end review only. Do not infer whether a
// private free-text trigger was met from an analyst's direction.
export function periodEvidence(v,history,consent){
 if(consent!==true)throw Error('개인 계획 사용 동의가 필요합니다.');
 const {plan,period,review}=v;
 if(!review||review.planId!==plan.id||review.planVersion!==plan.version||
    !(time(review.reviewedAt)>=Date.parse(period.next+'T00:00:00Z')))throw Error('종료 후 같은 계획 검토 필요');
 if(!history||history.ticker!==plan.ticker)return null;
 const start=Date.parse(period.start+'T00:00:00Z'),end=Date.parse(period.next+'T00:00:00Z');
 const at=time(plan.recordedAt);
 const scoped=reviewRegimeHistory(history.records,{ticker:plan.ticker,methodVersion:history.methodVersion,asOf:review.reviewedAt});
 const rows=scoped.records.filter(r=>time(r.asOf)>=Date.UTC(2000,0,1)&&time(r.asOf)<end);
 const baseline=rows.findLast(r=>time(r.asOf)<=at);
 const months=[];
 const seen=new Map(CONDITION_IDS.map(id=>[id,new Set()]));
 // Earlier records only identify repeated citations. Never count them as
 // observations in the plan period, including the pre-start interval.
 for(const row of rows){
  if(time(row.asOf)>at&&time(row.asOf)>=start)break;
  for(const e of row.evidence)seen.get(e.ground)?.add(publicationKey(e));
 }
 let previousMonth=baseline,origin="plan";
 const previousReleases=new Set([...seen.values()].flatMap(keys=>[...keys]));
 for(let i=0;i<period.months;i++){
  const d=new Date(start);d.setUTCMonth(d.getUTCMonth()+i);
  const month=d.toISOString().slice(0,7);d.setUTCMonth(d.getUTCMonth()+1);
  const group=rows.filter(r=>time(r.asOf)>at&&new Date(time(r.asOf)).toISOString().slice(0,7)===month);
  const last=group.at(-1);
  const releases=monthlyReleases(group,previousReleases);
  const beforePlan=+d<=at;
  const position=monthPosition(previousMonth,last,origin);
  if(!beforePlan){previousMonth=last;origin='previous';}
  months.push({month,releases,position,beforePlan,count:group.length,asOf:last?.asOf??null,grounds:conditionSnapshot(last),paths:CONDITION_IDS.map(id=>monthlyGroundPath(group,id,seen.get(id)))});
 }
 const final=months.at(-1);
 const comparisons=CONDITION_IDS.map((id,i)=>{
  const before=baseline?.evidence.find(e=>e.ground===id),after=final.grounds[i].input;
  const status=!final.count?'emptyMonth':!after?'missingEnd':!before?'missingStart':
   before.source!==after.source?'differentSource':publicationKey(before)===publicationKey(after)?'sameRelease':
   time(after.publishedAt)<time(before.publishedAt)?'olderRelease':'laterRelease';
  return {id,status,from:before?.direction??null,to:after?.direction??null,
   timing:!after?null:time(after.availableAt)<=at?'available':time(after.publishedAt)<=at?'delayed':'published',
   reviewed:review.conditions[id].status};
 });
 return {comparisons,steps:stepEvidence(v,rows,start,at),method:history.methodVersion,baselineAt:baseline?.asOf??null,baseline:conditionSnapshot(baseline),months};
}

// Counts cover the three plan conditions together, not all market opinions.
function monthlyReleases(rows,previous){
 const groups=new Map();
 let citations=0;
 for(const row of rows)for(const e of row.evidence){
  if(!CONDITION_IDS.includes(e.ground))continue;
  citations++;
  const key=publicationKey(e);
  if(!groups.has(key))groups.set(key,new Set());
  groups.get(key).add(e.ground);
 }
 let shared=0,reused=0;
 for(const [key,grounds] of groups){
  if(grounds.size>1)shared++;
  if(previous.has(key))reused++;
  previous.add(key);
 }
 return {citations,distinct:groups.size,shared,reused,firstSeen:groups.size-reused};
}

export function mountPeriodEvidence(root,v,labels,allowed){
 function add(p,t,s=''){const node=document.createElement(t);node.textContent=s;p.append(node);return node;}
 const button=add(root,'button','월별 시장 근거와 변경조건 대조');button.type='button';button.id='qpPeriodCompare';
 const out=add(root,'div');out.id='qpPeriodEvidence';out.style.overflowWrap='anywhere';
 button.onclick=()=>{
  out.replaceChildren();
  try{
   const id=document.getElementById('qpCycle')?.value;
   const result=id?cycleDebrief(v,id,source,allowed()):null;
   const data=result?result.data:periodEvidence(v,source,allowed());
   if(result)renderDebrief(out,v,result,labels,add);
   else add(out,'p','계획에서 연구 국면을 선택하면 종료 검토에 해당 질문도 표시됩니다.');
   if(!data){add(out,'p','같은 지수의 국면 기록과 판단 방법을 선택하세요.');return;}
   add(out,'h4','기간 종료 후 대조 · '+data.method);
   add(out,'p','작성 후 계획 기간 내 매월 마지막 입력 판단을 사용합니다(UTC). 입력 의견으로 조건 충족 여부를 자동 판정하지 않습니다.');
   const final=data.months.at(-1);
   const summary=add(out,'section','');summary.id='qpConditionChanges';
   add(summary,'h5','작성 당시와 마지막 달의 변경조건');
   add(summary,'p','작성 당시 판단 '+(data.baselineAt??'미확인')+' · '+final.month+' 마지막 판단 '+(final.asOf??'미확인'));
   const reason={emptyMonth:'마지막 달 판단 없음',missingEnd:'마지막 판단에 근거 없음',missingStart:'작성 당시 근거 없음',differentSource:'출처 변경',sameRelease:'동일 발표',olderRelease:'더 오래된 발표',laterRelease:'후속 발표'};
   const timing={available:'작성 당시 이미 가용',delayed:'작성 시점까지 공표됐으나 이후 가용',published:'작성 후 공표'};
   for(const c of data.comparisons){
    const result={met:'충족','not-met':'미충족',unknown:'미확인'}[c.reviewed];
    const text=labels[c.id]+' · '+(directions[c.from]??'미확인')+' → '+(directions[c.to]??'미확인')+' · '+reason[c.status];
    const row=add(summary,'p',text+(c.timing?' · '+timing[c.timing]:'')+' · 사용자 검토 '+result);
    row.dataset.planComparison=c.id;
   }
   add(summary,'p','마지막 달에 근거가 없으면 이전 달의 판단을 가져오지 않습니다. 두 시점 사이의 변동은 아래 월별 기록에서 확인하세요.');
   renderMonthPosition(out,data,add);
   renderStepEvidence(out,data.steps,labels,add);
   const combined=add(out,'details','');
   combined.id='qpMonthlyReleases';
   add(combined,'summary','실적·유동성·신용위험의 월별 공통 근거');
   add(combined,'p','세 조건에서 출처명과 발표시각이 같은 인용은 매월 한 번만 셉니다. 처음 인용한 시점과 실제 공표 시점은 다를 수 있습니다.');
   for(const m of data.months){
    const x=m.releases;
    const prior=m.beforePlan?'계획 작성 전':!m.count?'판단 기록 없음':!x.citations?'세 조건 근거 없음':null;
    add(combined,'p',m.month+' · '+(prior??('인용 '+x.citations+'회 · 발표 조합 '+x.distinct+'개 · 처음 인용 '+x.firstSeen+'개 · 이전 이력 재사용 '+x.reused+'개 · 전체 조합 중 여러 조건에 사용 '+x.shared+'개')));
   }
   for(const [i,id] of CONDITION_IDS.entries()){
    const status=v.review.conditions[id];
    add(out,'h5',labels[id]+' · '+v.plan.conditions[id]);
    add(out,'p','작성 당시 '+(data.baselineAt??'판단 없음')+' · '+describe(data.baseline[i].input));
    for(const m of data.months){
     add(out,'p',m.month+' · '+(m.beforePlan?'계획 작성 전':!m.count?'판단 기록 없음':m.count+'건 중 마지막 '+m.asOf+' · '+describe(m.grounds[i].input)));
     if(m.count)renderGroundPath(out,m.paths[i],add);
    }
    add(out,'p','사용자 검토 · '+({met:'충족','not-met':'미충족',unknown:'미확인'})[status.status]+' · '+(status.evidence??'근거 미입력'));
   }
  }catch(e){out.textContent=e.message;}
 };
}

const publicationKey=e=>JSON.stringify([e.source,time(e.publishedAt)]);
function monthlyGroundPath(rows,id,seen){
 const path={id,firstSeen:0,reused:0,missing:0,changes:[],returned:false};
 let previous=null,first=null;
 for(const row of rows){
  const e=row.evidence.find(x=>x.ground===id);
  if(!e){path.missing++;previous=null;continue;}
  const key=publicationKey(e),repeat=seen.has(key);
  if(repeat)path.reused++;
  else{seen.add(key);path.firstSeen++;}
  first??=e;
  if(previous&&previous.direction!==e.direction){
   const type=previous.source!==e.source?'source':publicationKey(previous)===key?'reinterpretation':
    repeat?'revisit':time(e.publishedAt)<time(previous.publishedAt)?'older':'publication';
   path.changes.push({asOf:row.asOf,from:previous.direction,to:e.direction,type});
  }
  previous=e;
 }
 path.returned=!path.missing&&path.changes.length>0&&first.direction===previous.direction;
 return path;
}

function renderGroundPath(out,x,add){
 const detail=add(out,'details');detail.dataset.planGround=x.id;
 add(detail,'summary','월중 방향 변경 '+x.changes.length+'회 · 근거 누락 '+x.missing+'회'+(x.returned?' · 월내 첫 방향으로 복귀':''));
 add(detail,'p','해당 조건의 이력에서 처음 본 발표 '+x.firstSeen+'건 · 이전 발표 재사용 '+x.reused+'회. 최초 인용은 신규 공표를 의미하지 않습니다. 같은 달의 연속 판단만 비교합니다.');
 const types={source:'출처 변경',reinterpretation:'같은 발표 해석 변경',revisit:'이전 발표 재인용',older:'과거 발표 참조',publication:'후속 발표'};
 for(const c of x.changes)add(detail,'p',c.asOf+' · '+directions[c.from]+' → '+directions[c.to]+' · '+types[c.type]);
}

// Questions for the reviewer, never an automated interpretation of a trigger.
const challenges={
 'recovery-start':'현금 투입 이후에도 회복이 이어지지 않았다는 근거가 있나요?',
 growth:'수익 목표 달성과 별개로 기업 실적이 약해진 근거가 있나요?',
 maturity:'자산을 나눠 보유해도 같은 위험에 노출된 사례가 있나요?',
 overheated:'현금을 남겼어도 대응하기 어려웠던 위험이 있었나요?',
 slowing:'손실 방어 조건을 지켜도 허용낙폭을 넘은 사례가 있나요?',
 recession:'가격 하락이 일시적 저평가보다 기업의 생존 위험을 뜻하는 근거가 있나요?',
 'recovery-preparation':'목표수량에 도달했어도 추가 투자 가정을 다시 볼 근거가 있나요?'
};
export function cycleDebrief(v,id,history,consent){
 const data=periodEvidence(v,history,consent);
 const {lens,question,context}=planCycleReview(v,id,null,consent);
 const conditions=CONDITION_IDS.map((key,i)=>{
  const {status,evidence}=v.review.conditions[key];
  return {key,trigger:v.plan.conditions[key],status,evidence,
   initial:data?.baseline[i].input??null,final:data?.months.at(-1).grounds[i].input??null};
 });
 return {lens,question,context,challenge:challenges[id],conditions,data};
}
function renderDebrief(out,v,result,labels,add){
 const {lens,question,context,challenge,conditions}=result;
 const group=add(out,'section');group.id='qpCycleDebrief';
 add(group,'h4',lens.label+' · '+lens.topic);
 add(group,'p',question);
 for(const line of context)add(group,'p',line);
 add(group,'p','반대 근거 확인 · '+challenge);
 add(group,'p','시장 방향과 사용자 검토를 구분합니다. 조건 미충족만으로 시장 가설을 기각하지 않습니다.');
 const names={met:'충족','not-met':'미충족',unknown:'미확인'};
 for(const c of conditions){
  const detail=add(group,'details');
  detail.dataset.trigger=c.key;
  add(detail,'summary',labels[c.key]+' · 사용자 검토 '+names[c.status]+(c.evidence?' · 근거 입력':' · 근거 미입력'));
  add(detail,'p','변경조건 · '+c.trigger);
  add(detail,'p','검토 내용 · '+(c.evidence??'근거 미입력'));
  add(detail,'p','작성 당시 · '+describe(c.initial));
  add(detail,'p','마지막 달 · '+describe(c.final));
 }
 const amount=n=>n===null?'미확인':n.toLocaleString('ko-KR')+'원';
 const x=v.executionSummary;
 if(['recovery-start','overheated'].includes(lens.id))
  add(group,'p','계획 기간 예산 잔액(가정) · '+amount(x.remainingPeriodBudgetKrw)+' · 실제 보유 현금과 구분');
 if(['growth','slowing'].includes(lens.id)){
  const pct=n=>n===null?'미확인':n+'%';
  add(group,'p','선언 수익률 '+pct(v.review.returnPct)+' · 선언 최대낙폭 '+pct(v.review.maxDrawdownPct));
 }
 if(['maturity','recovery-preparation'].includes(lens.id)){
  if(!x.targets.length)add(group,'p','계획된 추가 매수 없음');
  for(const t of x.targets)add(group,'p',t.instrument+' · 추가 목표 '+t.plannedQuantity+' · 선언 수량 '+(t.totalQuantity??'미확인')+' · 미입력 '+t.unknownCount+'단계');
 }
}

// Measure freshness at plan creation, never at today's date or a later review.
// Only the plan's three recorded conditions participate in this sensitivity check.
export function planGroundReview(v,id,review,consent,limit){
 const result=planCycleReview(v,id,review,consent);
 if(!result.assessment||time(result.assessment.date)<Date.UTC(2000,0,1))return null;
 const at=v.plan.recordedAt;
 const evidence=result.grounds.flatMap(g=>g.input?[g.input]:[]);
 const check=regimeAgeReview({latest:{asOf:at,evidence}},limit);
 const selected=result.grounds.map(g=>{
  const field=check.items.find(x=>x.ground===g.id);
  return {id:g.id,state:!field?'missing':field.excluded?'expired':'retained',
   age:field?.age??null,direction:field&&!field.excluded?g.input.direction:null};
 });
 return {assessmentAt:result.assessment.date,planAt:at,
  gapDays:(time(at)-time(result.assessment.date))/86400000,selected,
  publications:check.publications,sources:check.sources,remaining:check.remaining,
  conflicting:check.conflicting,bySource:check.bySource,confidenceScore:null};
}

function mountPlanGroundReview(root,v,id,labels,allowed,add){
 const box=add(root,'details');box.id='qpPlanGroundReview';
 add(box,'summary','계획 작성 당시 변경조건 근거의 경과일과 상충');
 add(box,'p','기업실적·유동성·신용에 한해 계획 작성 시각부터 거슬러 발표 후 경과일을 확인합니다. 계획 조건의 충족 여부를 자동 판정하지 않습니다.');
 const limit=add(add(box,'label','허용할 발표 경과일 '),'input');
 limit.type='number';limit.min='0';limit.step='1';limit.id='qpPlanAgeDays';
 const output=add(box,'div');output.setAttribute('role','status');
 const days=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3})+'일';
 limit.oninput=()=>{
  output.replaceChildren();
  if(!limit.validity.valid||!Number.isSafeInteger(limit.valueAsNumber)){
   add(output,'p','0 이상의 정수를 입력하세요.');return;
  }
  try{
   const x=planGroundReview(v,id,source,allowed(),limit.valueAsNumber);
   if(!x)return;
   add(output,'p','판단 후 계획 작성까지 '+days(x.gapDays)+' · 계획 작성 '+x.planAt);
   const status=x.conflicting===null?'판단 근거 없음':x.conflicting?'상충으로 불확실':'상충 미관측';
   add(output,'p','기간 이내 근거 '+x.remaining+'/3 · 발표 '+x.publications+'개 · 출처 '+x.sources+'곳 · '+status);
   for(const g of x.selected){
    const text=g.state==='missing'?'입력 없음':days(g.age)+' 경과 · '+(g.state==='expired'?'기간 초과':directions[g.direction]);
    add(output,'p',labels[g.id]+' · '+text);
   }
   for(const s of x.bySource){
    const state=s.conflicting===null?'판단 근거 없음':s.conflicting?'상충 지속':'상충 미관측';
    add(output,'p',s.source+' 제외 시 · '+state+' · 남은 발표 '+s.remainingPublications+'개');
   }
  }catch(e){output.textContent=e.message;}
 };
}

// Compare endpoints only. The plan baseline can enter the first active month,
// never a later one after an empty month. Missing fields remain independent.
function monthPosition(previous,last,origin){
 if(!last)return null;
 const from=previous?.riskScore??null,to=last.riskScore;
 const delta=from===null||to===null?null:to-from;
 const days=previous?(time(last.asOf)-time(previous.asOf))/86400000:null;
 return {origin:previous?origin:null,fromAt:previous?.asOf??null,toAt:last.asOf,
  fromCandidate:previous?.candidate??null,toCandidate:last.candidate,
  from,to,delta,days,rate:delta===null||!(days>0)?null:delta/days};
}
function renderMonthPosition(out,data,add){
 const panel=add(out,'details');panel.id='qpMonthlyPosition';
 add(panel,'summary','계획 작성 후 월별 국면 후보와 위험점수');
 add(panel,'p','첫 비교는 작성 당시 판단에서 시작하며 이후에는 직전 달과 비교합니다. 각 달의 마지막 입력만 사용하며 빈 달을 건너뛰지 않습니다. 관측 사이의 흐름이나 전략의 효과를 뜻하지 않습니다.');
 const candidate=k=>REGIME_LABELS[k]??'미확인';
 const number=n=>n===null?'미확인':n.toLocaleString('ko-KR',{maximumSignificantDigits:5});
 for(const m of data.months){
  const x=m.position;
  const row=add(panel,'div');row.dataset.positionMonth=m.month;
  if(!x){add(row,'p',m.month+' · '+(m.beforePlan?'계획 작성 전':'판단 기록 없음'));continue;}
  const start=x.origin==='plan'?'작성 당시':x.origin==='previous'?'직전 달':'비교 기준 없음';
  add(row,'p',m.month+' · '+start+' · '+candidate(x.fromCandidate)+' → '+candidate(x.toCandidate)+' · 위험점수 '+number(x.from)+' → '+number(x.to));
  if(x.fromAt)add(row,'p',x.fromAt+' ~ '+x.toAt+' · '+number(x.days)+'일');
  else add(row,'p',x.toAt);
  add(row,'p',x.rate===null?'속도 비교 보류':(x.delta>0?'악화':x.delta<0?'개선':'보합')+' · '+number(x.rate)+'점/일');
 }
}


// Steps contain dates, not trade instants. Hold back the whole scheduled UTC
// day and show declared executions separately from the pre-day evidence.
function stepEvidence(v,rows,start,at){
 return v.steps.map((step,i)=>{
  const cutoff=Date.parse(step.date+'T00:00:00Z');
  const base={index:i+1,date:step.date,instrument:step.instrument,condition:step.condition,
   quantity:step.quantity,budgetKrw:step.budgetKrw,reported:step.reported};
  if(at>=cutoff)return {...base,status:'sameDay'};
  const eligible=rows.filter(r=>time(r.asOf)>=start&&time(r.asOf)>at&&time(r.asOf)<cutoff);
  const last=eligible.at(-1);
  if(!last)return {...base,status:'empty'};
  return {...base,status:'observed',count:eligible.length,asOf:last.asOf,
   candidate:last.candidate,riskScore:last.riskScore,ageDays:(cutoff-time(last.asOf))/86400000,
   grounds:conditionSnapshot(last)};
 });
}

function renderStepEvidence(out,steps,labels,add){
 if(!steps.length)return;
 const d=add(out,'details');d.id='qpStepEvidence';
 add(d,'summary','추가 매수 예정일 전의 시장 판단과 단계별 검토');
 add(d,'p','계획 작성 후 기간 안에서 예정일 0시(UTC)보다 앞선 마지막 판단입니다. 실제 거래 시각과 조건 충족 여부는 확인하지 않습니다. 같은 판단이 여러 단계에 쓰일 수 있습니다.');
 const number=x=>x.toLocaleString('ko-KR',{maximumFractionDigits:20});
 for(const s of steps){
  const detail=add(d,'details');detail.dataset.stepEvidence=s.index;
  add(detail,'summary',s.index+'단계 · '+s.date+' · '+s.instrument);
  add(detail,'p','계획 조건 · '+s.condition);
  add(detail,'p','목표 수량 '+number(s.quantity)+' · 계획 예산 '+number(s.budgetKrw)+'원');
  if(s.status==='observed'){
   add(detail,'p',s.asOf+' · '+(REGIME_LABELS[s.candidate]??'후보 미확인')+' · 위험점수 '+(s.riskScore===null?'미확인':number(s.riskScore))+' · 예정일 시작까지 '+s.ageDays.toLocaleString('ko-KR',{maximumFractionDigits:2})+'일');
   for(const g of s.grounds)add(detail,'p',labels[g.id]+' · '+describe(g.input));
  }else add(detail,'p',s.status==='sameDay'?'계획 작성 당일로 시점 비교 보류':'예정일 전 기간 내 새 판단 없음');
  add(detail,'p',s.reported?'종료 후 선언 수량 '+number(s.reported.quantity)+' · 지출 '+number(s.reported.spentKrw)+'원':'종료 후 실행 정보 미입력');
 }
}

