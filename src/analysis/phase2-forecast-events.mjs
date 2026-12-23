// Reuse the existing event anchor exchange. Retrospective timing only.
import {validateAnchors} from './event-claim-context.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const DAY=86400000,RESEARCH_START='2000-01-01';
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const kstDay=t=>new Date(t+9*3600000).toISOString().slice(0,10);
// Shared import guard. Do not choose a newer source or combine divergent versions silently.
const canonicalPacket=p=>JSON.stringify([p.format,p.ticker,p.mode,p.source,p.calendar,p.data_as_of,p.first_observation,p.last_observation,p.observation_count,p.calendar_verified,p.first_available_verified,p.backtest_eligible,p.actual_alerts_enabled,p.events.map(e=>[e.id,e.observation_date,e.context_cutoff_date,e.kind])]);
export function validateEventAnchorSet(packets,{latestDate}={}){
 req(Array.isArray(packets)&&packets.length<=6&&day(latestDate),'이벤트 파일 최대 6개 및 기준일 확인');
 const seen=new Map();
 for(const p of packets){validateAnchors(p);req(p.data_as_of<=latestDate,'검토 기준일 이후 이벤트 자료');const key=p.ticker+'|'+p.mode,value=canonicalPacket(p);
  if(seen.has(key))throw Error((seen.get(key)===value?'동일 이벤트 파일 중복':'동일 지수·이벤트 유형의 서로 다른 자료 버전')+' · '+key+' · 한 파일만 선택하세요');
  seen.set(key,value);
 }
 return packets;
}
// Scoped research candidate reference, not a permanent identifier or source-version proof.
export function eventAnchorKey(ticker,id){req(['NDX','SPX'].includes(ticker)&&typeof id==='string'&&/^(DD|UP|MA)-/.test(id)&&day(id.slice(3)),'사건 참조 범위 오류');return ticker+'|'+id;}
export function forecastEventContext(packets,view,{ticker,from,to,asOf,kind='all',windowDays=3,relatedOnly=false,confirmation='retrospective',priorOnly=false}={}){
 const t=parseResearchInstant(asOf);
 req(typeof priorOnly==='boolean'&&['retrospective','confirmed','snapshot'].includes(confirmation)&&t!==null&&['NDX','SPX'].includes(ticker)&&day(from)&&day(to)&&from<=to&&['all','decline','surge','weekly','none'].includes(kind)&&[1,3,7].includes(windowDays)&&typeof relatedOnly==='boolean','이벤트 조회 조건 오류');
 req(Array.isArray(packets)&&packets.length<=6,'이벤트 파일 최대 6개');
 const today=kstDay(t),yesterday=new Date(Date.parse(today)-DAY).toISOString().slice(0,10);
 const through=to<yesterday?to:yesterday,events=[],coverage=[],researchFrom=from<RESEARCH_START?RESEARCH_START:from;
 validateEventAnchorSet(packets,{latestDate:today});
 // Only supplied observations inside the current chart range, never a fabricated previous session.
 const observedRows=view.observed.filter(o=>o.date>=researchFrom&&o.date<=through).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const observedByDate=new Map();
 let previous=null;
 for(const o of observedRows){
  if(!Number.isFinite(o.value)||o.value<=0){previous=null;continue;}
  const elapsed=previous?Date.parse(o.date)-Date.parse(previous.date):0;
  const change=elapsed>0&&elapsed<=7*DAY?(o.value/previous.value-1)*100:null;
  observedByDate.set(o.date,{value:o.value,prior:previous,change});
  previous=o;
 }
 for(const p of packets){
  if(p.ticker!==ticker||kind==='none'||(kind!=='all'&&p.mode!==kind)||p.last_observation<RESEARCH_START||through<researchFrom)continue;
  coverage.push({mode:p.mode,from:p.first_observation<RESEARCH_START?RESEARCH_START:p.first_observation,to:p.last_observation,source:p.source,calendar:p.calendar});
  for(const e of p.events){
   if(e.observation_date<researchFrom||e.observation_date>through||e.context_cutoff_date>yesterday)continue;
   const observed=observedByDate.get(e.observation_date),prior=observed?.prior;
   events.push({key:eventAnchorKey(p.ticker,e.id),id:e.id,date:e.observation_date,confirmationDate:e.context_cutoff_date,kind:e.kind,source:p.source,calendar:p.calendar,sourceAsOf:p.data_as_of,sourceFirstDate:p.first_observation,sourceLastDate:p.last_observation,observed:observed?.value??null,priorObservedDate:prior?.date??null,priorObservedValue:prior?.value??null,observedChangePct:observed?.change??null,causalImpactVerified:false});
  }
 }
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key));
 // Keep original numbering stable when filtering a retrospective list.
 const excluded={confirmation:0,snapshot:0};
 const numbered=events.map((e,i)=>({...e,number:i+1})).filter(e=>{
  if(confirmation==='retrospective')return true;
  if(e.confirmationDate>through){excluded.confirmation++;return false;}
  if(confirmation==='snapshot'&&e.sourceAsOf>through){excluded.snapshot++;return false;}
  return true;
 });
 // The retained anchors remain sorted by observation date, including same-day ties.
 const dates=numbered.map(e=>Date.parse(e.date));
 const relatedKeys=new Set();
 function nearby(date){
  const end=Date.parse(date),start=end-windowDays*DAY;
  let lo=0,hi=dates.length;
  while(lo<hi){
   const mid=Math.floor((lo+hi)/2);
   if(dates[mid]<start)lo=mid+1;
   else hi=mid;
  }
  const refs=[];
  for(let i=lo;i<dates.length&&dates[i]<=end;i++){
   const e=numbered[i];
   refs.push({key:e.key,number:e.number,confirmationAfterError:e.confirmationDate>date});
   if(relatedOnly)relatedKeys.add(e.key);
  }
  return refs;
 }
 const errors=[],timingCounts={prior:0,previousKnown:0,currentKnown:0,simulation:0,unknown:0,gaps:0};
 for(const s of view.series){
  let prior=null,missingBetween=0;
  for(const [i,p] of s.visiblePoints.entries()){
   if(p.date<researchFrom||p.date>through)continue;
   if(!Number.isFinite(p.errorReturnPctPoints)){if(prior)missingBetween++;continue;}
   const abs=Math.abs(p.errorReturnPctPoints);
   if(prior&&abs>prior.abs+1e-9){
    const timing=intervalTiming(s,prior,p);
    timingCounts[timing]++;
    if(timing==='prior'&&missingBetween)timingCounts.gaps++;
    if(!priorOnly||(timing==='prior'&&!missingBetween)){
     const delta=abs-prior.abs;
     const next=s.visiblePoints[i+1];
     // Never skip a missing next observation to claim that the gap persisted.
     const follow=next&&next.date>p.date&&next.date<=through?{
      date:next.date,absolute:Number.isFinite(next.errorReturnPctPoints)?Math.abs(next.errorReturnPctPoints):null
     }:null;
     const direction={before:prior.signed,current:p.errorReturnPctPoints,
      crossed:prior.signed*p.errorReturnPctPoints<0};
     const related=nearby(p.date);
     errors.push({timing,recordedAt:s.recordedAt,previousAvailableAt:prior.availableAt,availableAt:p.availableAt,direction,follow,seriesId:s.seriesId,modelId:s.modelId,version:s.version,date:p.date,previousDate:prior.date,previousAbsPctPoints:prior.abs,absPctPoints:abs,increasePctPoints:delta,elapsedCalendarDays:(Date.parse(p.date)-Date.parse(prior.date))/DAY,missingBetween,previousObserved:prior.observed,previousPredicted:prior.predicted,observed:Number.isFinite(p.observed)?p.observed:null,predicted:Number.isFinite(p.predicted)?p.predicted:null,related});
    }
   }
   prior={availableAt:p.availableAt,date:p.date,abs,signed:p.errorReturnPctPoints,observed:Number.isFinite(p.observed)?p.observed:null,predicted:Number.isFinite(p.predicted)?p.predicted:null};missingBetween=0;
  }
 }
 errors.sort((a,b)=>b.increasePctPoints-a.increasePctPoints||a.date.localeCompare(b.date)||a.seriesId.localeCompare(b.seriesId));
 const visible=relatedOnly?numbered.filter(e=>relatedKeys.has(e.key)):numbered;
 return {priorOnly,timingCounts,confirmation,excluded,events:visible,totalEventCount:numbered.length,relatedOnly,coverage,errors,through,windowDays,firstAvailableVerified:false,causalityVerified:false,modelEligible:false};
}

