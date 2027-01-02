import {issuedRank} from './period-rank.mjs';
import {validReceipt} from './records.mjs';

// Never infer historical ranks from today's study or pair separate issue times.
export function rankPairs(receipts){
 const batches=new Map(),pairs=[];
 for(const v of receipts){
  const r=v.record,s=issuedRank(r);
  if(!s||s.rank>2)continue;
  const key=JSON.stringify([r.symbol,r.horizon,r.date,r.created]);
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(v);
 }
 for(const batch of batches.values()){
  if(batch.length!==2||batch.some(v=>v.status!=='일치'||!validReceipt(v)))continue;
  const [a,b]=batch.sort((a,b)=>a.record.periodRank.rank-b.record.periodRank.rank);
  const lead=a.record,next=b.record;
  const x=issuedRank(lead),y=issuedRank(next);
  if(x.rank!==1||y.rank!==2||x.asOf!==y.asOf||x.points<=y.points||lead.model===next.model||
    a.date!==b.date||a.close!==b.close||lead.values[0]!==next.values[0])continue;
  const base=lead.values[0],close=a.close;
  const error=r=>100*Math.abs(r.values.at(-1)-close)/close;
  const hit=r=>Math.sign(r.values.at(-1)-base)===Math.sign(close-base);
  pairs.push({lead,next,date:a.date,close,hold:100*Math.abs(base-close)/close,
   first:error(lead),second:error(next),hit1:hit(lead),hit2:hit(next)});
 }
 return pairs.sort((a,b)=>a.date.localeCompare(b.date));
}

export function pairSummary(pairs){
 const groups=new Map();
 for(const v of pairs){
  const {symbol,horizon,date}=v.lead;
  const key=JSON.stringify([symbol,horizon]);
  const g=groups.get(key)??{symbol,horizon,n:0,skipped:0,first:0,second:0,hold:0,hit1:0,hit2:0,secondWins:0};
  if(date<g.through){g.skipped++;continue;}
  g.n++;g.through=v.date;
  for(const k of ['first','second','hold','hit1','hit2'])g[k]+=Number(v[k]);
  g.secondWins+=Number(v.second<v.first);
  groups.set(key,g);
 }
 return [...groups.values()];
}
export function pairLabel(v){
 return v.lead.date+' 동시 발행 → '+v.date+' Yahoo Finance 보고 종가 '+v.close.toFixed(2)+
  ' · 오차율 1위 '+v.lead.model+' '+v.first.toFixed(3)+'% / 2위 '+v.next.model+' '+v.second.toFixed(3)+'% / 종가 유지 '+v.hold.toFixed(3)+'%';
}
