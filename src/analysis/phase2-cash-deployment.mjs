// D5 22-26/27/28: hypothetical single risky asset, no account or market data.
const req=(ok,m)=>{if(!ok)throw Error(m);};
const amount=x=>Number.isFinite(x)&&x>=0&&x<=1e15;
export function compareCashDeployment({total,cash,initialPrice,steps,targetUnits=null,goalPct=null,lossLimitPct=null}={}){
 req(amount(total)&&total>0&&amount(cash)&&cash<=total&&Number.isFinite(initialPrice)&&initialPrice>=0.01&&initialPrice<=1e9&&Array.isArray(steps)&&steps.length>=1&&steps.length<=12,'가상 자산 또는 경로 조건 오류');
 req(targetUnits===null||Number.isFinite(targetUnits)&&targetUnits>=0&&targetUnits<=1e20,'가상 목표수량 범위 오류');
 req(goalPct===null||Number.isFinite(goalPct)&&goalPct>=0&&goalPct<=10000,'가상 수익 목표 오류');
 req(lossLimitPct===null||Number.isFinite(lossLimitPct)&&lossLimitPct>=0&&lossLimitPct<=100,'가상 낙폭 한도 오류');
 let invested=0;
 for(const s of steps){
  req(s&&Number.isFinite(s.returnFromStartPct)&&s.returnFromStartPct>=-99.9&&s.returnFromStartPct<=10000&&Number.isFinite(s.reservePct)&&s.reservePct>=0&&s.reservePct<=100,'가격 또는 투입 비율 오류');
  invested+=s.reservePct;
 }
 req(invested<=100+1e-9,'초기 비축현금의 누적 투입 비율은 100% 이하여야 합니다.');
 const initialUnits=(total-cash)/initialPrice;
 let units=initialUnits,remaining=cash,peak=total,controlPeak=total,mdd=0,controlMdd=0;
 const rows=steps.map((s,i)=>{
  const price=initialPrice*(1+s.returnFromStartPct/100),purchase=Math.min(remaining,cash*s.reservePct/100);
  // Mark to market before purchase. Frictionless exchange changes composition, not value.
  const value=units*price+remaining,controlValue=initialUnits*price+cash;
  peak=Math.max(peak,value);controlPeak=Math.max(controlPeak,controlValue);
  mdd=Math.min(mdd,100*(value/peak-1));controlMdd=Math.min(controlMdd,100*(controlValue/controlPeak-1));
  units+=purchase/price;remaining=Math.max(0,remaining-purchase);
  const maxAdditionalUnits=remaining/price,rawGap=targetUnits===null?null:Math.max(0,targetUnits-units);
  const targetGap=rawGap===null?null:rawGap<=1e-12*Math.max(1,targetUnits)?0:rawGap;
  const targetCashNeeded=targetGap===null?null:targetGap*price;
  const targetCashShortfall=targetCashNeeded===null?null:Math.max(0,targetCashNeeded-remaining);
  return {step:i+1,price,returnFromStartPct:s.returnFromStartPct,reservePct:s.reservePct,purchase,units,cash:remaining,value,controlValue,difference:value-controlValue,maxAdditionalUnits,targetGap,targetCashNeeded,targetCashShortfall,targetMet:targetGap===null?null:targetGap===0,targetReachableAtStepPrice:targetGap===null?null:targetCashShortfall<=1e-12*Math.max(1,targetCashNeeded)};
 });
 const last=rows.at(-1),buyHoldUnits=total/initialPrice,buyHoldValue=buyHoldUnits*last.price;
 // A recovery requires an earlier observation below the original price.
 // Separate units bought on the recovery step from profit earned up to it.
 const recoveries=[];
 let below=null;
 for(const r of rows){
  if(r.returnFromStartPct<0){below??=r.step;continue;}
  if(below===null)continue;
  const priorUnits=rows[r.step-2].units;
  const lots=rows.slice(0,r.step).filter(x=>x.purchase>0).map(x=>({
   step:x.step,units:x.purchase/x.price,profit:x.purchase*(r.price/x.price-1)
  }));
  recoveries.push({below,step:r.step,price:r.price,priorUnits,added:r.purchase/r.price,
   units:r.units,cash:r.cash,value:r.value,vsCash:r.difference,vsFull:r.value-buyHoldUnits*r.price,
   unitsVsCash:r.units-initialUnits,unitsVsFull:r.units-buyHoldUnits,lots});
  below=null;
 }
 const comparisons=[
  {strategy:'staged',units,remainingCash:remaining,value:last.value},
  {strategy:'cash-held',units:initialUnits,remainingCash:cash,value:last.controlValue},
  {strategy:'fully-invested',units:buyHoldUnits,remainingCash:0,value:buyHoldValue}
 ].map(x=>({...x,returnPct:100*(x.value/total-1),unitDifferenceVsCashHeld:x.units-initialUnits,unitDifferenceVsFullyInvested:x.units-buyHoldUnits,valueDifferenceVsCashHeld:x.value-last.controlValue,valueDifferenceVsFullyInvested:x.value-buyHoldValue}));

 const objectives=comparisons.map(({strategy})=>{
  let high=total,worst=0;
  const trace=[{step:0,units:initialUnits,value:total,controlValue:total,price:initialPrice},...rows].map(r=>{
   const held=strategy==='staged'?r.units:strategy==='cash-held'?initialUnits:buyHoldUnits;
   const value=strategy==='staged'?r.value:strategy==='cash-held'?r.controlValue:r.step===0?total:buyHoldUnits*r.price;
   const returnPct=100*(value/total-1);
   high=Math.max(high,value);
   worst=Math.max(worst,100*(1-value/high));
   const quantity=targetUnits===null?null:held+1e-12*Math.max(1,targetUnits)>=targetUnits;
   const principal=returnPct>=-1e-9;
   const gain=goalPct===null?null:returnPct+1e-9>=goalPct;
   const within=lossLimitPct===null?null:worst<=lossLimitPct+1e-9;
   const joint=quantity===null||gain===null?null:quantity&&principal&&gain;
   return {step:r.step,held,value,returnPct,worst,quantity,principal,gain,within,joint,
    qualified:joint===null||within===null?null:joint&&within};
  });
  const first=key=>trace.find(x=>x[key])?.step??null;
  const firstJoint=first('joint');
  return {strategy,trace,firstQuantity:first('quantity'),firstGain:first('gain'),firstJoint,
   firstQualified:first('qualified'),firstBreach:trace.find(x=>x.within===false)?.step??null,
   firstLost:firstJoint===null?null:trace.find(x=>x.step>firstJoint&&!x.joint)?.step??null};
 });
 return {objectives,goalPct,lossLimitPct,total,recoveries,unrecoveredFrom:below,targetUnits,initialCash:cash,initialUnits,rows,finalUnits:units,remainingCash:remaining,finalValue:last.value,controlValue:last.controlValue,fullyInvestedValue:buyHoldValue,unitChange:units-initialUnits,finalReturnPct:100*(last.value/total-1),comparisons,recoveredInitialPrice:last.price>=initialPrice,maxDrawdownPct:mdd,controlMaxDrawdownPct:controlMdd,assumptionOnly:true,modelEligible:false,actualOrders:false};
}
