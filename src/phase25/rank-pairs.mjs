import {issuedRank} from './period-rank.mjs';
import {issuedRoles} from './model-roles.mjs';
import {pairDirection,directionCounts,countDirections} from './pair-direction.mjs';
import {validReceipt,lateIssue} from './records.mjs';

// Never infer historical ranks from today's study or pair separate issue times.
function matchedBatches(entries){
 const batches=new Map(),pairs=[];
 for(const v of entries){
  const r=v.record,s=issuedRank(r);
  if(!s||s.rank>2)continue;
  const key=JSON.stringify([r.symbol,r.horizon,r.date,r.created]);
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(v);
 }
 for(const batch of batches.values()){
  if(batch.length!==2)continue;
  const [a,b]=batch.sort((a,b)=>a.record.periodRank.rank-b.record.periodRank.rank);
  const lead=a.record,next=b.record;
  const x=issuedRank(lead),y=issuedRank(next);
  if(x.rank!==1||y.rank!==2||x.asOf!==y.asOf||x.points<=y.points||lead.model===next.model||
    lead.values[0]!==next.values[0]||lateIssue(lead)||lateIssue(next))continue;
  pairs.push({a,b,lead,next});
 }
 return pairs;
}

export function issuePairs(records){
 return matchedBatches(records.map(record=>({record}))).map(({lead,next})=>({
  lead,next,direction:pairDirection(lead.values[0],lead.values.at(-1),next.values.at(-1))
 }));
}

export function pairInputs({lead,next}){
 const a=issuedRoles(lead),b=issuedRoles(next);
 if(!a||!b)return null;
 return a.map((v,i)=>({label:v.label,first:v,second:b[i]}));
}

export function predictionLabel({lead,next}){
 const base=lead.values[0];
 const label=r=>r.model+' '+r.values.at(-1).toFixed(2)+' ('+['하락','보합','상승'][Math.sign(r.values.at(-1)-base)+1]+')';
 return lead.date+' 기준 '+base.toFixed(2)+' · 만기 추정 1위 '+label(lead)+' / 2위 '+label(next);
}

export function rankPairs(receipts){
 const pairs=[];
 for(const {a,b,lead,next} of matchedBatches(receipts)){
  if(a.status!=='일치'||b.status!=='일치'||!validReceipt(a)||!validReceipt(b)||a.date!==b.date||a.close!==b.close)continue;
  const base=lead.values[0],close=a.close;
  const error=r=>100*Math.abs(r.values.at(-1)-close)/close;
  const hit=r=>Math.sign(r.values.at(-1)-base)===Math.sign(close-base);
  pairs.push({lead,next,date:a.date,close,hold:100*Math.abs(base-close)/close,
   first:error(lead),second:error(next),hit1:hit(lead),hit2:hit(next)});
 }
 return pairs.sort((a,b)=>a.date.localeCompare(b.date));
}

export function missedFall({lead,next,close}){
 const base=lead.values[0];
 return close<base&&lead.values.at(-1)>base&&next.values.at(-1)>base;
}

// Compare the original distances before display rounding. Equality is neutral.
export function pairVsHold({lead,next,close}){
 const hold=Math.abs(lead.values[0]-close);
 const compare=r=>Math.sign(Math.abs(r.values.at(-1)-close)-hold);
 const first=compare(lead),second=compare(next);
 return {first,second,bothLost:first>0&&second>0};
}

export function pairSummary(pairs){
 const groups=new Map();
 for(const v of pairs){
  const {symbol,horizon,date}=v.lead;
  const key=JSON.stringify([symbol,horizon]);
  const g=groups.get(key)??{symbol,horizon,n:0,skipped:0,first:0,second:0,hold:0,hit1:0,hit2:0,directions:directionCounts(),secondWins:0,missedFalls:0,better1:0,better2:0,bothLost:0};
  if(date<g.through){g.skipped++;continue;}
  g.n++;g.through=v.date;
  for(const k of ['first','second','hold','hit1','hit2'])g[k]+=Number(v[k]);
  countDirections(g.directions,v.lead.values[0],v.lead.values.at(-1),v.next.values.at(-1),v.close);
  const hold=pairVsHold(v);
  g.better1+=Number(hold.first<0);
  g.better2+=Number(hold.second<0);
  g.bothLost+=Number(hold.bothLost);
  g.missedFalls+=Number(missedFall(v));
  g.secondWins+=Number(v.second<v.first);
  groups.set(key,g);
 }
 return [...groups.values()];
}
export function pairLabel(v){
 return v.lead.date+' 동시 발행 → '+v.date+' Yahoo Finance 보고 종가 '+v.close.toFixed(2)+
  ' · 오차율 1위 '+v.lead.model+' '+v.first.toFixed(3)+'% / 2위 '+v.next.model+' '+v.second.toFixed(3)+'% / 종가 유지 '+v.hold.toFixed(3)+'%';
}
