// Existing published prices only. Retrospective price-defined cycles, not economic regimes.
import {STRATEGY_IDS,reachesDip} from './phase2-allocation-strategies.mjs';
import {PATH_ASSETS} from './phase2-portfolio-paths.mjs';
import {commonPriceWindow} from './phase2-allocation-replay.mjs';
import {simulateMulticyclePath} from './phase2-multicycle-allocation-review.mjs';
const tickers={growth:'NDX',defensive:'SPX',leveraged:'TQQQ'};
const validDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().startsWith(x);
const req=(ok,msg)=>{if(!ok)throw Error(msg)};
const n=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
const sum=xs=>xs.reduce((a,b)=>a+b,0);
export const PRICE_CYCLE_DECLINE=20;
export function priceCycles(rows){
 if(!rows.length)return [];
 let peak=0,active=null;const cycles=[];
 for(let i=1;i<rows.length;i++){
  if(active){
   if(rows[i].close<rows[active.trough].close)active.trough=i;
   if(rows[i].close>=rows[peak].close){cycles.push({...active,end:i,complete:true});active=null;peak=i;}
   continue;
  }
  if(rows[i].close>=rows[peak].close){peak=i;continue;}
  if(reachesDip(100*(1-rows[i].close/rows[peak].close),PRICE_CYCLE_DECLINE))active={start:peak,qualification:i,trough:i};
 }
 if(active)cycles.push({...active,end:rows.length-1,complete:false});
 return cycles.map(c=>({...c,from:rows[c.start].date,qualified:rows[c.qualification].date,troughDate:rows[c.trough].date,through:rows[c.end].date,declinePct:100*(rows[c.trough].close/rows[c.start].close-1)}));
}
function windowResult(path,c){
 const initial=path[c.start].value,points=path.slice(c.start,c.end+1);let peak=initial,dd=0;
 for(const p of points){peak=Math.max(peak,p.value);dd=Math.min(dd,peak>0?100*(p.value/peak-1):0);}
 return {returnPct:initial>0?100*(points.at(-1).value/initial-1):null,drawdownPct:dd,startValue:initial,endValue:points.at(-1).value,cost:sum(points.slice(1).map(x=>x.cost))};
}
export function replayPriceCycles(history,input,settings,feePct,rebalanceEvery){
 const {baseDate,assets,cash,reserveFloor,buyAsset,lossLimitPct,goalPct}=input;
 req(validDay(baseDate)&&baseDate>='2000-01-01'&&validDay(history?.asOf)&&history.asOf>=baseDate,'2000년 이후 시작 관측일과 게시 기준일 필요');
 req(assets&&PATH_ASSETS.every(k=>n(assets[k],0,1e12))&&n(cash,0,1e12)&&sum(Object.values(assets))+cash>0&&n(reserveFloor,0,cash)&&PATH_ASSETS.includes(buyAsset)&&n(lossLimitPct,0,100)&&n(goalPct,-100,1e6),'초기 자산 및 비교 조건 오류');
 const {fixedCashPct,riskCashPct,dipThresholds,mixWeights}=settings;
 req(n(feePct,0,5)&&[20,60,120,240].includes(rebalanceEvery)&&n(fixedCashPct,0,100)&&riskCashPct&&['low','neutral','high'].every(k=>n(riskCashPct[k],0,100))&&riskCashPct.low<=riskCashPct.neutral&&riskCashPct.neutral<=riskCashPct.high,'일별 전략 조건 오류');
 req(Array.isArray(dipThresholds)&&dipThresholds.length===2&&dipThresholds.every(v=>n(v,0.000001,100))&&dipThresholds[0]<dipThresholds[1]&&mixWeights&&[...PATH_ASSETS,'cash'].every(k=>n(mixWeights[k],0,100))&&Math.abs(sum([...PATH_ASSETS,'cash'].map(k=>mixWeights[k]))-100)<1e-8,'배분 비율·하락 기준 오류');
 const active=PATH_ASSETS.filter(k=>assets[k]>0||mixWeights[k]>0||buyAsset===k),required=[...new Set(['NDX',...active.map(k=>tickers[k])])];
 const actualStart=Object.fromEntries(required.map(k=>[k,history?.series?.[k]?.rows?.[0]?.date??null]));
 const {dates,prices}=commonPriceWindow(history,required,baseDate,history.asOf);
 req(dates.length>=2,'공통 관측 두 개 이상 필요');
 // A selected role without price data blocks the entire comparison. Unused roles are omitted, never imputed.
 let peak=1;
 const rows=dates.map((date,i)=>{const levels=Object.fromEntries(active.map(k=>[k,prices[tickers[k]][i]]));peak=Math.max(peak,levels[buyAsset]);const decline=100*(1-levels[buyAsset]/peak);return {date,levels,cashReturnPct:0,riskState:reachesDip(decline,dipThresholds[1])?'high':reachesDip(decline,dipThresholds[0])?'neutral':'low'};});
 const q={assets,cash,reserveFloor,buyAsset,fixedCashPct,riskCashPct,dipThresholds,mixWeights,costBps:feePct*100,rebalanceEvery};
 const rules=STRATEGY_IDS.map(id=>simulateMulticyclePath(rows,q,id,active));
 const hold=rules[0],strategies=rules.map(s=>({...s,delta:s.finalValue-hold.finalValue,goalMet:s.returnPct>=goalPct,lossExceeded:-s.maxDrawdownPct>lossLimitPct+1e-9}));
 const cycles=priceCycles(dates.map((date,i)=>({date,close:prices.NDX[i]}))).map(c=>({...c,strategies:strategies.map(s=>({strategy:s.strategy,...windowResult(s.path,c)}))}));
 return {baseDate,through:dates.at(-1),sourceThrough:history.asOf,actualStart,active,observations:dates.length,feePct,rebalanceEvery,cycles,completed:cycles.filter(c=>c.complete).length,strategies,sourceMode:'existing-price-close',riskProxy:'prior-buy-asset-drawdown',actualOrders:false,modelEligible:false,calendarVerified:false,pointInTimeVerified:false};
}
