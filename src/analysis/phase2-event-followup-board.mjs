import {FOLLOW_WINDOWS,followEvent,splitEventRows} from './phase2-event-discovery.mjs';

// Read the discovery engine's horizon records. Never fill a gap from a later segment.
export function followupBoard(events,rows,{ticker,through,scopeEnd}){
 const prefix=rows.filter(r=>r.date<=through),positions=new Map();
 for(const group of splitEventRows(prefix)){
  const interrupted=group.at(-1).date<prefix.at(-1).date;
  group.forEach((r,i)=>positions.set(r.date,{group,i,interrupted}));
 }
 const last=prefix.at(-1)?.date;
 const daily=events.filter(e=>e.ticker===ticker&&e.follow?.some(f=>FOLLOW_WINDOWS.includes(f.sessions)));
 // A retry is identifiable only by an explicit event ID within this ticker.
 const groups=new Map();
 for(const event of daily){
  const key=typeof event.id==='string'&&event.id.trim()?event.id:Symbol();
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(event);
 }
 const targets=Array.from(groups.values(),copies=>{
  const event=copies[0],location=positions.get(event.date);
  const ambiguous=copies.some(e=>e.date!==event.date||e.kind!==event.kind||e.direction!==event.direction||e.period!==event.period);
  if(location&&!location.expected)location.expected=followEvent(location.group,location.i);
  return {event,copies,location,ambiguous};
 });
 const periods=FOLLOW_WINDOWS.map((sessions,index)=>{
  const counts={completed:0,pending:0,gap:0,unmatched:0,latest:0,afterScope:0};
  const records=targets.map(({event,copies,location,ambiguous})=>{
   const expected=location?.expected[index];
   // Require agreement with the actual input path, including its intermediate lows.
   const consistent=!ambiguous&&expected&&copies.every(e=>{
    const matches=e.follow.filter(f=>f.sessions===sessions);
    return matches.length===1&&['status','date','returnPct','maxDrawdownPct'].every(k=>matches[0][k]===expected[k]);
   });
   const follow=consistent?expected:null;
   let state='unmatched',remaining=null;
   if(location&&follow){
    const {group,i,interrupted}=location;
    const end=group[i+sessions];
    if(end&&follow.status==='observed'&&follow.date===end.date&&Number.isFinite(follow.returnPct)&&Number.isFinite(follow.maxDrawdownPct)){
     state='completed';
     if(end.date===last)counts.latest++;
     if(end.date>scopeEnd)counts.afterScope++;
    }else if(!end&&follow.status==='not-observed'){
     state=interrupted?'gap':'pending';
     if(!interrupted)remaining=sessions-(group.length-1-i);
    }
   }
   counts[state]++;
   return {event,ambiguous,state,remaining,observation:state==='completed'?follow:null};
  });
  return {sessions,counts,records};
 });
 return {ticker,periods,last,scopeEnd,total:targets.length,repeated:daily.length-targets.length,other:events.filter(e=>e.ticker===ticker).length-daily.length,calendarVerified:false};
}
