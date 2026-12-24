// Local scenario arithmetic on the already valued, selected account only.
// No quote fetch, source mutation, transaction or model decision.
import {LONG_HORIZONS,scenarioTargetDate} from './phase2-scenario-calendar.mjs';
export const HOLDINGS_SCENARIOS=Object.freeze(['optimistic','base','pessimistic']);
const req=(ok,message)=>{if(!ok)throw Error(message);};
const amount=n=>Number.isFinite(n)&&n>=0&&n<=1e15;
export function holdingsScenarioBase(allocation){
 req(allocation?.complete===true&&allocation.mode==='KRW'&&amount(allocation.total)&&allocation.total>0&&Array.isArray(allocation.rows)&&allocation.rows.length<=500,'원화 평가액이 모두 확인된 조회 기준일을 선택하세요.');
 const positions=[],seen=new Set();let cash=0,hasCash=false,total=0;
 for(const r of allocation.rows){
  req(amount(r.amount),'평가액 오류');total+=r.amount;
  if(r.kind==='cash'){
   req(!hasCash,'현금 중복');cash=r.amount;hasCash=true;continue;
  }
  req(r.kind==='security'&&typeof r.ticker==='string'&&r.ticker.trim()&&!seen.has(r.ticker)&&Number.isFinite(r.quantity)&&r.quantity>0,'보유종목 또는 수량 오류');
  seen.add(r.ticker);positions.push({ticker:r.ticker,quantity:r.quantity,value:r.amount});
 }
 req(Math.abs(total-allocation.total)<=Math.max(1e-7,16*Number.EPSILON*total),'현재 평가액 합계 불일치');
 return {positions,cash,total:allocation.total};
}
export function compareHoldingsScenarios({allocation,baseDate,months,assumptions}={}){
 req(LONG_HORIZONS.includes(months),'전망기간 확인');
 const targetDate=scenarioTargetDate(baseDate,months),base=holdingsScenarioBase(allocation);
 req(Array.isArray(assumptions)&&assumptions.length===base.positions.length,'각 보유종목의 시나리오 가정 필요');
 const by=new Map();
 for(const a of assumptions){
  req(a&&typeof a.ticker==='string'&&!by.has(a.ticker)&&base.positions.some(p=>p.ticker===a.ticker)&&HOLDINGS_SCENARIOS.every(s=>Number.isFinite(a[s])&&a[s]>=-100&&a[s]<=10000),'종목별 가정은 -100~10000% 범위에서 모두 입력하세요.');
  by.set(a.ticker,a);
 }
 const scenarios=HOLDINGS_SCENARIOS.map(scenario=>{
  const rows=base.positions.map(p=>{
   const returnPct=by.get(p.ticker)[scenario],value=p.value*(1+returnPct/100);
   return {...p,returnPct,endValue:value,pnl:value-p.value};
  });
  const endValue=rows.reduce((n,r)=>n+r.endValue,base.cash),pnl=endValue-base.total,returnPct=100*pnl/base.total;
  req(Number.isFinite(endValue)&&endValue>=0&&Number.isFinite(returnPct),'가상 평가 범위 확인');
  return {scenario,rows,cash:base.cash,endValue,pnl,returnPct};
 });
 return {...base,baseDate,targetDate,months,scenarios,assumptionOnly:true,actualOrders:false,modelEligible:false,forecastVerified:false};
}
