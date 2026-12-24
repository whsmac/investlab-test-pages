import {drawdownRows,drawdownSummary} from '../market/pilot-visual-performance.mjs';
import {scenarioTargetDate,LONG_HORIZONS} from './phase2-scenario-calendar.mjs';
import {PATH_ASSETS,PATH_SCENARIOS,portfolioPathMonths} from './phase2-portfolio-paths.mjs';
import {compareAllocationFeePaths,reachesDip} from './phase2-allocation-strategies.mjs';

const keys={growth:'NDX',defensive:'SPX',leveraged:'TQQQ'};
const byAsset=f=>Object.fromEntries(PATH_ASSETS.map(k=>[k,f(k)]));
const channels=x=>Object.fromEntries(PATH_SCENARIOS.map(k=>[k,x]));
const elapsed=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;

function checkpoint(base,months){
 const d=new Date(base+'T00:00:00Z'),day=d.getUTCDate();
 d.setUTCDate(1);
 d.setUTCMonth(d.getUTCMonth()+months);
 d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
 return d.toISOString().slice(0,10);
}

// Loss recovery stops at principal. Gains above principal are compared separately.
export function allocationTradeoff(total,hold,changed){
 if(![total,hold,changed].every(n=>Number.isFinite(n)&&n>=0)||total===0)throw Error('비교 평가액 오류');
 const lossReduction=Math.max(0,total-hold)-Math.max(0,total-changed);
 const gainChange=Math.max(0,changed-total)-Math.max(0,hold-total);
 return {lossReduction,gainChange,forgoneGain:Math.max(0,-gainChange)};
}

