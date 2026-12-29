import {releaseSessions,extendedCalendar} from './release-calendar.mjs';
import {yieldPairReader} from './tracker-model.mjs';

// One vote per observed session. No new indicator or inferred release value.
// Neutral sessions stay in the denominator so disagreement never magnifies a vote.
export function rateAdjustment(rows,path,items,coverage){
 if(!path.length||!coverage.used.some(r=>r.id==='us10y'&&!r.currentOnly))return null;
 const read=yieldPairReader(items);
 const sessions=[];
 for(const day of releaseSessions(rows,20,extendedCalendar)){
  const pair=read(day.previous,day.date);
  if(!pair)continue;
  const direction=day.change*pair.bp<0?Math.sign(day.change):0;
  sessions.push({...day,yield:pair,direction});
 }
 if(sessions.length<3)return null;
 const factors=path.map(v=>1-.25*sessions.filter(day=>day.direction*v<0).length/sessions.length);
 return {sessions,factors,paired:true};
}

// The second index is a confirmation, never an additional vote.
// Excluding a date removes all simultaneous releases from the denominator.
export function breadthAdjustment(rows,path,items,coverage,peer){
 if(!peer?.rows?.length||peer.rows.at(-1).date!==rows.at(-1)?.date)return null;
 const paired=rateAdjustment(rows,path,items,coverage);
 if(!paired)return null;
 const other=new Map(releaseSessions(peer.rows,20,extendedCalendar).map(d=>[d.date,d]));
 const sessions=[];
 for(const day of paired.sessions){
  const match=other.get(day.date);
  if(!match||match.previous!==day.previous)continue;
  const direction=day.direction===Math.sign(match.change)?day.direction:0;
  sessions.push({...day,peer:peer.symbol,peerChange:match.change,singleDirection:day.direction,direction});
 }
 if(sessions.length<3)return null;
 const factor=(list,v)=>1-.25*list.filter(d=>d.direction*v<0).length/list.length;
 const factors=path.map(v=>factor(sessions,v));
 if(sessions.length>3)for(const day of sessions){
  const rest=sessions.filter(d=>d!==day);
  day.withoutLast=factor(rest,path.at(-1));
  day.withoutClose=rows.at(-1).close*(1+path.at(-1)*day.withoutLast/100);
 }
 return {sessions,factors,paired:true,breadth:true};
}
