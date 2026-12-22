import {boundedSessions,scheduledDay} from './phase2-bounded-sessions.mjs';
import {priorObservation,indexRows} from '../ledger/pilot-portfolio-history.mjs';
import {SAVED_SESSION_CHECKPOINTS} from './phase2-forecast-local-sessions.mjs';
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

// The same Phase 1 history and valuation convention as the portfolio dashboard.
// Observation dates are for retrospective valuation only, not release timestamps.
export function publishedFx(packet){
 if(packet?.format!=='PILOT_PUBLIC_HISTORY_V1'||!Array.isArray(packet.rows))throw Error('1단계 portfolio-public-history.json을 선택하세요.');
 const fx=indexRows(packet.rows.filter(r=>r.ticker==='USDKRW')).get('USDKRW');
 if(!fx?.length)throw Error('게시 환율 이력이 없습니다.');
 return fx;
}

function observedFx(rows,dates){
 if(rows===undefined)return null;
 return dates.map(d=>{
  const observation=priorObservation(rows,d);
  if(!observation)throw Error(d+' 기준 7일 이내 직전 환율이 없습니다.');
  return {date:observation.date,close:observation.close};
 });
}

function risk(symbol,values,dates,market,fxPct,cash=0,rates=null){
 const price=values.at(-1)-values[0];
 if(rates)values=values.map((v,i)=>cash+(v-cash)*(rates[i].close/rates[0].close));
 if(!values.every(x=>Number.isFinite(x)&&x>0))throw Error('평가액 범위 오류');
 const r=centered(changes(values)),variance=dot(r,r),scale=Math.sqrt(variance*dot(market,market));
 const daily=dates.map((date,i)=>({date,value:values[i]}));
 const dd=drawdownRows(daily,[['portfolio','value']]);
 const {mdd,mddDate}=drawdownSummary(dd,dates.at(-1));
 const trough=dates.indexOf(mddDate);
 const peak=mdd<0?dd.findLast((d,i)=>i<trough&&d.portfolio===0)?.date:null;
 const recovered=mdd<0?dd.find((d,i)=>i>trough&&d.portfolio===0)?.date:null;
 const fx=rates?values.at(-1)-values[0]-price:(values.at(-1)-cash)*fxPct/100;
 const end=rates?values.at(-1):values.at(-1)+fx;
 const volatility=100*Math.sqrt(variance/(r.length-1));
 if(![price+fx,volatility,scale,end].every(Number.isFinite))throw Error('수익률 범위 오류');
 return {symbol,start:values[0],price,fx,end,volatility,
  correlation:scale?Math.min(1,Math.max(-1,dot(r,market)/scale)):null,
  mdd,peak,trough:peak?mddDate:null,recovered,values};
}

