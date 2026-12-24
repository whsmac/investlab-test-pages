// D9-C8: user-supplied scheduled-event metadata; no automatic collection or alerts.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
import {normalizePublicEvidenceUrl} from './shared-evidence-review.mjs';
export const SCHEDULED_EVENTS_FORMAT='INVESTLAB_SCHEDULED_EVENTS_LOCAL_V1';
export const MAX_SCHEDULED_EVENT_BYTES=500000;
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const text=(v,n)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const fields=['id','version','title','category','scheduledDate','scheduledAt','recordedAt','status','sourceUrl'];
export function reviewScheduledEvents(packet,{asOf,consent=false,days=7}={}){
 req(consent===true&&instant(asOf)!==null&&[7,30].includes(days)&&exact(packet,['format','records'])&&packet.format===SCHEDULED_EVENTS_FORMAT&&Array.isArray(packet.records)&&packet.records.length<=500&&new TextEncoder().encode(JSON.stringify(packet)).length<=MAX_SCHEDULED_EVENT_BYTES,'예정 이벤트 자료 또는 이용조건 오류');
 const groups=new Map();
 for(const r of packet.records){
  req(exact(r,fields)&&typeof r.id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(r.id)&&Number.isSafeInteger(r.version)&&r.version>=1&&text(r.title,160)&&['monetary-policy','economic-release','earnings','other'].includes(r.category)&&day(r.scheduledDate)&&r.scheduledDate>='1990-01-01'&&instant(r.recordedAt)!==null&&['scheduled','cancelled'].includes(r.status),'예정 이벤트 규격 오류');
  req(r.scheduledAt===null||(instant(r.scheduledAt)!==null&&kstAlertDay(r.scheduledAt)===r.scheduledDate),'예정 시각과 한국시간 날짜 불일치');
  req(normalizePublicEvidenceUrl(r.sourceUrl)===r.sourceUrl,'정규화된 공개 출처 주소 필요');
  const list=groups.get(r.id)??[];list.push(r);groups.set(r.id,list);
 }
 const start=kstAlertDay(asOf),end=new Date(Date.parse(start)+(days-1)*86400000).toISOString().slice(0,10);
 const inRange=r=>r.scheduledDate>=start&&r.scheduledDate<=end;
 const latest=[],future=[],changes=[];
 for(const list of groups.values()){
  list.sort((a,b)=>a.version-b.version);
  for(const [i,r] of list.entries())req(r.version===i+1&&(!i||instant(r.recordedAt)>instant(list[i-1].recordedAt)&&r.category===list[0].category),'예정 이벤트 수정 이력 오류');
  const eligible=list.filter(r=>instant(r.recordedAt)<=instant(asOf));future.push(...list.filter(r=>instant(r.recordedAt)>instant(asOf)));
  if(!eligible.length)continue;
  latest.push(eligible.at(-1));
  for(let i=1;i<eligible.length;i++){
   const before=eligible[i-1],after=eligible[i];
   if(!inRange(before)&&!inRange(after))continue;
   const kind=before.status!==after.status?(after.status==='cancelled'?'cancelled':'restored'):
    before.scheduledDate!==after.scheduledDate||instant(before.scheduledAt)!==instant(after.scheduledAt)?'rescheduled':'metadata';
   changes.push({kind,before,after,latestVersion:eligible.at(-1).version});
  }
 }
 // Compare instants across UTC offsets. A date-only declaration has no inferred midnight.
 const byTime=(a,b)=>a.scheduledDate.localeCompare(b.scheduledDate)||
  Number(a.scheduledAt===null)-Number(b.scheduledAt===null)||
  (instant(a.scheduledAt)-instant(b.scheduledAt))||a.id.localeCompare(b.id);
 const active=latest.filter(r=>inRange(r)&&r.status==='scheduled').sort(byTime);
 const elapsed=active.filter(r=>r.scheduledAt!==null&&instant(r.scheduledAt)<instant(asOf));
 const rows=active.filter(r=>r.scheduledAt===null||instant(r.scheduledAt)>=instant(asOf));
 changes.sort((a,b)=>instant(b.after.recordedAt)-instant(a.after.recordedAt)||a.after.id.localeCompare(b.after.id));
 // Previous KST dates are review-only. No day-only record is assigned a release instant.
 const previousStart=new Date(Date.parse(start)-days*86400000).toISOString().slice(0,10);
 const previous=latest.filter(r=>r.status==='scheduled'&&r.scheduledDate>=previousStart&&r.scheduledDate<start)
  .sort((a,b)=>b.scheduledDate.localeCompare(a.scheduledDate)||byTime(a,b))
  .map(r=>({...r,recordTiming:r.scheduledAt===null?'unknown':
   instant(r.recordedAt)<instant(r.scheduledAt)?'before':'at-or-after'}));
 const ids=new Set(rows.map(r=>r.id));
 const snapshot={format:SCHEDULED_EVENTS_FORMAT,records:packet.records.filter(r=>ids.has(r.id)&&instant(r.recordedAt)<=instant(asOf))};
 return {start,end,previousStart,previous,changes:structuredClone(changes),elapsed:structuredClone(elapsed),rows:structuredClone(rows),snapshot:structuredClone(snapshot),futureVersionCount:future.length,cancelledCount:latest.filter(r=>r.status==='cancelled').length,sourceVerified:false,coverageVerified:false,actualAlertsEnabled:false,modelEligible:false,notices:[]};
}

