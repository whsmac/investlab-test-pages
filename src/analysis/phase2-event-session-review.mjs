import {selectOrderedIntervals} from './phase2-move-review-groups.mjs';
import {readLocalSessionPacket,LOCAL_SESSION_CHECKPOINTS} from './phase2-forecast-local-sessions.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';

export function isScheduled(check,limit){
 return check.state==='pending'&&typeof check.target==='string'&&check.target>limit;
}

// Compare dates only. An input row has no publication timestamp, so it must never
// be promoted to an independently verified point-in-time observation.
export function reviewEventSessions(board,rows,packet,{consent=false,asOf,through,agendaThrough=through}={}){
 const p=readLocalSessionPacket(packet,{consent,asOf});
 if(!['NDX','SPX'].includes(board.ticker)||p.exchange!==(board.ticker==='NDX'?'NASDAQ':'NYSE'))
  throw Error('선택 지수와 입력 거래소 대조 대상 불일치');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(through)||!Number.isFinite(Date.parse(through))||new Date(through).toISOString().slice(0,10)!==through)
  throw Error('사후 관측 기준일 확인');
 const cutoff=new Date(parseResearchInstant(asOf)-86400000).toISOString().slice(0,10);
 // A later schedule boundary may reveal absent closes. It never admits
 // later prices or events into a historical study.
 if(typeof agendaThrough!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(agendaThrough)||agendaThrough<through||
    !Number.isFinite(Date.parse(agendaThrough))||new Date(agendaThrough).toISOString().slice(0,10)!==agendaThrough)
  throw Error('후속 일정 대조일 확인');
 const priceLimit=through<cutoff?through:cutoff;
 const limit=agendaThrough<cutoff?agendaThrough:cutoff;
 const index=new Map(p.sessions.map((d,i)=>[d,i]));
 const observed=rows.filter(r=>r.date<=priceLimit&&Number.isFinite(r.close)&&r.close>0).map(r=>r.date);
 const positions=new Map(observed.map((d,i)=>[d,i]));
 const conflicts=LOCAL_SESSION_CHECKPOINTS.filter(c=>c.exchange===p.exchange&&c.date>=p.from&&c.date<=p.through&&c.date<=limit&&
  (c.expected==='session')!==index.has(c.date));
 function check(record,n){
  const start=record.event.date;
  if(record.ambiguous)return {state:'conflict'};
  if(start>priceLimit)return {state:'pending'};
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
 return {periods,schedule,targets,blockers,limit,priceLimit,sessions:p.sessions,exchange:p.exchange,sourceRef:p.sourceRef,from:p.from,through:p.through,
  capturedAt:p.capturedAt,calendarVerified:false,modelEligible:false};
}