export function historyStress(history,{baseDate,months,benchmark,amounts,cash=0,fxPct=0,groups={},fxRows}){
 const target=scenarioTargetDate(baseDate,months);
 if(!['NDX','SPX'].includes(benchmark)||!Number.isFinite(fxPct)||fxPct<=-100)throw Error('비교지수 또는 환율 가정 오류');
 const active=Object.keys(amounts);
 if(active.some(k=>!instruments.includes(k))||![cash,...Object.values(amounts)].every(x=>Number.isFinite(x)&&x>=0))throw Error('종목과 평가액을 확인하세요.');
 const symbols=active.filter(k=>amounts[k]>0);
 if(!symbols.length)throw Error('종목 평가액을 하나 이상 입력하세요.');
 const {dates,prices}=commonPriceWindow(history,[benchmark,...symbols],baseDate,target);
 const market=centered(changes(prices[benchmark]));
 const checkpoints=SAVED_SESSION_CHECKPOINTS.filter(c=>c.exchange===(benchmark==='NDX'?'NASDAQ':'NYSE')&&c.date>=baseDate&&c.date<=target);
 for(const c of checkpoints)if(dates.includes(c.date)!==(c.expected==='session'))throw Error(c.date+' 기존 거래일 근거와 충돌합니다.');
 const rates=observedFx(fxRows,dates);
 if(rates&&fxPct!==0)throw Error('일별 환율과 종료일 환율 가정은 동시에 적용할 수 없습니다.');
 if(rates)fxPct=100*(rates.at(-1).close/rates[0].close-1);
 // Use each ETF's own successive price relatives. Its quoted path already
 // embodies leverage, daily reset and tracking differences.
 const paths=symbols.map(k=>{
  if(k==='TSLA')return prices[k].map(p=>p*amounts[k]);
  const daily=[amounts[k]];
  for(let i=1;i<dates.length;i++){
   const value=daily[i-1]*(prices[k][i]/prices[k][i-1]);
   // Anchor rounding to the observed close so an exact high counts as recovery.
   const mark=prices[k][i]*amounts[k];
   if(!Number.isFinite(value)||Math.abs(value-mark)>1e-10*mark)throw Error('상품 일별 평가 범위 오류');
   daily.push(mark);
  }
  return daily;
 });
 const assets=symbols.map((k,i)=>risk(k,paths[i],dates,market,fxPct,0,rates));
 const values=dates.map((_,i)=>cash+sum(paths.map(a=>a[i])));
 const total=risk('전체',values,dates,market,fxPct,cash,rates);
 const exposure=new Map();
 for(const k of symbols){
  const group=groups[k]?.trim()||'미분류';
  exposure.set(group,(exposure.get(group)||0)+amounts[k]);
 }
 const weight=x=>100*(x/total.start);
 const regime=marketWindow(prices[benchmark]);
 const decline=portfolioDecline(total,assets,dates,rates,groups);
 const fxComparison=rates?compareFxDrawdowns(dates,total,risk('고정',values,dates,market,0,cash)):null;
 return {target,dates,rates,checkpoints,assets,total,decline,fxComparison,benchmark,fxPct,cash,benchmarkPct:regime.change,regime,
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

// Descriptive labels on completed windows only. A recovered sell-off is still a sell-off.
export function marketWindow(prices){
 if(!Array.isArray(prices)||prices.length<2||!prices.every(x=>Number.isFinite(x)&&x>0))throw Error('지수 관측 부족');
 let worst=0;
 for(let i=1;i<prices.length;i++){
  const peak=Math.max(...prices.slice(Math.max(0,i-20),i+1));
  worst=Math.min(worst,100*(prices[i]/peak-1));
 }
 const change=100*(prices.at(-1)/prices[0]-1);
 const type=worst<=-10+1e-10?'급락 포함':change>=5-1e-10?'상승':Math.abs(change)<=3+1e-10?'횡보':change<0?'하락':'완만한 상승';
 return {type,worst,change};
}

// Reuse the bounded exchange schedule from round 280, never extrapolate it.
export async function attachSessionCoverage(runs){
 const {from:start,to:end,early}=boundedSessions;
 return runs.map(r=>{
  const from=r.dates[0],to=r.target;
  if(from<start||to>end)return {...r,schedule:{status:'outside',from:start,to:end}};
  const expected=[];
  for(let d=Date.parse(from);d<=Date.parse(to);d+=86400000){
   const date=new Date(d),key=date.toISOString().slice(0,10);
   if(['scheduled','early'].includes(scheduledDay(key)))expected.push(key);
  }
  if(expected.length!==r.dates.length||expected.some((d,i)=>d!==r.dates[i]))throw Error(from+' 구간에서 예정 거래일과 공통 종가일이 다릅니다.');
  return {...r,schedule:{status:'matched',count:expected.length,early:expected.filter(d=>early.includes(d)).length}};
 });
}

// Do not sum drawdowns observed on different dates. The KRW cash balance
// is constant and stays in the denominator. Terminal-only FX is excluded.
function portfolioDecline(total,assets,dates,rates,groups){
 if(!total.peak)return null;
 const i=dates.indexOf(total.peak),j=dates.indexOf(total.trough);
 const k=total.recovered?dates.indexOf(total.recovered):dates.length-1;
 const opening=total.values[i],bottom=total.values[j],last=total.values[k];
 const byGroup=new Map();
 const items=assets.map(a=>{
  const name=groups[a.symbol]?.trim()||'미분류';
  const change=a.values[j]-a.values[i];
  const fx=rates?a.values[j]*(1-rates[i].close/rates[j].close):0;
  const gap=a.values[k]-a.values[i];
  const g=byGroup.get(name)??{name,change:0,gap:0};
  g.change+=change;g.gap+=gap;byGroup.set(name,g);
  return {symbol:a.symbol,name,change,price:change-fx,fx,points:100*change/opening,gap};
 });
 const losses=sum(items.map(x=>Math.max(0,-x.change)));
 const gains=sum(items.map(x=>Math.max(0,x.change)));
 if(Math.abs(gains-losses-(bottom-opening))>1e-10*opening||
    Math.abs(sum(items.map(x=>x.gap))-(last-opening))>1e-10*Math.max(last,opening))
  throw Error('동일 평가 구간의 손익 합계를 확인하세요.');
 return {items,groups:[...byGroup.values()],opening,bottom,losses,gains,change:bottom-opening,
  comparisonDate:dates[k],gap:last-opening,requiredPct:100*(opening/bottom-1)};
}

function compareFxDrawdowns(dates,daily,fixed){
 const view=x=>({mdd:x.mdd,peak:x.peak,trough:x.trough,recovered:x.recovered??null});
 function interval(anchor){
  if(!anchor.peak)return null;
  const i=dates.indexOf(anchor.peak),j=dates.indexOf(anchor.trough);
  const move=x=>100*(x.values[j]/x.values[i]-1);
  const dailyPct=move(daily),fixedPct=move(fixed);
  return {from:dates[i],to:dates[j],dailyPct,fixedPct,delta:dailyPct-fixedPct};
 }
 const same=daily.peak===fixed.peak&&daily.trough===fixed.trough;
 return {daily:view(daily),fixed:view(fixed),same,delta:daily.mdd-fixed.mdd,
  dailyWindow:interval(daily),fixedWindow:interval(fixed)};
}
