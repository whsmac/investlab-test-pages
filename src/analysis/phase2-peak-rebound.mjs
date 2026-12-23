// 23-227~230,232: price-only descriptive candidates, NOT validated forecasts or alerts.
import {initialIndexWindowThreshold,splitEventRows,followEvent} from './phase2-event-discovery.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const pct=(a,b)=>100*(a/b-1);
const okDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const req=(v,m)=>{if(!v)throw Error(m);};
export const PEAK_REBOUND_VERSION='price-only-v1';
export const PEAK_REBOUND_DEFAULTS=Object.freeze({lookback:60,nearPeakPct:5,correctionPct:8,reboundPct:40,retreatPct:3,momentumDays:5,maxEpisodeSessions:120});
const stamp=parseResearchInstant;
function slope(g,end,n=5){
 if(end<n)return null;
 const v=g.slice(end-n,end+1).map(r=>100*(r.close/g[end-n].close-1)),mid=n/2;
 return v.reduce((a,y,x)=>a+(x-mid)*y,0)/v.reduce((a,_,x)=>a+(x-mid)**2,0);
}
function rsi(g,end,n=14){
 if(end<n)return null;
 let gain=0,loss=0;
 for(let i=end-n+1;i<=end;i++){const d=g[i].close-g[i-1].close;if(d>0)gain+=d;else loss-=d;}
 return gain===0&&loss===0?50:loss===0?100:100-100/(1+gain/loss);
}
function priceEvidence(g,i,x,s){
 const a=slope(g,i),b=slope(g,i-5),r=rsi(g,i),pr=rsi(g,i-5),price5=i>=5?pct(g[i].close,g[i-5].close):null;
 const trough=x.trough?g.findIndex(v=>v.date===x.trough.date):-1,rebounds=trough>=0?i-trough:null;
 let max=-Infinity,last=null,prior=null;
 for(let j=Math.max(0,i-s.lookback);j<=i;j++){if(g[j].close>max){max=g[j].close;prior=last;last=j;}}
 const evidence=[];
 if(price5!==null&&a!==null&&b!==null&&price5>0)evidence.push({id:'slope',direction:a<b?'supports':a>b?'counter':'neutral'});
 if(price5!==null&&r!==null&&pr!==null&&price5>0)evidence.push({id:'rsi',direction:r<pr?'supports':r>pr?'counter':'neutral'});
 return {slopePctPerObservation:a,priorSlopePctPerObservation:b,slopeChange:a===null||b===null?null:a-b,rsi14:r,priorRsi14:pr,price5Pct:price5,reboundSessions:rebounds,reboundPctPerObservation:rebounds>0?pct(g[i].close,x.trough.close)/rebounds:null,rollingHighGap:last!==null&&prior!==null?last-prior:null,rollingHighLastDate:last!==null?g[last].date:null,rollingHighPriorDate:prior!==null?g[prior].date:null,evidence,validated:false};
}
// Price-only context, not support/resistance predictions. Pivots are strict
// 3-observation local extrema and are confirmed by the following available observation.
function structureEvidence(g,i,x,s){
 const highs=[],lows=[],start=Math.max(1,i-s.lookback);
 for(let j=start;j<i;j++){
  const a=g[j-1],b=g[j],c=g[j+1],p={date:b.date,close:b.close,confirmedAt:c.date};
  if(b.close>a.close&&b.close>c.close)highs.push(p);
  if(b.close<a.close&&b.close<c.close)lows.push(p);
 }
 const pair=a=>{const latest=a.at(-1)??null,prior=a.at(-2)??null;return {latest,prior,direction:!latest||!prior?'unassessed':latest.close<prior.close?'lower':latest.close>prior.close?'higher':'equal',distancePct:latest?pct(g[i].close,latest.close):null};};
 const trough=x.trough?g.findIndex(r=>r.date===x.trough.date):-1;
 const moving=[5,20,60,120].map(n=>{
  const value=j=>j+1>=n?g.slice(j-n+1,j+1).reduce((a,b)=>a+b.close,0)/n:null;
  let prior=null,up=null,down=null;
  if(trough>=0)for(let j=trough;j<=i;j++){const ma=value(j);if(ma===null)continue;const pos=Math.sign(g[j].close-ma);if(prior!==null){if(prior<=0&&pos>0)up=g[j].date;if(prior>=0&&pos<0)down=g[j].date;}prior=pos;}
  const average=value(i),position=average===null?'unassessed':g[i].close>average?'above':g[i].close<average?'below':'equal';
  return {period:n,average,position,distancePct:average===null?null:pct(g[i].close,average),lastUp:up,lastDown:down,failedReentry:position==='below'&&up!==null&&down!==null&&down>up};
 });
 return {high:pair(highs),low:pair(lows),moving,validated:false};
}
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const str=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=300;
export function readPeakBreadth(raw,{consent=false}={}){
 req(consent===true&&exact(raw,['format','records'])&&raw.format==='INVESTLAB_PEAK_BREADTH_LOCAL_V1'&&Array.isArray(raw.records)&&raw.records.length<=6000,'시장 폭 자료 이용조건 또는 형식 오류');
 const seen=new Set();return raw.records.map(r=>{
  req(exact(r,['ticker','date','source','universe','evidenceRef','publishedAt','availableAt','firstAvailableVerified','advancing','declining','unchanged'])&&['NDX','SPX'].includes(r.ticker)&&okDate(r.date)&&r.date>='2000-01-01'&&[r.source,r.universe,r.evidenceRef].every(str)&&typeof r.firstAvailableVerified==='boolean'&&[r.advancing,r.declining,r.unchanged].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000)&&r.advancing+r.declining+r.unchanged>0,'시장 폭 관측자료 오류');
  const p=stamp(r.publishedAt),a=stamp(r.availableAt);req(p!==null&&a!==null&&p>=Date.parse(r.date+'T00:00:00Z')&&a>=p,'시장 폭 자료 공표·가용시각 오류');
  const key=JSON.stringify([r.ticker,r.source,r.universe,r.date]);req(!seen.has(key),'시장 폭 중복 입력: 수정본 별도 검토');seen.add(key);return {...r};
 });
}
export function reviewPeakBreadth(raw,event,{consent=false}={}){
 req(['NDX','SPX'].includes(event?.ticker)&&okDate(event.date),'사건 기준 오류');
 const rows=readPeakBreadth(raw,{consent}),cutoff=Date.parse(event.date+'T00:00:00Z'),groups=new Map();
 for(const r of rows){if(r.ticker!==event.ticker||r.date>=event.date||!r.firstAvailableVerified||stamp(r.availableAt)>=cutoff)continue;const key=JSON.stringify([r.source,r.universe]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
 const share=r=>100*r.advancing/(r.advancing+r.declining+r.unchanged);
 return [...groups.values()].map(a=>{a.sort((x,y)=>x.date.localeCompare(y.date));const latest=a.at(-1),previous=a.at(-2)??null,age=(cutoff-Date.parse(latest.date+'T00:00:00Z'))/86400000,span=previous?(Date.parse(latest.date)-Date.parse(previous.date))/86400000:null;
 const change=previous&&age<=7&&span<=7?share(latest)-share(previous):null;
 return {source:latest.source,universe:latest.universe,latest,previous,age,span,sharePct:share(latest),previousSharePct:previous?share(previous):null,changePctPoints:change,direction:change===null||!(event.priceEvidence?.price5Pct>0)?'unassessed':change<0?'supports':change>0?'counter':'neutral',sourceVerified:false,modelEligible:false};});
}
// Peak is a previously observed rolling close at inception, then fixed for that episode.
// Require first observed threshold crossing; a left-censored already-declining sample cannot establish inception.
// A gap ends the observed episode. No fabricated continuation or pre-inception TQQQ.
export function discoverPeakRebound(rows,{ticker,from,to,adjusted=false,settings={}}={}){
 req(['NDX','SPX','TQQQ'].includes(ticker)&&okDate(from)&&okDate(to)&&from<=to&&from>='2000-01-01','지수·연구 기간 오류');
 req(ticker!=='TQQQ'||adjusted===true,'TQQQ 수정주가 확인 필요');
 req(settings&&typeof settings==='object'&&!Array.isArray(settings)&&Object.keys(settings).every(k=>Object.hasOwn(PEAK_REBOUND_DEFAULTS,k)),'연구 설정 오류');
 const s={...PEAK_REBOUND_DEFAULTS,...settings};
 req(Number.isInteger(s.lookback)&&s.lookback>=20&&s.lookback<=240&&Number.isInteger(s.momentumDays)&&s.momentumDays>=2&&s.momentumDays*2<=s.lookback&&Number.isInteger(s.maxEpisodeSessions)&&s.maxEpisodeSessions>=20&&s.maxEpisodeSessions<=500,'관측일 설정 오류');
 req(Number.isFinite(s.nearPeakPct)&&s.nearPeakPct>0&&s.nearPeakPct<20&&Number.isFinite(s.correctionPct)&&s.correctionPct>s.nearPeakPct&&s.correctionPct<=50&&Number.isFinite(s.reboundPct)&&s.reboundPct>0&&s.reboundPct<100&&Number.isFinite(s.retreatPct)&&s.retreatPct>0&&s.retreatPct<s.correctionPct,'연구 후보 기준 오류');
 const approaches=[],events=[],episodes=[];let observed=0,eligible=0;
 splitEventRows(rows); // validate input ordering and values, even for supplied unused observations
 const prefix=rows.filter(r=>r.date<=to),groups=splitEventRows(prefix);
 if(ticker==='TQQQ')req(groups.every(g=>g.every(r=>r.date>='2010-02-09')),'TQQQ 상장 전 관측값 사용 금지');
 for(const g of groups){
  let e=null;
  const finish=(i,status)=>{if(!e)return;if(g[i].date>=from)episodes.push({id:e.id,ticker,peakDate:e.peak.date,peakClose:e.peak.close,startDate:g[e.start].date,terminalDate:status==='open'?null:g[i].date,observedThrough:g[i].date,status,modelEligible:false});e=null;};
  for(let i=0;i<g.length;i++){
   const r=g[i];if(r.date>=from)observed++;
   if(i<s.lookback)continue;if(r.date>=from)eligible++;
   const prior=g.slice(i-s.lookback,i).reduce((a,b)=>b.close>=a.close?b:a);
   // Record qualifying approaches before any correction, not just dates
   // retrospectively selected because a later decline occurred.
   if(!e&&r.date>=from&&r.close<prior.close&&pct(r.close,prior.close)>=-s.nearPeakPct&&r.close>g[i-1].close){
    const current=pct(r.close,g[i-s.momentumDays].close);
    const previous=pct(g[i-s.momentumDays].close,g[i-2*s.momentumDays].close);
    if(current>0&&[current,previous].every(Number.isFinite))approaches.push({
     date:r.date,peakDate:prior.date,peakDistancePct:pct(r.close,prior.close),
     current,previous,slowing:previous>current
    });
   }
   if(!e&&r.close<=prior.close*(1-s.correctionPct/100)&&g[i-1].close>prior.close*(1-s.correctionPct/100)){
    e={id:'PR-'+ticker+'-'+prior.date+'-'+r.date,peak:prior,start:i,trough:r,high:null,nearSeen:false,failureSeen:false};
    emit('first-decline','down',e);
   }else if(!e&&r.close>=prior.close&&g[i-1].close<prior.close&&r.date>=from){
    // Breakout without a qualifying correction: descriptive control, not an episode.
    emit('rolling-breakout','up',{id:'PR-control-'+ticker+'-'+r.date,peak:prior,trough:null,high:null});
   }
   if(!e)continue;
   if(i>e.start&&r.close>=e.peak.close){emit('peak-recovered','up',e);finish(i,'recovered');continue;}
   if(i-e.start>=s.maxEpisodeSessions){emit('observation-expired','flat',e);finish(i,'expired');continue;}
   if(r.close<e.trough.close){
    if(e.high){emit('prior-low-broken','down',e);finish(i,'lower-low');continue;}
    e.trough=r;
   }
   const recovery=100*(r.close-e.trough.close)/(e.peak.close-e.trough.close);
   if(!e.high&&recovery>=s.reboundPct){e.high=r;emit('rebound-observed','up',e);}
   if(!e.high)continue;
   if(r.close>e.high.close)e.high=r;
   const currentMom=pct(r.close,g[i-s.momentumDays].close),previousMom=pct(g[i-s.momentumDays].close,g[i-2*s.momentumDays].close);
   if(!e.nearSeen&&r.close<e.peak.close&&pct(r.close,e.peak.close)>=-s.nearPeakPct&&r.close>g[i-1].close&&currentMom>0&&previousMom>currentMom){
    e.nearSeen=true;emit('near-peak-deceleration','down',e);
   }
   // First pullback from the observed rebound high, still strictly above the prior trough.
   if(!e.failureSeen&&r.close>e.trough.close&&pct(r.close,e.high.close)<=-s.retreatPct){
    e.failureSeen=true;emit('rebound-failure-candidate','down',e);
   }
   function emit(kind,direction,x){
    // A descriptive replay of observed transitions, never an actual warning.
    const transitions={'first-decline':'new-observation','rebound-observed':'rebound-observation','near-peak-deceleration':'watch-observation','rebound-failure-candidate':'worsening-observation','prior-low-broken':'lower-low-observation','peak-recovered':'recovery-observation','rolling-breakout':'control-observation','observation-expired':'expired-observation'};
    const trace=x.trace??(x.trace=[]);
    trace.push({date:r.date,kind,transition:transitions[kind],previousKind:trace.at(-1)?.kind??null,close:r.close});
    if(r.date<from)return;
    const momentum= i>=2*s.momentumDays?{currentPct:pct(r.close,g[i-s.momentumDays].close),previousPct:pct(g[i-s.momentumDays].close,g[i-2*s.momentumDays].close),sessions:s.momentumDays}:null;
    const returns=Object.fromEntries([5,10,20].map(n=>[n,i>=n?pct(r.close,g[i-n].close):null]));
    const averages=Object.fromEntries([5,20,60,120].map(n=>[n,i+1>=n?g.slice(i-n+1,i+1).reduce((a,b)=>a+b.close,0)/n:null]));
    const recovery=x.trough&&x.peak.close>x.trough.close?100*(r.close-x.trough.close)/(x.peak.close-x.trough.close):null;
    events.push({id:x.id+'-'+kind+'-'+r.date,episodeId:x.id,ticker,kind,direction,date:r.date,close:r.close,peakDate:x.peak.date,peakClose:x.peak.close,peakDistancePct:pct(r.close,x.peak.close),troughDate:x.trough?.date??null,troughClose:x.trough?.close??null,reboundHighDate:x.high?.date??null,reboundHigh:x.high?.close??null,recoveryPct:recovery,momentum,returns,averages,priceEvidence:priceEvidence(g,i,x,s),structureEvidence:structureEvidence(g,i,x,s),observedStageTrace:x.trace.map(t=>({...t})),precedingDecline:kind==='first-decline'?{date:g[i-1].date,peakDistancePct:pct(g[i-1].close,x.peak.close),context:priceEvidence(g,i-1,{trough:null},s),retrospectiveSelection:true,modelEligible:false}:null,follow:followEvent(g,i),calendarVerified:false,modelEligible:false,operationalAlert:false});
   }
  }
  if(e)finish(g.length-1,prefix.at(-1).date>g.at(-1).date?'gap-interrupted':'open');
 }
 return {version:PEAK_REBOUND_VERSION,ticker,settings:s,approaches,through:to,events:events.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),episodes,coverage:{observed,eligible},priceOnly:true,calendarVerified:false,modelEligible:false,operationalAlert:false};
}

// Follow episodes starting in scope. Count observed sessions, never days across gaps.
export function recoveryCaseReview(discovery,rows){
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const starts=new Set(),rebounds=new Map(),failures=new Map();
 for(const e of discovery.events){
  if(e.kind==='first-decline')starts.add(e.episodeId);
  if(e.kind==='rebound-observed')rebounds.set(e.episodeId,e.date);
  if(e.kind==='rebound-failure-candidate')failures.set(e.episodeId,e.date);
 }
 const cases=[];
 for(const episode of discovery.episodes){
  if(!starts.has(episode.id))continue;
  const rebound=rebounds.get(episode.id)??null;
  const recovered=episode.status==='recovered';
  const recoveryDate=recovered?episode.terminalDate:null;
  let lead=null;
  if(recovered&&rebound){
   lead=index.get(recoveryDate)-index.get(rebound);
   req(Number.isInteger(lead)&&lead>0,'회복 관측 순서 오류');
  }
  cases.push({start:episode.startDate,peak:episode.peakDate,rebound,failure:failures.get(episode.id)??null,
   through:episode.observedThrough,status:episode.status,recoveryDate,lead});
 }
 return {cases,excluded:discovery.episodes.length-cases.length,modelEligible:false,causality:null};
}

// One first large gain per decline. Freeze the trough before that gain.
// No outcome beyond the episode's observed prefix can be attributed to it.
export function reviewFirstLargeGain(discovery,rows){
 const threshold=initialIndexWindowThreshold(discovery.ticker,1);
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const starts=new Set(discovery.events.filter(e=>e.kind==='first-decline').map(e=>e.episodeId));
 const cases=[];
 for(const episode of discovery.episodes){
  if(!starts.has(episode.id))continue;
  const first=index.get(episode.startDate),last=index.get(episode.observedThrough);
  req(Number.isInteger(first)&&Number.isInteger(last)&&first<=last,'하락 구간 관측 범위 오류');
  let trough=rows[first],gain=null;
  for(let i=first+1;i<=last;i++){
   const r=rows[i],change=pct(r.close,rows[i-1].close);
   if(!gain&&change+1e-9>=threshold){
    gain={date:r.date,change,troughDate:trough.date,troughClose:trough.close};
   }
   if(!gain){if(r.close<trough.close)trough=r;continue;}
   if(r.close>=episode.peakClose||r.close<gain.troughClose){
    gain.outcome=r.close>=episode.peakClose?'recovered':'lower-low';
    gain.resolvedOn=r.date;
    break;
   }
  }
  cases.push({start:episode.startDate,peak:episode.peakDate,through:episode.observedThrough,
   status:episode.status,gain,outcome:gain?.outcome??(gain?'unresolved':'no-gain')});
 }
 return {threshold,cases,causality:null,modelEligible:false};
}

// Retrospective first-correction counts. Reserve the first eligible date of
// either class before checking follow-up; incomplete outcomes are not controls.
export function reviewApproachOutcomes(discovery,rows){
 const groups=splitEventRows(rows.filter(r=>r.date<=discovery.through));
 const locations=new Map();
 for(const group of groups)group.forEach((row,i)=>locations.set(row.date,{group,i}));
 const declines=new Set(discovery.events.filter(e=>e.kind==='first-decline').map(e=>e.date));
 const periods=[1,3,5,10,20].map(horizon=>{
  const blank=()=>({n:0,hits:0,missing:0,overlap:0});
  const slowing=blank(),other=blank();
  let reserved=null;
  for(const point of discovery.approaches){
   const {group,i}=locations.get(point.date),bucket=point.slowing?slowing:other;
   if(reserved&&point.date<reserved){bucket.overlap++;continue;}
   const end=group[i+horizon];
   reserved=end?.date??group.at(-1).date;
   if(!end){bucket.missing++;continue;}
   bucket.n++;
   if(group.slice(i+1,i+horizon+1).some(r=>declines.has(r.date)))bucket.hits++;
  }
  return {horizon,slowing,other};
 });
 return {periods,modelEligible:false,actualAlerts:0,calendarVerified:false};
}

// Competing outcomes stop at the first terminal observation of this episode.
// Keep all lower lows in the denominator, including jumps past the candidate.
export function reviewFailureTiming(discovery,rows){
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const {cases,excluded}=recoveryCaseReview(discovery,rows);
 const breaks=cases.filter(c=>c.status==='lower-low');
 const candidates=cases.filter(c=>c.failure).map(c=>{
  const elapsed=index.get(c.through)-index.get(c.failure);
  const resolved=c.status==='lower-low'||c.status==='recovered';
  req(Number.isInteger(elapsed)&&elapsed>=(resolved?1:0),'반등 실패 후보 관측 순서 오류');
  return {date:c.failure,through:c.through,status:c.status,elapsed,resolved};
 });
 const periods=[1,3,5,10,20].map(horizon=>{
  const counts={horizon,broken:0,recovered:0,neither:0,short:0};
  for(const c of candidates){
   if(c.resolved&&c.elapsed<=horizon)counts[c.status==='lower-low'?'broken':'recovered']++;
   else if(c.elapsed>=horizon)counts.neither++;
   else counts.short++;
  }
  return counts;
 });
 // Partition the preceding unresolved set. A gap or expiry cannot count as a recovery.
 const intervals=periods.map((x,i)=>{
  const prev=periods[i-1],after=prev?.horizon??0;
  const stop={gap:0,expired:0,open:0};
  for(const c of candidates){
   if(c.resolved||c.elapsed<after||c.elapsed>=x.horizon)continue;
   stop[c.status==='gap-interrupted'?'gap':c.status==='expired'?'expired':'open']++;
  }
  return {start:after+1,end:x.horizon,entering:prev?.neither??candidates.length,
   broken:x.broken-(prev?.broken??0),recovered:x.recovered-(prev?.recovered??0),
   continuing:x.neither,stop};
 });
 return {candidates,periods,intervals,excluded,lowerLows:breaks.length,withoutCandidate:breaks.filter(c=>!c.failure).length,
  modelEligible:false,actualAlerts:0,calendarVerified:false};
}

// Descriptive closing-price margins only. The delayed observation must
// strictly precede resolution, even if the outcome occurs on that same day.
export function reviewFailureDelay(discovery,rows){
 const review=reviewFailureTiming(discovery,rows);
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const periods=[1,3,5].map(delay=>{
  const broken=[],recovered=[];
  let lateBreak=0,lateRecovery=0,unresolved=0;
  for(const c of review.candidates){
   if(!c.resolved){unresolved++;continue;}
   const isBreak=c.status==='lower-low';
   if(c.elapsed<=delay){
    if(isBreak)lateBreak++;else lateRecovery++;
    continue;
   }
   const i=index.get(c.date)+delay;
   const end=rows[index.get(c.through)],start=rows[i];
   (isBreak?broken:recovered).push({candidate:c.date,delayed:start.date,terminal:c.through,
    remaining:c.elapsed-delay,movePct:pct(end.close,start.close)});
  }
  return {delay,broken,recovered,lateBreak,lateRecovery,unresolved};
 });
 // A later delay is eligible only if all earlier delays are eligible too.
 // Pair only within the same episode, and never combine opposite outcomes.
 const common={};
 for(const key of ['broken','recovered']){
  const ids=new Set(periods.at(-1)[key].map(x=>x.candidate));
  common[key]={count:ids.size,means:periods.map(p=>{
   const group=p[key].filter(x=>ids.has(x.candidate));
   return group.length?group.reduce((sum,x)=>sum+x.movePct,0)/group.length:null;
  })};
 }
 return {periods,common,timing:review,withoutCandidate:review.withoutCandidate,excluded:review.excluded,
  lowerLows:review.lowerLows,modelEligible:false,actualAlerts:0};
}

// Freeze the original peak. Stop at the same episode boundary as recoveryCaseReview.
export function reviewPeakRetests(discovery,rows){
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const cases=[];
 const counts={above:0,equal:0,'lower-low':0,expired:0,open:0,'gap-interrupted':0};
 let direct=0,unreached=0;
 for(const e of discovery.episodes){
  if(!discovery.events.some(x=>x.episodeId===e.id&&x.kind==='first-decline'))continue;
  const end=index.get(e.observedThrough),start=index.get(e.startDate);
  req(Number.isInteger(start)&&Number.isInteger(end)&&start<=end&&e.observedThrough<=discovery.through,'재접근 관측 범위 오류');
  const floor=e.peakClose*(1-discovery.settings.nearPeakPct/100);
  let first=null;
  for(let i=start+1;i<=end;i++){
   if(rows[i].close>=floor&&rows[i].close<e.peakClose){first=i;break;}
  }
  if(first===null){
   if(e.status==='recovered')direct++;else unreached++;
   continue;
  }
  const outcome=e.status==='recovered'?(rows[end].close>e.peakClose?'above':'equal'):e.status;
  counts[outcome]++;
  cases.push({peak:e.peakDate,start:e.startDate,date:rows[first].date,distancePct:pct(rows[first].close,e.peakClose),through:e.observedThrough,outcome});
 }
 return {cases,counts,direct,unreached,modelEligible:false};
}

import {cashCounterfactual,checkCashAssumptions} from './phase2-cash-counterfactual.mjs';
// Anchor on the first observable retest, never select by a later resolution.
// A completed episode does not censor subsequent prices in the fixed window.
export function reviewRetestDelay(discovery,rows,{horizon=10,scenario=null}={}){
 req([5,10,20].includes(horizon),'재접근 관측 기간 오류');
 if(scenario!==null)checkCashAssumptions(scenario);
 const anchors=reviewPeakRetests(discovery,rows).cases.map(c=>c.date).sort();
 const positions=new Map();
 for(const g of splitEventRows(rows.filter(r=>r.date<=discovery.through))){
  g.forEach((r,i)=>positions.set(r.date,{g,i}));
 }
 const samples=[];
 let overlap=0,missing=0,reserved='';
 for(const date of anchors){
  if(date<=reserved){overlap++;continue;}
  const {g,i}=positions.get(date);
  const end=g[i+horizon];
  if(!end){missing++;continue;}
  reserved=end.date;
  const ref=g[i].close,open=g[i+1].open;
  const gapPct=Number.isFinite(open)&&open>0?pct(open,ref):null;
  const delays=[1,3,5].filter(d=>d<horizon).map(delay=>{
   const execution=g[i+delay],base=execution.close;
   const prices=g.slice(i+delay,i+horizon+1).map(r=>r.close);
   return {delay,date:execution.date,movePct:pct(base,ref),remainingPct:pct(end.close,base),
    downsidePct:pct(Math.min(...prices),base),upsidePct:pct(Math.max(...prices),base),
    cash:scenario===null?null:cashCounterfactual(ref,base,end.close,scenario)};
  });
  const cash=gapPct===null||scenario===null?null:cashCounterfactual(ref,open,end.close,scenario);
  const opening=gapPct===null?null:{date:g[i+1].date,intradayPct:pct(g[i+1].close,open),cash,
   openMinusClosePct:cash?cash.deltaVsHoldPct-delays[0].cash.deltaVsHoldPct:null};
  samples.push({date,end:end.date,gapPct,opening,holdPct:pct(end.close,ref),delays});
 }
 const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
 const gaps=samples.filter(x=>x.opening!==null);
 // Keep both fills on exactly the same dates, including the terminal observation.
 const openingComparison={count:gaps.length,omitted:samples.length-gaps.length,
  intradayPct:mean(gaps.map(x=>x.opening.intradayPct)),
  cash:scenario===null||!gaps.length?null:{
   openDeltaPct:mean(gaps.map(x=>x.opening.cash.deltaVsHoldPct)),
   closeDeltaPct:mean(gaps.map(x=>x.delays[0].cash.deltaVsHoldPct)),
   differencePct:mean(gaps.map(x=>x.opening.openMinusClosePct)),
   higher:gaps.filter(x=>x.opening.openMinusClosePct>1e-10).length,
   lower:gaps.filter(x=>x.opening.openMinusClosePct< -1e-10).length,
   tied:gaps.filter(x=>Math.abs(x.opening.openMinusClosePct)<=1e-10).length
  }};
 const summary=[1,3,5].filter(d=>d<horizon).map((delay,j)=>{
  const a=samples.map(x=>x.delays[j]);
  const avg=k=>mean(a.map(x=>x[k]));
  return {delay,fall:a.filter(x=>x.remainingPct<0).length,rise:a.filter(x=>x.remainingPct>0).length,
   flat:a.filter(x=>x.remainingPct===0).length,downsidePct:avg('downsidePct'),upsidePct:avg('upsidePct'),
   remainingPct:avg('remainingPct'),deltaPct:scenario===null?null:mean(a.map(x=>x.cash.deltaVsHoldPct))};
 });
 return {horizon,total:anchors.length,missing,overlap,samples,summary,openingComparison,gapCount:gaps.length,meanGapPct:mean(gaps.map(x=>x.gapPct)),modelEligible:false,actualAlerts:0};
}

// Partition whole episodes, never borrowing the resolution of a boundary case.
export function compareFailurePeriods(discovery,rows,split){
 req(okDate(split)&&split>='2000-01-01'&&split<=discovery.through,'비교 시작일을 연구 종료일 이내로 선택하세요.');
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const {cases,excluded}=recoveryCaseReview(discovery,rows);
 const before=[],after=[],crossing=[];
 for(const c of cases){
  if(c.start<split&&c.through>=split){crossing.push(c);continue;}
  const resolved=['lower-low','recovered'].includes(c.status);
  const lead=c.failure&&resolved?index.get(c.through)-index.get(c.failure):null;
  req(lead===null||Number.isInteger(lead)&&lead>0,'후보와 종료 관측 순서 오류');
  (c.start<split?before:after).push({...c,observationsToEnd:lead});
 }
 function summarize(items){
  const counts={breakWith:0,breakWithout:0,recoveryWith:0,recoveryWithout:0,open:0,expired:0,'gap-interrupted':0};
  const leads=[];
  for(const c of items){
   if(c.status==='lower-low'){
    if(c.failure){counts.breakWith++;leads.push(c.observationsToEnd);}
    else counts.breakWithout++;
   }else if(c.status==='recovered'){
    if(c.failure)counts.recoveryWith++;else counts.recoveryWithout++;
   }else counts[c.status]++;
  }
  leads.sort((a,b)=>a-b);
  const n=leads.length;
  return {counts,total:items.length,cases:items,medianLead:n?(leads[Math.floor(n/2)]+leads[Math.floor((n-1)/2)])/2:null};
 }
 return {split,before:summarize(before),after:summarize(after),crossing,excluded,actualAlerts:0,calendarVerified:false,modelEligible:false};
}

// Independent of the episode's stopping rule. Freeze both reference prices at first approach.
export function retestFollowup(discovery,rows,horizon){
 req([1,3,5,10,20,60].includes(horizon),'재접근 후속 기간 오류');
 const groups=splitEventRows(rows.filter(r=>r.date<=discovery.through));
 const byDate=new Map();
 for(const group of groups)group.forEach((r,i)=>byDate.set(r.date,{group,i}));
 const anchors=reviewPeakRetests(discovery,rows).cases;
 const cases=[];
 let gap=0,short=0,overlap=0,reserved='';
 for(const a of anchors){
  if(a.date<=reserved){overlap++;continue;}
  const {group,i}=byDate.get(a.date),start=byDate.get(a.start),peak=byDate.get(a.peak);
  req(start?.group===group&&peak?.group===group&&peak.i<start.i&&start.i<i,'재접근 기준 구간 오류');
  const end=group[i+horizon];
  if(!end){
   if(rows.some(r=>r.date>group.at(-1).date&&r.date<=discovery.through))gap++;
   else short++;
   continue;
  }
  reserved=end.date;
  const high=group[peak.i].close,low=Math.min(...group.slice(start.i,i+1).map(r=>r.close));
  const path=group.slice(i+1,i+horizon+1);
  const first=fn=>path.find(fn)?.date??null;
  const above=first(r=>r.close>high),below=first(r=>r.close<low);
  const exit=first(r=>Math.abs(pct(r.close,group[i].close))>2+1e-9);
  cases.push({date:a.date,end:end.date,above,below,exit,sideways:exit===null,
   first:above&&(!below||above<below)?'above':below?'below':'neither'});
 }
 const eligible=anchors.length-overlap;
 return {horizon,total:anchors.length,overlap,eligible,short,gap,cases,
  missingPct:eligible?100*(short+gap)/eligible:null,modelEligible:false,actualAlerts:0};
}