// Derive from the filtered references only. A source snapshot's date is
// separate from the observation and the date of event confirmation.
export function errorEventTimeline(error,events){
 const selected=events instanceof Map?events:new Map(events.map(e=>[e.key,e]));
 return error.related.flatMap(ref=>{
  const e=selected.get(ref.key);
  if(!e)return [];
  const position=date=>date<=error.previousDate?'prior':date<error.date?'between':date===error.date?'same':'later';
  return [{number:e.number,observed:e.date,confirmed:e.confirmationDate,sourceAsOf:e.sourceAsOf,
   observedPhase:position(e.date),confirmedPhase:position(e.confirmationDate),
   sourcePhase:position(e.sourceAsOf),availabilityVerified:false,causalityVerified:false}];
 });
}

import {dailyMoveImportance} from './phase2-display-range.mjs';
// Display-only intersection after event type, error relation and domain filters.
// Never apply daily bands to changes across an unknown number of sessions.
export function screenForecastEvents(view,ticker,level){
 req(['major','all','unknown'].includes(level)&&['NDX','SPX'].includes(ticker),'사건 중요도 조건 오류');
 const counts={major:0,other:0,unknown:0};
 const events=[];
 for(const e of view.events){
  const oneDay=e.priorObservedDate&&Date.parse(e.date)-Date.parse(e.priorObservedDate)===DAY;
  const evidence=dailyMoveImportance(ticker,oneDay?[e.observedChangePct]:[]);
  const group=evidence.magnitude===null?'unknown':
   ['주요 연구','심층 연구','특별 연구'].includes(evidence.label)?'major':'other';
  counts[group]++;
  if(level==='all'||level===group)events.push({...e,importance:evidence.label});
 }
 const visible=new Set(events.map(e=>e.key));
 const errors=view.errors.map(e=>({...e,related:e.related.filter(r=>visible.has(r.key))}));
 return {...view,events,errors,importanceCounts:counts,importanceLevel:level};
}

