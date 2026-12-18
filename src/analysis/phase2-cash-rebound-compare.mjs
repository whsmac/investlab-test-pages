import {compareCashDeployment} from './phase2-cash-deployment.mjs';
const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
export function compareCashRebound({total,initialPrice,cashPctA,cashPctB,declinePct,recoveryPct,reservePct,alternateRisePct}={}){
 if(!valid(total,1,1e15)||!valid(initialPrice,0.01,1e9)||![cashPctA,cashPctB,reservePct].every(n=>valid(n,0,100))||!valid(declinePct,0.1,99.9)||![recoveryPct,alternateRisePct].every(n=>valid(n,0,10000)))throw Error('총액·단가·현금 비중·가상 가격 경로의 입력 범위를 확인하세요.');
 const recoveryFromStartPct=100*((1-declinePct/100)*(1+recoveryPct/100)-1);
 // Use the same mark-to-market and purchase calculator for both strategies, and for the no-decline alternative.
 const strategies=[cashPctA,cashPctB].map((cashPct,i)=>{
  const cash=total*cashPct/100;
  const downUp=compareCashDeployment({total,cash,initialPrice,steps:[{returnFromStartPct:-declinePct,reservePct},{returnFromStartPct:recoveryFromStartPct,reservePct:0}]});
  const noDecline=compareCashDeployment({total,cash,initialPrice,steps:[{returnFromStartPct:alternateRisePct,reservePct:0}]});
  return {strategy:i===0?'A':'B',cashPct,initialCash:cash,initialUnits:downUp.initialUnits,fallValue:downUp.rows[0].value,purchasedCash:downUp.rows[0].purchase,purchasedUnits:downUp.rows[0].purchase/downUp.rows[0].price,finalUnits:downUp.finalUnits,normalizedFinalUnits:100*downUp.finalUnits*initialPrice/total,finalCash:downUp.remainingCash,recoveryValue:downUp.finalValue,recoveryProfit:downUp.finalValue-total,recoveryReturnPct:downUp.finalReturnPct,noDeclineValue:noDecline.finalValue,noDeclineProfit:noDecline.finalValue-total};
 });
 const [a,b]=strategies;
 return {total,initialPrice,fallPrice:initialPrice*(1-declinePct/100),recoveryPrice:initialPrice*(1-declinePct/100)*(1+recoveryPct/100),recoveryFromStartPct,strategies,recoveryValueDifferenceBMinusA:b.recoveryValue-a.recoveryValue,unitDifferenceBMinusA:b.finalUnits-a.finalUnits,noDeclineOpportunityCostBvsA:a.noDeclineValue-b.noDeclineValue,assumptionOnly:true,modelEligible:false,actualOrders:false};
}
