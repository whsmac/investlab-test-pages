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
export function fallingOutcomes(records,receipts){
 let n=0,down=0,captured=0,upForecasts=0,missed=0,through='';
 for(const r of [...records].sort((a,b)=>a.date.localeCompare(b.date))){
  const v=issueTrend(r),receipt=receipts.get(r);
  if(!v?.falling||receipt?.status!=='일치'||r.date<through)continue;
  through=receipt.date;
  n++;
  if(v.up)upForecasts++;
  if(receipt.close>=r.values[0])continue;
  down++;
  if(v.up)missed++;
  if(r.values.at(-1)<r.values[0])captured++;
 }
 return {n,down,captured,upForecasts,missed};
}