// Replay a single shared path. Checkpoint trades use only the prior state.
export function replayAllocation(history,input,config,feePct){
 const {baseDate,months,buyAsset,lossLimitPct}=input;
 const target=scenarioTargetDate(baseDate,months);
 const {dates,prices:scaled}=commonPriceWindow(history,Object.values(keys),baseDate,target);
 const prices=dates.map((_,i)=>byAsset(k=>scaled[keys[k]][i]));
 const targets=portfolioPathMonths(months).map(m=>checkpoint(baseDate,m));
 const cuts=targets.map(t=>dates.findLastIndex(d=>d<=t));
 if(cuts.some((i,j)=>i<=(cuts[j-1]??0)||elapsed(dates[i],targets[j])>6))throw Error('비교 시점이 부족합니다.');

 const path=cuts.map(i=>byAsset(k=>100*(prices[i][k]-1)));
 let peak=1;
 const drops=prices.map(p=>{peak=Math.max(peak,p[buyAsset]);return 100*(1-p[buyAsset]/peak);});
 const states=[0,...cuts.slice(0,2)].map(i=>reachesDip(drops[i],config.dipThresholds[1])?'high':reachesDip(drops[i],config.dipThresholds[0])?'neutral':'low');
 const run=compareAllocationFeePaths({...input,ticker:'NDX',plan:[0,0,0],scenarios:channels(path)},
  {...config,riskStates:channels(states)},{feePct,consent:true});
 const strategies=run.results[0].strategies.map(s=>{
  let start=0,values=s.initialAllocation.values,cash=s.initialCash;
  const daily=[];
  const mark=(value,date)=>daily.push({value,date,returnPct:100*(value/run.total-1)});
  mark(s.initialValue,baseDate);
  for(const [j,end] of cuts.entries()){
   const row=s.rows[j];
   for(let i=start+1;i<end;i++){
    mark(PATH_ASSETS.reduce((v,k)=>v+values[k]*prices[i][k]/prices[start][k],cash),dates[i]);
   }
   mark(row.value,dates[end]);
   values=row.values;cash=row.cash;start=end;
  }
  const dd=drawdownRows([{date:baseDate,value:run.total},...daily],[['portfolio','value']]).slice(1);
  const {mdd:drawdown,mddDate,complete}=drawdownSummary(dd,target);
  if(!complete)throw Error('일별 평가 경로 부족');
  // The initial principal is the pre-fee peak, including on day zero.
  const first=dd.findIndex(x=>-x.portfolio>lossLimitPct+1e-9);
  const breach=first<0?null:{
   date:daily[first].date,
   drawdownPct:dd[first].portfolio,
   recovered:dd.find((x,i)=>i>first&&x.portfolio>=-1e-9)?.date??null
  };
  const extraDepth=s.maxDrawdownPct-drawdown;
  if(extraDepth < -1e-8)throw Error('조정일과 일별 낙폭 불일치');
  return {...s,daily,dailyDrawdownPct:drawdown,worst:drawdown<0?mddDate:null,breached:first>=0,
   breach,missedAtCheckpoints:first>=0&&!s.lossLimitExceeded,extraDepth:Math.max(0,extraDepth),
   meetsBoth:s.goalMet&&first<0};
 });
 const hold=strategies[0];
 // Classify only after replay, using the unchanged portfolio as the common benchmark.
 const firstDecline=hold.daily.find((x,i,a)=>i>0&&x.value<a[i-1].value-run.total*1e-11)?.date??null;
 const trend=hold.finalReturnPct<=1e-9?'not-up':firstDecline?'rebounded':'unbroken';
 // Rebalancing moves money between sleeves. Only subsequent price moves
 // and direct fees change the difference in total wealth.
 function attribution(s){
  const contributions=byAsset(()=>0);
  const periods=cuts.map((end,j)=>{
   const start=j?cuts[j-1]:0;
   const opening=x=>j?x.rows[j-1].values:x.initialAllocation.values;
   const assets=byAsset(k=>(opening(s)[k]-opening(hold)[k])*(prices[end][k]/prices[start][k]-1));
   for(const k of PATH_ASSETS)contributions[k]+=assets[k];
   const fee=s.rows[j].fee-hold.rows[j].fee;
   return {from:dates[start],through:dates[end],assets,fee,
    delta:PATH_ASSETS.reduce((sum,k)=>sum+assets[k],0)-fee};
  });
  const fee=s.totalFee-hold.totalFee,initialFee=s.initialFee-hold.initialFee;
  const delta=PATH_ASSETS.reduce((sum,k)=>sum+contributions[k],0)-fee;
  if(!Number.isFinite(delta)||Math.abs(delta-s.differenceVsHold)>1e-8*Math.max(run.total,s.finalValue,hold.finalValue))
   throw Error('장기보유 대비 자산별 차액 합계 불일치');
  return {periods,contributions,initialFee,fee,delta};
 }
 const benchmark={trend,firstDecline,returnPct:hold.finalReturnPct};
 const staged=strategies.find(s=>s.strategy==='dip-staged');
 const dipReview=config.dipThresholds.map(threshold=>{
  const dailyIndex=drops.findIndex(drop=>reachesDip(drop,threshold));
  const execution=staged.rows.findIndex(row=>row.triggeredNow.includes(threshold));
  return {threshold,firstDaily:dates[dailyIndex]??null,
   observed:execution>0?dates[cuts[execution-1]]:null,execution:execution>0?dates[cuts[execution]]:null};
 });
 return {dipReview,benchmark,baseDate,target,end:dates.at(-1),observations:dates.length,states,checkpoints:cuts.map(i=>dates[i]),
  strategies:strategies.map(s=>({...s,attribution:attribution(s),drawdownRelief:s.dailyDrawdownPct-hold.dailyDrawdownPct,
   ...allocationTradeoff(run.total,hold.finalValue,s.finalValue)})),
  actualOrders:false,modelEligible:false};
}

function validDate(d){
 return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
}

