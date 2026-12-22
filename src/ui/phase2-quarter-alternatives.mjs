import {describeAllocationGoalFit} from '../analysis/phase2-allocation-strategies.mjs';

let latest=null;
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
export function setAllocationPreview(result){
 forgetValuationPanel();
 latest=result;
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

export function mountQuarterAlternatives(root,plan,labels,hasConsent){
 const add=(p,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;p.append(e);return e;};
 const button=add(root,'button','분기 계획 대안과 가상 경로 비교');button.type='button';button.id='qpCompare';
 const panel=add(root,'div');panel.id='qpCompared';panel.setAttribute('role','status');
 button.onclick=()=>{
  output=panel;
  panel.replaceChildren();
  try{
   const rows=comparePlanAlternatives(plan,latest,hasConsent());
   const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
   add(panel,'p',plan.ticker+' · '+plan.start+' → '+latest.targetDate+' (다음 분기 첫날) · 가상 시작액 '+fmt(latest.total)+'원 · '+(latest.transactionCostsIncluded?'가상 비용 '+fmt(latest.feePct)+'%':'비용 미반영'));
   add(panel,'p','계획 목표 '+fmt(plan.goalPct)+'% · 허용낙폭 '+fmt(plan.lossLimitPct)+'% · 입력한 세 평가 시점 기준입니다. 중간 낙폭과 실제 분기 실적은 별도입니다.');
   const wrap=add(panel,'div');wrap.className='wave-scroll';
   const table=add(wrap,'table'),h=add(add(table,'thead'),'tr');
   for(const title of ['경로','계획 대안','수익률','목표','관측 낙폭','한도','보유 대비(원)','잔여 현금(원)'])add(h,'th',title);
   const body=add(table,'tbody');
   for(const x of rows){
    const tr=add(body,'tr');
    for(const cell of [{optimistic:'낙관',base:'기준',pessimistic:'비관'}[x.scenario],x.strategy==='mixed'?'성장·방어 혼합':labels[x.strategy],fmt(x.returnPct)+'%',x.goalMet?'충족':'미달',fmt(x.drawdown)+'%',x.overLimit?'초과':'이내',fmt(x.difference),fmt(x.cash)])add(tr,'td',cell);
   }
   renderReserve(panel,plan,latest,labels,add,fmt);
   add(panel,'p','실적·유동성·신용 변화 조건은 계획에서 직접 검토합니다. 추가 매수 예산과 주문은 실행하지 않습니다.');
  }catch(e){panel.textContent=e.message;}
 };
}

import {planReserveChecks} from '../analysis/phase2-plan-reserve.mjs';
function renderReserve(panel,plan,result,labels,add,fmt){
 if(!plan.steps.length)return;
 const section=add(panel,'details');section.id='qpReserve';
 add(section,'summary','추가매수 예산과 가상 현금 비교');
 add(section,'p','예비금 '+fmt(result.reserveFloor)+'원을 남기고 모든 계획 단계를 별도로 집행한다고 가정합니다. 단계일 전 마지막 평가액을 쓰며 시작일은 초기 배분 직후를 씁니다. 당일 평가액과 이후 현금은 앞당겨 쓰지 않습니다.');
 add(section,'p','전략의 기존 매수를 그대로 둔 채 계획 예산 누계를 비교합니다. 같은 매수를 계획에도 적었다면 중복될 수 있습니다. 매수 후 자산 변화·추가 거래비용과 실제 체결은 반영하지 않습니다.');
 for(const strategy of plan.alternatives){
  add(section,'h4',strategy==='mixed'?'성장·방어 혼합':labels[strategy]);
  for(const path of result.results){
   const s=path.strategies.find(x=>x.strategy===strategy);
   const review=planReserveChecks(plan,result,s);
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
