import {readLocalSessionPacket,LOCAL_SESSION_CHECKPOINTS} from './phase2-forecast-local-sessions.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';

export function isScheduled(check,limit){
 return check.state==='pending'&&typeof check.target==='string'&&check.target>limit;
}

// Compare dates only. An input row has no publication timestamp, so it must never
// be promoted to an independently verified point-in-time observation.
export function reviewEventSessions(board,rows,packet,{consent=false,asOf,through}={}){
 const p=readLocalSessionPacket(packet,{consent,asOf});
 if(!['NDX','SPX'].includes(board.ticker)||p.exchange!==(board.ticker==='NDX'?'NASDAQ':'NYSE'))
  throw Error('선택 지수와 입력 거래소 대조 대상 불일치');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(through)||!Number.isFinite(Date.parse(through))||new Date(through).toISOString().slice(0,10)!==through)
  throw Error('사후 관측 기준일 확인');
 const cutoff=new Date(parseResearchInstant(asOf)-86400000).toISOString().slice(0,10);
 const limit=through<cutoff?through:cutoff;
 const index=new Map(p.sessions.map((d,i)=>[d,i]));
 const observed=rows.filter(r=>r.date<=limit&&Number.isFinite(r.close)&&r.close>0).map(r=>r.date);
 const positions=new Map(observed.map((d,i)=>[d,i]));
 const conflicts=LOCAL_SESSION_CHECKPOINTS.filter(c=>c.exchange===p.exchange&&c.date>=p.from&&c.date<=p.through&&c.date<=limit&&
  (c.expected==='session')!==index.has(c.date));
 function check(record,n){
  const start=record.event.date;
  if(record.ambiguous)return {state:'conflict'};
  if(start>limit)return {state:'pending'};
  if(start<p.from||start>p.through)return {state:'outside'};
  if(conflicts.some(c=>c.date===start))return {state:'checkpoint',date:start};
  const a=index.get(start),b=positions.get(start);
  if(a===undefined)return {state:'closed',date:start};
  if(b===undefined)return {state:'missing',date:start};
  const target=p.sessions[a+n];
  const end=[target??p.through,limit].sort()[0];
  const conflict=conflicts.find(c=>c.date>=start&&c.date<=end);
  if(conflict)return {state:'checkpoint',date:conflict.date,target};
  for(let j=1;j<=n;j++){
   const expected=p.sessions[a+j],actual=observed[b+j];
   if(actual&&actual<=end&&(!expected||actual<expected))return {state:'closed',date:actual,target};
   if(!expected)return {state:p.through<limit?'outside':'incomplete'};
   if(expected>limit)return target?{state:'pending',target}:{state:'incomplete'};
   if(actual!==expected)return {state:'missing',date:expected,target};
  }
  return {state:record.state==='completed'&&record.observation?.date===target?'aligned':'conflict',target};
 }
 // Assign each event/horizon once. A declared future date is not an observation.
 const schedule={aligned:0,scheduled:0,held:0,next:null,nextCount:0};
 const byTarget=new Map();
 const periods=board.periods.map(({sessions,records})=>{
  const checks=records.map(r=>check(r,sessions));
  for(const c of checks){
   if(c.state==='aligned'||(isScheduled(c,limit))){
    if(!byTarget.has(c.target))byTarget.set(c.target,{date:c.target,state:c.state,count:0,periods:{}});
    const group=byTarget.get(c.target);
    group.count++;
    group.periods[sessions]=(group.periods[sessions]??0)+1;
   }
   if(c.state==='aligned')schedule.aligned++;
   else if(isScheduled(c,limit)){
    schedule.scheduled++;
    if(!schedule.next||c.target<schedule.next){
     schedule.next=c.target;
     schedule.nextCount=0;
    }
    if(c.target===schedule.next)schedule.nextCount++;
   }else schedule.held++;
  }
  const aligned=checks.filter(c=>c.state==='aligned').length;
  const scheduled=checks.filter(c=>isScheduled(c,limit)).length;
  return {sessions,checks,aligned,scheduled,held:checks.length-aligned-scheduled};
 });
 const targets=[...byTarget.values()].sort((a,b)=>a.date.localeCompare(b.date));
 // The same record position represents one board event across all horizons.
 // A date indicates the reported blocker, not a new event or a verified closure.
 const issues=new Map();
 for(const p of periods){
  p.checks.forEach((c,i)=>{
   if(!c.date||!['missing','closed','checkpoint'].includes(c.state))return;
   const key=c.date+'|'+c.state;
   if(!issues.has(key))issues.set(key,{date:c.date,state:c.state,events:new Set(),count:0,periods:{}});
   const g=issues.get(key);
   g.events.add(i);g.count++;
   g.periods[p.sessions]=(g.periods[p.sessions]??0)+1;
  });
 }
 const blockers=Array.from(issues.values(),g=>({...g,events:g.events.size}))
  .sort((a,b)=>a.date.localeCompare(b.date)||a.state.localeCompare(b.state));
 return {periods,schedule,targets,blockers,limit,exchange:p.exchange,sourceRef:p.sourceRef,from:p.from,through:p.through,
  capturedAt:p.capturedAt,calendarVerified:false,modelEligible:false};
}
