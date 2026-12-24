// D4 23-60,63,64,68,76: temporal candidate grouping, not causal inference or permanent archive.
import {splitEventRows,followEvent} from './phase2-event-discovery.mjs';
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const req=(x,m)=>{if(!x)throw Error(m);};
export const COMPOUND_VERSION='fixed-anchor-v1';
export const COMPOUND_KINDS=Object.freeze(['move','daily-ma','monthly-ma','ma-pair','ma-sequence','ma-failure','ma-slope','ma-order','ma-gap','first-decline','rebound-observed','near-peak-deceleration','rebound-failure-candidate','prior-low-broken','peak-recovered','rolling-breakout','observation-expired']);
const family=k=>k==='move'?'price-shock':k.startsWith('ma-')||k.endsWith('-ma')?'trend-structure':'peak-rebound';
const dirs=['up','down','flat'];
// 'events' are individual dated observations; retrospective clustered move objects must not enter.
export function groupCompoundEvents(rows,{ticker,from,to,events=[],moveHits=[],windowSessions=5}={}){
 req(['NDX','SPX'].includes(ticker)&&validDate(from)&&validDate(to)&&from<=to&&from>='2000-01-01','복합 연구 기간/지수 오류');
 req(Number.isInteger(windowSessions)&&windowSessions>=0&&windowSessions<=20,'묶음 관측일 조건 오류');
 req(Array.isArray(events)&&Array.isArray(moveHits)&&events.length+moveHits.length<=500000,'연구 후보 범위 오류');
 splitEventRows(rows);const groups=splitEventRows(rows.filter(r=>r.date<=to));
 const dates=new Map();groups.forEach((g,seg)=>g.forEach((r,i)=>dates.set(r.date,{seg,i})));
 const seen=new Map(),buckets=new Map();
 let pending=0,excluded=0,accepted=0,duplicateInputs=0;
 function add(s){
  const {id,kind,direction,observationDate,availableDate}=s;
  req(typeof id==='string'&&id.length>0&&id.length<=300&&COMPOUND_KINDS.includes(kind)&&dirs.includes(direction)&&validDate(observationDate)&&validDate(availableDate)&&observationDate<=availableDate,'후보 식별 오류');
  // Deduplicate every normalized candidate, including withheld ones; a conflicting ID cannot be hidden by the scope filter.
  const serialized=JSON.stringify(s);
  if(seen.has(id)){req(seen.get(id)===serialized,'동일 후보 ID 내용 충돌');duplicateInputs++;return;}
  seen.set(id,serialized);
  if(availableDate>to){pending++;return;}
  if(availableDate<from){excluded++;return;}
  const at=dates.get(availableDate),ob=dates.get(observationDate);
  req(at&&ob&&at.seg===ob.seg,'관측일 또는 자료 구간 불일치');
  accepted++;
  const key=[at.seg,availableDate,direction].join('|');
  if(!buckets.has(key))buckets.set(key,{...at,date:availableDate,direction,members:[]});
  buckets.get(key).members.push(s);
 }
 for(const h of moveHits){
  req(h?.ticker===ticker&&h.kind==='move'&&validDate(h.baseDate)&&h.baseDate<h.date&&Number.isInteger(h.window)&&h.window>0&&Number.isFinite(h.threshold)&&h.threshold>0&&Number.isFinite(h.returnPct),'개별 변동폭 관측 오류');
  if(h.date<=to&&h.date>=from){const a=dates.get(h.baseDate),b=dates.get(h.date);req(a&&b&&a.seg===b.seg&&b.i-a.i===h.window,'변동폭 기준일 불일치');}
  add({id:['MV',ticker,h.date,h.direction,h.window,h.threshold].join('-'),kind:'move',direction:h.direction,observationDate:h.date,availableDate:h.date,baseDate:h.baseDate,window:h.window,threshold:h.threshold,value:h.returnPct});
 }
 for(const e of events){
  req(e?.ticker===ticker&&e.kind!=='move','지수 불일치 또는 사후 집계 변동폭 입력 금지');
  const availableDate=e.kind==='monthly-ma'?e.confirmationDate:e.date;
  const criteria={};
  if(e.kind==='ma-gap'&&Number.isFinite(e.threshold))criteria.threshold=e.threshold;
  if(['ma-sequence','ma-order'].includes(e.kind)&&Array.isArray(e.periods))criteria.periods=[...e.periods];
  add({id:e.id,kind:e.kind,...criteria,direction:e.direction,observationDate:e.date,availableDate,period:e.period??null,longPeriod:e.longPeriod??null,value:Number.isFinite(e.gapPct)?e.gapPct:Number.isFinite(e.slopePct)?e.slopePct:Number.isFinite(e.peakDistancePct)?e.peakDistancePct:null});
 }
 const bySegment=new Map();
 for(const b of buckets.values()){const key=b.seg+'|'+b.direction;if(!bySegment.has(key))bySegment.set(key,[]);bySegment.get(key).push(b);}
 const clusters=[];
 for(const list of bySegment.values()){
  list.sort((a,b)=>a.i-b.i);
  let c=null;
  function finish(){
   if(!c)return;
   const members=c.days.flatMap(d=>d.members).sort((a,b)=>a.availableDate.localeCompare(b.availableDate)||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id));
   const kinds=[...new Set(members.map(m=>m.kind))].sort(),families=[...new Set(kinds.map(family))].sort();
   const first=c.days[0],last=c.days.at(-1);
   clusters.push({id:['CMP',COMPOUND_VERSION,ticker,first.direction,first.date,windowSessions].join('-'),ticker,kind:'compound',direction:first.direction,date:first.date,lastDate:last.date,spanSessions:last.i-first.i+1,signalDays:c.days.length,memberCount:members.length,distinctKindCount:kinds.length,kinds,families,members,signalDates:c.days.map(d=>d.date),follow:followEvent(groups[first.seg],first.i),modelEligible:false,calendarVerified:false,causalityVerified:false,permanentId:false});
  }
  for(const b of list){if(!c||b.i-c.days[0].i>windowSessions){finish();c={days:[b]};}else c.days.push(b);}
  finish();
 }
 clusters.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 return {version:COMPOUND_VERSION,ticker,windowSessions,clusters,coverage:{signalDays:buckets.size,uniqueMembers:accepted,pending,excluded,uniqueInputCandidates:seen.size,duplicateInputs},modelEligible:false};
}
// Shared observed signal date and direction only. Keep both index records and show relation, never merge or infer a common cause.
export function linkCompoundIndices(left,right){
 req(left?.ticker==='NDX'&&right?.ticker==='SPX'&&Array.isArray(left.clusters)&&Array.isArray(right.clusters),'지수 간 비교 오류');
 const byDay=new Map();
 for(const c of right.clusters)for(const d of c.signalDates)byDay.set(d+'|'+c.direction,c);
 const links=new Map();
 for(const a of left.clusters)for(const d of a.signalDates){
  const b=byDay.get(d+'|'+a.direction);if(!b)continue;
  const key=a.id+'|'+b.id;
  if(!links.has(key))links.set(key,{ndxId:a.id,spxId:b.id,direction:a.direction,sharedSignalDates:[],causalityVerified:false});
  links.get(key).sharedSignalDates.push(d);
 }
 return [...links.values()].sort((a,b)=>b.sharedSignalDates.at(-1).localeCompare(a.sharedSignalDates.at(-1))||a.ndxId.localeCompare(b.ndxId));
}

