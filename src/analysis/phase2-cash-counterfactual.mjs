// One hypothetical sale. No interest, re-entry, or order placement.
const bounded=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
export function checkCashAssumptions({cashPct,feeBps,adverseFillBps}){
 if(!bounded(cashPct,0,100)||!bounded(feeBps,0,1000)||!bounded(adverseFillBps,0,1000))throw Error('가상 비중·지연·비용·불리한 체결 가정 오류');
}
export function cashCounterfactual(reference,executionClose,endClose,scenario){
 checkCashAssumptions(scenario);
 if(![reference,executionClose,endClose].every(x=>Number.isFinite(x)&&x>0))throw Error('가상 전환 기준가 오류');
 const {cashPct,feeBps,adverseFillBps}=scenario;
 const fraction=cashPct/100;
 const grossCash=fraction*executionClose/reference;
 const netCash=grossCash*(1-adverseFillBps/10000)*(1-feeBps/10000);
 const costPct=100*(grossCash-netCash);
 const scenarioReturnPct=100*((1-fraction)*endClose/reference+netCash-1);
 return {costPct,scenarioReturnPct,deltaVsHoldPct:scenarioReturnPct-100*(endClose/reference-1)};
}
