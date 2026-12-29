import {rollingBreadth,balanceReleases} from './rate-events.mjs';
import {companion,publishedSectors} from './current-signals.mjs';
import {receiptCalendar,h6Calendar} from './receipt-calendar.mjs';
import {releaseSessions} from './release-calendar.mjs';

// One additional market week gives both arms the same non-event controls.
// Do not assign a second release's closing return to the previous release.
export function matchedDays(sample,calendarDays){
 if(!sample||sample.omitted||!sample.sessions.length)return null;
 const known=new Set(calendarDays.map(d=>d.date));
 const next=new Map(sample.other.map(d=>[d.previous,d]));
 const same=[],later=[],skipped=[];
 for(const day of sample.sessions){
  const follow=next.get(day.date);
  if(!follow||known.has(follow.date)){
   skipped.push(day.date);
   continue;
  }
  same.push(day);
  later.push({...follow,events:day.events});
 }
 const other=sample.other.filter(d=>!known.has(d.date)&&!known.has(d.previous));
 const dates=[...same,...later,...other].map(d=>d.date);
 if(same.length<3||other.length<10||new Set(dates).size!==dates.length)return null;
 return {same,later,other,skipped};
}

export function releaseDelay(rows,items,coverage,estimates){
 const base=rows.at(-1),factors=coverage?.events?.factors;
 if(!coverage?.publicationDay||estimates.length!==10||factors?.length!==10||
    !factors.every(n=>Number.isFinite(n)&&n>0))return null;
 const quotes=publishedSectors(items,rows);
 if(!quotes||quotes.generatedOn!==coverage.publicationDay)return null;
 // Remove the existing adjustment before applying either alternative.
 const path=estimates.map(({close},i)=>100*(close/base.close-1)/factors[i]);
 const readCalendar=coverage.h6Calendar?h6Calendar:receiptCalendar;
 const sample=rollingBreadth(rows,path,items,coverage,companion(items,rows),25,readCalendar);
 const calendar=releaseSessions(rows,26,readCalendar(base.date));
 const pairs=matchedDays(sample,calendar);
 if(!pairs)return null;
 const {same,later,other,skipped}=pairs;
 const arm=sessions=>{
  const study=balanceReleases({sessions,other},path,undefined,true,quotes,true,true);
  if(!study)return null;
  return {closes:path.map((v,i)=>base.close*(1+v*study.factors[i]/100)),
   observations:study.sessions.map(d=>({date:d.date,change:d.change,peerChange:d.peerChange,bp:d.yield.bp,
    direction:d.direction,weight:d.share*d.strength*d.sectors.support}))};
 };
 const immediate=arm(same),delayed=arm(later);
 if(!immediate||!delayed)return null;
 return {date:base.date,immediate,delayed,skipped,controls:other.map(d=>d.date),events:same.map(d=>d.events)};
}

export function timingChoices(result){
 if(!result)return [];
 const calendar=new Set(result.events.flatMap(events=>events.flatMap(e=>e.ids)));
 return ['immediate','delayed'].map(key=>({key,calendar,ids:[],closes:result[key].closes}));
}
