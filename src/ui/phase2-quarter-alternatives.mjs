import {researchIndexLabel} from './phase2-research-display.mjs';
import {planPeriod} from '../analysis/phase2-quarterly-plan.mjs';
import {describeAllocationGoalFit,STRATEGY_IDS} from '../analysis/phase2-allocation-strategies.mjs';

let latest=null,baseline=null;
let output=null;
let valuationOutput=null;
export function currentAllocationForHistory(panel){
 valuationOutput=panel;
 return latest;
}
export function forgetValuationPanel(){
 valuationOutput?.replaceChildren();
 valuationOutput=null;
}
export function setAllocationPreview(result,gross=null){
 baseline=gross;
 forgetValuationPanel();
 latest=result;globalThis.document?.getElementById('qpOutcomeResult')?.replaceChildren();
 output?.replaceChildren();
 output=null;
}

// Input plan has passed validateQuarterPlan. Do not copy the plan into the strategy tracker.
export function comparePlanAlternatives(plan,result,consent){
 if(consent!==true)throw Error('개인 계획 사용 동의가 필요합니다.');
 if(!result)throw Error('먼저 6가지 자산배분 전략 비교를 계산하세요.');
 if(plan.months!==3||result.months!==3||plan.start!==result.baseDate||plan.ticker!==result.ticker)
  throw Error('분기 시작일과 같은 기준일, 같은 지수, 전망기간 3개월을 선택하세요.');
 describeAllocationGoalFit(result);
 return result.results.flatMap(path=>plan.alternatives.map(strategy=>{
  const s=path.strategies.find(x=>x.strategy===strategy);
  if(!s)throw Error('계획에 지정된 전략 결과가 없습니다.');
  return {scenario:path.scenario,strategy,returnPct:s.finalReturnPct,drawdown:s.maxDrawdownPct,
   goalMet:s.finalReturnPct+1e-9>=plan.goalPct,overLimit:-s.maxDrawdownPct>plan.lossLimitPct+1e-9,
   difference:s.differenceVsHold,cash:s.remainingCash};
 }));
}

// A 3-month allocation replay has checkpoints at 1, 2 and 3 months.
// A monthly plan can use the first checkpoint only, including initial fees.
function firstMonth(plan,result,consent){
 if(consent!==true)throw Error('개인 계획 사용 동의가 필요합니다.');
 if(result?.months!==3||result.baseDate!==plan.start||result.ticker!==plan.ticker||
    result.assumptionOnly!==true||result.actualOrders!==false||result.actualHoldings!==false||
    result.intraperiodDrawdownKnown!==false||!Number.isFinite(result.total)||result.total<=0)
  throw Error('월간 계획과 같은 시작일·지수의 3개월 가상 전략 경로가 필요합니다.');
 const rows=[];
 for(const scenario of ['optimistic','base','pessimistic']){
  const paths=result.results.filter(p=>p.scenario===scenario);
  if(paths.length!==1||result.results.length!==3)throw Error('시장 경로 누락 또는 중복');
  const strategies=paths[0].strategies;
  if(strategies.length!==STRATEGY_IDS.length||STRATEGY_IDS.some(k=>strategies.filter(s=>s.strategy===k).length!==1))
   throw Error('전략 경로 누락 또는 중복');
  const hold=strategies.find(s=>s.strategy==='hold').rows[0];
  if(hold?.month!==1||!Number.isFinite(hold.value))throw Error('보유 전략 첫 달 평가 확인');
  for(const strategy of plan.alternatives){
   const s=strategies.find(x=>x.strategy===strategy);
   const point=s?.rows[0],initial=result.transactionCostsIncluded?s?.initialValue:result.total;
   if(point?.month!==1||![initial,point.value,point.cash].every(n=>Number.isFinite(n)&&n>=0))
    throw Error('첫 달 평가 확인');
   const returnPct=100*(point.value/result.total-1);
   const drawdown=Math.min(0,100*(initial/result.total-1),returnPct);
   rows.push({scenario,strategy,returnPct,drawdown,goalMet:returnPct+1e-9>=plan.goalPct,
    overLimit:-drawdown>plan.lossLimitPct+1e-9,difference:point.value-hold.value,cash:point.cash});
  }
 }
 return rows;
}
const endDate=(plan,result)=>plan.months===1?planPeriod(plan.start,1).next:result.targetDate;

