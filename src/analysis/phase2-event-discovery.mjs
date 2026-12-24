// D4 descriptive event discovery. Sessions are supplied observations, not verified calendars.
export const RESEARCH_START='2000-01-01';
export const EVENT_WINDOWS=Object.freeze([1,3,5,10,20]);
// Approved proposal 23-40 §4 (not fitted, not a signal or model).
export const INITIAL_INDEX_WINDOW_THRESHOLDS=Object.freeze({
 NDX:Object.freeze({1:3,3:4,5:5,10:7,20:10}),
 SPX:Object.freeze({1:2,3:3,5:4,10:6,20:8})
});
export function initialIndexWindowThreshold(ticker,window){
 req(Object.hasOwn(INITIAL_INDEX_WINDOW_THRESHOLDS,ticker)&&EVENT_WINDOWS.includes(window),'초기 지수별 기간 기준 오류');
 return INITIAL_INDEX_WINDOW_THRESHOLDS[ticker][window];
}
export const FOLLOW_WINDOWS=Object.freeze([1,3,5,10,20,60]);
export const EVENT_MAS=Object.freeze([5,10,20,50,60,120,200,240]);
export const COUNT_PROFILES=Object.freeze([[1,2],[1,3],[1,4],[1,5],[3,3],[3,5],[5,3],[5,5],[20,10]].map(Object.freeze));
const req=(ok,m)=>{if(!ok)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const pct=(a,b)=>100*(a/b-1);
export function eventPeriodStart(end,months){
 req(day(end)&&end>=RESEARCH_START&&Number.isInteger(months)&&months>=1&&months<=600,'기간 오류');
 const d=new Date(end+'T00:00:00Z'),n=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
 const max=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(n,max));return [d.toISOString().slice(0,10),RESEARCH_START].sort().at(-1);
}
// Short display periods use the latest finite supplied close inside the research boundary.
 // A week means seven inclusive calendar days, not five independently certified exchange sessions.
export function recentEventListRange(rows,{from,to,period}={}){
 req(day(from)&&day(to)&&from>=RESEARCH_START&&from<=to&&['day','week'].includes(period),'최근 목록 기간 오류');
 const last=splitEventRows(rows).flat().filter(r=>r.date>=from&&r.date<=to).at(-1)?.date;
 if(!last)return null;
 const start=period==='day'?last:new Date(Date.parse(last+'T00:00:00Z')-6*86400000).toISOString().slice(0,10);
 return {from:[from,start].sort().at(-1),to:last,calendarVerified:false};
}
// Custom date range filters event dates, not the later descriptive observation cutoff.
export function resolveEventResearchRange(requestedFrom,requestedTo,first,last){
 req(day(requestedFrom)&&day(requestedTo)&&requestedFrom>=RESEARCH_START&&requestedFrom<=requestedTo,'사용자 지정 시작일·종료일 오류');
 req(day(first)&&day(last)&&first<=last&&last>=RESEARCH_START,'입력 관측기간 오류');
 const from=[requestedFrom,first].sort().at(-1),to=[requestedTo,last].sort()[0];
 return from>to?null:{from,to,asOf:last,clipped:from!==requestedFrom||to!==requestedTo};
}
// Research filters only, not empirically calibrated index thresholds.
export function resolveEventThresholds(ticker,mode,individual={}){
 req(['NDX','SPX'].includes(ticker),'지수 조건 오류');const selected=mode==='individual'?individual[ticker]:mode;
 if(selected==='both')return [3,5];
 req(typeof selected==='string'&&/^(?:1\.5|[1-9]|1[0-5])$/.test(selected),'변동폭 선택 오류');return [Number(selected)];
}
export function splitEventRows(rows){
 req(Array.isArray(rows)&&rows.length<=12000,'시세 범위 오류');let prev='',run=[],groups=[];
 for(const r of rows){req(day(r?.date)&&r.date>prev&&(r.close===null||Number.isFinite(r.close)&&r.close>0),'관측자료 오류');
 if(r.date<RESEARCH_START){prev=r.date;continue;} // retain input validation, exclude older observations from every research window
 if(r.close===null||prev&&Date.parse(r.date)-Date.parse(prev)>7*86400000){if(run.length)groups.push(run);run=[];}
 if(r.close!==null)run.push(r);prev=r.date;}
 if(run.length)groups.push(run);return groups;
}
// Display actual numeric observations inside the requested research period. Nulls in joined input
// may also represent inserted gap boundaries, not independently verified missing exchange sessions.
export function describeEventResearchCoverage(rows,{from,to}={}){
 req(day(from)&&day(to)&&from>=RESEARCH_START&&from<=to,'연구 범위 오류');
 const observations=splitEventRows(rows).flat().filter(r=>r.date>=from&&r.date<=to);
 const firstObservation=observations[0]?.date??null,lastObservation=observations.at(-1)?.date??null;
 return {from,to,firstObservation,lastObservation,observations:observations.length,missingOrBoundaryMarkers:rows.filter(r=>r.date>=from&&r.date<=to&&r.close===null).length,fromBeforeFirst:firstObservation===null?null:from<firstObservation,toAfterLast:lastObservation===null?null:to>lastObservation,calendarVerified:false,sourceVerified:false};
}
 // Reset the running high at each boundary. A single point is not a measured return.
