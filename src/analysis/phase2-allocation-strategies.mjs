// Six hypothetical allocation strategies on the same supplied group paths.
import {comparePortfolioPaths,PATH_ASSETS,PATH_SCENARIOS,portfolioPathMonths} from './phase2-portfolio-paths.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const percent=x=>Number.isFinite(x)&&x>=0&&x<=100;
const sum=a=>a.reduce((s,x)=>s+x,0);
// Ratios such as 100*(1-0.9) round down. Never turn a flat path into a signal.
export const reachesDip=(drop,threshold)=>drop>0&&drop+8*Number.EPSILON*100>=threshold;
export const STRATEGY_IDS=Object.freeze(['hold','fixed-cash','risk-cash','dip-staged','mixed','periodic']);
export const RISK_STATES=Object.freeze(['low','neutral','high','unknown']);
export function compareAllocationStrategies(input,config){return runAllocation(input,config,null);}
export function compareAllocationFeePaths(input,config,{feePct,consent=false}={}){
 req(consent===true&&Number.isFinite(feePct)&&feePct>=0&&feePct<=5,'가상 매매비용률 0~5% 입력 및 확인 필요');
 return runAllocation(input,config,feePct);
}
function runAllocation(input,config,feePct){
 const costMode=feePct!==null,rate=(feePct??0)/100;
 const base=comparePortfolioPaths(input),months=portfolioPathMonths(input.months),total=base.total,floor=input.reserveFloor;
 req(exact(config,['fixedCashPct','riskCashPct','riskStates','dipThresholds','mixWeights','rebalanceEvery'])&&percent(config.fixedCashPct),'전략 설정 오류');
 req(exact(config.riskCashPct,['low','neutral','high'])&&Object.values(config.riskCashPct).every(percent)&&config.riskCashPct.low<=config.riskCashPct.neutral&&config.riskCashPct.neutral<=config.riskCashPct.high,'가상 위험 상태별 현금 비율 순서 오류');
 req(exact(config.riskStates,PATH_SCENARIOS)&&PATH_SCENARIOS.every(s=>Array.isArray(config.riskStates[s])&&config.riskStates[s].length===3&&config.riskStates[s].every(x=>RISK_STATES.includes(x))),'사전 입력 위험 상태 오류');
 req(Array.isArray(config.dipThresholds)&&config.dipThresholds.length===2&&config.dipThresholds.every(x=>percent(x)&&x>0)&&config.dipThresholds[0]<config.dipThresholds[1],'하락 기준 2개를 오름차순 입력');
 req(exact(config.mixWeights,[...PATH_ASSETS,'cash'])&&Object.values(config.mixWeights).every(percent)&&Math.abs(sum(Object.values(config.mixWeights))-100)<1e-8&&[1,2,3].includes(config.rebalanceEvery),'배분 비율 합계 100% 및 주기 확인');
 const results=PATH_SCENARIOS.map(scenario=>{
  const path=input.scenarios[scenario],states=config.riskStates[scenario];
  const strategies=STRATEGY_IDS.map(strategy=>{
   let units={...input.assets},cash=input.cash,peak=total,mdd=0,assetPeak=1,previousDrawdown=0,triggered=new Set(),turnover=0,fees=0;
   const vals=prices=>Object.fromEntries(PATH_ASSETS.map(k=>[k,units[k]*prices[k]]));
   const net=prices=>cash+sum(Object.values(vals(prices)));
   // Target allocations preserve the cash floor when feasible; unavailable groups are never purchased.
   function allocate(prices,cashPct,weights){
    const old=vals(prices),v=net(prices),targetCash=Math.min(v,Math.max(floor,v*cashPct/100));
    const usable=PATH_ASSETS.filter(k=>prices[k]>0),w=usable.map(k=>weights[k]),ws=sum(w);
    if(rate>0){
     // Solve post-fee wealth + gross trading cost = pre-trade wealth.
     // Target weights and cash floor are based on post-fee wealth.
     const target=wealth=>{const c=ws<=0?wealth:Math.min(wealth,Math.max(floor,wealth*cashPct/100));const values=Object.fromEntries(PATH_ASSETS.map(k=>[k,ws>0&&prices[k]>0?(wealth-c)*weights[k]/ws:0]));return {c,values,trade:sum(PATH_ASSETS.map(k=>Math.abs(values[k]-old[k])))};};
     let lo=0,hi=v;for(let i=0;i<64;i++){const mid=(lo+hi)/2;if(mid+rate*target(mid).trade>v)hi=mid;else lo=mid;}
     const t=target(lo),fee=t.trade*rate;
     for(const k of usable)units[k]=t.values[k]/prices[k];
     cash=Math.max(0,v-fee-sum(Object.values(t.values)));turnover+=t.trade;fees+=fee;return;
    }
    if(ws<=0){for(const k of PATH_ASSETS)if(prices[k]>0)units[k]=0;cash=v;}
    else {for(const k of PATH_ASSETS)if(prices[k]>0)units[k]=(v-targetCash)*weights[k]/ws/prices[k];cash=targetCash;}
    turnover+=sum(PATH_ASSETS.map(k=>Math.abs(units[k]*prices[k]-old[k])));
   }
   function cashTarget(prices,target){const old=vals(prices);const weights=sum(Object.values(old))>0?old:input.assets;allocate(prices,target,weights);}
   const startPrices=Object.fromEntries(PATH_ASSETS.map(k=>[k,1]));
   if(strategy==='fixed-cash')cashTarget(startPrices,config.fixedCashPct);
   if(strategy==='mixed'||strategy==='periodic')allocate(startPrices,config.mixWeights.cash,config.mixWeights);
   const initialCash=cash,initialTurnover=turnover,initialFee=fees,initialValue=net(startPrices),initialValues={...vals(startPrices),cash};
   const initialAllocation={values:initialValues,total:initialValue,weights:Object.fromEntries(Object.entries(initialValues).map(([k,v])=>[k,initialValue>0?100*v/initialValue:null]))};
   if(costMode)mdd=Math.min(mdd,100*(initialValue/total-1));
   let previousValue=initialValue,previousBuyPrice=1;
   const rows=path.map((s,i)=>{
    const prices=Object.fromEntries(PATH_ASSETS.map(k=>[k,1+s[k]/100])),before=net(prices),priorTurnover=turnover,priorFee=fees,priorCash=cash;let action='hold',purchase=0,signal=null;
    if(strategy==='fixed-cash'){cashTarget(prices,config.fixedCashPct);action='fixed-cash';}
    if(strategy==='risk-cash'){signal=states[i];if(signal!=='unknown'){cashTarget(prices,config.riskCashPct[signal]);action='prior-risk';}else action='unknown-skip';}
    if(strategy==='periodic'&&(i+1)%config.rebalanceEvery===0){allocate(prices,config.mixWeights.cash,config.mixWeights);action='rebalance';}
    const triggeredNow=[];
    if(strategy==='dip-staged'){
     for(const [j,threshold] of config.dipThresholds.entries())if(!triggered.has(j)&&reachesDip(previousDrawdown,threshold)){
      if(prices[input.buyAsset]>0){const amount=Math.min(Math.max(0,cash-floor)/(1+rate),base.deployable/2);units[input.buyAsset]+=amount/prices[input.buyAsset];cash-=amount*(1+rate);purchase+=amount;turnover+=amount;fees+=amount*rate;triggered.add(j);triggeredNow.push(threshold);action='prior-dip';}
      else action='zero-price-skip';
     }
    }
    const values=vals(prices),value=net(prices);req(Number.isFinite(value)&&Math.abs(value+fees-priorFee-before)<=1e-8*Math.max(1,before)&&cash>=-1e-8*Math.max(1,before),'가상 자산 보존 오류');
    peak=Math.max(peak,value);const drawdownPct=100*(value/peak-1);mdd=Math.min(mdd,drawdownPct);
    const priorDrawdownPct=previousDrawdown;assetPeak=Math.max(assetPeak,prices[input.buyAsset]);previousDrawdown=100*(1-prices[input.buyAsset]/assetPeak);
    const selectedAssetChangePct=previousBuyPrice>0?100*(prices[input.buyAsset]/previousBuyPrice-1):null;
    const preTradeValueChange=before-previousValue,cashChange=cash-priorCash;
    previousValue=value;previousBuyPrice=prices[input.buyAsset];
    return {month:months[i],...(strategy==='dip-staged'?{triggeredNow}:{}),values,value,cash,priorCash,cashChange,preTradeValue:before,preTradeValueChange,selectedAssetChangePct,availableToBuy:Math.max(0,cash-floor),floorShortfall:Math.max(0,floor-cash),cashPct:value>0?100*cash/value:null,returnPct:100*(value/total-1),drawdownPct,action,signal,priorDrawdownPct,purchase,turnover:turnover-priorTurnover,...(costMode?{fee:fees-priorFee,cumulativeFee:fees}:{})};
   });
   const end=rows.at(-1);
   return {strategy,initialCash,initialAllocation,rows,finalValue:end.value,finalReturnPct:end.returnPct,maxDrawdownPct:mdd,remainingCash:end.cash,availableToBuy:end.availableToBuy,initialTurnover,subsequentTurnover:sum(rows.map(r=>r.turnover)),totalTurnover:turnover,...(costMode?{initialValue,initialFee,totalFee:fees,subsequentFee:fees-initialFee}:{ }),goalMet:end.returnPct+1e-9>=input.goalPct,lossLimitExceeded:-mdd>input.lossLimitPct+1e-9};
  });
  return {scenario,strategies:strategies.map(s=>({...s,differenceVsHold:s.finalValue-strategies[0].finalValue}))};
 });
 return {ticker:input.ticker,baseDate:input.baseDate,months:input.months,targetDate:base.targetDate,total,reserveFloor:floor,goalPct:input.goalPct,lossLimitPct:input.lossLimitPct,results,assumptionOnly:true,riskSource:'user-declared-prior-hypothesis',actualRiskLinked:false,actualHoldings:false,actualOrders:false,modelEligible:false,intraperiodDrawdownKnown:false,turnoverBasis:'gross-risk-asset-buy-plus-sell-not-net-cash',transactionCostsIncluded:costMode,...(costMode?{feePct,method:'self-financing-observed-point-fees',actualFees:false,taxesIncluded:false}:{})};
}

 // Static fee sensitivity on the unchanged gross trade path, not a self-financing rerun.
