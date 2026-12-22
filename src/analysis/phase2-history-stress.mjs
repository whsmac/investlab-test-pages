import {commonPriceWindow} from './phase2-allocation-replay.mjs';
import {scenarioTargetDate} from './phase2-long-scenarios.mjs';
import {drawdownRows,drawdownSummary} from '../market/pilot-visual-performance.mjs';

export const instruments=['TSLA','TQQQ','QLD','USD','BITU'];
const sum=a=>a.reduce((x,y)=>x+y,0);
const changes=a=>a.slice(1).map((x,i)=>x/a[i]-1);
function centered(a){
 const mean=sum(a)/a.length;
 return a.map(x=>x-mean);
}
const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));

function risk(symbol,values,dates,market,fxPct,cash=0){
 if(!values.every(x=>Number.isFinite(x)&&x>0))throw Error('평가액 범위 오류');
 const r=centered(changes(values)),variance=dot(r,r),scale=Math.sqrt(variance*dot(market,market));
 const daily=dates.map((date,i)=>({date,value:values[i]}));
 const dd=drawdownRows(daily,[['portfolio','value']]);
 const {mdd,mddDate}=drawdownSummary(dd,dates.at(-1));
 const trough=dates.indexOf(mddDate);
 const peak=mdd<0?dd.findLast((d,i)=>i<trough&&d.portfolio===0)?.date:null;
 const recovered=mdd<0?dd.find((d,i)=>i>trough&&d.portfolio===0)?.date:null;
 const price=values.at(-1)-values[0],fx=(values.at(-1)-cash)*fxPct/100;
 const volatility=100*Math.sqrt(variance/(r.length-1));
 if(![price+fx,volatility,scale,values.at(-1)+fx].every(Number.isFinite))throw Error('수익률 범위 오류');
 return {symbol,start:values[0],price,fx,end:values.at(-1)+fx,volatility,
  correlation:scale?Math.min(1,Math.max(-1,dot(r,market)/scale)):null,
  mdd,peak,trough:peak?mddDate:null,recovered,values};
}

export function historyStress(history,{baseDate,months,benchmark,amounts,cash=0,fxPct=0,groups={}}){
 const target=scenarioTargetDate(baseDate,months);
 if(!['NDX','SPX'].includes(benchmark)||!Number.isFinite(fxPct)||fxPct<=-100)throw Error('비교지수 또는 환율 가정 오류');
 const active=Object.keys(amounts);
 if(active.some(k=>!instruments.includes(k))||![cash,...Object.values(amounts)].every(x=>Number.isFinite(x)&&x>=0))throw Error('종목과 평가액을 확인하세요.');
 const symbols=active.filter(k=>amounts[k]>0);
 if(!symbols.length)throw Error('종목 평가액을 하나 이상 입력하세요.');
 const {dates,prices}=commonPriceWindow(history,[benchmark,...symbols],baseDate,target);
 const market=centered(changes(prices[benchmark]));
 const assets=symbols.map(k=>risk(k,prices[k].map(p=>p*amounts[k]),dates,market,fxPct));
 const values=dates.map((_,i)=>cash+sum(assets.map(a=>a.values[i])));
 const total=risk('전체',values,dates,market,fxPct,cash);
 const exposure=new Map();
 for(const k of symbols){
  const group=groups[k]?.trim()||'미분류';
  exposure.set(group,(exposure.get(group)||0)+amounts[k]);
 }
 const weight=x=>100*(x/total.start);
 return {dates,assets,total,benchmark,fxPct,cash,benchmarkPct:100*(prices[benchmark].at(-1)-1),
  leveragedPct:weight(sum(assets.filter(a=>a.symbol!=='TSLA').map(a=>a.start))),
  groups:[...exposure].map(([name,value])=>({name,pct:weight(value)})).sort((a,b)=>b.pct-a.pct)};
}

// Independent windows use the same initial weights, not the previous window's proceeds.
export function compareStressWindows(history,input,alternatives=[]){
 if(!Array.isArray(alternatives)||alternatives.length>2)throw Error('추가 비교는 두 구간까지 가능합니다.');
 const windows=[{baseDate:input.baseDate,fxPct:input.fxPct??0},...alternatives];
 if(new Set(windows.map(w=>w.baseDate)).size!==windows.length)throw Error('서로 다른 시작일을 지정하세요.');
 return windows.map(({baseDate,fxPct=0})=>{
  const run=historyStress(history,{...input,baseDate,fxPct});
  const p=run.total;
  return {...run,
   returnPct:100*(p.end/p.start-1),pricePct:100*p.price/p.start};
 });
}
