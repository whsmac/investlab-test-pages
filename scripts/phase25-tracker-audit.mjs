import {etfSessions} from '../src/phase25/etf-reconciliation.mjs';
import {quoteBreak} from '../src/phase25/public-breaks.mjs';
import {indexGap} from '../src/phase25/index-sessions.mjs';
import {checkChange} from './phase25-change-audit.mjs';
import {releaseLookup,referenceCoverage,previousSessions,coverageCsv,timingReviewCsv,caseMatrixCsv,caseSummaryCsv,relatedEvidenceCsv,caseSupplementsCsv,caseObservationsCsv,referenceCasesCsv,encodeCsv} from './phase25-reference-coverage.mjs';
import {etfCoverage,etfLines} from './phase25-etf-coverage.mjs';
import {publicationNotes} from '../src/phase25/current-signals.mjs';
import {contractComparison} from '../src/phase25/memory-contract.mjs';
import {stabilityText} from '../src/phase25/year-stability.mjs';
import {publicPair,publicPairText} from '../src/phase25/held-scenario.mjs';
import {sharedAssumptions} from '../src/phase25/shared-assumptions.mjs';
import {declineContrast,declineText} from '../src/phase25/rolling.mjs';
import {inputChanges} from '../src/phase25/issue-comparison.mjs';
import {soxText} from '../src/phase25/sox-sensitivity.mjs';
import {pairedStress,pairedText} from '../src/phase25/paired-stress.mjs';
import {portfolioRowsFor,fxSourceMatches,validatePublishedPortfolioReport} from '../src/market/load-published-portfolio-history.mjs';
import {releaseRisk,riskText,riskPeriod,fundReplay,replayText} from '../src/phase25/release-risk.mjs';
import {publicRoles,compareRoles} from './phase25-input-transition.mjs';
import {valuationAvailableAt} from '../src/phase25/valuation-signal.mjs';
import {museReview} from './phase25-muse-review.mjs';
import {caseReview} from '../src/phase25/case-review.mjs';
import {followReview} from '../src/phase25/rate-events.mjs';
import {ndxStudy} from '../src/phase25/ndx-valuation-study.mjs';
import {dailyLaneSummary} from '../src/market/phase15-daily-lane-plan.mjs';
// Replay already published files through production readers. Do not acquire or write data.
import {referenceOrigin,marketPublicationDay,reportedClose,reportedMarketClose,inputPairSource} from '../src/phase25/public-inputs.mjs';
import {inputRoutes,routeComparison} from '../src/phase25/input-routes.mjs';
import {sourceReview} from '../src/phase25/route-checks.mjs';
import dailyReview from '../src/phase25/reviewed-sox-hbm.mjs';
import {dailyRouteCoverageSummary} from '../src/market/phase15-daily-route-coverage.mjs';
import {releaseDelay} from '../src/phase25/release-delay.mjs';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {proposal,forecast,readForecast,focusModel,models,currentVersions} from '../src/analysis/phase25-market-forecast.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {minimumComparisons,weightedMedian,trackerAges,trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {LOCAL_FILE_PLAN} from '../src/market/phase15-local-file-plan.mjs';
import {ALL_PRIVATE_IDS} from '../src/market/phase15-official-gap.mjs';

// Reconcile the candidate with the same files read by the production adapters.
// Do not substitute display references or request a second copy of any file.
const publicSeries={
 nasdaq100:['market-index-benchmarks','NDX'],sp500:['market-index-benchmarks','SPX'],
 us10y:['market-trends-public-review','^TNX'],wti:['market-trends-public-review','CL=F'],
 usdkrw:['portfolio-public-history','USDKRW']
};
const dayMs=86400000;
function freshPair(a,b,end,maxAge){
 return validDay(a)&&validDay(b)&&validDay(end)&&a<b&&b<=end&&
  Date.parse(b)-Date.parse(a)<=maxAge&&Date.parse(end)-Date.parse(b)<=maxAge;
}
function closeNumber(r){
 const value=r?.close_price??r?.close;
 return typeof value==='number'||(typeof value==='string'&&value.trim())?Number(value):NaN;
}
// Follow the same envelope as the live H.10 reader. An unrelated
// observations array must not shadow the portfolio's rows during replay.
function publishedRows(id,data){
 // Saved extracts may omit the file mode. The requested ID still applies.
 if(data&&referenceOrigin(id,data))throw Error(id+' 게시 종가 입력 제한');
 if(id==='usdkrw'){
  if(!reportedClose(data))throw Error(id+' 게시 종가 입력 제한');
  return validatePublishedPortfolioReport(data);
 }
 if(!reportedMarketClose(data))throw Error(id+' 게시 종가 입력 제한');
 return data.observations??data.rows??[];
}
function interrupted(id,a,b){
 if(id==='nasdaq100'||id==='sp500')return quoteBreak(a,b)||indexGap(a.date,b.date);
 return quoteBreak(a,b);
}
function eligibleClose(id,r){
 return id==='usdkrw'?reportedClose(r)&&fxSourceMatches(r):reportedMarketClose(r);
}
// Compare only the observations actually used, once per series and day.
// A retained copy is not independent evidence of when a quote became public.
export function compareReplayCloses({periods,currentBindings},files,saved){
 const points=new Map(),series=new Map();
 function load(id){
  const [file,ticker]=publicSeries[id];
  function index(data){
   const rows=new Map();
   for(const row of publishedRows(id,data)){
    if(row.ticker!==ticker)continue;
    const date=row.trading_date??row.date;
    if(rows.has(date))throw Error(id+' 중복 관측일 '+date);
    rows.set(date,row);
   }
   return {rows,day:data.generated_on??null};
  }
  const active=index(files.get(file)),older=index(saved.get(file));
  if(id!=='usdkrw'&&(!validDay(older.day)||!marketPublicationDay(active.day,new Date())||older.day>=active.day))
   throw Error(id+' 판본 생성일 순서 확인 필요');
  return {file:file+'.json',ticker,active,older,unit:trackerDefinitions.find(d=>d.id===id).unit};
 }
 function record(id,date,symbol,role,expected){
  if(!series.has(id))series.set(id,load(id));
  const {file,ticker,active,older,unit}=series.get(id);
  const row=active.rows.get(date),prior=older.rows.get(date);
  const value=closeNumber(row),oldValue=closeNumber(prior);
  if(!validDay(date)||!Number.isFinite(value)||!eligibleClose(id,row)||
     (id==='wti'&&date>=active.day)||(expected!==undefined&&value!==expected))
   throw Error(id+' 현 판본 관측값 불일치 '+date);
  const usable=Number.isFinite(oldValue)&&eligibleClose(id,prior);
  const status=!prior?'보관본에 없음':!usable?'보관본 보고값 확인 필요':
   id==='wti'&&date>=older.day?'선물 종가 확정 전':
   oldValue===value?'일치':'보고값 차이';
  const key=id+'@'+date;
  if(!points.has(key))points.set(key,{id,file,ticker,date,unit,kind:'보고',
   source:id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':'Yahoo Finance',
   generatedOn:active.day,olderGeneratedOn:older.day,value,olderValue:usable?oldValue:null,
   status,uses:{}});
  const {uses}=points.get(key);
  const usage=symbol+' '+role;
  uses[usage]=(uses[usage]??0)+1;
 }
 for(const [symbol,binding] of Object.entries(currentBindings)){
  for(const [id,input] of Object.entries(binding.inputs)){
   record(id,input.previousDate,symbol,'현재 직전',input.pair.previous);
   record(id,input.date,symbol,'현재 입력',input.pair.current);
  }
  const indexId=symbol==='NDX'?'nasdaq100':'sp500';
  for(const results of Object.values(periods))for(const w of results[symbol].windows){
   for(const {id,date,previousDate} of w.predictions[0].evidence){
    const d=w.decisions[id];
    record(id,previousDate,symbol,'모의 직전',d.previousValue);
    record(id,date,symbol,'모의 입력',d.value);
   }
   record(indexId,w.asOf,symbol,'기준 종가',w.base);
   for(const date of w.sessions)
    record(indexId,date,symbol,'평가 종가',date===w.through?w.reported:undefined);
  }
 }
 return [...points.values()].sort((a,b)=>a.id.localeCompare(b.id)||a.date.localeCompare(b.date));
}