export function mountQuarterAlternatives(root,plan,labels,hasConsent){
 const add=(p,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;p.append(e);return e;};
 const button=add(root,'button',plan.months===1?'월간 계획 대안과 첫 달 가상 경로 비교':'분기 계획 대안과 가상 경로 비교');button.type='button';button.id='qpCompare';
 const panel=add(root,'div');panel.id='qpCompared';panel.setAttribute('role','status');
 button.onclick=()=>{
  output=panel;
  panel.replaceChildren();
  try{
   const {rows,groups,effects,coverage}=quarterCostComparison(plan,latest,baseline,hasConsent());
   const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
   add(panel,'p',researchIndexLabel(plan.ticker)+' · '+plan.start+' → '+endDate(plan,latest)+(plan.months===1?' (다음 달 첫날)':' (다음 분기 첫날)')+' · 가상 시작액 '+fmt(latest.total)+'원 · '+(latest.transactionCostsIncluded?'가상 비용 '+fmt(latest.feePct)+'%':'비용 미반영'));
   add(panel,'p','계획 목표 '+fmt(plan.goalPct)+'% · 허용낙폭 '+fmt(plan.lossLimitPct)+'% · '+(plan.months===1?'3개월 가정 중 초기 배분과 첫 달 평가만 사용합니다.':'입력한 세 평가 시점 기준입니다.')+' 중간 낙폭과 실제 실적은 별도입니다.');
   const wrap=add(panel,'div');wrap.className='wave-scroll';
   const table=add(wrap,'table'),h=add(add(table,'thead'),'tr');
   for(const title of ['경로','계획 대안','수익률','목표','관측 낙폭','한도','보유 대비(원)','잔여 현금(원)'])add(h,'th',title);
   const body=add(table,'tbody');
   for(const x of rows){
    const tr=add(body,'tr');
    for(const cell of [{optimistic:'낙관',base:'기준',pessimistic:'비관'}[x.scenario],x.strategy==='mixed'?'성장·방어 혼합':labels[x.strategy],fmt(x.returnPct)+'%',x.goalMet?'충족':'미달',fmt(x.drawdown)+'%',x.overLimit?'초과':'이내',fmt(x.difference),fmt(x.cash)])add(tr,'td',cell);
   }
   renderConstraints(panel,groups,labels,add,fmt,coverage);
   renderCostEffects(panel,effects,labels,add,fmt);
   renderReserve(panel,plan,latest,labels,add,fmt,groups);
   add(panel,'p','실적·유동성·신용 변화 조건은 계획에서 직접 검토합니다. 추가 매수 예산과 주문은 실행하지 않습니다.');
  }catch(e){panel.textContent=e.message;}
 };
}

import {planReserveChecks} from '../analysis/phase2-plan-reserve.mjs';
function renderReserve(panel,plan,result,labels,add,fmt,groups){
 if(!plan.steps.length)return;
 const section=add(panel,'details');section.id='qpReserve';
 add(section,'summary','추가매수 예산과 가상 현금 비교');
 add(section,'p','예비금 '+fmt(result.reserveFloor)+'원을 남기고 모든 계획 단계를 별도로 집행한다고 가정합니다. 단계일 전 마지막 평가액을 쓰며 시작일은 초기 배분 직후를 씁니다. 당일 평가액과 이후 현금은 앞당겨 쓰지 않습니다.');
 add(section,'p','전략의 기존 매수를 그대로 둔 채 계획 예산 누계를 비교합니다. 같은 매수를 계획에도 적었다면 중복될 수 있습니다. 매수 후 자산 변화·추가 거래비용과 실제 체결은 반영하지 않습니다.');
 for(const strategy of plan.alternatives){
  add(section,'h4',strategy==='mixed'?'성장·방어 혼합':labels[strategy]);
  for(const path of result.results){
   const review=groups.find(g=>g.strategy===strategy).paths.find(x=>x.scenario===path.scenario).reserve;
   const box=add(section,'details');box.dataset.scenario=path.scenario;
   const title={optimistic:'낙관',base:'기준',pessimistic:'비관'}[path.scenario];
   add(box,'summary',title+' · '+(review.firstShort===null?'계획 단계에서 부족 없음':'첫 부족 '+review.firstShort+'단계 · 최대 부족 '+fmt(review.maxShortage)+'원'));
   for(const x of review.steps){
    const line=add(box,'p',x.step+'단계 · '+x.date+' · '+x.instrument+' · '+x.reference+' 기준 현금 '+fmt(x.cash)+'원 · 예비금 제외 '+fmt(x.available)+'원 · 누계 '+fmt(x.cumulative)+'원 · '+(x.shortage>1e-7?'부족 '+fmt(x.shortage):'여유 '+fmt(x.remaining))+'원'+(x.reserveGap>0?' · 예비금 자체 부족 '+fmt(x.reserveGap)+'원':''));
    line.dataset.reserveStep=x.step;
   }
  }
 }
}