// Both panels consume the same Phase 1 closes. No interpolation across gaps.
export function commonPriceWindow(history,tickers,baseDate,target){
 if(history?.asOf!=null&&(!validDate(history.asOf)||history.asOf<target))throw Error('게시 기준일을 확인하세요.');
 const data=new Map(),union=new Set();
 for(const ticker of tickers){
  const rows=history?.series?.[ticker]?.rows;
  if(!Array.isArray(rows))throw Error(ticker+' 게시 이력이 필요합니다.');
  const values=new Map();
  for(const r of rows){
   if(r?.date<baseDate||r?.date>target)continue;
   if(!validDate(r?.date)||values.has(r.date)||!Number.isFinite(r.close)||r.close<=0)throw Error(ticker+' 관측일 또는 종가 오류');
   values.set(r.date,r.close);
   union.add(r.date);
  }
  data.set(ticker,values);
 }
 const dates=[...union].sort();
 if(dates[0]!==baseDate||elapsed(dates.at(-1),target)>6)throw Error('시작 관측일 또는 종료 구간이 부족합니다.');
 if(dates.some((d,i)=>i&&elapsed(dates[i-1],d)>7)||[...data.values()].some(m=>m.size!==dates.length))throw Error('공통 관측이 끊겨 비교를 중단했습니다.');
 return {dates,prices:Object.fromEntries([...data].map(([k,m])=>[k,dates.map(d=>m.get(d)/m.get(baseDate))]))};
}


// Independent simulations. A longer period must not change a shorter period's
// trade dates or use its final holdings as the next opening allocation.
export function replayAllocationPeriods(history,input,config,feePct){
 return LONG_HORIZONS.map(months=>{
  const target=scenarioTargetDate(input.baseDate,months);
  try{
   const r=replayAllocation(history,{...input,months},config,feePct);
   const rows=r.strategies.map(s=>({
    strategy:s.strategy,finalValue:s.finalValue,returnPct:s.finalReturnPct,
    drawdownPct:s.dailyDrawdownPct,firstBreach:s.breach?.date??null,
    missedAtCheckpoints:s.missedAtCheckpoints,meetsBoth:s.meetsBoth,
    lossReduction:s.lossReduction,forgoneGain:s.forgoneGain,delta:s.differenceVsHold
   }));
   return {months,target,end:r.end,observations:r.observations,checkpoints:r.checkpoints,rows};
  }catch(e){
   if(!(e instanceof Error)||e instanceof TypeError||e instanceof ReferenceError)throw e;
   return {months,target,end:null,rows:[],reason:e.message};
  }
 });
}