export function compareAllocationFeeSensitivity(input,config,{feePct,consent=false}={}){
 req(consent===true&&Number.isFinite(feePct)&&feePct>=0&&feePct<=5,'가상 매매비용률 0~5% 입력 및 확인 필요');
 return terminalSensitivity(compareAllocationStrategies(input,config),feePct);
}
function terminalSensitivity(gross,feePct){
 const rate=feePct/100;
 return {feePct,total:gross.total,method:'unchanged-gross-path-terminal-deduction',results:gross.results.map(p=>{
  const hold=p.strategies.find(s=>s.strategy==='hold');
  return {scenario:p.scenario,strategies:p.strategies.map(s=>{
   const initialFee=s.initialTurnover*rate,laterFee=s.subsequentTurnover*rate,estimatedFee=initialFee+laterFee;
   const terminalAfterFee=s.finalValue-estimatedFee;
   return {strategy:s.strategy,grossFinalValue:s.finalValue,initialFee,laterFee,estimatedFee,terminalAfterFee,terminalReturnPct:100*(terminalAfterFee/gross.total-1),differenceVsHold:terminalAfterFee-hold.finalValue,terminalFundingShortfall:Math.max(0,-terminalAfterFee)};
  })};
 }),feeAdjustedPath:null,feeAdjustedDrawdown:null,feeAdjustedCash:null,actualFees:false,taxesIncluded:false,modelEligible:false,actualOrders:false};
}

 // Exact hold versus initial mixed allocation, not a new simulator. Group differences sum to the total difference.