export function verifyPublishedPair(row,files,asOf,today=new Date()){
 const [file,ticker]=publicSeries[row.id]??[];
 const data=files.get(file);
 if(row.id==='wti'&&!marketPublicationDay(data?.generated_on,today))throw Error('WTI 게시일 확인 필요');
 const values=publishedRows(row.id,data).filter(r=>r.ticker===ticker);
 const close=date=>{
  const matches=values.filter(r=>(r.trading_date??r.date)===date);
  const raw=closeNumber(matches[0]);
  if(matches.length!==1||!Number.isFinite(raw))
   throw Error(row.id+' 게시 원행 확인 필요 '+date);
  if(!eligibleClose(row.id,matches[0]))throw Error(row.id+' 게시 종가 입력 제한 '+date);
  return matches[0];
 };
 const a=close(row.previousDate),b=close(row.date);
 if(interrupted(row.id,a,b))throw Error(row.id+' 게시 종가 입력 제한 '+row.date);
 const prior=closeNumber(a),current=closeNumber(b);
 // A consecutive pair can still be obsolete. Ignore later sessions
 // outside the forecast and unconfirmed futures on the publication day.
 const skipped=values.some(r=>{
  const date=r.trading_date??r.date;
  return date>row.previousDate&&date!==row.date&&date<=asOf&&
   !(row.id==='wti'&&date>=data.generated_on);
 });
 const sourceOK=row.id==='usdkrw'?row.source==='Federal Reserve H.10 DEXKOUS':
  row.source===trackerDefinitions.find(d=>d.id===row.id)?.binding.source;
 if(skipped||!freshPair(row.previousDate,row.date,asOf,trackerAges['일간']*dayMs)||row.estimated!==false||!row.source||
    (row.previousValue!==undefined&&row.previousValue!==prior)||
    row.fields?.length!==1||current!==row.fields[0]||Math.sign(current-prior)!==row.signs?.[0]||
    !sourceOK||(row.id==='wti'&&row.date>=data.generated_on))
  throw Error(row.id+' 게시값·기준일·방향 불일치');
 return {file:file+'.json',ticker,previousValue:prior,direction:Math.sign(current-prior)};
}

// Reconcile the full chart independently of the projected market rows.
// Keep older observations separate from the pair that sets today's sign.
export function verifyChartRows(id,plot,files,end){
 const [file,ticker]=publicSeries[id];
 const data=files.get(file);
 const raw=publishedRows(id,data).filter(r=>r.ticker===ticker&&(r.trading_date??r.date)<=end)
  .sort((a,b)=>(a.trading_date??a.date).localeCompare(b.trading_date??b.date));
 const start=Math.max(0,raw.length-60);
 const rows=raw.slice(start);
 const {binding,unit:lineUnit}=trackerDefinitions.find(d=>d.id===id);
 const source=id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':binding.source;
 const line=plot?.lines?.[lineUnit];
 if(!rows.length||plot?.kind!=='보고'||Object.keys(plot?.lines??{}).length!==1||
    [plot?.samples,plot?.labels,plot?.breaks,line].some(a=>!Array.isArray(a)||a.length!==rows.length)||
    plot.labels.at(-1)!==end||
    start&&(raw[start-1].trading_date??raw[start-1].date)===plot.labels[0])
  throw Error(id+' 그래프 관측 구간 불일치');
 rows.forEach((r,i)=>{
  const p=plot.samples[i],date=r.trading_date??r.date;
  const endpoint=i===rows.length-1?'기준값':i===rows.length-2?'직전값':null;
  if(!eligibleClose(id,r)||date!==p?.date||date!==plot.labels[i]||closeNumber(r)!==p.value||
     line[i]!==p.value||p.source!==source||p.url!==binding.sourceUrl||p.endpoint!==endpoint||
     (i&&quoteBreak(rows[i-1],r)&&!plot.breaks[i]))
   throw Error(id+' 그래프 원행 불일치 '+date);
  if(i&&(id==='sp500'||id==='nasdaq100')&&plot.breaks[i]!==interrupted(id,rows[i-1],r))
   throw Error(id+' 거래일 단절 표시 불일치 '+date);
  if(i&&interrupted(id,rows[i-1],r)){
   if(p.daily||!p.comparisonHold)throw Error(id+' 단절 구간 비교 '+date);
  }else if(i){
   const prev=rows[i-1],before=closeNumber(prev),diff=p.value-before;
   const unit={us10y:'bp',wti:'USD/배럴',usdkrw:'KRW/USD',nasdaq100:'지수 포인트',sp500:'지수 포인트'}[id];
   const rounded=id==='us10y'?Number((diff*100).toFixed(1)):Number(diff.toFixed(2));
   if(p.daily?.prior!==(prev.trading_date??prev.date)||p.daily.value!==before||p.daily.unit!==unit||
      p.daily.delta!==(rounded===0&&diff!==0?null:rounded))throw Error(id+' 직전 관측 비교 불일치 '+date);
  }
  if(id==='usdkrw'){
   const yahoo=files.get('recent-usdkrw-history');
   const matches=yahoo?.rows.filter(q=>q.date===date)??[];
   const q=matches[0],check=p.crossCheck;
   if(matches.length>1||!!check!==!!q||q&&(q.ticker!=='USDKRW'||!reportedClose(q)||!fxSourceMatches(q,true)||
      yahoo.source!=='Yahoo Finance KRW=X'||check.source!==yahoo.source||check.value!==q.close||
      check.difference!==Math.abs(q.close-p.value)))
    throw Error(id+' 보조 환율 대조 불일치 '+date);
  }
 });
}

