// D5 22-26/27/28: hypothetical single risky asset, no account or market data.
const req=(ok,m)=>{if(!ok)throw Error(m);};
const amount=x=>Number.isFinite(x)&&x>=0&&x<=1e15;
export function compareCashDeployment({total,cash,initialPrice,steps}={}){
 req(amount(total)&&total>0&&amount(cash)&&cash<=total&&Number.isFinite(initialPrice)&&initialPrice>=0.01&&initialPrice<=1e9&&Array.isArray(steps)&&steps.length>=1&&steps.length<=12,'가상 자산 또는 경로 조건 오류');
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
  return {step:i+1,price,returnFromStartPct:s.returnFromStartPct,reservePct:s.reservePct,purchase,units,cash:remaining,value,controlValue,difference:value-controlValue};
 });
 const last=rows.at(-1),buyHoldUnits=total/initialPrice,buyHoldValue=buyHoldUnits*last.price;
 const comparisons=[
  {strategy:'staged',units,remainingCash:remaining,value:last.value},
  {strategy:'cash-held',units:initialUnits,remainingCash:cash,value:last.controlValue},
  {strategy:'fully-invested',units:buyHoldUnits,remainingCash:0,value:buyHoldValue}
 ].map(x=>({...x,returnPct:100*(x.value/total-1),unitDifferenceVsCashHeld:x.units-initialUnits,unitDifferenceVsFullyInvested:x.units-buyHoldUnits,valueDifferenceVsCashHeld:x.value-last.controlValue,valueDifferenceVsFullyInvested:x.value-buyHoldValue}));

 return {total,initialCash:cash,initialUnits,rows,finalUnits:units,remainingCash:remaining,finalValue:last.value,controlValue:last.controlValue,fullyInvestedValue:buyHoldValue,unitChange:units-initialUnits,finalReturnPct:100*(last.value/total-1),comparisons,recoveredInitialPrice:last.price>=initialPrice,maxDrawdownPct:mdd,controlMaxDrawdownPct:controlMdd,assumptionOnly:true,modelEligible:false,actualOrders:false};
}