export function describeMixedAllocation(result,requestedWeights){
 const keys=[...PATH_ASSETS,'cash'];
 const pair=p=>[p.strategies.find(x=>x.strategy==='hold'),p.strategies.find(x=>x.strategy==='mixed')];
 const [a,b]=pair(result.results[0]);
 const initial=keys.map(k=>({asset:k,requestedMixedPct:requestedWeights[k],holdAmount:a.initialAllocation.values[k],mixedAmount:b.initialAllocation.values[k],holdPct:a.initialAllocation.weights[k],mixedPct:b.initialAllocation.weights[k]}));
 const paths=result.results.map(p=>{
  const [a,b]=pair(p),ar=a.rows.at(-1),br=b.rows.at(-1);
  const groups=keys.map(asset=>{const hold=asset==='cash'?ar.cash:ar.values[asset],mixed=asset==='cash'?br.cash:br.values[asset];return {asset,hold,mixed,difference:mixed-hold};});
  return {scenario:p.scenario,groups,holdValue:a.finalValue,mixedValue:b.finalValue,difference:b.finalValue-a.finalValue,holdReturnPct:a.finalReturnPct,mixedReturnPct:b.finalReturnPct,holdDrawdownPct:a.maxDrawdownPct,mixedDrawdownPct:b.maxDrawdownPct};
 });
 return {initial,paths,initialTotalHold:a.initialAllocation.total,initialTotalMixed:b.initialAllocation.total,requestedCashFloor:result.reserveFloor,transactionCostsIncluded:result.transactionCostsIncluded,assumptionOnly:true,actualHoldings:false,modelEligible:false};
}

 // Descriptive reserve formation at explicitly supplied checkpoints, not signal or a new strategy.