// Reconcile historical windows against the same raw files, independently
// of adapter projections. Missing pairs stay neutral in the original group.
export function verifyConsensusWindows({cases,coverage},files,ledger,previous,caseInputs,shortfalls){
 const {weights,used}=coverage;
 const groups=new Map();
 for(const {group} of used)groups.set(group,(groups.get(group)??0)+1);
 if(weights.length!==cases.length||groups.size!==coverage.groups)throw Error('비교 구간·축 불일치');
 const totalWeight=weights.reduce((a,b)=>a+b,0);
 const expected=cases.map(()=>1);
 const age=trackerAges['일간']*dayMs;
 // Recount short histories against the same raw publication, without
 // emitting them as inputs or including them in the weight calculation.
 const held=(coverage.excluded??[]).filter(d=>d.shortage&&Object.hasOwn(publicSeries,d.id));
 for(const input of [...used,...held]){
  const shortage=input.shortage;
  const [file,ticker]=publicSeries[input.id];
  const data=files.get(file);
  const rows=publishedRows(input.id,data).filter(r=>r.ticker===ticker)
   .map(r=>({date:r.trading_date??r.date,value:closeNumber(r),breakBefore:r.breakBefore,expiration:r.expiration,basis:r.basis,quoteModel:r.quoteModel,eligible:eligibleClose(input.id,r)}))
   .filter(r=>input.id!=='wti'||r.date<data.generated_on)
   .sort((a,b)=>a.date.localeCompare(b.date));
  const anchorDate=shortage?.date??input.date;
  const anchor=rows.find(r=>r.date===anchorDate);
  if(anchorDate&&!anchor)throw Error(input.id+' 기준 관측 누락');
  const shortEnds=[],offsets=[];
  let count=0,discontinuous=0,stale=0,same=0,opposite=0;
  for(const [i,{end}] of cases.entries()){
   const j=rows.findLastIndex(r=>r.date<=end);
   // Record only dates and public provenance. Never turn a later close into a prior observation.
   const indexPrior=previous?.get(end);
   const offset=j>=1&&indexPrior&&(indexPrior!==rows[j-1].date||end!==rows[j].date);
   const record=(reason,status)=>{
    if(shortage)return;
    if(input.caseDirections){
     const item=input.caseDirections[i];
     if(item?.end!==end||item.status!==status||item.from!==(reason?undefined:rows[j-1].date)||
        item.to!==(reason?undefined:rows[j].date))throw Error(input.id+' 사례별 방향·관측일 불일치 '+end);
    }
    caseInputs?.push({id:input.id,end,reason,direction:reason?'비교 제외':({same:'같은 방향',opposite:'반대 방향',flat:'보합 포함'})[status],file:file+'.json',ticker,
     ...(!reason&&{from:rows[j-1].date,to:rows[j].date,fromValue:rows[j-1].value,toValue:rows[j].value,offset})});
    ledger?.push([input.id,ticker,file+'.json',input.source,'보고',rows[0]?.date,
    cases[i].start,end,rows[j-1]?.date,rows[j]?.date,reason?'중립':'비교',reason,...(previous?[indexPrior,!reason&&indexPrior?(offset?'관측일 다름':'일치'):'',
     reason?'비교 제외':({same:'같은 방향',opposite:'반대 방향',flat:'보합 포함'})[status],
     weights[i],100*weights[i]/totalWeight]:[])]);
   };
   if(j<1){
    shortEnds.push(end);
    record(j<0?'게시 이력 시작 전':'관측 1건 · 직전값 없음','short');
    continue;
   }
   const a=rows[j-1],b=rows[j];
   if(a.date===b.date||rows[j-2]?.date===a.date)throw Error(input.id+' 과거 비교 원행 중복 '+end);
   if((anchor&&(b.basis!==anchor.basis||b.quoteModel!==anchor.quoteModel))||interrupted(input.id,a,b)){
    discontinuous++;record('기준 또는 시계열 단절','break');continue;
   }
   if(!freshPair(a.date,b.date,end,age)){stale++;record('허용 간격 초과','stale');continue;}
   if(!a.eligible||!b.eligible||!Number.isFinite(a.value)||!Number.isFinite(b.value))
    throw Error(input.id+' 과거 비교 원행 확인 필요 '+end);
   if(offset)offsets.push({indexPrior,end,prior:a.date,last:b.date});
   count++;
   if(shortage)continue;
   const vote=input.signs[0]*Math.sign(b.value-a.value);
   record('',vote>0?'same':vote<0?'opposite':'flat');
   if(vote===1)same++;
   if(vote===-1)opposite++;
   expected[i]+=0.5*vote/groups.get(input.group)/groups.size;
  }
  if(shortage){
   if(count!==shortage.comparable||shortage.total!==cases.length||shortage.required!==minimumComparisons(cases.length)||
      count>=shortage.required||shortage.short!==shortEnds.length||shortage.stale!==stale||
      shortage.discontinuous!==discontinuous)throw Error(input.id+' 비교 이력 부족 집계 불일치');
   shortfalls?.set(input.id,{ticker,first:rows[0].date,ends:shortEnds.sort()});
   continue;
  }
  if(previous&&JSON.stringify(offsets)!==JSON.stringify(input.sessionOffsets??[]))
   throw Error(input.id+' 지수·지표 관측일 대조 불일치');
  const short=shortEnds.length;
  if(input.shortHistory&&(input.shortHistory.first!==rows[0]?.date||
     input.shortHistory.ends.join()!==shortEnds.sort().join()))throw Error(input.id+' 과거 사례 종료일 불일치');
  const w=input.windows;
  if(w&&(w.total!==cases.length||w.short!==short||w.discontinuous!==discontinuous||w.stale!==stale))
   throw Error(input.id+' 과거 비교 제외 사유 불일치');
  const d=input.directions;
  if(d&&(d.same!==same||d.opposite!==opposite||d.flat!==count-same-opposite))
   throw Error(input.id+' 과거 사례 방향별 집계 불일치');
  if(count!==input.comparable)throw Error(input.id+' 과거 비교 가능 구간 불일치');
 }
 if(expected.some((v,i)=>!Number.isFinite(weights[i])||Math.abs(v-weights[i])>1e-12))
  throw Error('과거 비교 가중치 불일치');
 return cases.length;
}