// Preserve event identity by board index, including distinct signals on the same day.
function selectEventSamples(board,calendar){
 const common=new Set(),ready=board.periods.map(({sessions,records},j)=>{
  const period=calendar.periods[j];
  if(!period||period.sessions!==sessions||period.checks.length!==records.length)throw Error('후속 기간 대조 불일치');
  const indices=new Set();
  records.forEach(({state,observation:o,ambiguous},i)=>{
   const c=period.checks[i];
   if(c.state==='aligned'&&!ambiguous&&state==='completed'&&o?.date===c.target&&c.target<=calendar.limit&&
    Number.isFinite(o.returnPct)&&Number.isFinite(o.maxDrawdownPct))indices.add(i);
  });
  return indices;
 });
 for(const i of ready[0])if(ready.every(set=>set.has(i)))common.add(i);
 // Choose once over the longest window. Never reselect a different cohort for shorter horizons.
 const longest=board.periods.at(-1);
 const intervals=Array.from(common,id=>{
  const r=longest.records[id];
  return {id,baseDate:r.event.date,date:r.observation.date};
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.baseDate.localeCompare(b.baseDate)||a.id-b.id);
 const picked=selectOrderedIntervals(intervals,true);
 const cohorts={};
 for(const key of ['disjointReturns','disjointPrices']){
  cohorts[key]={included:new Set(picked[key]),excluded:new Map(picked[key+'Excluded'].map(e=>[e.id,e]))};
 }
 return {common,ready,cohorts};
}

export function alignedEventSamples(board,calendar){
 const {common,ready,cohorts}=selectEventSamples(board,calendar);
 function summary(records,indices){
  const values=Array.from(indices,i=>records[i].observation);
  const median=key=>{
   if(!values.length)return null;
   const a=values.map(x=>x[key]).sort((x,y)=>x-y),k=Math.floor(a.length/2);
   return a.length%2?a[k]:a[k-1]/2+a[k]/2;
  };
  return {n:values.length,medianReturn:median('returnPct'),medianDrawdown:median('maxDrawdownPct'),
   up:values.filter(x=>x.returnPct>0).length,down:values.filter(x=>x.returnPct<0).length,
   flat:values.filter(x=>x.returnPct===0).length};
 }
 const periods=board.periods.map(({sessions,records},j)=>({
  sessions,all:summary(records,ready[j]),common:summary(records,common),
  disjointReturns:summary(records,cohorts.disjointReturns.included),
  disjointPrices:summary(records,cohorts.disjointPrices.included)
 }));
 return {common,ready,periods,cohorts,calendarVerified:false,modelEligible:false};
}

// Current input only. A target date is not proof of when a record was published or read.
export function followupSince(board,calendar,samples,after){
 if(typeof after!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(after)||after<calendar.from||after>=calendar.limit||
    !Number.isFinite(Date.parse(after))||new Date(after).toISOString().slice(0,10)!==after)return null;
 const events={existing:new Set(),recent:new Set()},held=new Set(),ready=new Set();
 const periods=board.periods.map(({records,sessions},j)=>{
  const result={sessions,existing:new Set(),recent:new Set(),dueHeld:new Set()};
  // Unknown targets and blocked future windows cannot be assigned to a past interval.
  calendar.periods[j].checks.forEach((c,i)=>{
   if(!c.target||c.target<=after||c.target>calendar.limit||c.state==='aligned'||c.state==='pending')return;
   result.dueHeld.add(i);
   held.add(i);
  });
  for(const i of samples.ready[j]){
   const r=records[i];
   if(r.observation.date<=after)continue;
   const key=r.event.date<=after?'existing':'recent';
   result[key].add(i);
   events[key].add(i);ready.add(i);
  }
  return result;
 });
 const mixed=[...held].filter(i=>ready.has(i)).length;
 return {after,through:calendar.limit,periods,existing:events.existing.size,recent:events.recent.size,
  readyOnly:ready.size-mixed,mixed,heldOnly:held.size-mixed,dueEvents:ready.size+held.size-mixed,
  heldWindows:periods.reduce((n,p)=>n+p.dueHeld.size,0)};
}

// Hold prices, events and observation cutoff fixed; only the submitted calendar changes.
export function compareEventCalendars(board,rows,current,priorPacket,options){
 const prior=reviewEventSessions(board,rows,priorPacket,options);
 if(prior.exchange!==current.exchange||prior.limit!==current.limit||prior.priceLimit!==current.priceLimit||
    parseResearchInstant(prior.capturedAt)>=parseResearchInstant(current.capturedAt))
  throw Error('동일 거래소·기준일의 이전 확보 자료 필요');
 const from=prior.from>current.from?prior.from:current.from;
 const through=prior.through<current.through?prior.through:current.through;
 const commonRange=from<=through?{from,through}:null;
 const beforeDates=new Set(prior.sessions),afterDates=new Set(current.sessions);
 const dates=[];
 // A date beyond either declaration is unknown, never a change of trading status.
 for(const date of new Set([...beforeDates,...afterDates])){
  if(date<from||date>through||beforeDates.has(date)===afterDates.has(date))continue;
  dates.push({date,side:afterDates.has(date)?'current':'prior',future:date>current.limit});
 }
 dates.sort((a,b)=>a.date.localeCompare(b.date));
 const lowerBound=date=>{
  let l=0,r=dates.length;
  while(l<r){
   const mid=Math.floor((l+r)/2);
   if(dates[mid].date<date)l=mid+1;else r=mid;
  }
  return l;
 };
 const seen=new Set();
 const periods=current.periods.map((p,j)=>{
  const before=prior.periods[j];
  if(before.sessions!==p.sessions||before.checks.length!==p.checks.length)throw Error('후속 기간 대조 불일치');
  const changes=new Map(),counts={gained:0,lost:0,other:0,shifted:0};
  p.checks.forEach((next,i)=>{
   const old=before.checks[i];
   if(old.state===next.state&&old.target===next.target&&old.date===next.date)return;
   const kind=next.state==='aligned'?'gained':old.state==='aligned'?'lost':'other';
   const shifted=Boolean(old.target&&next.target&&old.target!==next.target);
   counts[kind]++;
   if(shifted)counts.shifted++;
   seen.add(i);
   const start=board.periods[j].records[i].event.date;
   const end=[old.target,next.target,old.date,next.date].filter(Boolean).sort().at(-1);
   const first=dates[lowerBound(start)];
   const firstDifference=first&&end&&first.date<=end?first:null;
   changes.set(i,{old:{...old},kind,shifted,firstDifference});
  });
  return {sessions:p.sessions,changes,counts};
 });
 // A new earlier eligible event can displace a later one whose own dates
 // never changed. Compare actual membership, not just cohort sizes.
 const previous=selectEventSamples(board,prior),latest=selectEventSamples(board,current);
 const membership={};
 for(const key of ['common','disjointReturns','disjointPrices']){
  const before=key==='common'?previous.common:previous.cohorts[key].included;
  const after=key==='common'?latest.common:latest.cohorts[key].included;
  const changes=new Map();
  for(const i of new Set([...before,...after])){
   if(before.has(i)===after.has(i))continue;
   const joined=after.has(i),other=joined?previous:latest;
   const exclusion=other.cohorts[key]?.excluded.get(i);
   changes.set(i,{joined,reason:exclusion?.reason??'incomplete',
    blockedByDate:exclusion?board.periods[0].records[exclusion.blockedBy].event.date:null});
  }
  membership[key]={before:before.size,after:after.size,changes};
 }
 return {membership,periods,commonRange,dates,events:seen.size,total:periods.reduce((n,p)=>n+p.changes.size,0),
  capturedAt:prior.capturedAt,from:prior.from,through:prior.through,sourceRef:prior.sourceRef,
  calendarVerified:false,modelEligible:false};
}