// Retrospective review of the full selected market period. No alert generation.
export function compareScheduledDates(packet,market,{consent=false,scheduleAsOf=market.asOf}={}){
 req(Array.isArray(market.rows)&&(market.total===undefined||market.total===market.rows.length)&&
  (market.offset??0)===0&&(market.omittedCount??0)===0,'일정 대조에는 전체 시장 후보가 필요합니다.');
 const asOf=market.asOf;
 reviewScheduledEvents(packet,{asOf,consent});
 req(instant(scheduleAsOf)!==null,'일정 조회시각 확인');
 // Freeze versions at both reads. The event clock still belongs to the market review.
 const recordedThrough=instant(scheduleAsOf)<instant(asOf)?scheduleAsOf:asOf;
 const histories=new Map();
 for(const r of packet.records){
  if(instant(r.recordedAt)>instant(recordedThrough))continue;
  if(!histories.has(r.id))histories.set(r.id,[]);
  histories.get(r.id).push(r);
 }
 const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
 const matches=[],priorMatches=[];
 const audit=[];
 const disposition={total:histories.size,matched:0,cancelled:0,unknown:0,notDue:0,late:0,unmatched:0};
 function match(r,output,extra={}){
  const date=ny.format(new Date(r.scheduledAt));
  for(const event of market.rows){
   const observed=date===event.observationDate,confirmed=date===event.confirmationDate;
   if(!observed&&!confirmed)continue;
   output.push({date,id:r.id,version:r.version,title:r.title,scheduledAt:r.scheduledAt,scheduledDate:r.scheduledDate,recordedAt:r.recordedAt,sourceUrl:r.sourceUrl,
    ticker:event.ticker,key:event.key,eventTitle:event.title,observed,confirmed,...extra});
  }
 }
 for(const list of histories.values()){
  list.sort((a,b)=>a.version-b.version);
  const r=list.at(-1);
  // The last version strictly before each elapsed scheduled instant is
  // historical evidence only. Never revive it in the current tally.
  for(let i=0;i<list.length-1;i++){
   const prior=list[i],next=list[i+1],at=instant(prior.scheduledAt);
   if(prior.status!=='scheduled'||at===null||at>=instant(asOf)||
      instant(prior.recordedAt)>=at||instant(next.recordedAt)<at)continue;
   const change=next.status==='cancelled'?'cancelled':next.scheduledAt===null?'unknown':
    instant(next.scheduledAt)!==at?'rescheduled':'metadata';
   match(prior,priorMatches,{change,changedAt:next.recordedAt,nextVersion:next.version,
    nextScheduledAt:next.scheduledAt,latestVersion:r.version,latestStatus:r.status});
  }
  const begin=matches.length;
  let state;
  if(r.status!=='scheduled')state='cancelled';
  else if(!r.scheduledAt)state='unknown';
  else if(instant(r.scheduledAt)>=instant(asOf))state='notDue';
  else if(instant(r.recordedAt)>=instant(r.scheduledAt))state='late';
  else{
   match(r,matches);
   state=matches.length>begin?'matched':'unmatched';
  }
  disposition[state]++;
  audit.push({...r,state,versions:scheduleLineage(list),pairs:matches.length-begin,
   nyDate:r.scheduledAt?ny.format(new Date(r.scheduledAt)):null});
 }
 audit.sort((a,b)=>a.scheduledDate.localeCompare(b.scheduledDate)||a.id.localeCompare(b.id));
 const order=(a,b)=>instant(a.scheduledAt)-instant(b.scheduledAt)||a.id.localeCompare(b.id)||a.key.localeCompare(b.key);
 matches.sort(order);priorMatches.sort(order);
 const counts={
  schedules:new Set(matches.map(x=>x.id)).size,
  events:new Set(matches.map(x=>JSON.stringify([x.ticker,x.key]))).size,
  observed:0,confirmed:0,both:0
 };
 for(const x of matches)counts[x.observed&&x.confirmed?'both':x.observed?'observed':'confirmed']++;
 const events=eventScheduleAudit(market.rows,matches,priorMatches);
 return {recordedThrough,disposition,audit,events,matches,counts,priorMatches,priorVersions:new Set(priorMatches.map(x=>x.id+":"+x.version)).size,unknown:disposition.unknown,late:disposition.late,actualAlertsEnabled:false,modelEligible:false,notices:[]};
}

