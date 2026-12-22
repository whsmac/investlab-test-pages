// Independent budget overlay on a fixed, already computed quarterly path.
// No reallocation or funding from hypothetical sale proceeds.
export function planReserveChecks(plan,result,strategy){
 const floor=result.reserveFloor;
 if(!Number.isFinite(floor)||floor<0||![1,3].includes(plan.months)||result.months!==3||
    plan.start!==result.baseDate||plan.ticker!==result.ticker||
    !Array.isArray(strategy.rows)||strategy.rows.length!==3||
    !strategy.rows.slice(0,plan.months).every((r,i)=>r.month===i+1))throw Error('계획 기간 현금 비교 기준 오류');
 const points=[strategy.initialCash,...strategy.rows.slice(0,plan.months).map(r=>r.cash)].map((cash,i)=>{
  const d=new Date(plan.start+'T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth()+i);
  return {cash,date:d.toISOString().slice(0,10)};
 });
 let cumulative=0,prior=plan.start;
 const steps=plan.steps.map((step,i)=>{
  if(step.date<prior||step.date>=points[plan.months].date||!Number.isFinite(step.budgetKrw)||step.budgetKrw<=0)
   throw Error('계획 기간 추가매수 단계 오류');
  // A first-of-month checkpoint may follow the planned purchase that day.
  const point=points.findLast(x=>x.date<step.date)??points[0];
  if(!Number.isFinite(point.cash)||point.cash<0)throw Error('비교 시점 현금 미확인');
  cumulative+=step.budgetKrw;
  prior=step.date;
  const available=Math.max(0,point.cash-floor);
  return {step:i+1,date:step.date,instrument:step.instrument,reference:point.date,
   cash:point.cash,reserveGap:Math.max(0,floor-point.cash),available,cumulative,
   shortage:Math.max(0,cumulative-available),remaining:Math.max(0,available-cumulative)};
 });
 return {steps,firstShort:steps.find(x=>x.shortage>1e-7)?.step??null,
  maxShortage:Math.max(0,...steps.map(x=>x.shortage)),actualOrders:false};
}
