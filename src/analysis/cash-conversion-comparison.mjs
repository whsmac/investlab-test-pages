// Read-only arithmetic, not a price forecast, execution instruction, or recommended allocation.
const req=(ok,m)=>{if(!ok)throw Error(m);},finite=Number.isFinite;
export function compareCashConversion(allocation,{target,conversionPct,declinePct,reboundPct}={}){
 req(allocation?.complete===true&&['USD','KRW'].includes(allocation.mode)&&finite(allocation.total)&&allocation.total>0&&Array.isArray(allocation.rows)&&allocation.rows.length<=200,'전체 평가자료 확인 필요');
 const stocks=allocation.rows.filter(x=>x.kind==='security'),cash=allocation.rows.filter(x=>x.kind==='cash');
 req(stocks.length>0&&cash.length<=1&&allocation.rows.every(x=>['security','cash'].includes(x.kind)&&finite(x.amount)&&x.amount>=0)&&stocks.every(x=>typeof x.ticker==='string'&&x.ticker.length>0&&finite(x.quantity)&&x.quantity>0)&&new Set(stocks.map(x=>x.ticker)).size===stocks.length,'보유자료 오류');
 req(Math.abs(allocation.rows.reduce((s,x)=>s+x.amount,0)-allocation.total)<=Math.max(1e-7,allocation.total*1e-10),'평가액 불일치');
 req(target==='ALL_SECURITIES'||stocks.some(x=>x.ticker===target),'가상 전환 대상 직접 선택 필요');
 req(finite(conversionPct)&&conversionPct>=0&&conversionPct<=100&&finite(declinePct)&&declinePct>=-100&&declinePct<=0&&finite(reboundPct)&&reboundPct>=0&&reboundPct<=1000,'비율 또는 가정 등락률 오류');
 const assets=target==='ALL_SECURITIES'?stocks:stocks.filter(x=>x.ticker===target);
 const selectedValue=assets.reduce((s,x)=>s+x.amount,0),initialCash=cash[0]?.amount??0,total=allocation.total;
 req(selectedValue>0,'대상 평가액 없음');
 const converted=selectedValue*conversionPct/100,afterCash=initialCash+converted,remaining=selectedValue-converted;
 const calculate=rate=>{
  const hold=total+selectedValue*rate/100,convert=total+remaining*rate/100,difference=-converted*rate/100;
  req([hold,convert,difference].every(finite)&&hold>=-1e-7&&convert>=-1e-7,'계산 범위 오류');
  return {assumedPct:rate,holdValue:Math.max(0,hold),convertedValue:Math.max(0,convert),holdChangePct:100*selectedValue*rate/100/total,convertedChangePct:100*remaining*rate/100/total,difference,lossAvoided:rate<=0?difference:null,upsideForgone:rate>=0?-difference:null};
 };
 // Apply the rebound to the reduced security balance only. Cash stays idle.
 const net=declinePct+reboundPct*((100+declinePct)/100);
 const sequential={...calculate(net),difference:net===0||converted===0?0:-converted*net/100,recoveryPct:declinePct===-100?null:Math.abs(100*declinePct)/(100+declinePct),
  missedRebound:converted*((100+declinePct)/100)*(reboundPct/100)};
 return {sequential,mode:allocation.mode,total,selectedValue,initialCash,conversionPct,converted,afterCash,remaining,initialCashPct:100*initialCash/total,afterCashPct:100*afterCash/total,decline:calculate(declinePct),rebound:calculate(reboundPct),canPost:false,modelEligible:false,executionEnabled:false};
}

// A single hypothetical sale before either move. No repurchase, interest or tax.
export function compareConversionCosts(allocation,options,alternativePct,feeBps){
 req(finite(feeBps)&&feeBps>=0&&feeBps<=10000,'전환 비용은 0~10000bp로 입력하세요.');
 req(options.conversionPct!==alternativePct,'다른 전환 비율을 입력하세요.');
 return [options.conversionPct,alternativePct].map(conversionPct=>{
  const r=compareCashConversion(allocation,{...options,conversionPct});
  const cost=r.converted*(feeBps/10000);
  const afterDrop=r.decline.difference-cost;
  const afterRecovery=r.sequential.difference-cost;
  const endingValue=r.sequential.convertedValue-cost;
  req([cost,afterDrop,afterRecovery,endingValue].every(finite)&&endingValue>=-1e-7,'전환 비용 계산 범위 오류');
  return {conversionPct,cost,afterDrop,missedRebound:r.sequential.missedRebound,
   afterRecovery,endingValue:Math.max(0,endingValue)};
 });
}