// Endpoint arithmetic in index points, separate from percentage-point errors.
// Average the two orders of replacing the endpoints of |forecast - observed|.
export function explainErrorIncrease(error){
 const {previousObserved:a,observed:b,previousPredicted:p,predicted:q}=error;
 if(![a,b,p,q].every(x=>Number.isFinite(x)&&x>0))return null;
 const before=Math.abs(p-a),after=Math.abs(q-b),change=after-before;
 if(!(change>0))return null;
 const frozenForecast=Math.abs(p-b),frozenMarket=Math.abs(q-a);
 const observedFirst=frozenForecast-before,observedLast=after-frozenMarket;
 const predictedFirst=frozenMarket-before,predictedLast=after-frozenForecast;
 const observedPart=(observedFirst+observedLast)/2;
 const predictedPart=(predictedFirst+predictedLast)/2;
 return {before,after,change,observedMove:b-a,predictedMove:q-p,
  observedPart,predictedPart,frozenForecast,frozenMarket,
  orderSensitive:Math.sign(observedFirst)!==Math.sign(observedLast)||
   Math.sign(predictedFirst)!==Math.sign(predictedLast),
  missingBetween:error.missingBetween,causal:false};
}

// Both ends must have been unavailable when the forecast was recorded.
// A later missing point does not permit bridging across it for a strict comparison.
function intervalTiming(series,previous,current){
 if(series.mode==='historical-simulation')return 'simulation';
 const record=parseResearchInstant(series.recordedAt);
 const before=parseResearchInstant(previous.availableAt),after=parseResearchInstant(current.availableAt);
 if(series.mode!=='declared-issued'||[record,before,after].includes(null))return 'unknown';
 if(record>=after)return 'currentKnown';
 return record>=before?'previousKnown':'prior';
}


// Compare exactly the selected event date. These are index paths, not issued event alerts.
export function eventDateForecasts(event,view){
 const date=event.date,start=Date.parse(date+'T00:00:00Z');
 const rows=view.series.map(s=>{
  const row={seriesId:s.seriesId,modelId:s.modelId,version:s.version};
  const p=s.visiblePoints.find(x=>x.date===date);
  if(!p)return {...row,status:'missingPoint'};
  if(s.mode==='historical-simulation')return {...row,status:'simulation'};
  const record=parseResearchInstant(s.recordedAt),available=parseResearchInstant(p.availableAt);
  if(s.mode!=='declared-issued'||record===null||available===null)return {...row,status:'unknown'};
  if(record>=available)return {...row,status:'retrospective'};
  if(record>=start)return {...row,status:'sameOrLater'};
  if(!Number.isFinite(s.confirmedBase)||s.confirmedBase<=0||!Number.isFinite(p.errorReturnPctPoints)||
     !Number.isFinite(event.observed)||event.observed!==p.observed||!Number.isFinite(p.predicted))return {...row,status:'missingBaseOrClose'};
  return {...row,status:'prior',recordedAt:s.recordedAt,error:p.errorReturnPctPoints,
   matches:Math.sign(p.predicted-s.confirmedBase)===Math.sign(p.observed-s.confirmedBase)};
 });
 return {rows,prior:rows.filter(x=>x.status==='prior').length};
}