export function describeCashReserveFormation(result){
 const paths=result.results.map(p=>{
  const h=p.strategies.find(x=>x.strategy==='hold'),f=p.strategies.find(x=>x.strategy==='fixed-cash');
  const rows=f.rows.map((x,i)=>({month:x.month,selectedAssetChangePct:x.selectedAssetChangePct,preTradeValueChange:x.preTradeValueChange,cashBefore:x.priorCash,cashAfter:x.cash,cashChange:x.cashChange,holdCash:h.rows[i].cash,holdValue:h.rows[i].value,fixedValue:x.value,risingReserveObserved:x.selectedAssetChangePct===null?null:x.selectedAssetChangePct>1e-10&&x.cashChange>1e-10}));
  return {scenario:p.scenario,holdInitialCash:h.initialCash,fixedInitialCash:f.initialCash,rows,observedRisingReserveChecks:rows.filter(x=>x.risingReserveObserved===true).length,observedRisingChecks:rows.filter(x=>x.selectedAssetChangePct!==null&&x.selectedAssetChangePct>1e-10).length,holdFinalValue:h.finalValue,fixedFinalValue:f.finalValue};
 });
 return {paths,assumptionOnly:true,transactionCostsIncluded:result.transactionCostsIncluded,actualMarketRegime:null,actualRiskLinked:false,actualHoldings:false,modelEligible:false};
}

 // A descriptive constraint matrix on the same supplied hypothetical scenario results, never a recommendation.