function observedSpan(g,start,end){
  const result={intervals:end-start,returnPct:null,maxDrawdownPct:null,peakDate:null,troughDate:null};
  if(start===end)return result;
  result.returnPct=pct(g[end].close,g[start].close);
  result.maxDrawdownPct=0;
  let high=g[start];
  for(let k=start+1;k<=end;k++){
   const r=g[k];
   if(r.close>high.close)high=r;
   const dd=pct(r.close,high.close);
   if(dd<result.maxDrawdownPct){
    result.maxDrawdownPct=dd;result.peakDate=high.date;result.troughDate=r.date;
   }
  }
  return result;
}

// A drill-down cannot include any recovery after the selected target.
export function followupPath(rows,record,check){
 const f=record.observation;
 if(record.state!=='completed'||record.ambiguous||check?.state!=='aligned'||!f||f.date!==check.target||!FOLLOW_WINDOWS.includes(f.sessions))return null;
 const start=rows.findIndex(x=>x.date===record.event.date);
 if(start<0)return null;
 const window=rows.slice(start,start+f.sessions+1);
 if(window.length!==f.sessions+1||window.at(-1).date!==f.date||splitEventRows(window)[0]?.length!==window.length)return null;
 const span=observedSpan(window,0,f.sessions);
 if(span.returnPct!==f.returnPct||span.maxDrawdownPct!==f.maxDrawdownPct)return null;
 const point=r=>r?{date:r.date,close:r.close}:null;
 const peak=window.find(r=>r.date===span.peakDate);
 const trough=window.findIndex(r=>r.date===span.troughDate);
 const recovery=peak?window.findIndex((r,i)=>i>trough&&r.close>=peak.close):-1;
 return {base:point(window[0]),end:point(window.at(-1)),peak:point(peak),trough:point(window[trough]),
  recovery:point(window[recovery]),recoverySteps:recovery<0?null:recovery-trough};
}
 // A user's exact observed anchor and period, not a discovered event or verified cause.