// Use the immediate neighbours from the existing gap-bounded observation path.
// Keep a fixed version set and never substitute a later forecast for a missing one.
export function eventFlankErrors(view,path,comparison){
 if(!path.anchor)return [];
 const anchor=comparison??eventDateForecasts({date:path.anchor.date,observed:path.anchor.close},view);
 const next=path.follow.find(x=>x.step===1)?.point;
 return [[path.prior,path.anchor],[path.anchor,next]].map(([from,to])=>{
  if(!from||!to)return null;
  const rows=[];
  for(const [i,s] of view.series.entries()){
   if(anchor.rows[i].status!=='prior')continue;
   const record=parseResearchInstant(s.recordedAt);
   const values=[];
   for(const point of [from,to]){
    const p=s.visiblePoints.find(x=>x.date===point.date);
    const declared=parseResearchInstant(point.availableAt);
    if(!p||declared===null||parseResearchInstant(p.availableAt)!==declared||
       record>=declared||p.observed!==point.close||!Number.isFinite(p.errorReturnPctPoints))break;
    values.push(Math.abs(p.errorReturnPctPoints));
   }
   if(values.length===2)rows.push({modelId:s.modelId,seriesId:s.seriesId,version:s.version,
    before:values[0],after:values[1],increase:values[1]-values[0]});
  }
  return {from:from.date,to:to.date,rows,common:view.series.length>=2&&rows.length===view.series.length};
 });
}

// Keep the same forecast version across both intervals even after filtering.
export function eventErrorContinuity([left,right]){
 if(!left||!right||left.to!==right.from)return null;
 const key=x=>JSON.stringify([x.modelId,x.seriesId,x.version]);
 function index(rows){
  const map=new Map();
  for(const x of rows)map.set(key(x),map.has(key(x))?null:x);
  return map;
 }
 const before=index(left.rows),after=index(right.rows),rows=[];
 const direction=n=>Math.abs(n)<1e-10?0:Math.sign(n);
 for(const [id,a] of before){
  const b=after.get(id);
  if(!a||!b||a.after!==b.before||![a.before,a.after,b.after].every(Number.isFinite))continue;
  const onset=direction(a.after-a.before),follow=direction(b.after-a.after);
  const net=b.after-a.before;
  const state=onset<=0?'noOnset':follow>0?'wider':follow===0?'unchanged':
   direction(net)>0?'partial':'recovered';
  rows.push({modelId:a.modelId,seriesId:a.seriesId,version:a.version,
   prior:a.before,event:a.after,next:b.after,net,state});
 }
 return {rows,from:left.from,to:right.to,causalityVerified:false};
}

// Keep both endpoints in the key. A different starting date represents
// a different comparison, even when the error grew on the same day.
export function sharedErrorIntervals({errors,events}){
 const selected=new Map(events.map(e=>[e.key,e]));
 const groups=new Map();
 for(const row of errors){
  const key=row.previousDate+'/'+row.date;
  if(!groups.has(key))groups.set(key,{start:row.previousDate,end:row.date,models:new Set(),versions:new Map(),events:new Map()});
  const g=groups.get(key);
  g.models.add(row.modelId);
  g.versions.set(JSON.stringify([row.modelId,row.seriesId,row.version]),row);
  for(const ref of row.related){
   const event=selected.get(ref.key);
   if(event)g.events.set(ref.key,event);
  }
 }
 return [...groups.values()].filter(g=>g.models.size>1).map(g=>({
  start:g.start,end:g.end,modelCount:g.models.size,versions:[...g.versions.values()],
  events:[...g.events.values()].sort((a,b)=>a.number-b.number)
 })).sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start));
}

// Filter after confirmation and numbering. A ticker has at most three anchors per day.
// Keep the boundary date intact so a date cursor never loses a same-day reference.
export function eventDisplayWindow(confirmed,start=''){
 req(start===''||day(start),'사건 표시 시작일 오류');
 const eligible=start?confirmed.filter(e=>e.date>=start):confirmed;
 let end=Math.min(100,eligible.length);
 const nextDate=eligible[end]?.date??null;
 while(end>0&&eligible[end-1].date===nextDate)end--;
 return {events:eligible.slice(0,end),total:eligible.length,nextDate};
}


// Count the links still on screen. Different versions of one model can share a date pair.
export function summarizeErrorLinks(errors,selected){
 const linked=new Set(),intervals=new Set(),models=new Set();
 let paths=0,links=0;
 for(const row of errors){
  let found=false;
  for(const ref of row.related){
   if(!selected.has(ref.key))continue;
   found=true;
   links++;
   linked.add(ref.key);
  }
  if(!found)continue;
  paths++;
  models.add(row.modelId);
  intervals.add(row.previousDate+'/'+row.date);
 }
 return {links,linkedEvents:linked.size,intervals:intervals.size,models:models.size,
  linkedRows:paths,unlinkedRows:errors.length-paths,causalityVerified:false};
}
