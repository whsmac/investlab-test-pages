import {drawdownRows,drawdownSummary} from '../market/pilot-visual-performance.mjs';
import {scenarioTargetDate} from './phase2-long-scenarios.mjs';
import {PATH_ASSETS,PATH_SCENARIOS,portfolioPathMonths} from './phase2-portfolio-paths.mjs';
import {compareAllocationFeePaths} from './phase2-allocation-strategies.mjs';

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
 if(history?.asOf&&history.asOf<target)throw Error('게시 기준일 이후는 비교할 수 없습니다.');
 const series=byAsset(k=>history?.series?.[keys[k]]?.rows);
 if(!PATH_ASSETS.every(k=>Array.isArray(series[k])))throw Error('기존 NDX·SPX·TQQQ 게시 이력이 필요합니다.');
 const data=byAsset(k=>new Map(series[k].filter(r=>r.date>=baseDate&&r.date<=target).map(r=>[r.date,r.close])));
 const dates=[...new Set(PATH_ASSETS.flatMap(k=>[...data[k].keys()]))].sort();
 if(dates[0]!==baseDate||elapsed(dates.at(-1),target)>6)throw Error('시작 관측일 또는 종료 구간이 부족합니다.');
 if(dates.some((d,i)=>i&&elapsed(dates[i-1],d)>7||PATH_ASSETS.some(k=>!Number.isFinite(data[k].get(d))||data[k].get(d)<=0)))throw Error('공통 관측이 끊겨 비교를 중단했습니다.');
 const targets=portfolioPathMonths(months).map(m=>checkpoint(baseDate,m));
 const cuts=targets.map(t=>dates.findLastIndex(d=>d<=t));
 if(cuts.some((i,j)=>i<=(cuts[j-1]??0)||elapsed(dates[i],targets[j])>6))throw Error('비교 시점이 부족합니다.');
 const prices=dates.map(d=>byAsset(k=>data[k].get(d)/data[k].get(baseDate)));
 const path=cuts.map(i=>byAsset(k=>100*(prices[i][k]-1)));
 let peak=1;
 const drops=prices.map(p=>{peak=Math.max(peak,p[buyAsset]);return 100*(1-p[buyAsset]/peak);});
 const states=[0,...cuts.slice(0,2)].map(i=>drops[i]>=config.dipThresholds[1]?'high':drops[i]>=config.dipThresholds[0]?'neutral':'low');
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
  return {...s,daily,dailyDrawdownPct:drawdown,worst:drawdown<0?mddDate:null,breached:-drawdown>lossLimitPct+1e-9};
 });
 const hold=strategies[0];
 return {baseDate,target,end:dates.at(-1),observations:dates.length,states,checkpoints:cuts.map(i=>dates[i]),
  strategies:strategies.map(s=>({...s,drawdownRelief:s.dailyDrawdownPct-hold.dailyDrawdownPct,
   ...allocationTradeoff(run.total,hold.finalValue,s.finalValue)})),
  actualOrders:false,modelEligible:false};
}
