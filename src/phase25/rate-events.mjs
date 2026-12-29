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