export function createManualEventCandidate(rows,{ticker,from,date,to}={}){
 req(['NDX','SPX'].includes(ticker)&&[from,date,to].every(day)&&from>=RESEARCH_START&&from<=date&&date<=to,'사용자 사건일·시작일·종료일 조건 오류');
 const g=splitEventRows(rows).find(group=>group.some(r=>r.date===date));
 const first=g?.findIndex(r=>r.date===from)??-1,last=g?.findIndex(r=>r.date===to)??-1;
 req(g&&first>=0&&last>=first,'세 날짜 모두 동일 연속 입력구간의 관측일이어야 합니다. 미확보 날짜를 이동하지 않습니다.');
 const i=g.findIndex(r=>r.date===date);
 const span=(start,end)=>observedSpan(g,start,end);
 const spans={before:span(first,i),after:span(i,last),whole:span(first,last)};
 return {id:'MANUAL-'+ticker+'-'+from+'-'+date+'-'+to,ticker,kind:'manual-event',from,date,to,observedCount:last-first+1,spans,periodReturnPct:pct(g[last].close,g[first].close),close:g[i].close,follow:followEvent(g,i),direction:null,calendarVerified:false,sourceVerified:false,modelEligible:false,operationalAlert:false};
}
// Decode the local deterministic key without treating a supplied ID as verified evidence.
export function manualEventPeriod(event){
 const m=typeof event?.id==='string'?/^MANUAL-(NDX|SPX)-(\d{4}-\d{2}-\d{2})-(\d{4}-\d{2}-\d{2})-(\d{4}-\d{2}-\d{2})$/.exec(event.id):null;
 if(!m)return null;const [,ticker,from,date,to]=m;
 if(event.ticker!==ticker||event.date!==date||![from,date,to].every(day)||from<RESEARCH_START||from>date||date>to)return null;
 return {from,date,to};
}
// `to` filters event dates; optional `asOf` bounds the observations used for retrospective follow-up and confirmation.
// Omitting asOf preserves the full supplied-history descriptive mode, not an as-of simulation.
function eventObservationRows(rows,to,asOf){if(asOf===undefined)return rows;req(day(asOf)&&asOf>=to&&Array.isArray(rows)&&rows.length<=12000,'관측 기준일 오류');return rows.filter(r=>{req(day(r?.date),'관측일 오류');return r.date<=asOf;});}
export function discoverMoves(rows,{ticker,from,to,asOf,windows=[1,3,5,10,20],thresholds=[3,5],thresholdProfile=null,direction='both'}={}){
 req(thresholdProfile===null||thresholdProfile==='initial-index-window','초기 기준 프로필 오류');
 req(['NDX','SPX'].includes(ticker)&&day(from)&&day(to)&&from>=RESEARCH_START&&from<=to&&Array.isArray(windows)&&windows.length&&new Set(windows).size===windows.length&&windows.every(n=>EVENT_WINDOWS.includes(n))&&Array.isArray(thresholds)&&thresholds.length&&new Set(thresholds).size===thresholds.length&&thresholds.every(n=>Number.isFinite(n)&&n>=1&&n<=15)&&['both','up','down'].includes(direction),'변동 탐색 조건 오류');
 const hits=[],events=[],coverage={observations:0,completeWindowCounts:Object.fromEntries(windows.map(n=>[n,0]))};
 // Retain pre-range observations for warmup without counting them as endpoints.
 coverage.windows=Object.fromEntries(windows.map(n=>[n,{first:null,last:null,initial:0,afterGap:0,priorBase:0}]));
 const segments=splitEventRows(eventObservationRows(rows,to,asOf));
 for(const [segment,group] of segments.entries()){
  const byDirection={up:[],down:[]};
  for(let i=0;i<group.length;i++){
   if(group[i].date<from||group[i].date>to)continue;coverage.observations++;
   for(const n of windows){
    const scope=coverage.windows[n];
    if(i<n){if(segment===0)scope.initial++;else scope.afterGap++;continue;}
    coverage.completeWindowCounts[n]++;
    scope.first??=group[i].date;scope.last=group[i].date;
    if(group[i-n].date<from)scope.priorBase++;
    const value=pct(group[i].close,group[i-n].close),dir=value>=0?'up':'down';
    if(direction!=='both'&&dir!==direction)continue;
    for(const threshold of thresholdProfile==='initial-index-window'?[initialIndexWindowThreshold(ticker,n)]:thresholds){if(Math.abs(value)+1e-9<threshold)continue;
      const hit={ticker,kind:'move',direction:dir,window:n,threshold,baseDate:group[i-n].date,date:group[i].date,returnPct:value,baseIndex:i-n,endIndex:i};
      hits.push(hit);byDirection[dir].push(hit);
    }
   }
  }
  // Merge overlapping RETURN intervals (base close excluded) by direction, within each segment.
  // A merged cluster is a temporal grouping only; opposite directions remain separate.
  for(const [dir,list] of Object.entries(byDirection)){
   list.sort((a,b)=>a.baseIndex-b.baseIndex||a.endIndex-b.endIndex||a.window-b.window||a.threshold-b.threshold);
   let active=null;
   function finish(){if(!active)return;const first=active.hits.reduce((a,b)=>a.date<b.date?a:b),last=active.hits.reduce((a,b)=>a.date>b.date?a:b);
    const strongest=active.hits.reduce((a,b)=>Math.abs(a.returnPct)>=Math.abs(b.returnPct)?a:b);
    events.push({id:'EVT-'+ticker+'-'+dir+'-'+first.date,ticker,kind:'move',direction:dir,from:group[active.a].date,date:first.date,lastDate:last.date,strongestReturnPct:strongest.returnPct,strongestDate:strongest.date,hits:active.hits.map(({baseIndex,endIndex,...h})=>h),follow:followEvent(group,first.endIndex),modelEligible:false});}
   for(const h of list){if(!active||h.baseIndex>=active.b){finish();active={a:h.baseIndex,b:h.endIndex,hits:[h]};}else{active.b=Math.max(active.b,h.endIndex);active.hits.push(h);}}
   finish();
  }
 }
 return {hits:hits.map(({baseIndex,endIndex,...h})=>h),events:events.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),coverage,calendarVerified:false,modelEligible:false};
}
// Distinguish condition hits, price intervals, dates and temporal groups from causal independence.
// Compare two rolling research cutoffs on the SAME supplied series; not a historical source snapshot.
export function replayRollingMoveUpdate(rows,{ticker,previousThrough,through,windows=[1,3,5,10,20],thresholds=[3,5],thresholdProfile=null,direction='both'}={}){
 req(day(previousThrough)&&day(through)&&previousThrough>=RESEARCH_START&&previousThrough<through,'이동 연구 기준일 오류');
 const valid=new Set(splitEventRows(rows).flatMap(g=>g.map(r=>r.date)));
 req(valid.has(previousThrough)&&valid.has(through),'기준 관측일 미확보');
 const run=to=>discoverMoves(rows,{ticker,from:eventPeriodStart(to,36),to,asOf:to,windows,thresholds,thresholdProfile,direction});
 const previous=run(previousThrough),current=run(through),key=h=>[h.ticker,h.direction,h.baseDate,h.date,h.window,h.threshold].join('|');
 const prior=new Set(previous.hits.map(key)),now=new Set(current.hits.map(key));
 const added=current.hits.filter(h=>!prior.has(key(h))),removed=previous.hits.filter(h=>!now.has(key(h)));
 const continued=current.events.filter(e=>e.hits.some(h=>prior.has(key(h))));
 const newOnly=current.events.filter(e=>!e.hits.some(h=>prior.has(key(h))));
 const ended=previous.events.filter(e=>!e.hits.some(h=>now.has(key(h))));
 return {previousThrough,through,previousFrom:eventPeriodStart(previousThrough,36),currentFrom:eventPeriodStart(through,36),previousCount:previous.events.length,currentCount:current.events.length,newHitCount:added.length,expiredHitCount:removed.length,newOnlyCandidates:newOnly.map(e=>e.id),continuedCandidates:continued.map(e=>e.id),priorOnlyCandidates:ended.map(e=>e.id),actualPriorSnapshotVerified:false,automaticRegistration:false,modelEligible:false};
}
export function describeMoveCounts(result){
 const {hits,events}=result;
 req(Array.isArray(hits)&&Array.isArray(events),'변동 집계 자료 오류');
 return {conditionHits:hits.length,uniqueIntervals:new Set(hits.map(h=>[h.ticker,h.direction,h.baseDate,h.date].join('|'))).size,uniqueDates:new Set(hits.map(h=>h.date)).size,temporalClusters:events.length,upClusters:events.filter(e=>e.direction==='up').length,downClusters:events.filter(e=>e.direction==='down').length,independentEvents:null,causalityVerified:false};
}
export function followEvent(group,index){
 const base=group[index]?.close;req(Number.isFinite(base)&&base>0,'사건 기준값 오류');
 return FOLLOW_WINDOWS.map(n=>{if(index+n>=group.length)return {sessions:n,date:null,returnPct:null,maxDrawdownPct:null,status:'not-observed'};
  let peak=base,mdd=0;for(let i=index+1;i<=index+n;i++){peak=Math.max(peak,group[i].close);mdd=Math.min(mdd,pct(group[i].close,peak));}
  return {sessions:n,date:group[index+n].date,returnPct:pct(group[index+n].close,base),maxDrawdownPct:mdd,status:'observed'};});
}
export function eventCountMatrix(rows,{ticker,through,months=[12,36,60,120]}){
 return months.flatMap(m=>COUNT_PROFILES.map(([window,threshold])=>{
  const from=eventPeriodStart(through,m),r=discoverMoves(rows,{ticker,from,to:through,windows:[window],thresholds:[threshold]});
  return {months:m,window,threshold,up:r.hits.filter(x=>x.direction==='up').length,down:r.hits.filter(x=>x.direction==='down').length,clusters:r.events.length,observedWindows:r.coverage.completeWindowCounts[window],from,through};
 }));
}
export const MA_CONFIRMATION_WINDOWS=Object.freeze([1,3,5,10,20,60]);
// One pre-crop calculation for both displayed moving averages and event discovery.
function enrichMovingAverageGroup(group,periods){
 const sums=[0];group.forEach(r=>sums.push(sums.at(-1)+r.close));
 return group.map((r,i)=>({...r,ma:Object.fromEntries(periods.map(n=>{const v=i+1>=n?(sums[i+1]-sums[i+1-n])/n:null;return [n,Number.isFinite(v)&&v>0?v:null];}))}));
}
export function displayEventMovingAverages(rows,periods){
 req(Array.isArray(periods)&&periods.length&&new Set(periods).size===periods.length&&periods.every(n=>EVENT_MAS.includes(n)),'이평 조건 오류');
 const groups=splitEventRows(rows),byDate=new Map();
 for(const [j,group] of groups.entries())for(const [i,r] of enrichMovingAverageGroup(group,periods).entries())byDate.set(r.date,{date:r.date,close:r.close,...Object.fromEntries(periods.map(n=>['ma'+n,r.ma[n]])),...(j>0&&i===0?{gapBefore:true}:{})});
 return rows.filter(r=>r.date>=RESEARCH_START).map(r=>byDate.get(r.date)??{date:r.date,close:null,...Object.fromEntries(periods.map(n=>['ma'+n,null]))});
}
export function movingAverageEvents(rows,{ticker,from,to,asOf,periods=[20,60,120,240],confirmationWindows=[1,3,5]}){
 req(['NDX','SPX'].includes(ticker)&&day(from)&&day(to)&&from>=RESEARCH_START&&from<=to&&Array.isArray(periods)&&periods.length&&new Set(periods).size===periods.length&&periods.every(n=>EVENT_MAS.includes(n)),'이평 조건 오류');
 req(Array.isArray(confirmationWindows)&&confirmationWindows.length>=1&&confirmationWindows.length<=MA_CONFIRMATION_WINDOWS.length&&new Set(confirmationWindows).size===confirmationWindows.length&&confirmationWindows.every(n=>MA_CONFIRMATION_WINDOWS.includes(n)),'이평 유지 기간 오류');
 const events=[],series=[],eligibleByPeriod=Object.fromEntries(periods.map(n=>[n,0]));let eligible=0;
 for(const g of splitEventRows(eventObservationRows(rows,to,asOf))){
  const enriched=enrichMovingAverageGroup(g,periods);
  for(let i=0;i<g.length;i++){
   const x=enriched[i],p=enriched[i-1];if(x.date<from||x.date>to)continue;series.push(x);
   if(!p)continue;
   for(const n of periods){if(!Number.isFinite(p.ma[n])||!Number.isFinite(x.ma[n]))continue;eligible++;eligibleByPeriod[n]++;
    const a=p.close-p.ma[n],b=x.close-x.ma[n],dir=a>=0&&b<0?'down':a<=0&&b>0?'up':null;if(!dir)continue;
    // Contiguous strict-side duration includes the anchor. Equality ends a run; a gap/cutoff censors it.
    const staysOnSide=y=>dir==='up'?y.close>y.ma[n]:y.close<y.ma[n];let end=i+1;while(end<enriched.length&&staysOnSide(enriched[end]))end++;
    const persistence={observedSessions:end-i,lastMaintainedDate:enriched[end-1].date,status:end<enriched.length?'ended':'right-censored',breakDate:end<enriched.length?enriched[end].date:null,breakReason:end<enriched.length?(enriched[end].close===enriched[end].ma[n]?'equal':'opposite'):null};
    // Keep the established complete-window confirmation semantics separate from the observed first break.
    const confirm=confirmationWindows.map(k=>{const last=i+k-1;if(last>=g.length)return {sessions:k,status:'not-observed',date:null};return {sessions:k,status:end>last?'confirmed':'failed',date:g[last].date};});
    events.push({id:'MA-'+ticker+'-'+n+'-'+x.date+'-'+dir,ticker,kind:'daily-ma',period:n,direction:dir,date:x.date,close:x.close,ma:x.ma[n],gapPct:pct(x.close,x.ma[n]),persistence,confirm,follow:followEvent(g,i),modelEligible:false});
   }
  }
 }
 return {events:events.sort((a,b)=>b.date.localeCompare(a.date)||a.period-b.period),series,eligible,eligibleByPeriod,calendarVerified:false,modelEligible:false};
}
// Counts use only anchor dates in the research range; missing complete windows are not failures.
export function summarizeMAConfirmation(events,{from,to,periods,confirmationWindows,direction='both'}){
 req(day(from)&&day(to)&&from>=RESEARCH_START&&from<=to&&Array.isArray(periods)&&periods.length&&new Set(periods).size===periods.length&&periods.every(n=>EVENT_MAS.includes(n))&&Array.isArray(confirmationWindows)&&confirmationWindows.length&&new Set(confirmationWindows).size===confirmationWindows.length&&confirmationWindows.every(n=>MA_CONFIRMATION_WINDOWS.includes(n))&&['both','up','down'].includes(direction),'이평 유지 집계 조건 오류');
 const groups=periods.flatMap(period=>(direction==='both'?['up','down']:[direction]).map(dir=>({period,direction:dir,gaps:[],endedDurations:[],censoredDurations:[],durationUnknown:0,windows:confirmationWindows.map(sessions=>({sessions,confirmed:0,failed:0,notObserved:0}))})));
 const map=new Map(groups.map(g=>[g.period+'/'+g.direction,g])),seen=new Set();
 for(const e of events){if(e.date<from||e.date>to)continue;const g=map.get(e.period+'/'+e.direction);if(!g)continue;req(e.kind==='daily-ma'&&day(e.date)&&Number.isFinite(e.gapPct)&&!seen.has(e.id),'이평 유지 후보 오류');seen.add(e.id);g.gaps.push(Math.abs(e.gapPct));const p=e.persistence;if(p===undefined){g.durationUnknown++;}else{req(Number.isInteger(p.observedSessions)&&p.observedSessions>=1&&day(p.lastMaintainedDate)&&p.lastMaintainedDate>=e.date&&((p.status==='ended'&&day(p.breakDate)&&p.breakDate>p.lastMaintainedDate&&['equal','opposite'].includes(p.breakReason))||(p.status==='right-censored'&&p.breakDate===null&&p.breakReason===null)),'이평 지속 근거 오류');(p.status==='ended'?g.endedDurations:g.censoredDurations).push(p.observedSessions);}for(const w of g.windows){const c=e.confirm.find(x=>x.sessions===w.sessions);req(c&&['confirmed','failed','not-observed'].includes(c.status),'이평 유지 근거 오류');w[c.status==='not-observed'?'notObserved':c.status]++;}}
 const median=xs=>{const a=[...xs].sort((x,y)=>x-y),n=a.length;return n?(a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2:null;};
 return groups.map(({gaps,endedDurations,censoredDurations,...g})=>({...g,candidates:gaps.length,medianAbsoluteGapPct:median(gaps),durationEnded:endedDurations.length,durationCensored:censoredDurations.length,medianEndedDuration:median(endedDurations),longestCensoredLowerBound:censoredDurations.length?Math.max(...censoredDurations):null}));
}
// Completed observed months only; the next observed adjacent month confirms the prior bucket.
// Missing daily sessions and true exchange month-end remain independently unverified.
export function monthlyFiveMA(rows,{ticker,from,to,asOf}){
 req(['NDX','SPX'].includes(ticker)&&day(from)&&day(to)&&from>=RESEARCH_START&&from<=to,'월봉 조건 오류');
 const series=[],events=[],pending=[],intramonth=[];
 const monthIndex=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
 for(const g of splitEventRows(eventObservationRows(rows,to,asOf))){
  const buckets=[];for(let i=0;i<g.length;i++){const row=g[i],m=monthIndex(row.date),b=buckets.at(-1);if(b?.month===m){b.row=row;b.index=i;}else buckets.push({month:m,row,index:i,firstIndex:i,first:row.date});}
  // Daily supplied closes in the current month + four contiguous prior month-end observations.
  // Separate from the existing monthly event set; no calendar verification or lookahead.
  for(let i=4;i<buckets.length;i++){
   const b=buckets[i],prior=buckets.slice(i-4,i),next=buckets[i+1];
   if(b.row.date<from||b.row.date>to||!prior.every((p,k)=>p.month===b.month-4+k))continue;
   const sum=prior.reduce((total,p)=>total+p.row.close,0),lastPrior=prior.at(-1),fifth=buckets[i-5];
   let sign=fifth?.month===b.month-5?lastPrior.row.close-[fifth,...prior].reduce((total,p)=>total+p.row.close,0)/5:null;
   const initialSignAvailable=sign!==null,downDates=[],upDates=[];
   for(let j=b.firstIndex;j<=b.index;j++){
    const row=g[j],z=row.close-(sum+row.close)/5;
    if(sign!==null){if(sign>=0&&z<0)downDates.push(row.date);else if(sign<=0&&z>0)upDates.push(row.date);}
    sign=z;
   }
   const confirmationDate=next?.month===b.month+1?next.first:null;
   const lastSide=sign<0?'below':sign>0?'above':'equal';
   intramonth.push({ticker,month:b.row.date.slice(0,7),firstDate:b.first,date:b.row.date,observations:b.index-b.firstIndex+1,confirmationDate,status:confirmationDate?'next-month-observed':'month-end-unconfirmed',initialSignAvailable,downDates,upDates,lastSide,recoveredAtLast:downDates.length>0&&lastSide!=='below',calendarVerified:false,modelEligible:false});
  }
  let run=[],previous=null;
  for(let i=0;i<buckets.length-1;i++){const b=buckets[i],next=buckets[i+1];if(next.month!==b.month+1){run=[];previous=null;continue;}if(run.length&&b.month!==run.at(-1).month+1){run=[];previous=null;}
   run.push(b);if(run.length>5)run.shift();const ma=run.length===5?run.reduce((s,r)=>s+r.row.close,0)/5:null;
   const x={date:b.row.date,close:b.row.close,ma,confirmationDate:next.first,calendarVerified:false};
   if(x.date>=from&&x.date<=to)series.push(x);
   if(previous&&ma!==null&&previous.ma!==null){const a=previous.close-previous.ma,z=x.close-ma,dir=a>=0&&z<0?'down':a<=0&&z>0?'up':null;if(dir&&x.date>=from&&x.date<=to){const follow=[1,3,6,12].map(n=>{const end=buckets[i+n],confirm=buckets[i+n+1];if(!end||!confirm||end.month!==b.month+n||confirm.month!==end.month+1||buckets.slice(i,i+n+2).some((v,k)=>v.month!==b.month+k))return {months:n,date:null,confirmationDate:null,returnPct:null,maxDrawdownPct:null,status:'not-observed'};let peak=b.row.close,mdd=0;for(let j=b.index+1;j<=end.index;j++){peak=Math.max(peak,g[j].close);mdd=Math.min(mdd,pct(g[j].close,peak));}return {months:n,date:end.row.date,confirmationDate:confirm.first,returnPct:pct(end.row.close,b.row.close),maxDrawdownPct:mdd,status:'observed'};});events.push({id:'M5-'+ticker+'-'+x.date+'-'+dir,ticker,kind:'monthly-ma',direction:dir,date:x.date,confirmationDate:next.first,close:x.close,ma,follow,modelEligible:false});}}
   previous=x;
  }
  const last=buckets.at(-1);if(last&&last.row.date>=from&&last.row.date<=to){const prior=run.slice(-4),ma=prior.length===4&&prior.at(-1).month===last.month-1?(prior.reduce((s,b)=>s+b.row.close,0)+last.row.close)/5:null;pending.push({date:last.row.date,close:last.row.close,ma,direction:ma===null?null:last.row.close>ma?'above':last.row.close<ma?'below':'equal',status:'month-end-unconfirmed'});}
 }
 return {series,events,pending,intramonth,calendarVerified:false,modelEligible:false};
}



// Descriptive comparison only. Fixed proposal versus the same 3% and 5% cuts.
// Use the end date for inclusion, matching discoverMoves, including its gap policy.
export function reviewIndexThresholds(rows,{ticker,from,to,windows=EVENT_WINDOWS}={}){
 req(Object.hasOwn(INITIAL_INDEX_WINDOW_THRESHOLDS,ticker)&&day(from)&&day(to)&&from>=RESEARCH_START&&from<=to&&Array.isArray(windows)&&windows.length&&new Set(windows).size===windows.length,'지수별 비교 조건 오류');
 const groups=splitEventRows(eventObservationRows(rows,to,to));
 return windows.map(window=>{
  const threshold=initialIndexWindowThreshold(ticker,window);
  let n=0,mean=0,m2=0,up=0,down=0,common3=0,common5=0;
  for(const group of groups)for(let i=window;i<group.length;i++){
   if(group[i].date<from)continue;
   const ret=pct(group[i].close,group[i-window].close);
   req(Number.isFinite(ret),'수익률 범위 오류');
   const delta=ret-mean;
   mean+=delta/++n;
   m2+=delta*(ret-mean);
   const magnitude=Math.abs(ret)+1e-9;
   if(magnitude>=3)common3++;
   if(magnitude>=5)common5++;
   if(magnitude>=threshold){if(ret>0)up++;else down++;}
  }
  req(Number.isFinite(m2),'변동성 범위 오류');
  return {ticker,window,threshold,n,sdPct:n>1?Math.sqrt(m2/(n-1)):null,up,down,hitRatePct:n?100*(up+down)/n:null,common3,common5};
 });
}

// Use the same price windows as the event chart. Read no closes past the
// specified end and do not fill a missing anchor with a nearby observation.
export function manualEventLevels(rows,event){
 const range=manualEventPeriod(event);
 req(range,'지정 사건 기간 확인 필요');
 const {from,date,to}=range;
 const g=splitEventRows(rows.filter(r=>r.date<=to)).find(a=>a.some(r=>r.date===from));
 req(g&&g.some(r=>r.date===date)&&g.at(-1).date===to,'지정 기간 중 자료 공백');
 const targets=new Set([from,date,to]);
 return displayEventMovingAverages(g,EVENT_MAS).filter(r=>targets.has(r.date)).map(r=>({
  date:r.date,close:r.close,roles:Object.keys(range).filter(k=>range[k]===r.date),
  averages:EVENT_MAS.map(n=>{
   const mean=r['ma'+n];
   return {n,mean,distancePct:mean===null?null:pct(r.close,mean)};
  })
 }));
}

// Fixed descriptive control study. A block consumes 6 prior closes and 6 evaluation
// closes. The 12 starting offsets are alternative samples and must never be pooled.
export function reviewPriorDeclines(rows,{ticker,from,to}){
 req(day(from)&&day(to)&&from>=RESEARCH_START&&from<=to,'비교 기간 오류');
 const threshold=initialIndexWindowThreshold(ticker,5);
 const blocks=Array.from({length:12},(_,offset)=>({offset,cases:[],pending:0}));
 for(const group of splitEventRows(rows)){
  const g=group.filter(x=>x.date>=from&&x.date<=to);
  for(let i=6;i<g.length;i++){
   const sample=blocks[(i-6)%12];
   if(i+5>=g.length){sample.pending++;continue;}
   const prior=pct(g[i-1].close,g[i-6].close);
   const after=g.slice(i+1,i+6).map(x=>pct(x.close,g[i].close));
   if(![prior,...after].every(Number.isFinite)){sample.pending++;continue;}
   const signal=prior<=-threshold+1e-9,first=after.findIndex(v=>v<=-threshold+1e-9);
   sample.cases.push({start:g[i-6].date,cutoff:g[i-1].date,date:g[i].date,end:g[i+5].date,
    prior,min:Math.min(...after),breach:first<0?null:g[i+first+1].date,
    bucket:signal?(first<0?'fp':'tp'):(first<0?'tn':'fn')});
  }
 }
 const ratio=(x,n)=>n?x/n:null;
 for(const s of blocks){
  for(const k of ['tp','fp','fn','tn'])s[k]=s.cases.filter(x=>x.bucket===k).length;
  s.controlFalseRate=ratio(s.fp,s.fp+s.tn);s.alertFalseRate=ratio(s.fp,s.fp+s.tp);
  s.missRate=ratio(s.fn,s.fn+s.tp);
 }
 return {ticker,threshold,blocks,modelEligible:false};
}

import {boundedSessions,scheduledDay} from './phase2-bounded-sessions.mjs';

// Keep the supplied-observation study intact. Only scheduled closes can form
// a session return here. An absent scheduled row must break the window.
export function discoverSessionMoves(rows,options){
 const {from,to}=options;
 req(day(from)&&day(to)&&from<=to&&from>=RESEARCH_START,'거래일 탐색 범위 오류');
 const first=from>boundedSessions.from?from:boundedSessions.from;
 const last=to<boundedSessions.to?to:boundedSessions.to;
 if(first>last)return null;
 const input=eventObservationRows(rows,to,options.asOf??to);
 splitEventRows(input);
 const prices=new Map(input.map(r=>[r.date,r.close]));
 const sessions=[];
 let missing=0,excluded=0;
 for(let t=Date.parse(boundedSessions.from);t<=Date.parse(last);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  const close=prices.get(date)??null;
  if(['weekend','closed'].includes(scheduledDay(date))){
   if(date>=first&&close!==null)excluded++;
   continue;
  }
  if(date>=first&&close===null)missing++;
  sessions.push({date,close});
 }
 const result=discoverMoves(sessions,{...options,from:first,to:last,asOf:last});
 return {first,last,missing,excluded,clipped:first!==from||last!==to,
  hits:result.hits,coverage:result.coverage,calendarVerified:false,modelEligible:false};
}