// One independent run per block. No shared closing/opening price or carry.
export function replayAllocationBlocks(history,input,config,feePct){
 const {months}=input;
 let base=input.baseDate;
 scenarioTargetDate(base,months);
 const market=history?.series?.NDX?.rows;
 if(!Array.isArray(market))throw Error('NDX 게시 이력이 필요합니다.');
 const days=market.map(r=>r?.date).filter(validDate).sort();
 const limit=history.asOf??days.at(-1);
 if(!validDate(limit)||limit<base)throw Error('게시 기준일을 확인하세요.');
 const blocks=[];
 let stopped=null;
 while(base&&base<=limit){
  const target=scenarioTargetDate(base,months);
  if(target>limit){stopped=base+'부터 '+target+'까지 기간 미완료';break}
  try{
   const r=replayAllocation(history,{...input,baseDate:base},config,feePct);
   const free=feePct===0?r:replayAllocation(history,{...input,baseDate:base},config,0);
   const rows=r.strategies.map(s=>{
    const ref=free.strategies.find(x=>x.strategy===s.strategy);
    const last=s.rows.at(-1);
    const beforeDelta=last.preTradeValue-r.strategies[0].rows.at(-1).preTradeValue;
    const sign=v=>Math.abs(v)<=1e-10*Math.max(1,s.finalValue,ref.finalValue,last.preTradeValue)?0:Math.sign(v);
    const terminal={before:last.preTradeValue,after:last.value,fee:last.fee,beforeDelta,
     changed:sign(beforeDelta)!==sign(s.differenceVsHold)};
    return {strategy:s.strategy,returnPct:s.finalReturnPct,
    forgoneGain:s.forgoneGain,initialExtraCash:s.initialCash-r.strategies[0].initialCash,
    totalFee:s.totalFee,freeDelta:ref.differenceVsHold,freeReturn:ref.finalReturnPct,
    feeImpact:ref.finalValue-s.finalValue,terminal,relativeChanged:sign(s.differenceVsHold)!==sign(ref.differenceVsHold),
    lostBoth:ref.meetsBoth&&!s.meetsBoth,gainedBoth:!ref.meetsBoth&&s.meetsBoth,
    breachChanged:ref.breached!==s.breached,
    drawdownPct:s.dailyDrawdownPct,firstBreach:s.breach?.date??null,
    meetsBoth:s.meetsBoth,delta:s.differenceVsHold}});
   blocks.push({base,target,end:r.end,benchmark:r.benchmark,rows});
  }catch(e){
   if(!(e instanceof Error)||e instanceof TypeError||e instanceof ReferenceError)throw e;
   blocks.push({base,target,rows:[],reason:e.message});
  }
  base=days.find(d=>d>target);
  if((!base||base>limit||elapsed(target,base)>7)&&elapsed(target,limit)>7){
   stopped=target+' 이후 시장 관측 공백';break;
  }
  if(blocks.length>=200){stopped='최대 200구간까지 표시';break}
 }
 const included=blocks.filter(b=>b.rows.length);
 const summary=included.length<2?[]:included[0].rows.map(({strategy})=>{
  const rows=included.map(b=>b.rows.find(s=>s.strategy===strategy));
  const worst=rows.reduce((a,b)=>b.drawdownPct<a.drawdownPct?b:a);
  return {strategy,count:rows.length,met:rows.filter(x=>x.meetsBoth).length,
   lostBoth:rows.filter(x=>x.lostBoth).length,gainedBoth:rows.filter(x=>x.gainedBoth).length,
   relativeChanged:rows.filter(x=>x.relativeChanged).length,breachChanged:rows.filter(x=>x.breachChanged).length,
   terminalChanges:rows.filter(x=>x.terminal.changed).length,
   meanFee:rows.reduce((t,x)=>t+x.totalFee,0)/rows.length,
   meanImpact:rows.reduce((t,x)=>t+x.feeImpact,0)/rows.length,
   breaches:rows.filter(x=>x.firstBreach).length,worstDrawdown:worst.drawdownPct,
   worstStart:included[rows.indexOf(worst)].base,meanReturn:rows.reduce((t,x)=>t+x.returnPct,0)/rows.length};
 });
 const rising=['unbroken','rebounded'].map(trend=>{
  const selected=included.filter(b=>b.benchmark.trend===trend);
  const fixed=selected.map(b=>b.rows.find(s=>s.strategy==='fixed-cash'));
  // Do not count a reduction in starting cash as a reserve build.
  const reserves=fixed.filter(x=>x.initialExtraCash>1e-11*(input.cash+Object.values(input.assets).reduce((a,b)=>a+b,0)));
  const mean=key=>reserves.length<2?null:reserves.reduce((t,x)=>t+x[key],0)/reserves.length;
  return {trend,count:selected.length,reserves:reserves.length,meanForgone:mean('forgoneGain'),
   meanDelta:mean('delta'),meanFreeDelta:mean('freeDelta')};
 });
 return {blocks,included:included.length,summary,stopped,feePct,rising};
}

// Project existing common replay dates onto the original observed index closes.
// A strategy return, ETF close, future target, or nearest date is never an index observation.
export function replayReferenceIndexRows(history,replay,ticker){
 if(!['NDX','SPX'].includes(ticker))return [];
 const daily=replay?.strategies?.[0]?.daily,original=history?.series?.[ticker]?.rows;
 if(!Array.isArray(daily)||!Array.isArray(original))return [];
 const dates=new Set(daily.map(p=>p.date));
 return original.filter(p=>dates.has(p.date)&&p.date>=replay.baseDate&&p.date<=replay.end)
  .map(p=>({date:p.date,close:p.close})).sort((a,b)=>a.date.localeCompare(b.date));
}