// Performance is the unchanged simulation. Overlay plan outlays separately,
// using the last prior checkpoint for an order and post-order cash at review.
export function quarterConstraints(plan,result,consent){
 const rows=plan.months===1?firstMonth(plan,result,consent):comparePlanAlternatives(plan,result,consent);
 const groups=plan.alternatives.map(strategy=>{
  const paths=rows.filter(r=>r.strategy===strategy).map(r=>{
   const s=result.results.find(p=>p.scenario===r.scenario).strategies.find(x=>x.strategy===strategy);
   const reserve=planReserveChecks(plan,result,s);
   const checks=reserve.steps.map(x=>({date:x.date,stage:x.step,gap:x.shortage+x.reserveGap,
    reserveGap:x.reserveGap,plannedGap:x.shortage}));
   for(const [month,cash] of [s.initialCash,...s.rows.slice(0,plan.months).map(x=>x.cash)].entries()){
    if(!Number.isFinite(cash)||cash<0)throw Error('평가 시점 현금 미확인');
    const d=new Date(plan.start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+month);
    const date=d.toISOString().slice(0,10);
    const spent=month===0?0:reserve.steps.findLast(x=>x.date<=date)?.cumulative??0;
    const reserveGap=Math.max(0,result.reserveFloor-cash);
    const plannedGap=Math.max(0,spent-Math.max(0,cash-result.reserveFloor));
    const point={date,stage:null,gap:reserveGap+plannedGap,reserveGap,plannedGap};
    if(month===0)checks.unshift(point);else checks.push(point);
   }
   checks.sort((a,b)=>a.date.localeCompare(b.date));
   // Stable order on a shared date: purchases precede the monthly observation.
   // A later cash recovery cannot repair an earlier funding failure.
   const episodes=[];
   let active=null;
   for(const point of checks){
    if(point.gap>1e-7){
     if(!active){
      active={start:point,peak:point,restored:null};
      episodes.push(active);
     }else if(point.gap>active.peak.gap)active.peak=point;
    }else if(active){
     active.restored=point;
     active=null;
    }
   }
   const compact=({date,stage,gap})=>({date,stage,gap});
   const first=episodes.length?compact(episodes[0].start):null;
   const peak=compact(checks.reduce((a,b)=>a.gap>=b.gap?a:b));
   return {scenario:r.scenario,reserve,episodes,goalGap:r.returnPct-plan.goalPct,lossRoom:plan.lossLimitPct+r.drawdown,
    goalMet:r.goalMet,overLimit:r.overLimit,first,peak:first?peak:null,met:r.goalMet&&!r.overLimit&&!first};
  });
  return {strategy,paths,met:paths.filter(x=>x.met).length};
 });
 return {rows,groups,coverage:scenarioCoverage(groups)};
}