// Reconcile the issued v3 path with the original published index rows. This
// checks selected cases only and never searches for or ranks other models.
export function verifyConsensusPath(symbol,selected,files,asOf){
 const {actual,cases,coverage,estimates}=selected;
 const {window,horizon}=proposal;
 const {weights,agreement}=coverage;
 if(selected.model!=='consensus'||actual.length!==window||cases.length!==weights.length||
    !cases.length||estimates.length!==horizon||agreement?.length!==horizon)
  throw Error(symbol+' v3 대조 구간 불일치');
 const table=files.get('market-index-benchmarks');
 const rows=table.observations.filter(r=>r.ticker===symbol&&r.date<=asOf)
  .sort((a,b)=>a.date.localeCompare(b.date));
 const dates=new Map(rows.map((r,i)=>[r.date,i]));
 if(!reportedMarketClose(table)||dates.size!==rows.length||rows.at(-1)?.date!==asOf||
    rows.some(r=>!validDay(r.date)||!reportedMarketClose(r)||!(closeNumber(r)>0)||!Number.isFinite(closeNumber(r))))
  throw Error(symbol+' 지수 원행 확인 필요');
 const first=rows.length-window;
 if(first<0||actual.some((p,i)=>p.date!==rows[first+i].date||p.close!==closeNumber(rows[first+i])||
    i>0&&(quoteBreak(rows[first+i-1],rows[first+i])||indexGap(rows[first+i-1].date,p.date))))
  throw Error(symbol+' 최근 실제 종가 불일치');
 const occupied=new Set();
 const near=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<1e-8;
 const returns=cases.map(c=>{
  const end=dates.get(c.end),start=end-window+1,last=end+horizon;
  if(end===undefined||start<0||last>=first||rows[start].date!==c.start||rows[last].date!==c.outcomeEnd||
     c.historyPathPct.length!==window||c.futurePathPct.length!==horizon)
   throw Error(symbol+' 과거 사례 경계 불일치');
  const base=closeNumber(rows[end]),future=[];
  for(let i=start;i<=last;i++){
   if(i>start&&(quoteBreak(rows[i-1],rows[i])||indexGap(rows[i-1].date,rows[i].date)))throw Error(symbol+' 과거 사례 거래일 공백');
   if(occupied.has(i))throw Error(symbol+' 과거 사례 중복');
   occupied.add(i);
   const pct=(closeNumber(rows[i])/base-1)*100;
   const saved=i<=end?c.historyPathPct[i-start]:c.futurePathPct[i-end-1];
   if(!near(saved,pct))throw Error(symbol+' 과거 수익률 불일치 '+rows[i].date);
   if(i>end)future.push(pct);
  }
  return future;
 });
 const total=weights.reduce((a,b)=>a+b,0);
 const close=closeNumber(rows.at(-1));
 for(let i=0;i<horizon;i++){
  const values=returns.map(path=>path[i]);
  const strength=Math.abs(values.reduce((s,v,j)=>s+Math.sign(v)*weights[j],0))/total;
  const expected=close*(1+weightedMedian(values,weights)*strength/100);
  if(!near(agreement[i],strength)||estimates[i].session!==i+1||!near(estimates[i].close,expected))
   throw Error(symbol+' v3 전망 불일치 D+'+(i+1));
 }
 return {asOf,source:table.source,actualSessions:window,cases:cases.length,
  historyReturns:window*cases.length,forwardReturns:horizon*cases.length,forecastSessions:horizon};
}

export async function publishedSnapshot(dir,today=new Date(),filesRead){
 const files=['market-index-benchmarks','market-trends-public-review','portfolio-public-history','recent-usdkrw-history'];
 const reads=new Map();
 const origin='https://whsmac.github.io/investlab-test-pages/';
 const fetcher=async url=>{
  const file=files.find(f=>url===origin+'data/'+f+'.json');
  if(!file||reads.has(file))throw Error('unexpected read');
  reads.set(file,'unavailable');
  const body=await readFile(join(dir,file+'.json'),'utf8');
  const parsed=JSON.parse(body);
  filesRead?.set(file,parsed);
  reads.set(file,'read');
  return Response.json(parsed);
 };
 const {indices,items,fx,quotes,inputIssues,publication}=await readForecast({origin,fetcher,context:true,clock:()=>today});
 return {indices,items,fx,quotes,inputIssues,reads,publication,portfolio:fx?.portfolioPrices};
}