export function describeAllocationGoalFit(result){
 const {goalPct,lossLimitPct,months}=result??{};
 req(result?.assumptionOnly===true&&result.actualHoldings===false&&result.actualOrders===false&&result.intraperiodDrawdownKnown===false&&Number.isFinite(goalPct)&&goalPct>=0&&goalPct<=10000&&percent(lossLimitPct)&&[3,6,12,24,36].includes(months),'가상 경로 목표·손실 조건 오류');
 req(Array.isArray(result.results)&&result.results.length===PATH_SCENARIOS.length&&PATH_SCENARIOS.every(k=>result.results.filter(p=>p.scenario===k).length===1),'가상 경로 집합 오류');
 for(const p of result.results)req(Array.isArray(p.strategies)&&p.strategies.length===STRATEGY_IDS.length&&STRATEGY_IDS.every(id=>p.strategies.filter(s=>s.strategy===id).length===1),'가상 전략 집합 오류');
 const rows=STRATEGY_IDS.map(strategy=>{
  const paths=PATH_SCENARIOS.map(scenario=>{
   const x=result.results.find(p=>p.scenario===scenario).strategies.find(s=>s.strategy===strategy);
   req(Number.isFinite(x.finalReturnPct)&&Number.isFinite(x.maxDrawdownPct)&&x.maxDrawdownPct<=1e-9&&x.maxDrawdownPct>=-100-1e-9,'가상 성과 오류');
   const goalMet=x.finalReturnPct+1e-9>=goalPct,lossWithin=-x.maxDrawdownPct<=lossLimitPct+1e-9;
   req(x.goalMet===goalMet&&x.lossLimitExceeded===!lossWithin,'가상 성과 조건 불일치');
   const goalShortfallPct=goalMet?0:goalPct-x.finalReturnPct,lossExcessPct=lossWithin?0:-x.maxDrawdownPct-lossLimitPct;
   return {scenario,finalReturnPct:x.finalReturnPct,observedDrawdownPct:x.maxDrawdownPct,goalMet,lossWithin,goalShortfallPct,lossExcessPct,status:goalMet?(lossWithin?'both':'goal-only'):(lossWithin?'loss-only':'neither')};
  });
  return {strategy,paths,bothCount:paths.filter(x=>x.status==='both').length,goalCount:paths.filter(x=>x.goalMet).length,lossWithinCount:paths.filter(x=>x.lossWithin).length,worstGoalShortfallPct:Math.max(...paths.map(x=>x.goalShortfallPct)),worstLossExcessPct:Math.max(...paths.map(x=>x.lossExcessPct))};
 });
 return {months,goalPct,lossLimitPct,rows,pathCount:PATH_SCENARIOS.length,transactionCostsIncluded:result.transactionCostsIncluded,feePct:result.transactionCostsIncluded?result.feePct:null,observedDrawdownOnly:true,assumptionOnly:true,recommendation:null,probability:null,actualHoldings:false,actualOrders:false,modelEligible:false};
}

// Both simulations originate from a single input. Terminal deduction has no drawdown path.
export function compareAllocationThresholds(input,config,options=null){
 const gross=compareAllocationStrategies(input,config);
 const before=describeAllocationGoalFit(gross);
 if(options===null)return {gross,before,net:null,fee:null,after:null,changes:null};
 const net=compareAllocationFeePaths(input,config,options);
 const after=describeAllocationGoalFit(net);
 const changes=[];
 for(const a of before.rows){
  const b=after.rows.find(row=>row.strategy===a.strategy);
  for(const x of a.paths){
   const y=b.paths.find(row=>row.scenario===x.scenario);
   if(x.status===y.status)continue;
   changes.push({strategy:a.strategy,scenario:x.scenario,from:x.status,to:y.status,
    goalChanged:x.goalMet!==y.goalMet,lossChanged:x.lossWithin!==y.lossWithin,
    returnDelta:y.finalReturnPct-x.finalReturnPct,
    depthDelta:Math.abs(y.observedDrawdownPct)-Math.abs(x.observedDrawdownPct)});
  }
 }
 return {gross,before,net,after,fee:terminalSensitivity(gross,net.feePct),changes};
}