// Do not combine different strategies' successes into a single feasible strategy.
export function scenarioCoverage(groups){
 const scenarios=['optimistic','base','pessimistic'];
 if(!groups.length||new Set(groups.map(g=>g.strategy)).size!==groups.length||
    groups.some(g=>g.paths.length!==scenarios.length))throw Error('계획 대안별 세 경로 확인 필요');
 const rows=scenarios.map(scenario=>{
  const met=[],cashOnly=[],performance=[];
  for(const g of groups){
   const paths=g.paths.filter(x=>x.scenario===scenario);
   if(paths.length!==1)throw Error('동일 시장 경로 누락 또는 중복');
   const x=paths[0];
   if(!x.goalMet||x.overLimit)performance.push(g.strategy);
   else if(x.first)cashOnly.push({strategy:g.strategy,peak:x.peak.gap});
   else met.push(g.strategy);
  }
  return {scenario,met,cashOnly,performance};
 });
 const common=rows[0].met.filter(id=>rows.every(r=>r.met.includes(id)));
 return {rows,common,covered:rows.filter(r=>r.met.length).length};
}
function renderConstraints(panel,groups,labels,add,fmt,coverage){
 const root=add(panel,'section');root.id='qpConstraints';root.style.overflowWrap='anywhere';
 add(root,'h4','수익 목표·낙폭 한도·현금 여력 동시 비교');
 add(root,'p','경로 수는 확률이 아닙니다. 수익률과 낙폭은 기존 가상 전략 기준이며 계획 매수는 현금에서만 별도로 차감합니다. 같은 매수를 양쪽에 넣으면 중복됩니다.');
 add(root,'p','단계 실행 전에는 직전 평가 현금을 사용합니다. 각 월 평가 시에는 당일분까지 누적 지출과 예비금을 함께 확인합니다. 다음 기간 첫날은 마지막 평가일입니다.');
 add(root,'p','부족이 이어지면 한 구간으로 묶습니다. 나중에 여력이 생겨도 앞선 부족은 남습니다. 최대 부족액은 시점별 누적 예산을 사용하므로 구간끼리 합산하지 않습니다.');
 const names={optimistic:'낙관',base:'기준',pessimistic:'비관'};
 const label=id=>id==='mixed'?'성장·방어 혼합':labels[id];
 const compare=add(root,'div');compare.id='qpScenarioCoverage';
 add(compare,'h5','같은 전략으로 세 경로 비교');
 add(compare,'p','한 가지 이상 대안이 동시 충족한 경로 '+coverage.covered+'/3 · 세 경로 모두 충족한 전략 '+(coverage.common.map(label).join(', ')||'없음'));
 if(coverage.covered===3&&!coverage.common.length)add(compare,'p','경로마다 충족한 대안이 다릅니다. 사전에 한 전략을 골라 세 경로를 모두 충족한 경우는 없습니다.');
 for(const r of coverage.rows){
  const row=add(compare,'p',names[r.scenario]+' · 동시 충족 '+(r.met.map(label).join(', ')||'없음'));
  row.dataset.planScenario=r.scenario;
  if(r.cashOnly.length)row.append(' · 현금만 부족(최대) '+r.cashOnly.map(x=>label(x.strategy)+' '+fmt(x.peak)+'원').join(', '));
  if(r.performance.length)row.append(' · 수익 목표 또는 낙폭 한도 미충족 '+r.performance.map(label).join(', '));
 }
 const where=x=>x.date+(x.stage?' '+x.stage+'단계':' 평가');
 for(const g of groups){
  const box=add(root,'details');box.dataset.constraintStrategy=g.strategy;
  add(box,'summary',(g.strategy==='mixed'?'성장·방어 혼합':labels[g.strategy])+' · 동시 충족 '+g.met+'/'+g.paths.length+'경로');
  for(const x of g.paths){
   add(box,'h5',names[x.scenario]+' · '+(x.met?'세 조건 충족':'제약 확인'));
   add(box,'p','목표 '+(x.goalMet?'충족':'미달')+' · 목표 대비 '+fmt(x.goalGap)+'%p · 낙폭 '+(x.overLimit?'초과':'이내')+' · 한도 여유 '+fmt(x.lossRoom)+'%p');
   for(const e of x.episodes){
    add(box,'p','부족 시작 '+where(e.start)+' · '+(e.restored?'다시 충족 '+where(e.restored):'마지막 평가까지 부족'));
    add(box,'p','구간 최대 부족 '+where(e.peak)+' · 예비금 자체 부족 '+fmt(e.peak.reserveGap)+'원 + 추가매수 예산 부족 '+fmt(e.peak.plannedGap)+'원');
   }
   add(box,'p',x.first?'첫 현금 부족 '+where(x.first)+' · 최대 부족 '+where(x.peak)+' '+fmt(x.peak.gap)+'원':'단계·평가 시점 현금 부족 없음');
  }
 }
}

