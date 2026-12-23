import {FOLLOW_WINDOWS,splitEventRows} from './phase2-event-discovery.mjs';

// Read the discovery engine's horizon records. Never fill a gap from a later segment.
export function followupBoard(events,rows,{ticker,through,scopeEnd}){
 const prefix=rows.filter(r=>r.date<=through),positions=new Map();
 for(const group of splitEventRows(prefix)){
  const interrupted=group.at(-1).date<prefix.at(-1).date;
  group.forEach((r,i)=>positions.set(r.date,{group,i,interrupted}));
 }
 const last=prefix.at(-1)?.date;
 const daily=events.filter(e=>e.ticker===ticker&&e.follow?.some(f=>FOLLOW_WINDOWS.includes(f.sessions)));
 const periods=FOLLOW_WINDOWS.map(sessions=>{
  const counts={completed:0,pending:0,gap:0,unmatched:0,latest:0,afterScope:0};
  const records=daily.map(event=>{
   const location=positions.get(event.date);
   const follow=event.follow.find(f=>f.sessions===sessions);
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
   return {event,state,remaining,observation:state==='completed'?follow:null};
  });
  return {sessions,counts,records};
 });
 return {ticker,periods,last,scopeEnd,total:daily.length,other:events.filter(e=>e.ticker===ticker).length-daily.length,calendarVerified:false};
}
