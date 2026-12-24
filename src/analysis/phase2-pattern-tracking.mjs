// Descriptive, immutable local research snapshots. Not point-in-time verified forecasts.
const FORMAT='INVESTLAB_PATTERN_TRACKING_V2',req=(ok,m)=>{if(!ok)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const finite=Number.isFinite,integer=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const configKeys=['ticker','priceBasis','window','horizon','caseCount','method','maProfile','lookback','threshold','distanceLimit','source','effectivePeriods','volumeUsed','weights'];
const snapshotKeys=['format','config','queryStart','queryEnd','queryPath','cases','summaryPath','modelEligible','firstAvailableVerified'];
const factorKeys=['price','gap','slope','order','volume'];
const caseKeys=['rank','start','end','outcomeEnd','distancePct','forwardReturnPct','worstFromStartPct','maxDrawdownPct','historyPathPct','futurePathPct'];
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const vector=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(finite);
const project=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
export function validatePatternSnapshot(s){
 req(exact(s,snapshotKeys)&&s.format===FORMAT&&s.modelEligible===false&&s.firstAvailableVerified===false&&exact(s.config,configKeys),'연구기록 형식 오류');
 const c=s.config;req(['NDX','SPX','TSLA','QLD','USD'].includes(c.ticker)&&['index_close','split_adjusted_close'].includes(c.priceBasis)&&integer(c.window,3,240)&&integer(c.horizon,1,240)&&[3,5,10,20].includes(c.caseCount)&&['price','technical'].includes(c.method)&&['requested','legacy'].includes(c.maProfile)&&[5,10,20,40].includes(c.lookback)&&[3,5,10,15,20].includes(c.threshold)&&c.distanceLimit===8&&c.source==='Yahoo Finance unofficial chart endpoint','기록 분석조건 오류');
 req(Array.isArray(c.effectivePeriods)&&new Set(c.effectivePeriods).size===c.effectivePeriods.length&&c.effectivePeriods.every(n=>[5,20,50,60,120,200].includes(n))&&typeof c.volumeUsed==='boolean'&&exact(c.weights,factorKeys)&&factorKeys.every(k=>finite(c.weights[k])&&c.weights[k]>=0&&c.weights[k]<=1)&&Math.abs(factorKeys.reduce((n,k)=>n+c.weights[k],0)-1)<1e-9,'실제 적용 항목 오류');
 req(s.summaryPath===null||(Array.isArray(s.summaryPath)&&s.summaryPath.length===c.horizon+1&&s.cases.length>=3&&s.summaryPath.every((row,i)=>exact(row,['step','median','p10','p90'])&&row.step===i&&[row.median,row.p10,row.p90].every(finite)&&row.p10<=row.median&&row.median<=row.p90&&(i!==0||row.median===0&&row.p10===0&&row.p90===0))),'기존 후속 경로 오류');
 req(day(s.queryStart)&&day(s.queryEnd)&&s.queryStart<=s.queryEnd&&vector(s.queryPath,c.window)&&Array.isArray(s.cases)&&s.cases.length<=c.caseCount,'연구구간 오류');
 for(const [i,m] of s.cases.entries()){
  req(exact(m,caseKeys)&&m.rank===i+1&&day(m.start)&&day(m.end)&&day(m.outcomeEnd)&&m.start<=m.end&&m.end<m.outcomeEnd&&m.outcomeEnd<s.queryStart&&finite(m.distancePct)&&m.distancePct>=0&&m.distancePct<=c.distanceLimit&&[m.forwardReturnPct,m.worstFromStartPct,m.maxDrawdownPct].every(finite)&&vector(m.historyPathPct,c.window)&&vector(m.futurePathPct,c.horizon),'사례 원본 오류');
  req(!s.cases.slice(0,i).some(x=>m.start<=x.outcomeEnd&&m.outcomeEnd>=x.start),'중복 사례 오류');
 }
 return JSON.parse(JSON.stringify(s));
}
export function freezePatternSnapshot(result,config){
 req(['RESEARCH_ONLY','INSUFFICIENT_MATCHES'].includes(result?.status)&&result.window===config.window&&result.horizon===config.horizon&&result.displayCount===config.caseCount&&result.method===config.method&&result.priceBasis===config.priceBasis&&result.maxDistancePct===config.distanceLimit&&result.crashThresholdPct===config.threshold,'완료된 동일 분석조건 필요');
 return validatePatternSnapshot({format:FORMAT,config:project({...config,effectivePeriods:result.periods,volumeUsed:result.volumeUsed,weights:result.weights},configKeys),queryStart:result.queryStart,queryEnd:result.queryEnd,queryPath:result.queryPathPct,cases:result.matches.map(m=>project(m,caseKeys)),summaryPath:result.statistics?result.future.map((r,i)=>({step:i,median:r.median,p10:r.p10,p90:r.p90})):null,modelEligible:false,firstAvailableVerified:false});
}
// Identical dates alone do not establish that a price path survived a revision.
export function changedPath(x,y){
 const differs=(a,b)=>a.length!==b.length||a.some((v,i)=>Math.abs(v-b[i])>1e-7);
 if(differs(x.historyPathPct,y.historyPathPct))return 'source-path-changed';
 if(x.outcomeEnd!==y.outcomeEnd||differs(x.futurePathPct,y.futurePathPct))return 'outcome-path-changed';
 return null;
}
export function comparePatternSnapshots(before,after){
 const a=validatePatternSnapshot(before),b=validatePatternSnapshot(after);
 const names={ticker:'종목',priceBasis:'가격 기준',window:'관측 길이',horizon:'전망 기간',caseCount:'사례 수',method:'검색 방식',maProfile:'이평선 설정',lookback:'검색기간',threshold:'급락 기준',distanceLimit:'거리 한도',source:'출처',weights:'가중치',effectivePeriods:'적용 이평선',volumeUsed:'거래량 적용'};
 const differences=configKeys.filter(k=>!(k==='weights'?factorKeys.every(x=>a.config.weights[x]===b.config.weights[x]):k==='effectivePeriods'?JSON.stringify(a.config[k])===JSON.stringify(b.config[k]):a.config[k]===b.config[k])).map(k=>names[k]);
 req(!differences.length&&b.queryEnd>a.queryEnd,'동일 분석조건·실제 적용 항목의 이후 기준일 기록만 비교할 수 있습니다.'+(differences.length?' 다른 항목 · '+differences.join(', '):''));
 const key=m=>m.start+'|'+m.end,old=new Map(a.cases.map(m=>[key(m),m])),next=new Map(b.cases.map(m=>[key(m),m]));
 return [...new Set([...old.keys(),...next.keys()])].map(k=>{
 const x=old.get(k),y=next.get(k),changed=x&&y?changedPath(x,y):null;
 return {start:(x??y).start,end:(x??y).end,priorRank:x?.rank??null,currentRank:y?.rank??null,priorDistance:x?.distancePct??null,currentDistance:y?.distancePct??null,distanceChange:x&&y&&!changed?y.distancePct-x.distancePct:null,status:changed??(x&&y?'retained':x?'not-selected':'newly-selected')};
 });
}

// Local session checkpoints only. No persistent storage or automatic collection.
export const PATTERN_CHECKPOINT_LIMIT=30;
const stableSnapshot=x=>JSON.stringify(x,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function appendPatternCheckpoint(baseline,history,next){
 const a=validatePatternSnapshot(baseline),b=validatePatternSnapshot(next);
 req(Array.isArray(history)&&history.length<=PATTERN_CHECKPOINT_LIMIT,'연구 이력 형식 오류');
 const previous=history.map(validatePatternSnapshot);
 let last=a;for(const row of previous){comparePatternSnapshots(last,row);last=row;}
 if(b.queryEnd===last.queryEnd&&previous.length){req(stableSnapshot(b)===stableSnapshot(last),'같은 기준일의 다른 기록은 덮어쓰지 않습니다.');return previous;}
 comparePatternSnapshots(last,b);req(previous.length<PATTERN_CHECKPOINT_LIMIT,'현재 세션의 비교 이력 30건 한도에 도달했습니다.');
 return [...previous,b];
}
export function patternCheckpointRows(baseline,history){
 return patternSelectionChanges(baseline,history).flatMap(step=>step.rows.map(x=>({
  ...x.adjacent,queryEnd:step.to,previousQueryEnd:step.from,baselineRank:x.initialRank,
  selection:x.state,skipped:x.skipped,initialChange:x.initialChange,previousChange:x.previousChange,
  distanceChange:x.adjacentDelta
 })));
}

export function appendFixedPatternObservation(baseline,checkpoints,history,rows){
 const a=validatePatternSnapshot(baseline);req(Array.isArray(checkpoints)&&checkpoints.length>0&&checkpoints.length<=PATTERN_CHECKPOINT_LIMIT&&Array.isArray(history)&&Array.isArray(rows)&&rows.length===a.cases.length,'최초 사례 추적 기록 오류');
 const latest=validatePatternSnapshot(checkpoints.at(-1));comparePatternSnapshots(a,latest);
 req(history.length===checkpoints.length-1||history.length===checkpoints.length,'비교 이력 불일치');
 for(let i=0;i<history.length;i++)req(history[i].queryEnd===checkpoints[i].queryEnd,'비교 기준일 불일치');
 const fixed=rows.map((r,i)=>{const m=a.cases[i],selected=latest.cases.find(x=>x.start===m.start&&x.end===m.end);req(r.start===m.start&&r.end===m.end&&r.baselineRank===m.rank&&r.baselineDistance===m.distancePct,'최초 사례 불일치');req(['rescored','missing-or-ineligible','missing-features','source-path-changed','outcome-path-changed','cycle-mismatch','wave-mismatch'].includes(r.status),'거리 검증 상태 오류');req(r.status==='rescored'?finite(r.currentDistance)&&r.currentDistance>=0&&r.distanceChange===r.currentDistance-m.distancePct:r.currentDistance===null&&r.distanceChange===null,'거리 검증 오류');
  if(selected&&r.status==='rescored'){
   req(!changedPath(m,selected),'최초 사례의 가격경로가 변경되어 저장 거리 비교를 보류합니다.');
   req(Math.abs(selected.distancePct-r.currentDistance)<1e-7,'현재 검색 거리 불일치');
  }
  return {...r,currentRank:selected?.rank??null};
 });
 const entry={queryEnd:latest.queryEnd,rows:fixed};if(history.length===checkpoints.length){req(stableSnapshot(history.at(-1))===stableSnapshot(entry),'같은 기준일의 다른 추적 기록은 덮어쓰지 않습니다.');return history.slice();}return [...history,entry];
}

// Compare the observed prefix only against the frozen descriptive envelope. No crash alert or causal claim.
export function reviewFrozenPatternPath(baseline,prices,{asOf,ticker,priceBasis,source}={}){
 const a=validatePatternSnapshot(baseline);req(day(asOf)&&asOf>=a.queryEnd&&ticker===a.config.ticker&&priceBasis===a.config.priceBasis&&source===a.config.source&&Array.isArray(prices)&&prices.length<=12000,'기준일 또는 입력 출처 불일치');
 const rows=prices.filter(x=>x.date<=asOf);let prev='';for(const row of rows){req(day(row.date)&&row.date>prev&&finite(row.close)&&row.close>0,'관측일/종가 오류');prev=row.date;}
 const i=rows.findIndex(x=>x.date===a.queryEnd),start=rows.findIndex(x=>x.date===a.queryStart);
 const common={baselineEnd:a.queryEnd,asOf,horizon:a.config.horizon,modelEligible:false,firstAvailableVerified:false,calendarVerified:false,causality:null,alertEnabled:false};
 const empty=status=>({...common,status,observedCount:0,observations:[]});
 if(i<0||start<0||i-start+1!==a.config.window)return empty('baseline-unavailable');
 const price=rows[i].close,continuous=(x,y)=>Date.parse(y.date)-Date.parse(x.date)<=7*86400000;
 if(rows.slice(start,i+1).some((r,j)=>j>0&&!continuous(rows[start+j-1],r)||Math.abs(100*Math.expm1(Math.log(r.close)-Math.log(price))-a.queryPath[j])>1e-7))return empty('baseline-path-changed');
 if(!a.summaryPath)return empty('insufficient-frozen-cases');
 const after=rows.slice(i+1,i+1+a.config.horizon),observations=[];
 for(const [j,r] of after.entries()){
  if(!continuous(rows[i+j],r))return {...common,status:'observed-gap',observedCount:observations.length,observations};
  const p=a.summaryPath[j+1],actual=100*Math.expm1(Math.log(r.close)-Math.log(price)),epsilon=1e-9,position=actual<p.p10-epsilon?'below':actual>p.p90+epsilon?'above':'within';
  observations.push({step:j+1,date:r.date,actual,median:p.median,p10:p.p10,p90:p.p90,medianDifferencePctPoints:actual-p.median,position});
 }
 return {...common,status:observations.length===a.config.horizon?'complete':observations.length?'partial':'awaiting-observations',observedCount:observations.length,observations};
}

// Explicit private file archive only; not an authenticated or point-in-time verified record.
export const PATTERN_ARCHIVE_MAX_BYTES=12000000;
const archiveFormat='INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V1',archiveFormatV2='INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V2';
export const PATTERN_EPISODE_HISTORY_LIMIT=30;
const fixedKeys=['start','end','baselineRank','baselineDistance','currentDistance','distanceChange','status','currentRank'];
const archiveFormatV3='INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V3';
function validateReplayHistory(entries,checkpoints){
 req(Array.isArray(entries)&&entries.length>0&&entries.length<=checkpoints.length,'재계산 이력 건수 오류');
 let previous=-1;
 return entries.map(entry=>{
  req(exact(entry,['queryEnd','mode'])&&['batch','gap'].includes(entry.mode),'재계산 방식 오류');
  const index=checkpoints.findIndex(x=>x.queryEnd===entry.queryEnd);
  req(index>previous&&(entry.mode!=='gap'||index<checkpoints.length-1),'재계산 기준일 오류');
  previous=index;
  return {...entry};
 });
}
export function validatePatternArchive(packet){
 const v3=packet?.format===archiveFormatV3,withEpisodes=v3||packet?.format===archiveFormatV2;
 const keys=['format','baseline','checkpoints','fixedHistory','privateOnly','modelEligible','firstAvailableVerified'];
 if(withEpisodes)keys.push('episodeHistory');
 if(v3)keys.push('replayHistory');
 req(exact(packet,keys)&&(withEpisodes||packet.format===archiveFormat)&&packet.privateOnly===true&&packet.modelEligible===false&&packet.firstAvailableVerified===false,'개인 연구기록 파일 형식 오류');
 const baseline=validatePatternSnapshot(packet.baseline);
 req(Array.isArray(packet.checkpoints)&&packet.checkpoints.length<=PATTERN_CHECKPOINT_LIMIT&&Array.isArray(packet.fixedHistory)&&packet.fixedHistory.length===packet.checkpoints.length,'비교 이력 건수 불일치');
 const checkpoints=[];let fixedHistory=[],previous=baseline;
 for(const [i,s] of packet.checkpoints.entries()){
  const next=validatePatternSnapshot(s);comparePatternSnapshots(previous,next);checkpoints.push(next);previous=next;
  const entry=packet.fixedHistory[i];req(exact(entry,['queryEnd','rows'])&&entry.queryEnd===next.queryEnd&&Array.isArray(entry.rows)&&entry.rows.length===baseline.cases.length&&entry.rows.every(r=>exact(r,fixedKeys)),'최초 사례 이력 형식 오류');
  fixedHistory=appendFixedPatternObservation(baseline,checkpoints,fixedHistory,entry.rows);
  req(stableSnapshot(fixedHistory.at(-1))===stableSnapshot(entry),'저장된 순위 또는 거리 불일치');
 }
 const result={format:packet.format,baseline,checkpoints,fixedHistory,privateOnly:true,modelEligible:false,firstAvailableVerified:false,...(withEpisodes?{episodeHistory:validatePatternEpisodeHistory(baseline,packet.episodeHistory)}:{})};
 if(v3)result.replayHistory=validateReplayHistory(packet.replayHistory,checkpoints);
 req(JSON.stringify(result).length<=PATTERN_ARCHIVE_MAX_BYTES,'연구기록 파일 크기 초과');return result;
}
export function makePatternArchive(baseline,checkpoints,fixedHistory,episodeHistory=[],replayHistory=[]){
 req(Array.isArray(replayHistory),'재계산 기록 형식 오류');
 const format=replayHistory.length?archiveFormatV3:episodeHistory.length?archiveFormatV2:archiveFormat;
 return validatePatternArchive({format,baseline,checkpoints,fixedHistory,privateOnly:true,modelEligible:false,firstAvailableVerified:false,
  ...(format!==archiveFormat?{episodeHistory}:{}),...(replayHistory.length?{replayHistory}:{})});
}

// Descriptive excursions from the original frozen envelope, not market alerts.
export function frozenPathEpisodes(baseline,prices,options){
 return episodesFromReview(reviewFrozenPatternPath(baseline,prices,options));
}
function episodesFromReview(review){
 const episodes=[];let active=null;
 const close=(reason,nextDate=null)=>{if(!active)return;episodes.push({...active,endReason:reason,nextObservedDate:nextDate});active=null;};
 for(const r of review.observations){
  if(r.position==='within'){close('returned-within',r.date);continue;}
  if(active&&active.direction!==r.position)close('opposite-side',r.date);
  const excursion=r.position==='below'?r.p10-r.actual:r.actual-r.p90;
  if(!active)active={direction:r.position,start:r.date,lastOutsideDate:r.date,observedSessions:0,maxExcursionPctPoints:0,maxExcursionDate:r.date};
  active.lastOutsideDate=r.date;active.observedSessions++;if(excursion>active.maxExcursionPctPoints){active.maxExcursionPctPoints=excursion;active.maxExcursionDate=r.date;}
 }
 close(review.status==='observed-gap'?'data-gap':review.status==='complete'?'horizon-ended':'as-of-ended');
 return {baselineEnd:review.baselineEnd,asOf:review.asOf,observationStatus:review.status,observedCount:review.observedCount,episodes,causality:null,modelEligible:false,alertEnabled:false,calendarVerified:false};
}

// Local explicit dated evidence trail; the normalized supplied observations are declarations, not authenticated prices.
// Never turn a missing baseline, zero observations or changed historical prefix into a stored result.
export function validatePatternEpisodeHistory(baseline,history){
 const a=validatePatternSnapshot(baseline);req(Array.isArray(history)&&history.length<=PATTERN_EPISODE_HISTORY_LIMIT,'이탈 기록 최대 30건');let prev=null;
 const entries=[];
 for(const e of history){
  req(exact(e,['asOf','status','observations'])&&day(e.asOf)&&e.asOf>a.queryEnd&&(!prev||e.asOf>prev.asOf)&&a.summaryPath&&Array.isArray(e.observations)&&e.observations.length>0&&e.observations.length<=a.config.horizon,'이탈 기록 기준일·관측 자료 오류');
  req(e.observations.length===a.config.horizon?e.status==='complete':['partial','observed-gap'].includes(e.status),'이탈 기록 관측 상태 오류');
  let date=a.queryEnd;
  const observations=e.observations.map((r,j)=>{
   const p=a.summaryPath[j+1];
   req(exact(r,['step','date','actual','median','p10','p90','medianDifferencePctPoints','position'])&&r.step===j+1&&day(r.date)&&r.date>date&&r.date<=e.asOf&&Date.parse(r.date)-Date.parse(date)<=7*86400000&&finite(r.actual)&&r.actual>=-100&&r.median===p.median&&r.p10===p.p10&&r.p90===p.p90&&r.medianDifferencePctPoints===r.actual-p.median&&r.position===(r.actual<p.p10-1e-9?'below':r.actual>p.p90+1e-9?'above':'within'),'이탈 기록 관측값·범위 오류');
   date=r.date;return {...r};
  });
  if(prev)req(observations.length>=prev.observations.length&&stableSnapshot(observations.slice(0,prev.observations.length))===stableSnapshot(prev.observations),'이전 관측 기록과 불일치 · 덮어쓰기 금지');
  prev={asOf:e.asOf,status:e.status,observations};entries.push(prev);
 }
 return entries;
}
export function appendPatternEpisodeHistory(baseline,history,prices,options){
 const old=validatePatternEpisodeHistory(baseline,history),r=reviewFrozenPatternPath(baseline,prices,options),entry={asOf:r.asOf,status:r.status,observations:r.observations};
 if(old.length&&old.at(-1).asOf===entry.asOf){req(stableSnapshot(old.at(-1))===stableSnapshot(entry),'같은 기준일의 다른 이탈 기록은 덮어쓰지 않습니다.');return old;}
 return validatePatternEpisodeHistory(baseline,[...old,entry]);
}
export function patternEpisodeHistoryRows(baseline,history){
 const a=validatePatternSnapshot(baseline);
 return validatePatternEpisodeHistory(a,history).map(e=>episodesFromReview({baselineEnd:a.queryEnd,asOf:e.asOf,status:e.status,observedCount:e.observations.length,observations:e.observations}));
}

// Count sessions separately from episodes. Only a witnessed re-entry is a return.
export function summarizeFrozenEpisodes(review){
 const summary={above:0,below:0,returned:0,reversed:0,unresolved:0,within:review.observedCount};
 for(const episode of review.episodes){
  summary[episode.direction]+=episode.observedSessions;
  summary.within-=episode.observedSessions;
  if(episode.endReason==='returned-within')summary.returned++;
  else if(episode.endReason==='opposite-side')summary.reversed++;
  else summary.unresolved++;
 }
 return summary;
}

// Each frozen window starts afresh. Count the first exit from a run, never a later return.
export function summarizeEpisodeResolution(reviews){
 return ['below','above'].map(direction=>{
  const runs=[];
  let fromOpposite=0;
  for(const {episodes} of reviews){
   episodes.forEach((run,i)=>{
    if(run.direction!==direction)return;
    const prev=episodes[i-1];
    if(prev?.endReason==='opposite-side'&&prev.nextObservedDate===run.start)fromOpposite++;
    runs.push(run);
   });
  }
  const continued=runs.reduce((n,r)=>n+r.observedSessions-1,0);
  const outcomes=[1,3,5,10].map(offset=>{
   const row={offset,returned:0,reversed:0,persisting:0,unknown:0};
   for(const r of runs){
    if(r.observedSessions>offset)row.persisting++;
    else if(r.endReason==='returned-within')row.returned++;
    else if(r.endReason==='opposite-side')row.reversed++;
    else row.unknown++;
   }
   return row;
  });
  return {direction,starts:runs.length,fromOpposite,continued,outcomes};
 });
}

// Inputs come from appendFixedPatternObservation or a validated archive.
export function fixedCaseTimeline(baseline,history,rank){
 const timeline=caseTimeline(validatePatternSnapshot(baseline),history,rank);
 // Consecutive saved checkpoints only. Equal changes keep the earliest pair.
 let closer=null,farther=null,comparable=0;
 for(const [i,row] of timeline.rows.entries()){
  const delta=row.previousDelta;
  if(delta===null)continue;
  comparable++;
  const pair={from:timeline.rows[i-1].date,to:row.date,delta};
  if(delta<(closer?.delta??0))closer=pair;
  if(delta>(farther?.delta??0))farther=pair;
 }
 return {...timeline,closer,farther,comparable};
}
function caseTimeline(a,history,rank){
 const original=a.cases[rank-1];
 req(Number.isInteger(rank)&&original&&Array.isArray(history)&&history.length<=PATTERN_CHECKPOINT_LIMIT,'최초 사례 선택 오류');
 const rows=[{date:a.queryEnd,distance:original.distancePct,rank,status:'baseline',previousDelta:null,initialDelta:0,selection:'initial'}];
 for(const entry of history){
  const m=entry.rows[rank-1],prev=rows.at(-1);
  req(day(entry.queryEnd)&&entry.queryEnd>prev.date&&m?.baselineRank===rank&&m.start===original.start&&m.end===original.end,'추적 기준일 또는 최초 사례 불일치');
  const distance=m.status==='rescored'?m.currentDistance:null;
  const selected=m.currentRank!==null,wasSelected=prev.rank!==null;
  rows.push({date:entry.queryEnd,distance,rank:m.currentRank,status:m.status,
   selection:selected?(wasSelected?'retained':'returned'):(wasSelected?'left':'absent'),
   previousDelta:distance===null||prev.distance===null?null:distance-prev.distance,
   initialDelta:distance===null?null:distance-original.distancePct});
 }
 const measured=rows.filter(x=>x.distance!==null);
 return {rows,missing:rows.length-measured.length,
  nearest:measured.reduce((a,b)=>a.distance<=b.distance?a:b),
  farthest:measured.reduce((a,b)=>a.distance>=b.distance?a:b)};
}

// Compare the original cohort, including cases that no longer rank in the search.
export function fixedCohortChanges(baseline,history){
 const {dates,timelines,limit}=cohortSeries(baseline,history);
 return history.map((_,i)=>cohortInterval(dates,timelines,i,i+1,limit));
}
function cohortSeries(baseline,history){
 const source=validatePatternSnapshot(baseline);
 req(Array.isArray(history)&&history.length<=PATTERN_CHECKPOINT_LIMIT,'비교 이력 건수 오류');
 return {dates:[source.queryEnd,...history.map(e=>e.queryEnd)],
  limit:source.config.distanceLimit,timelines:source.cases.map(c=>caseTimeline(source,history,c.rank).rows)};
}

// Require an unbroken sequence of saved measurements, including both endpoints.
export function fixedCohortInterval(baseline,history,from,to){
 const {dates,timelines,limit}=cohortSeries(baseline,history);
 const start=dates.indexOf(from),end=dates.indexOf(to);
 req(start>=0&&end>start,'저장된 시작일과 이후 종료일을 선택하세요.');
 return cohortInterval(dates,timelines,start,end,limit);
}
// Use saved observations only. A plateau does not establish a new direction.
function distancePath(segment,limit){
 let direction=0;
 const turns=[],crossings=[];
 let closer=0,farther=0,flat=0;
 for(let i=1;i<segment.length;i++){
  const a=segment[i-1],b=segment[i];
  const delta=b.distance-a.distance;
  const step={from:a.date,to:b.date,before:a.distance,after:b.distance};
  if((a.distance>limit)!==(b.distance>limit))crossings.push({...step,outside:b.distance>limit});
  if(Math.abs(delta)<1e-9){flat++;continue;}
  const sign=Math.sign(delta);
  if(direction&&sign!==direction)turns.push({...step,closer:sign<0});
  if(sign<0)closer++;else farther++;
  direction=sign;
 }
 return {turns,crossings,closer,farther,flat};
}
function cohortInterval(dates,timelines,start,end,limit){
  const counts={closer:0,farther:0,same:0,missing:0,left:0,returned:0};
  const measured=[],gaps=[],sameRanks=[],paths=[];
  for(const [j,series] of timelines.entries()){
   const rank=j+1;
   const segment=series.slice(start,end+1);
   for(const point of segment.slice(1)){
    if(point.selection==='left'||point.selection==='returned')counts[point.selection]++;
   }
   const missing=segment.filter(x=>x.distance===null);
   if(missing.length){
    counts.missing++;
    gaps.push({rank,first:missing[0].date,count:missing.length});
    continue;
   }
   req(segment.every(x=>Number.isFinite(x.distance)&&x.distance>=0),'거리 변화 오류');
   paths.push({rank,...distancePath(segment,limit)});
   const delta=series[end].distance-series[start].distance;
   if(Math.abs(delta)<1e-9){counts.same++;sameRanks.push(rank);}
   else if(delta<0)counts.closer++;
   else counts.farther++;
   measured.push({rank,delta});
  }
  measured.sort((a,b)=>a.delta-b.delta||a.rank-b.rank);
  const n=measured.length;
  const median=n?(measured[Math.floor((n-1)/2)].delta+measured[Math.floor(n/2)].delta)/2:null;
  return {date:dates[end],previous:dates[start],counts,median,gaps,sameRanks,paths,steps:end-start,
   closerRanks:measured.filter(x=>x.delta<=-1e-9).map(x=>x.rank),
   fartherRanks:measured.filter(x=>x.delta>=1e-9).reverse().map(x=>x.rank)};

}

// Keep the full prefix so a return after an absence is never called a first entry.
export function patternSelectionChanges(baseline,history){
 const first=validatePatternSnapshot(baseline);
 req(Array.isArray(history)&&history.length<=PATTERN_CHECKPOINT_LIMIT,'연구 이력 형식 오류');
 const key=c=>c.start+'|'+c.end;
 const known=new Map(first.cases.map(c=>[key(c),{initial:c.rank,first:c,last:c,date:first.queryEnd,index:0}]));
 let prior=first;
 return history.map((snapshot,j)=>{
  const current=validatePatternSnapshot(snapshot);
  const changes=comparePatternSnapshots(prior,current);
  const rows=changes.map(c=>{
   const saved=known.get(key(c));
   const item=current.cases.find(x=>key(x)===key(c));
   const state=!item?'left':!saved?'new':saved.index===j?'retained':'returned';
   const initialChange=item&&saved?changedPath(saved.first,item):null;
   const previousChange=item&&saved?changedPath(saved.last,item):null;
   const row={adjacent:c,start:c.start,end:c.end,state,initialRank:saved?.initial??null,rank:c.currentRank,
    lastDate:saved?.date??null,lastRank:saved?.last.rank??null,
    skipped:state==='returned'?j-saved.index:0,initialChange,previousChange,
    adjacentDelta:state==='retained'&&!initialChange&&!previousChange?c.distanceChange:null};
   if(item)known.set(key(item),{initial:saved?.initial??null,first:saved?.first??item,last:item,date:current.queryEnd,index:j+1});
   return row;
  });
  const from=prior.queryEnd;prior=current;
  return {from,to:current.queryEnd,rows};
 });
}

// Compare the same endpoints and the same measurable cases in both versions.
export function compareGapPaths(baseline,history,replayHistory,from,to){
 const restored=replayHistory.filter(x=>x.mode==='gap'&&x.queryEnd>=from&&x.queryEnd<=to).map(x=>x.queryEnd);
 if(!restored.length)return null;
 if(restored.includes(from)||restored.includes(to))return {restored,endpoint:true};
 const before=fixedCohortInterval(baseline,history.filter(x=>!restored.includes(x.queryEnd)),from,to);
 const after=fixedCohortInterval(baseline,history,from,to);
 const paired=[],lost=[];
 for(const path of before.paths){
  const current=after.paths.find(x=>x.rank===path.rank);
  if(!current){
   lost.push(after.gaps.find(x=>x.rank===path.rank));
   continue;
  }
  paired.push({rank:path.rank,turns:[path.turns.length,current.turns.length],
   crossings:[path.crossings.length,current.crossings.length]});
 }
 return {restored,endpoint:false,paired,lost,previousMissing:before.gaps.length};
}