// The caller supplies gross and net from the same compareAllocationThresholds run.
export function quarterCostComparison(plan,result,gross,consent){
 const current=quarterConstraints(plan,result,consent);
 if(!result.transactionCostsIncluded)return {...current,effects:null};
 if(!gross||gross.transactionCostsIncluded||['total','reserveFloor','targetDate'].some(k=>gross[k]!==result[k]))
  throw Error('같은 계산의 비용 제외 경로가 필요합니다.');
 const before=quarterConstraints(plan,gross,consent);
 const effects=current.groups.flatMap(g=>g.paths.map(net=>{
  const free=before.groups.find(x=>x.strategy===g.strategy)?.paths.find(x=>x.scenario===net.scenario);
  if(!free)throw Error('동일 전략과 시장 경로를 확인하세요.');
  const changes=[];
  for(const [label,a,b] of [['목표',free.goalMet,net.goalMet],['낙폭 한도',!free.overLimit,!net.overLimit],['현금 여력',!free.first,!net.first]]){
   if(a!==b)changes.push(label+(b?' 충족 전환':' 미충족 전환'));
  }
  return {strategy:g.strategy,scenario:net.scenario,changes,metBefore:free.met,metAfter:net.met,
   returnDelta:net.goalGap-free.goalGap,roomDelta:net.lossRoom-free.lossRoom,
   shortBefore:free.peak?.gap??0,shortAfter:net.peak?.gap??0};
 }));
 return {...current,effects};
}
function renderCostEffects(panel,effects,labels,add,fmt){
 const box=add(panel,'details');box.id='qpCostEffects';
 if(!effects){
  add(box,'summary','매매비용률 미입력 · 비용 영향 미확인');
  add(box,'p','비용을 제외하는 경우에는 0을 직접 입력해 다시 계산하세요.');
  return;
 }
 add(box,'summary','가상 비용 반영 전후 · 세부 판정 변화 '+effects.filter(x=>x.changes.length).length+'/'+effects.length+'건');
 add(box,'p','전략과 시장 경로별로 같은 계획을 비교합니다. 별도로 입력한 추가매수 단계에는 비용을 더하지 않습니다.');
 for(const x of effects){
  const title=(x.strategy==='mixed'?'성장·방어 혼합':labels[x.strategy])+' · '+({optimistic:'낙관',base:'기준',pessimistic:'비관'})[x.scenario];
  const state=v=>v?'충족':'미충족';
  add(box,'h5',title+' · 동시 충족 여부 '+state(x.metBefore)+' → '+state(x.metAfter));
  add(box,'p',(x.changes.join(' · ')||'세부 판정 유지')+' · 수익률 변화 '+fmt(x.returnDelta)+'%p · 낙폭 여유 변화 '+fmt(x.roomDelta)+'%p · 최대 현금 부족액 '+fmt(x.shortBefore)+'원 → '+fmt(x.shortAfter)+'원');
 }
}