// Additional intersection of the chosen controls. The original temporal clusters
// keep their original anchors. Start this comparison only when all are known.
const controlKind=k=>family(k)==='peak-rebound'?'peak-rebound':k;
export function reviewCompoundIntersection(rows,compound,{required,prior=null,to,direction='both'}){
 const allowed=new Set(COMPOUND_KINDS.map(controlKind));
 req(Array.isArray(required)&&required.length>=2&&required.every(k=>allowed.has(k))&&new Set(required).size===required.length,'서로 다른 조건을 두 가지 이상 선택하세요.');
 req(validDate(to)&&(direction==='both'||dirs.includes(direction))&&(prior===null||required.includes(prior)),'복합조건 기준일 또는 선행 조건 오류');
 const byDate=new Map(),cases=[];
 for(const group of splitEventRows(rows.filter(r=>r.date<=to)))group.forEach((r,i)=>byDate.set(r.date,{group,i}));
 let incomplete=0,wrongOrder=0;
 for(const cluster of compound.clusters){
  if(cluster.date>to||direction!=='both'&&cluster.direction!==direction)continue;
  const first=new Map();
  for(const m of cluster.members){
   const kind=controlKind(m.kind);
   if(m.availableDate>to||!required.includes(kind))continue;
   if(!first.has(kind)||first.get(kind)>m.availableDate)first.set(kind,m.availableDate);
  }
  if(first.size!==required.length){incomplete++;continue;}
  const dates=[...first.values()].sort();
  if(prior!==null&&(first.get(prior)!==dates[0]||dates[0]===dates[1])){wrongOrder++;continue;}
  const confirmed=dates.at(-1),anchor=byDate.get(confirmed);
  req(anchor&&byDate.get(dates[0])?.group===anchor.group,'복합조건 관측 구간 불일치');
  cases.push({start:dates[0],confirmed,direction:cluster.direction,first:Object.fromEntries(first),
   follow:followEvent(anchor.group,anchor.i)});
 }
 return {cases,incomplete,wrongOrder,causalityVerified:false,modelEligible:false};
}
