import {consecutiveIndexCloses,nextIndexSession} from './index-sessions.mjs';

// Capture the public reference with the issue. Never backfill old records.
export function trendAnchor(rows){
 const history=rows.slice(-21);
 if(history.length!==21||!history.every((r,i)=>Number.isFinite(r.close)&&r.close>0&&(!i||
   (consecutiveIndexCloses(history[i-1],r,7)&&nextIndexSession(history[i-1].date)===r.date))))return;
 const {date,close}=history[0];
 return {date,close};
}
export function issueTrend(r){
 const anchor=r.trend20;
 if(!anchor||!Number.isFinite(anchor.close)||anchor.close<=0)return null;
 let date=anchor.date;
 for(let i=0;i<20&&date;i++)date=nextIndexSession(date);
 if(date!==r.date)return null;
 const base=r.values[0],target=r.values.at(-1);
 return {falling:base<anchor.close,up:target>base,change:100*(base/anchor.close-1),forecast:100*(target/base-1)};
}
export function trendLabel(r){
 const v=issueTrend(r);
 if(!v)return '발행 시점 20거래일 종가 기록 대기';
 return r.trend20.date+' → '+r.date+' · Yahoo Finance 보고 종가 기준 20거래일 '+v.change.toFixed(2)+'% · 만기 추정 '+v.forecast.toFixed(2)+'%';
}
// Compare the same set of rebound forecasts against holding the issue close.
export function reboundStats(samples){
 const up=samples.filter(s=>s.predicted>s.base);
 if(!up.length)return {n:0};
 const error=key=>up.reduce((sum,s)=>sum+100*Math.abs(s[key]/s.actual-1),0)/up.length;
 return {n:up.length,hits:up.filter(s=>s.actual>s.base).length,
  better:up.filter(s=>Math.abs(s.predicted-s.actual)<Math.abs(s.base-s.actual)).length,
  error:error('predicted'),hold:error('base')};
}
export function reboundText(s){
 return s.n?'반등 전망 '+s.n+'건 · 실제 상승 '+s.hits+'건 · 종가 유지보다 오차가 작은 경우 '+s.better+'건 · 평균 절대 오차율 '+s.error.toFixed(2)+'% (종가 유지 '+s.hold.toFixed(2)+'%)':'반등 전망 표본 없음';
}
export function fallingOutcomes(records,receipts){
 const samples=[];
 let n=0,down=0,captured=0,upForecasts=0,missed=0,through='';
 for(const r of [...records].sort((a,b)=>a.date.localeCompare(b.date))){
  const v=issueTrend(r),receipt=receipts.get(r);
  if(!v?.falling||receipt?.status!=='일치'||r.date<through)continue;
  through=receipt.date;
  samples.push({predicted:r.values.at(-1),base:r.values[0],actual:receipt.close});
  n++;
  if(v.up)upForecasts++;
  if(receipt.close>=r.values[0])continue;
  down++;
  if(v.up)missed++;
  if(r.values.at(-1)<r.values[0])captured++;
 }
 return {n,down,captured,upForecasts,missed,rebound:reboundStats(samples)};
}

// A replay from reported closes is not evidence of an alert being seen.
export function reboundTrace(r,points,threshold){
 const trend=issueTrend(r);
 if(!trend?.falling||!trend.up||!Number.isFinite(threshold)||threshold<=0)return null;
 const hits=points.filter(p=>p.i>0&&p.i<r.horizon&&100*(1-p.close/r.values[0])+4*Number.EPSILON*Math.max(100,threshold)>=threshold);
 return {first:hits[0]?.date,count:hits.length};
}
export function reboundCohorts(records,receipts,pointsFor){
 const groups=new Map();
 for(const r of [...records].sort((a,b)=>a.date.localeCompare(b.date))){
  if(!Array.isArray(r.reboundThresholds)||receipts.get(r)?.status!=='일치')continue;
  const points=pointsFor(r),receipt=receipts.get(r);
  if(points.length!==r.horizon||points.at(-1).date!==receipt.date||points.at(-1).close!==receipt.close)continue;
  for(const threshold of new Set(r.reboundThresholds)){
   const trace=reboundTrace(r,points,threshold);
   if(!trace)continue;
   const row=groups.get(threshold)??{threshold,n:0,hit:0,down:0,miss:0};
   if(row.through&&r.date<row.through)continue;
   row.through=receipt.date;
   row.n++;
   const down=receipt.close<r.values[0];
   if(trace.count){row.hit++;if(down)row.down++;}
   else if(down)row.miss++;
   groups.set(threshold,row);
  }
 }
 return [...groups.values()].sort((a,b)=>a.threshold-b.threshold);
}