// Only validated reviewQuarterPlan output. The simulation is retrospective,
// never evidence of the strategy actually followed or a pre-registered forecast.
export function quarterOutcome(v,result,gross,consent){
 const {plan,review,period}=v;
 if(consent!==true||!review||review.planId!==plan.id||review.planVersion!==plan.version||
    !(Date.parse(review.reviewedAt)>=Date.parse(period.next+'T00:00:00Z')))
  throw Error('동일 계획의 기간 종료 후 검토가 필요합니다.');
 const {rows,effects,groups}=quarterCostComparison(plan,result,gross,consent);
 if(endDate(plan,result)!==period.next)throw Error('계획과 가상 경로의 종료 기준이 다릅니다.');
 return {beforeStart:Date.parse(plan.recordedAt)<Date.parse(plan.start+'T00:00:00Z'),
  rows:rows.map(x=>{
   // Rows are scenario-first, whereas fee effects are strategy-first.
   const effect=effects?.find(e=>e.strategy===x.strategy&&e.scenario===x.scenario);
   if(effects&&!effect)throw Error('전략별 비용 영향 연결 오류');
   const path=groups.find(g=>g.strategy===x.strategy).paths.find(p=>p.scenario===x.scenario);
   const returnGap=review.returnPct===null?null:review.returnPct-x.returnPct;
   const depthGap=review.maxDrawdownPct===null?null:x.drawdown-review.maxDrawdownPct;
   return {...x,changes:effect?.changes??null,returnGap,depthGap,
    relation:outcomeRelation(returnGap,depthGap),peakShortage:path.peak?.gap??0,
    constraintsMet:path.met};
  })};
}
export function mountQuarterOutcome(root,v,labels,allowed){
 if(![1,3].includes(v.plan.months))return;
 const add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
 const button=add(root,'button','변경조건과 가상 대안 사후 대조');button.type='button';button.id='qpOutcome';
 const panel=add(root,'section');panel.id='qpOutcomeResult';panel.style.overflowWrap='anywhere';
 button.onclick=()=>{
  panel.replaceChildren();
  try{
   const data=quarterOutcome(v,latest,baseline,allowed());
   const fmt=x=>x===null?'미확인':x.toLocaleString('ko-KR',{maximumFractionDigits:4})+'%p';
   const term=v.plan.months===1?'월':'분기';
   add(panel,'h4',term+' 종료 후 변경조건과 가상 대안');
   if(v.plan.months===1)add(panel,'p','3개월 가정의 초기 배분과 첫 달 평가만 대조합니다.');
   add(panel,'p',term+(data.beforeStart?' 시작 전 작성':Date.parse(v.plan.recordedAt)===Date.parse(v.plan.start+'T00:00:00Z')?' 시작 시각에 작성':' 중 작성')+' · '+v.plan.recordedAt+' · 검토 '+v.review.reviewedAt);
   add(panel,'p','시뮬레이션은 지금 입력한 가정입니다. 사전 예측성과나 실제 채택 전략을 확인할 수 없습니다. 변경조건은 사용자가 검토한 결과입니다.');
   for(const k of ['earnings','liquidity','credit']){
    const c=v.review.conditions[k];
    add(panel,'p',labels[k]+' · '+v.plan.conditions[k]+' → '+labels[c.status]+' · '+(c.evidence??'근거 미입력'));
   }
   add(panel,'p','수익률 차이는 입력 수익률에서 가상 수익률을 뺀 값입니다. 낙폭 깊이 차이가 양수면 입력 낙폭이 더 큽니다. 가상 낙폭은 평가 시점 기준이라 관측 간격이 다를 수 있습니다.');
   add(panel,'p',latest.transactionCostsIncluded?'가상 비용률 '+latest.feePct+'%':'가상 비용률 미입력');
   const relation={missing:'수익률 또는 낙폭 미입력 · 두 지표 대조 보류',tie:'두 지표 모두 같음',
    reported:'입력 실적이 한 지표 이상 앞서고 나머지도 같거나 앞섬',scenario:'가상 경로가 한 지표 이상 앞서고 나머지도 같거나 앞섬',
    higherDeeper:'입력 수익률이 높고 낙폭도 더 깊음',lowerShallower:'입력 수익률이 낮고 낙폭은 더 얕음'};
   add(panel,'p','같은 경로에서 수익률은 높을수록, 낙폭은 얕을수록 앞선 것으로 표시합니다. 계획 제약 충족 여부는 가상 경로만 평가합니다.');
   for(const x of data.rows){
    const name=x.strategy==='mixed'?'성장·방어 혼합':labels[x.strategy];
    const scenario={optimistic:'낙관',base:'기준',pessimistic:'비관'}[x.scenario];
    add(panel,'h5',name+' · '+scenario);
    add(panel,'p','수익률 차이 '+fmt(x.returnGap)+' · 낙폭 깊이 차이 '+fmt(x.depthGap));
    const comparison=add(panel,'p',relation[x.relation]+' · 가상 계획 제약 '+(x.constraintsMet?'충족':'미충족')+
     (x.peakShortage>0?' · 최대 현금 부족 '+x.peakShortage.toLocaleString('ko-KR',{maximumFractionDigits:2})+'원':''));
    comparison.dataset.outcomeRelation=x.relation;
    add(panel,'p','비용 영향 · '+(x.changes===null?'미확인':x.changes.join(' · ')||'세부 판정 유지'));
   }
  }catch(e){panel.textContent=e.message;}
 };
}

// A positive depth gap means the reported drawdown was deeper.
export function outcomeRelation(returnGap,depthGap){
 if(!Number.isFinite(returnGap)||!Number.isFinite(depthGap))return 'missing';
 const sign=x=>Math.abs(x)<=1e-9?0:Math.sign(x);
 const gain=sign(returnGap),defense=-sign(depthGap);
 if(!gain&&!defense)return 'tie';
 if(gain>=0&&defense>=0)return 'reported';
 if(gain<=0&&defense<=0)return 'scenario';
 return gain>0?'higherDeeper':'lowerShallower';
}