// One entry per market candidate. Keep multiple earlier versions under one schedule.
function eventScheduleAudit(rows,matches,priorMatches){
 const key=x=>JSON.stringify([x.ticker,x.key]);
 const byEvent=new Map(rows.map(x=>[key(x),new Map()]));
 for(const [pairs,current] of [[matches,true],[priorMatches,false]]){
  for(const x of pairs){
   const group=byEvent.get(key(x));
   if(!group.has(x.id))group.set(x.id,{id:x.id,current:null,prior:[]});
   const entry=group.get(x.id);
   const link={version:x.version,date:x.date,title:x.title,observed:x.observed,confirmed:x.confirmed};
   if(current)entry.current=link;else entry.prior.push(link);
  }
 }
 return rows.map(({key:id,ticker,title,observationDate,confirmationDate})=>{
  const schedules=[...byEvent.get(key({ticker,key:id})).values()];
  const current=schedules.filter(x=>x.current).length,prior=schedules.filter(x=>x.prior.length).length;
  const shared=schedules.filter(x=>x.current&&x.prior.length).length;
  const state=current?(prior?'both':'current'):(prior?'prior':'none');
  return {key:id,ticker,title,observationDate,confirmationDate,schedules,current,prior,shared,state};
 });
}

// Changes are relative to the superseded version, never the revised release time.
export function scheduleLineage(versions){
 return versions.map((x,i)=>{
  const before=versions[i-1];
  const changed=[];
  let timing=null,shiftMs=null;
  if(before){
   if(before.status!==x.status)changed.push(x.status==='cancelled'?'cancelled':'restored');
   if(before.scheduledDate!==x.scheduledDate)changed.push('date');
   const a=instant(before.scheduledAt),b=instant(x.scheduledAt);
   if(a!==b)changed.push('instant');
   if(before.title!==x.title)changed.push('title');
   if(before.sourceUrl!==x.sourceUrl)changed.push('source');
   if(before.status==='scheduled'){
    const at=instant(x.recordedAt);
    timing=a===null?'unknown':at<a?'before':at===a?'equal':'after';
    if(x.status==='scheduled'&&a!==null&&b!==null)shiftMs=b-a;
   }
  }
  return {...x,changed,timing,shiftMs};
 });
}

// Only the active versions already selected by reviewScheduledEvents enter this agenda.
export function scheduledAgenda(review,category='all'){
 const days=new Map();
 for(const x of review.rows){
  if(category!=='all'&&category!==x.category)continue;
  const date=x.scheduledDate;
  if(!days.has(date))days.set(date,{date,times:new Map(),untimed:[]});
  const day=days.get(date),at=instant(x.scheduledAt);
  if(at===null){day.untimed.push(x);continue;}
  if(!day.times.has(at))day.times.set(at,[]);
  day.times.get(at).push(x);
 }
 return Array.from(days.values(),({date,times,untimed})=>{
  const slots=Array.from(times,([at,items])=>({kst:new Date(at+9*3600000).toISOString().slice(11,23).replace(/\.000$/,''),items}));
  return {date,slots,untimed,total:slots.reduce((n,s)=>n+s.items.length,untimed.length),
   simultaneous:slots.filter(s=>s.items.length>1).length};
 });
}