// Verify against both stored benchmark histories without treating a
// benchmark close as an ETF observation. Skip shorter historical snapshots.
export function checkEtfSessions(indices){
 if(!etfSessions)throw Error('ETF 보관판과 거래일 대조 필요');
 const {sessions,pending}=etfSessions;
 for(const symbol of ['NDX','SPX']){
  const rows=indices.get(symbol);
  if(!rows?.length||rows[0].date>sessions[0]||rows.at(-1).date<pending)continue;
  const dates=rows.filter(r=>r.date>=sessions[0]&&r.date<=sessions.at(-1)).map(r=>r.date);
  if(dates.length!==sessions.length||dates.some((d,i)=>d!==sessions[i])||
     !rows.some(r=>r.date===pending&&Number.isFinite(r.close)&&r.close>0))
   throw Error(symbol+' ETF 대조 기간 거래일 불일치');
 }
}

export async function audit(dir,today=new Date(),{compareArchived=false,compareRates=false,compareSamples=false,compareHeld=false,compareMajor=false,comparePeriods=false,comparePairs=false,compareFlows=false,compareFunds=false,compareWatch=false,windowCsv=false,caseMatrix=false,sessionMap=false,savedSnapshot}={}){
 const filesRead=savedSnapshot?.files??new Map();
 const {indices,items,fx,quotes,inputIssues,reads,portfolio,publication}=savedSnapshot?.data??await publishedSnapshot(dir,today,filesRead);
 // Review metadata is dated separately from the market close. Never feed
 // these later research notes back into the historical forecast.
 const {routes,lanes}=today.getTime()>=Date.parse(dailyReview.completedAt)?sourceReview(null,today.toISOString()):{};
 const results={},pairedInputs=[];
 const windows=[['지수','전망 기준일','지표 ID','코드','1.5 게시 파일','출처','구분','게시 이력 시작','사례 시작','사례 종료','직전 관측일','마지막 관측일','활용','미비교 사유','지수 직전 거래일','지수·지표 관측일 대조','현재와 과거 방향','v3 사례 가중치','v3 사례 비중(% · 지표 간 중복 합산 금지)']];
 for(const [symbol,rows] of indices){
  // Match the screen even if another archived model can issue a forecast.
  const forecasts=(compareArchived?Object.keys(models):[focusModel]).map(key=>forecast(rows,key,items,true));
  const selected=forecasts.find(f=>f.model===focusModel);
  const issued=selected.estimates.length>0;
  const previous=previousSessions(rows);
  const ledger=windowCsv?[]:undefined,caseInputs=caseMatrix?[]:undefined;
  const verifiedWindows=issued&&selected.model==='consensus'?verifyConsensusWindows(selected,filesRead,ledger,previous,caseInputs):null;
  if(windowCsv){
   if(!verifiedWindows)throw Error(symbol+' 검증된 v3 사례 필요');
   for(const entry of ledger)windows.push([symbol,rows.at(-1).date,...entry]);
  }
  const verifiedPath=verifiedWindows?verifyConsensusPath(symbol,selected,filesRead,rows.at(-1).date):null;
  const pair=publicPair(symbol,rows.at(-1).date,rows.at(-1).close,selected);
  if(pair)pairedInputs.push(pair);
  const {coverage,matches}=selected;
  const roles=new Map(inputRoutes(coverage,issued,{fx,inputIssues,cases:selected.cases,previous},rows.at(-1).date,today).map(r=>[r.route.id,r]));
  const releaseFor=releaseLookup(rows);
  const definitions=trackerDefinitions.map(({id,label,group})=>{
   const row=roles.get(id).input;
   const receipt=inputPairSource(row,rows.at(-1).date);
   if(row){
    const [file,ticker]=publicSeries[id]??[];
    if(!receipt||receipt.file!==file+'.json'||receipt.ticker!==ticker)
     throw Error(id+' 직접 입력 게시 파일·종목 코드 대조 필요');
   }
   const archives=LOCAL_FILE_PLAN.filter(f=>f.ids.includes(id)).map(f=>f.name);
   const stored=ALL_PRIVATE_IDS.includes(id);
   const {role,sessions,window,reference,reason,reviewLinks,caseCounts,separateHistory}=roles.get(id);
   const route=routes?.items.find(r=>r.id===id);
   if(routes&&!route)throw Error('입수 경로 누락 '+id);
   const item=items.get(id);
   const connection={...(roles.get(id).sessionEvidence&&{sessionEvidence:roles.get(id).sessionEvidence}),route:item?.binding?.route??null,rows:item?.rows?.length??0,
    exclusion:coverage.excluded.find(d=>d.id===id)?.reason??null,
    ...(reviewLinks.length?{reviewLinks}:{}),
    ...(receipt&&{inputCitation:{source:receipt.source,url:receipt.url,detail:receipt.detail}}),
    release:releaseFor(id,reference?.date,row?undefined:reference),
    caseCounts,
    separateHistory:caseCounts?separateHistory:referenceCoverage(id,previous,selected.cases,rows.at(-1).date)};
   return {id,label,group,role,sessions,window,reference,connection,comparison:routeComparison(roles.get(id)),
    intake:route?{checkedOn:routes.checkedOn,mode:route.mode,source:route.source,scope:route.scope,
     cadence:route.cadence,edition:dailyLaneSummary(lanes,id),summary:dailyRouteCoverageSummary(routes,id)}:null,
    used:!!row,reason,comparisonWindows:row?.windows,
    observation:row?{publishedPair:verifyPublishedPair(row,filesRead,rows.at(-1).date,today),role:row.valuationProxy?'선행 배수 가정':row.mix?'HBM 혼합 ASP 가정':row.reportEstimate?'보도일 기준 누적 추정':row.partial?'분기 EPS 부분 활용':row.scenario?'발표일 기준 전망 시나리오':row.currentOnly?'현재 신호':'과거 비교',description:row.description,url:row.url,source:row.source,date:row.date,previousDate:row.previousDate,
     confirmation:row.confirmation,classification:row.estimated?'추정':'보고',fieldLabels:row.fieldLabels,values:row.fields,unit:row.unit,comparable:row.comparable}:null,
    privateReaderRegistered:stored,archiveFiles:archives};
  });
  if(definitions.length!==47||new Set(definitions.map(d=>d.id)).size!==47||
     coverage.used.length+coverage.excluded.length!==47)throw Error('트래커 대장 불일치');
  for(const d of definitions)d.changeAudit=checkChange(d,rows.at(-1).date);
  const original=forecasts.find(f=>f.model==='rollingRelease');
  const timing=original?.estimates.length?releaseDelay(rows,items,original.coverage,original.estimates):null;
  const risk=issued?releaseRisk(coverage.events,rows.at(-1).date,rows.at(-1).close):null;
  const replays=symbol==='NDX'&&risk?['TQQQ','QLD'].map(t=>fundReplay(risk,coverage.events,portfolioRowsFor(portfolio,t),t)).filter(Boolean):[];
  // Same publication, not an issue history. Raw differences before rounding.
  const contrasts=[];
  const snapshot=f=>({inputSchema:1,date:rows.at(-1).date,inputs:f.coverage.used.map(s=>s.id),evidence:f.coverage.used,events:f.coverage.events});
  for(const [a,b] of [[79,86],[86,90],[90,99],[99,118],[93,119],[86,132],[119,133]]){
   const find=v=>forecasts.find(f=>currentVersions[f.model]===v&&f.estimates.length===10);
   const x=find(a),y=find(b);
   if(!x||!y)continue;
   const changes=inputChanges(snapshot(x),snapshot(y));
   if(!changes)continue;
   contrasts.push({a,b,decline:declineContrast(x.coverage.cross,y.coverage.cross),labels:changes.map(c=>c.label),deltas:y.estimates.map((v,i)=>v.close-x.estimates[i].close)});
  }
  results[symbol]={verifiedWindows,verifiedPath,contrasts,contract:contractComparison(coverage,selected.estimates,today),stability:coverage.stability,soxStudy:coverage.soxStudy,paired:risk?pairedStress(indices,symbol,selected.cases,coverage):null,releaseRisk:risk,replays,caseReview:issued&&coverage.agreement?caseReview(selected.cases,coverage.weights):null,follow:followReview(coverage.events?.sessions),close:rows.at(-1).close,closeSource:"Yahoo Finance 보고",ndxPostReview:ndxStudy(symbol,rows,selected,today.toISOString()),timing,model:models[selected.model],adjustment:coverage.adjustment,sensitivity:coverage.sensitivity,cross:coverage.cross,events:coverage.events,asOf:rows.at(-1).date,observations:rows.length,matches,groups:coverage.groups,
   ...(caseMatrix?{caseInputs}:{}),
   ...(sessionMap||compareWatch||caseMatrix?{sessionMap:selected.cases.map(({start,end})=>({start,prior:previous.get(end),end}))}:{}),
   used:issued?coverage.used.length:0,excluded:issued?coverage.excluded.length:47,definitions,
   models:forecasts.map(f=>({name:models[f.model],estimated:true,hold:f.coverage?.hold,inputs:f.estimates.length?f.coverage?.used.map(r=>r.id):[],
    path:f.estimates.map(p=>+p.close.toFixed(2))}))};
 }
 if(windowCsv)return {windows:encodeCsv(windows)};
 if(compareWatch){
  const {watchCsv}=await import('./phase25-major-audit.mjs');
  const report=JSON.parse(await readFile(join(dir,'yahoo-public-review.json'),'utf8'));
  return {watch:await watchCsv(report,portfolio,results,today)};
 }
 if(compareRates){
  const days=Object.values(results).map(r=>r.asOf);
  if(days.length!==2||!validDay(days[0])||days[0]!==days[1])throw Error('지수 기준일 불일치');
  const {rateReceiptCsv}=await import('./phase25-major-audit.mjs');
  return {rates:await rateReceiptCsv(days[0])};
 }
 if(compareMajor||compareHeld)checkEtfSessions(indices);
 if(compareHeld||compareSamples||comparePairs||compareMajor||comparePeriods||compareFlows||compareFunds){
  const {majorCsv}=await import('./phase25-major-audit.mjs');
  const report=compareHeld?'held':compareSamples?'samples':comparePairs?'pairs':comparePeriods?'periods':compareFunds?'funds':compareFlows?'flows':'major';
  return {major:await majorCsv(items,results,report,(id,plot,end)=>verifyChartRows(id,plot,filesRead,end),fx)};
 }
 return {etfs:etfCoverage(quotes,portfolio,today),sixMonthEtfs:etfCoverage(quotes,portfolio,today,'6m'),date:today.toISOString().slice(0,10),reads:Object.fromEntries(reads),publication:publicationNotes(indices,publication,today),results,shared:sharedAssumptions(pairedInputs)};
}
// Use the selected model, even if a newer proposal was held back.
export function summary({results,shared,publication,etfs,sixMonthEtfs}){
 const lines=['# 게시 데이터 대조','', '지수 | 기준일 | 출처 | 보고 종가 | 모델 | +1일 추정 | +5일 추정 | +10일 추정',
  '---|---|---|---:|---|---:|---:|---:'];
 for(const [symbol,r] of Object.entries(results)){
  const selected=r.models.find(m=>m.name===r.model);
  if(!Number.isFinite(r.close)||r.close<=0||!selected)throw Error('지수 기준값 또는 모델 확인 필요');
  const path=selected.path;
  if(path.length&&(path.length!==10||path.some(p=>!Number.isFinite(p)||p<=0)))throw Error('전망 경로 확인 필요');
  lines.push([symbol,r.asOf,r.closeSource,r.close.toFixed(2),r.model,...[0,4,9].map(i=>path[i]?.toFixed(2)??'보류')].join(' | '));
 }
 lines.push('','거래일 기준 모델 추정이며 실현 성과와 구분합니다.');
 for(const [symbol,r] of Object.entries(results)){
  if(!r.definitions?.every(d=>d.comparison))continue;
  const changes=r.definitions.filter(d=>d.comparison.change).length;
  const holds=r.definitions.filter(d=>d.comparison.hold).length;
  if(changes+holds!==r.definitions.length)throw Error(symbol+' 지표별 비교 상태 불일치');
  lines.push('- '+symbol+' · 변화량 '+changes+'개 · 비교 보류 '+holds+'개 · 모델 직접 입력 '+r.used+'개');
 }
 lines.push(...etfLines(etfs),...etfLines(sixMonthEtfs));
 if(publication)lines.push('','## 게시 자료 기준일','',...publication.map(s=>'- '+s));
 if(shared)lines.push('','## 제안 v122 · 47개 지표의 공개 모델 공통 가정','',...publicPairText(shared).map(t=>'- '+t));
 for(const [symbol,r] of Object.entries(results)){
  if(r.contract)lines.push('','## 제안 v136 · '+symbol+' 월별 계약가 대조','',...r.contract.map(t=>'- '+t));
  if(r.stability)lines.push('','## '+symbol+' · 연도별 방향 안정성','',...stabilityText(r.stability).map(t=>'- '+t));
  if(r.contrasts?.length){
   lines.push('','## 제안 v116 · '+symbol+' 동일 게시본의 47개 지표 대조','',
    'Yahoo Finance '+r.asOf+' 보고 종가 기준 · 뒤 모델에서 앞 모델을 뺀 추정 차이입니다. 실현 오차와 구분합니다.','');
   for(const c of r.contrasts)if(c.decline)lines.push('- '+declineText(c.decline));
   for(const c of r.contrasts)lines.push('- v'+c.a+' → v'+c.b+' · 입력 표기 차이 '+(c.labels.join(', ')||'없음')+' · +1/5/10거래일 '+[0,4,9].map(i=>c.deltas[i].toFixed(4)).join(' / ')+' 포인트');
  }
  if(r.soxStudy){
   const path=r.models.find(m=>m.name===r.model).path.map(close=>({close}));
   lines.push('','## 제안 v110 · '+symbol+' SOX 선행 배수 방향 가정','',...soxText(r.soxStudy,path).map(t=>'- '+t),'- '+r.soxStudy.evidence.url);
  }
  if(r.releaseRisk){
   lines.push('','## 제안 v102~103 · '+symbol+' 발표일 변동 위험','',...riskText(r.releaseRisk).map(t=>'- '+t));
   for(const d of r.releaseRisk.observations)lines.push('- '+d.date+' · 절대 등락률 '+d.absolute[0].toFixed(3)+'% · '+d.events.map(e=>'['+e.source+']('+e.url+') '+e.ids.join('/')+' '+riskPeriod(e)).join(' · '));
   for(const x of r.releaseRisk.excluded)lines.push('- '+x.ids.join('/')+' 제외 후 중앙값 '+x.median.toFixed(3)+'%');
  }
  if(r.paired)lines.push('','### 제안 v106 · 두 지수 동반 하락 사례','',...pairedText(r.paired).map(t=>'- '+t));
  for(const replay of r.replays??[])lines.push('','### 제안 v104 · '+replay.ticker,'',...replayText(replay).map(t=>'- '+t));
  const latest=r.models.find(m=>m.name===models.rollingFollow);
  const next=r.models.find(m=>m.name===models.rollingDecline);
  const stable=r.models.find(m=>m.name===models.yearFollow);
  if(stable?.hold)lines.push('',symbol+' · '+stable.hold);
  if(next?.hold)lines.push('',symbol+' · '+next.hold);
  if(latest?.hold)lines.push('',symbol+' · '+latest.hold);
  if([models.rollingFollow,models.rollingDecline,models.yearFollow].includes(r.model)&&r.events?.sparseFollow)
   lines.push('',symbol+' · 발표 직후 독립 대조 3일 미만 · 발표 대응 '+r.events.omitted+'일 및 직후 '+r.events.buffer.length+'일 제외 · 비교군 '+r.events.other.length+'일');
 }
 for(const [symbol,{follow}] of Object.entries(results))if(follow)
  lines.push('',symbol+' 발표 대응 '+follow.rows.length+'일 · 독립된 다음 거래일 대조 '+follow.paired+'일 · 방향 유지 '+follow.confirmed+'일 · 조정 가능 '+follow.eligible+'일');
 const proxy=results.NDX?.definitions.find(d=>d.role==='선행 배수 가정')?.observation;
 if(proxy)lines.push('', '## 제안 v90 · 선행 배수 가정', '', '['+proxy.source+']('+proxy.url+') · 보고/추정 · '+proxy.description,
  '', 'XTB 자료 확인 '+valuationAvailableAt+' · 12월 29일 미국 정규장 마감 전 한정 · 기준일 없는 18.9배 제외');
 const dram=results.NDX?.definitions.find(d=>d.id==='dram_price')?.observation;
 if(dram?.confirmation){
  const c=dram.confirmation;
  lines.push('','## 제안 v99 · 동일 규격 현물 호가 대조','',
   '['+c.source+']('+c.url+') · '+c.asOf+' 11:00 (UTC+8) → [DRAMeXchange]('+dram.url+') · '+c.latest,
   '', 'USD/chip 보고값 · 자료 확인 '+results.NDX.adjustment.availableAt+' · 계약가격 및 체결가 제외',
   ...c.pairs.map(p=>'- '+p.sku+' · '+p.previous+' → '+p.value+' · '+p.change.toFixed(2)+'%'),
   '',dram.description);
 }
 const study=results.NDX?.ndxPostReview;
 if(study){
  const {report,change,indexChange,compression,momentum}=study;
  lines.push('','## 제안 v84 · NDX 사후 민감도', '',
   '['+report.publisher+']('+report.source+') · '+report.publishedOn+' '+report.publishedTime+' · '+report.definition+' · '+report.kind,
   ...report.points.map(p=>'- '+(p.asOf??'기준일 미확인 · 계산 제외')+' · '+p.value+'배'),
   '', '배수 변화 '+change.toFixed(2)+'% · Yahoo Finance 보고 종가 변화 '+indexChange.toFixed(2)+'%',
   '', '10거래일째 부담 가정 '+compression[9].toFixed(2)+' · 강세 가정 '+momentum[9].toFixed(2)+' 추정',
   '',report.limitation+' · 기준 종가 이후 기사로 발행과 성과 집계에서 제외합니다.');
 }
 return lines.join('\n');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv[2])throw Error('기존 게시 파일 디렉터리 필요');
 const now=new Date(),data=await audit(process.argv[2],now,{caseMatrix:['--prior-evidence-csv','--timing-review-csv','--related-evidence-csv','--case-matrix-csv','--case-summary-csv','--case-observations-csv','--case-supplements-csv'].includes(process.argv[3]),windowCsv:process.argv[3]==='--windows-csv',compareArchived:process.argv.includes('--compare-archived'),compareWatch:process.argv[3]==='--watch-csv',sessionMap:process.argv[3]==='--session-map',compareRates:process.argv[3]==='--rate-receipts-csv',compareHeld:process.argv[3]==='--held-csv',comparePairs:process.argv[3]==='--source-pairs-csv',comparePeriods:process.argv[3]==='--index-periods-csv',compareSamples:process.argv[3]==='--samples-csv',compareMajor:process.argv[3]==='--phase15-csv',compareFlows:process.argv[3]==='--flow-csv',compareFunds:process.argv[3]==='--fund-csv'});
 if(process.argv[3]==='--windows-csv')process.stdout.write(data.windows);
 else if(process.argv[3]==='--intake-csv'){
  const {intakeCsv}=await import('./phase25-major-audit.mjs');
  process.stdout.write(intakeCsv(data.results,now));
 }
 else if(process.argv[3]==='--watch-csv')process.stdout.write(data.watch);
 else if(process.argv[3]==='--session-map'){
  const {DGS2_ROWS}=await import('../src/market/phase15-index-public-history.mjs');
  const indices=Object.entries(data.results).map(([symbol,{asOf,sessionMap,matches,verifiedWindows,definitions}])=>{
   if(!matches||matches!==verifiedWindows||matches!==sessionMap.length)throw Error(symbol+' 검증된 비교 구간 필요');
   const releases=definitions.filter(d=>d.connection.release).map(({id,reference,connection,changeAudit})=>
    ({id,release:connection.release,change:changeAudit,display:reference?.display,period:reference?.date}));
   return {symbol,asOf,sessionMap,releases};
  });
  const {sameBasisFrom}=await import('../src/phase25/m2-revisions.mjs');
  console.log(JSON.stringify({indices,dgs2:DGS2_ROWS,sameBasisFrom}));
 }
 else if(process.argv[3]==='--rate-receipts-csv')process.stdout.write(data.rates);
 else if(['--held-csv','--samples-csv','--phase15-csv','--source-pairs-csv','--index-periods-csv','--flow-csv','--fund-csv'].includes(process.argv[3]))process.stdout.write(data.major);
 else if(['--compare-published','--compare-audit'].includes(process.argv[3])){
  const saved=process.argv[3]==='--compare-audit';
  if(saved&&!process.argv[4])throw Error('이전 전체 대조 JSON 필요');
  if(!process.argv[4])throw Error('이전 게시 파일 디렉터리 필요');
  const {comparePublished,compareIndicators,revisionBasis}=await import('./phase25-publication-diff.mjs');
  const {isDeepStrictEqual}=await import('node:util');
  const files=saved?undefined:await comparePublished(process.argv[4],process.argv[2]);
  // Replaying both directories with today's code hides changes in embedded
  // 1.5 references. A saved audit preserves the earlier reference edition.
  const prior=saved?JSON.parse(await readFile(process.argv[4],'utf8')):await audit(process.argv[4],now);
  const results={};
  for(const [symbol,current] of Object.entries(data.results)){
   const row=saved?JSON.parse(JSON.stringify(current)):current;
   const old=prior.results?.[symbol];
   if(!old||!validDay(old.asOf)||!Array.isArray(old.models)||!Array.isArray(old.definitions)||
      old.definitions.length!==trackerDefinitions.length||
      !trackerDefinitions.every(d=>old.definitions.some(r=>r.id===d.id)))
    throw Error(symbol+' 이전 전체 대조 자료 확인 필요');
   const observations=x=>x.definitions.filter(d=>d.used).map(d=>[d.id,d.observation]);
   const path=x=>x.models.find(m=>m.name===x.model)?.path;
   results[symbol]={asOf:row.asOf,previousAsOf:old.asOf,model:row.model,
    verifiedPath:row.verifiedPath,
    ...compareIndicators(old.definitions,row.definitions),
    ...(files&&{previousRevisions:revisionBasis(files,old),currentRevisions:revisionBasis(files,row)}),
    sameInputs:isDeepStrictEqual(observations(row),observations(old)),
    sameForecast:row.asOf===old.asOf&&row.model===old.model&&path(row)?.length===10&&isDeepStrictEqual(path(row),path(old))};
  }
  console.log(JSON.stringify({basis:saved?'saved-audit':'published-files',files,results},null,2));
 }else if(process.argv[3]==='--coverage-csv')process.stdout.write(coverageCsv(data.results));
 else if(process.argv[3]==='--prior-evidence-csv')process.stdout.write(relatedEvidenceCsv(data.results,'before'));
 else if(process.argv[3]==='--related-evidence-csv')process.stdout.write(relatedEvidenceCsv(data.results));
 else if(process.argv[3]==='--case-supplements-csv')process.stdout.write(caseSupplementsCsv(data.results));
 else if(process.argv[3]==='--case-observations-csv')process.stdout.write(caseObservationsCsv(data.results));
 else if(process.argv[3]==='--case-summary-csv')process.stdout.write(caseSummaryCsv(data.results));
 else if(process.argv[3]==='--timing-review-csv')process.stdout.write(timingReviewCsv(data.results));
 else if(process.argv[3]==='--case-matrix-csv')process.stdout.write(caseMatrixCsv(data.results));
 else if(process.argv[3]==='--reference-cases-csv')process.stdout.write(referenceCasesCsv(data.results));
 else if(process.argv[3]==='--roles')console.log(JSON.stringify(publicRoles(data),null,2));
 else if(process.argv[3]==='--compare-roles'){
  if(!process.argv[4])throw Error('이전 --roles 결과 파일 필요');
  console.log(compareRoles(JSON.parse(await readFile(process.argv[4],'utf8')),publicRoles(data)));
 }else console.log(process.argv[3]==='--muse'?museReview(data,now):process.argv[3]==='--summary'?summary(data):JSON.stringify(data,null,2));
}
