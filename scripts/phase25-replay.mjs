import {cutoffReference} from './phase25-cutoff-reference.mjs';
import {directSeries} from '../src/phase25/alternative-editions.mjs';
import {earlierGpuOffer} from '../src/phase25/archived-reports.mjs';
import {yahooBase,yahooHistory} from '../src/market/phase15-yahoo-vix.mjs';
import {isDeepStrictEqual} from 'node:util';
import {readFile,stat} from 'node:fs/promises';
import {btcPeriodChecks,heldCheck,supplementalSeries} from './phase25-held-check.mjs';
import {reportCheck} from './phase25-report-check.mjs';
import {HY_BOUNDARY_SOURCES} from '../src/market/phase15-hy-boundary-local-report.mjs';
import {WTS_SOX_REPORT} from '../src/market/phase15-sox-wts-public-reference.mjs';
import {savedTrendGaps} from './phase25-saved-trends.mjs';
import {GS_FLOW,CDX_LCH_REFERENCE,CDX_LCH_HY_FOLLOWUP,CDX_LCH_IG_FOLLOWUP} from '../src/market/phase15-public-gap-followup.mjs';
import {curatedEditions} from '../src/market/phase15-curated-report-policy.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {Z1_MARGIN_SERIES,Z1_MARGIN_SOURCE,quarterOrdinal} from '../src/market/phase15-z1-margin-policy.mjs';
import {operationBasis} from '../src/phase25/rate-editions.mjs';
import {nyFedReceipt,scalarSources} from '../src/phase25/scalar-reference.mjs';
import {gpuOfferPair} from '../src/phase25/chip-references.mjs';
import {MEMORY_SPOT} from '../src/market/phase15-memory-spot-reference.mjs';
import {publicReference,publicRoles,compareRoles} from './phase25-input-transition.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {annual} from '../src/phase25/earnings.mjs';
import {CNN_BENZINGA_HISTORY,HBM_GB_REPORTS,NDX_Q2_EARNINGS_RELEASES,NDX_Q3_OFFICIAL_REPORTS,NDX_NTM_EARNINGS_FORECAST,
 PENSION_MID_REVISION,PENSION_PRIOR_REPORTS,PENSION_NOVEMBER_REPORT} from '../src/market/phase15-use-followup.mjs';
import {referencePlot} from '../src/phase25/reference-history.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {quoteBreak} from '../src/phase25/public-breaks.mjs';
import {indexGap,consecutiveIndexCloses} from '../src/phase25/index-sessions.mjs';
import {fxSourceMatches} from '../src/market/load-published-portfolio-history.mjs';
import {inputPairSource,publicComparison,directChange,reportedClose,reportedMarketClose} from '../src/phase25/public-inputs.mjs';
// Offline diagnostic only. A current snapshot cannot establish historical
// publication time, revisions or the accuracy of issued forecasts.
import {publicationDay,closeBoundaryDay,unclosedMonth} from '../src/phase25/observation-status.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {forecast,models,proposal,focusModel} from '../src/analysis/phase25-market-forecast.mjs';
import {audit,publishedSnapshot,compareReplayCloses,verifyPublishedPair,verifyConsensusWindows,verifyConsensusPath} from './phase25-tracker-audit.mjs';

// Use the same market close boundaries as the tracker. Keep malformed timing
// fields for the model's rejection checks instead of falling back silently.
export function visibleOn(row,asOf){
 if(row.date>asOf||validDay(row.availableOn)&&row.availableOn>asOf)return false;
 const published=publicationDay(row),verified=closeBoundaryDay(row.verifiedAvailableAt);
 return !(published>asOf||verified>asOf||closeBoundaryDay(row.publishedAt)>asOf);
}

// The active candidate must not lose eligible windows to an archived model.
// Verify realized observations separately from the forecast history.
// A shifted or revised close must not enter either score.
export function verifyOutcomes({files,symbol},asOf,outcomes,baseClose){
 const table=files.get('market-index-benchmarks');
 const anchors=table.observations.filter(r=>r.ticker===symbol&&r.date===asOf);
 const [anchor]=anchors;
 if(!validDay(asOf)||!Number.isFinite(baseClose)||outcomes.length!==proposal.horizon||anchors.length!==1||!reportedMarketClose(anchor)||!(Number(anchor.close)>0)||
    Number(anchor.close)!==baseClose)throw Error(symbol+' 사후 평가 기준 종가 불일치 '+asOf);
 const rows=table.observations.filter(r=>r.ticker===symbol&&r.date>asOf&&r.date<=outcomes.at(-1).date)
  .sort((a,b)=>a.date.localeCompare(b.date));
 if(!reportedMarketClose(table)||rows.length!==proposal.horizon||outcomes.length!==rows.length||
   rows.some((r,i)=>!validDay(r.date)||r.date<=(i?rows[i-1].date:asOf)||!reportedMarketClose(r)||quoteBreak(i?rows[i-1]:anchor,r)||r.date!==outcomes[i].date||
    !(outcomes[i].close>0)||Number(r.close)!==outcomes[i].close||
    indexGap(i?rows[i-1].date:asOf,r.date)))throw Error(symbol+' 사후 평가 종가·거래일 불일치 '+asOf);
}

// Compare both legs against the stored file before exporting any pair.
// The generation day belongs to the edition, not to the observation.
export function verifiedInputs(used,files,asOf){
 const inputs={};
 for(const input of used){
  const {id,date,previousDate,source,unit,fields}=input;
  const receipt=inputPairSource(publicComparison(input,asOf),asOf);
  if(!receipt||input.currentOnly||input.scope==='private-descriptive-only')
   throw Error(id+' 게시 입력 출처·단위·직전값 확인 필요');
  const {file,ticker,previousValue}=verifyPublishedPair(input,files,asOf);
  if(receipt.file!==file||receipt.ticker!==ticker)throw Error(id+' 화면·게시 원본 연결 불일치');
  const data=files.get(file.slice(0,-5));
  const generatedOn=data.generated_on??null;
  if(Object.hasOwn(inputs,id)||generatedOn!==null&&(!validDay(generatedOn)||generatedOn<date))
   throw Error(id+' 입력 파일 생성일·중복 확인 필요');
  inputs[id]={file,ticker,generatedOn,date,previousDate,source,kind:'보고',
   change:directChange(id,unit,previousValue,fields[0]),
   pair:{previous:previousValue,current:fields[0],unit}};
 }
 return inputs;
}

// Offline integrity check only. Keep the same snapshot and candidate, and
// remove later public closes without changing any release or reference rows.
function* cutoffRuns(symbol,rows,items,files){
 if(!rows.length)throw Error(symbol+' 기준일 없음');
 for(let i=Math.max(0,rows.length-30);i<rows.length;i++){
  const history=rows.slice(0,i+1),asOf=rows[i].date;
  const clipped=new Map(items);
  for(const id of directSeries){
   const item=items.get(id);
   if(!item?.rows?.length)throw Error(symbol+' '+asOf+' 게시 이력 없음 '+id);
   clipped.set(id,{...item,rows:item.rows.filter(r=>r.date<=asOf)});
  }
  const full=forecast(history,focusModel,items,true);
  if(!isDeepStrictEqual(full,forecast(history,focusModel,clipped,true)))
   throw Error(symbol+' '+asOf+' 이후 종가 제외 전후 전망·근거 불일치');
  const {used,excluded}=full.coverage;
  const ids=new Set([...used,...excluded].map(r=>r.id));
  if(used.length+excluded.length!==trackerDefinitions.length||trackerDefinitions.some(d=>!ids.has(d.id)))
   throw Error(symbol+' '+asOf+' 지표 누락·중복');
  if(full.estimates.length!==proposal.horizon||full.estimates.some(r=>!Number.isFinite(r.close)))
   throw Error(symbol+' '+asOf+' 전망 경로 미완성');
  yield [asOf,{full,inputs:verifiedInputs(used,files,asOf)}];
 }
}

function referenceRows(excluded,asOf,fx,cache){
 return excluded.map(({id,reason})=>{
  const key=id+'@'+asOf;
  if(!cache.has(key))cache.set(key,cutoffReference(id,asOf,fx));
  return {id,reason,reference:cache.get(key)};
 });
}

// The same offline reference library is used on both sides. Compare only
// shared non-inputs here. Changes of role are handled by changedDecisions.
export function compareReferences(current,saved){
 const prior=new Map(saved.map(h=>[h.id,h.reference]));
 const changes=[];
 let compared=0;
 for(const {id,reference:now} of current){
  if(!prior.has(id))continue;
  compared++;
  const old=prior.get(id);
  if(isDeepStrictEqual(now,old))continue;
  const fields=[...new Set([...Object.keys(old),...Object.keys(now)])]
   .filter(k=>!isDeepStrictEqual(now[k],old[k]));
  const category=Boolean(now.display)!==Boolean(old.display)?'보류 상태':
   now.date!==old.date?'관측 기준':
   now.display!==old.display?'표시값':
   fields.every(k=>['source','url','published','checked','collection'].includes(k))?'출처·시점':'근거·사유';
  changes.push({id,category,fields,current:now,saved:old});
 }
 return {compared,changes};
}

export function checkCutoffs(symbol,rows,items,files,fx,cache=new Map()){
 return Array.from(cutoffRuns(symbol,rows,items,files),([asOf,{full,inputs}])=>{
  const {used,excluded}=full.coverage;
  return {asOf,inputs:used.length,excluded:excluded.length,horizon:full.estimates.length,
   caseEnds:full.cases.map(r=>r.end),path:full.estimates.map(r=>r.close),
   evidence:used.map(({id})=>({id,...inputs[id]})),
   holds:referenceRows(excluded,asOf,fx,cache)};
 });
}

// Count the observation key once even when it supports many forecast days.
// Do not merge reference quotes with direct inputs or count a later citation
// and an alternative instrument as observations of the requested series.
export function cutoffCoverage(sessions){
 const indicators=new Map(trackerDefinitions.map(({id,label})=>[id,{
  id,label,directDays:0,referenceDays:0,heldDays:0,separateDays:0,holdReasons:[],
  dates:new Map(),differences:[],collectedAfterCloseDays:0,checkedLaterDays:0
 }]));
 let last='';
 for(const {asOf,evidence,holds} of sessions){
  if(!validDay(asOf)||asOf<=last)throw Error('전망 기준일 순서·중복 확인 필요');
  last=asOf;
  const seen=new Set();
  function add(id,role,record){
   const row=indicators.get(id);
   if(!row||seen.has(id))throw Error(asOf+' 지표 중복·미등록 '+id);
   seen.add(id);
   if(role==='held'){
    const reason=record.reason||record.timing;
    const citation=record.later??record;
    const citedDay=citation.date?.length===7?citation.date+'-01':citation.date?.slice(0,10);
    if(!reason?.trim()||!citation.source?.trim()||!citation.kind?.trim()||
       !citation.url?.startsWith('https://')||!validDay(citedDay)||
       (!record.later&&citedDay>asOf))
     throw Error(asOf+' 보류 사유·출처·구분·기준일 확인 필요 '+id);
    const separate=record.separate;
    if(separate&&(separate.date&&(!validDay(separate.date)||separate.date>asOf)||
       !separate.kind||!separate.basis||!separate.citations?.length||
       separate.citations.some(c=>!c.label||!c.url?.startsWith('https://'))))
     throw Error(asOf+' 별도 자료 출처 확인 필요 '+id);
    let group=row.holdReasons.find(g=>g.reason===reason);
    if(!group){
     group={reason,days:[]};
     row.holdReasons.push(group);
    }
    group.days.push(asOf);
    row.heldDays++;
    if(record.separate)row.separateDays++;
    return;
   }
   const {date,source,kind,published}=record;
   const day=date?.length===7?date+'-01':date?.slice(0,10);
   if(!validDay(day)||day>asOf||unclosedMonth(date,asOf)||!source||!kind||published!=null&&(!validDay(published)||published>asOf))
    throw Error(asOf+' 관측일·출처·발표일 확인 필요 '+id);
   if(record.collection){
    const boundary=closeBoundaryDay(record.collection.collectedAt);
    if(!boundary||record.collection.afterClose!==(boundary>asOf))
     throw Error(id+' 수집 시각·종가 기준 확인 필요');
    if(record.collection.afterClose)row.collectedAfterCloseDays++;
   }
   if(record.checked>asOf)row.checkedLaterDays++;
   const direct=role==='direct';
   if(direct)row.directDays++;else row.referenceDays++;
   const current=direct?{value:record.pair.current,unit:record.pair.unit,source,kind,file:record.file,ticker:record.ticker}:
    {display:record.display,source,kind,url:record.url,published};
   const key=role+'@'+date;
   const prior=row.dates.get(key);
   if(prior){
    const fields=Object.keys(current).filter(k=>prior.record[k]!==current[k]);
    if(fields.length)row.differences.push({date,role,fields,
     citationOnly:fields.every(k=>k==='url'||k==='published'),
     before:prior,after:{asOf,record:current}});
   }
   row.dates.set(key,{asOf,record:current});
  }
  for(const input of evidence)add(input.id,'direct',input);
  for(const {id,reference} of holds)add(id,reference.display?'reference':'held',reference);
  if(seen.size!==indicators.size)throw Error(asOf+' 지표 누락');
 }
 if(!last)throw Error('대조할 기준일 없음');
 return [...indicators.values()].map(({dates,...row})=>{
  const directDates=[...dates.keys()].filter(k=>k.startsWith('direct@')).length;
  return {...row,directDates,referenceDates:dates.size-directDates};
 });
}

// Compare normalized observations as well as forecast outputs. A revision
// that preserves direction can otherwise pass a path-only comparison.
export function commonHistory(current,saved){
 const starts=[current[0]?.date,saved[0]?.date],ends=[current.at(-1)?.date,saved.at(-1)?.date];
 if(![...starts,...ends].every(validDay))throw Error('저장본 관측 기간 확인 필요');
 const from=starts.slice().sort()[1],through=ends.slice().sort()[0];
 const select=rows=>{
  if(rows.some((r,i)=>!validDay(r?.date)||(i&&r.date<=rows[i-1].date)))
   throw Error('저장본 관측일 오류·중복');
  return rows.filter(r=>r.date>=from&&r.date<=through);
 };
 const a=select(current),b=select(saved);
 if(!a.length||!b.length)throw Error('저장본 공통 관측 기간 없음');
 const index=rows=>new Map(rows.map(r=>[r.date,r]));
 const x=index(a),y=index(b);
 return {currentStart:starts[0],savedStart:starts[1],from,through,
  currentOnly:[...x.keys()].filter(d=>!y.has(d)),savedOnly:[...y.keys()].filter(d=>!x.has(d)),
  changed:[...x.keys()].filter(d=>y.has(d)&&!isDeepStrictEqual(x.get(d),y.get(d)))};
}

function alignItems(items,ranges){
 const result=new Map(items);
 for(const id of directSeries){
  const item=items.get(id);
  result.set(id,{...item,rows:item.rows.filter(r=>r.date>=ranges[id].from)});
 }
 return result;
}

// Only trim leading history. Keep interior gaps, revisions and source changes
// visible, and never substitute a value from the other edition.
export function compareCutoffs(current,saved,files,archived){
 const ranges=Object.fromEntries(directSeries.map(id=>[id,commonHistory(
  current.items.get(id)?.rows??[],saved.items.get(id)?.rows??[])]));
 const currentCache=new Map(),savedCache=new Map();
 const active=alignItems(current.items,ranges),prior=alignItems(saved.items,ranges);
 const results={};
 for(const symbol of ['NDX','SPX']){
  const rows=current.indices.get(symbol),old=saved.indices.get(symbol);
  const range=commonHistory(rows,old);
  if(rows.at(-1).date<=old.at(-1).date)throw Error(symbol+' 이전 기준일의 보관본 필요');
  const previous=new Map(cutoffRuns(symbol,old,saved.items,archived));
  const sessions=[];
  for(const [asOf,{full,inputs}] of cutoffRuns(symbol,rows,current.items,files)){
   if(!previous.has(asOf))continue;
   const {full:other,inputs:oldInputs}=previous.get(asOf);
   const changes=directSeries.filter(id=>!isDeepStrictEqual(inputs[id]?.pair,oldInputs[id]?.pair)||
    ['date','previousDate','source','kind','ticker','file'].some(k=>inputs[id]?.[k]!==oldInputs[id]?.[k]))
    .map(id=>({id,current:inputs[id]??null,saved:oldInputs[id]??null}));
   const aligned=(series,items)=>forecast(series.filter(r=>r.date>=range.from&&r.date<=asOf),focusModel,items,true);
   const a=aligned(rows,active),b=aligned(old,prior);
   const complete=f=>f.estimates.length===proposal.horizon&&f.estimates.every(r=>Number.isFinite(r.close));
   const decisions=f=>new Map([...f.coverage.used.map(r=>[r.id,'입력']),...f.coverage.excluded.map(r=>[r.id,r.reason])]);
   const left=decisions(full),right=decisions(other);
   const references=compareReferences(
    referenceRows(full.coverage.excluded,asOf,current.fx,currentCache),
    referenceRows(other.coverage.excluded,asOf,saved.fx,savedCache));
   sessions.push({asOf,references,verifiedPairs:Object.keys(inputs).length,changedInputs:changes,changedDecisions:trackerDefinitions.map(d=>d.id).filter(id=>left.get(id)!==right.get(id)),
    pathChanged:!isDeepStrictEqual(full.estimates,other.estimates),
    casesChanged:!isDeepStrictEqual(full.cases,other.cases),
    alignedMatch:complete(a)&&complete(b)&&isDeepStrictEqual(a,b)});
  }
  if(!sessions.length)throw Error(symbol+' 최근 30거래일 공통 기준일 없음');
  results[symbol]={range,sessions};
 }
 return {ranges,results};
}

export function replay(rows,items,publication){
 const windows=[],held=[];
 const indicators=new Map(trackerDefinitions.map(({id,label})=>[id,{id,label,used:0,exclusions:{},shortages:[]}]));
 const {horizon}=proposal;
 // Last 25 complete, nonoverlapping 10-session outcomes. Use the same sessions for holding.
 for(let end=rows.length-1-25*horizon;end+horizon<rows.length;end+=horizon){
  if(end<0)continue;
  const history=rows.slice(0,end+1),latest=history.at(-1);
  const asOf=latest.date;
  const visible=new Map([...items].map(([id,item])=>[id,{...item,rows:item.rows.filter(r=>visibleOn(r,asOf))}]));
  const id=focusModel,name=models[id];
  const f=forecast(history,id,visible,!!publication);
  const evidence=f.coverage?.used.map(({id,date,previousDate,source,estimated})=>({id,date,previousDate,source,estimated}))??[];
  const predictions=[{id,name,estimate:f.estimates.at(-1)?.close,inputs:evidence.map(v=>v.id),evidence}];
  if(f.estimates.length!==horizon||!Number.isFinite(predictions[0].estimate)){held.push({asOf,reason:f.coverage?.hold??'전망 표본 부족'});continue;}
  const actual=rows[end+horizon];
  const outcomes=rows.slice(end+1,end+horizon+1);
  if(outcomes.some((r,i)=>r.breakBefore||indexGap(rows[end+i].date,r.date))){
   held.push({asOf,reason:'거래일 공백'});continue;
  }
  const shortfalls=new Map();
  let verifiedPath,decisions;
  if(publication){
   verifyOutcomes(publication,asOf,outcomes,latest.close);
   const {symbol,files}=publication;
   // Preserve the actual window decisions, without inferring historic
   // availability from a later file or exporting private archive rows.
   decisions={};
   for(const [id,{file,ticker,generatedOn,pair}] of Object.entries(verifiedInputs(f.coverage.used,files,asOf))){
    decisions[id]={file,ticker,generatedOn,previousValue:pair.previous,value:pair.current,unit:pair.unit};
   }
   verifyConsensusWindows(f,files,undefined,undefined,undefined,shortfalls);
   verifiedPath=verifyConsensusPath(symbol,f,files,asOf);
  }
  // Only count scored windows, using the candidate's actual input decisions.
  const seen=new Set();
  for(const d of [...f.coverage.used,...f.coverage.excluded]){
   const entry=indicators.get(d.id);
   if(!entry||seen.has(d.id))throw Error(asOf+' 지표 중복·미등록 '+d.id);
   seen.add(d.id);
   if(f.coverage.used.includes(d)){entry.used++;continue;}
   if(!d.reason)throw Error(asOf+' '+d.id+' 제외 사유 누락');
   if(decisions)decisions[d.id]={excluded:d.reason};
   entry.exclusions[d.reason]=(entry.exclusions[d.reason]??0)+1;
   if(d.shortage)entry.shortages.push({asOf,...d.shortage,...shortfalls.get(d.id),kind:'보고'});
  }
  if(seen.size!==indicators.size)throw Error(asOf+' 지표 누락');
  windows.push({asOf,through:actual.date,base:latest.close,reported:actual.close,predictions,verifiedPath,decisions,
   sessions:publication?outcomes.map(r=>r.date):undefined});
 }
 const errors=windows.map(w=>Math.abs(100*(w.predictions[0].estimate/w.reported-1)));
 const hits=windows.filter(w=>Math.sign(w.predictions[0].estimate-w.base)===Math.sign(w.reported-w.base)).length;
 const scores=[{id:focusModel,hits,n:windows.length,mapePct:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null}];
 const flatMapePct=windows.length?windows.reduce((sum,w)=>sum+Math.abs(100*(w.base/w.reported-1)),0)/windows.length:null;
 return {windows,held,scores,flatMapePct,indicators:[...indicators.values()],excluded:Object.keys(models).filter(id=>id!==focusModel)};
}
// Public citations only. Do not infer a publication day from a quote,
// collection receipt or first release of a subsequently revised series.
export function datedReports(asOf){
 const official={
  sofr:'보고',fed_assets:'보고',fed_treasuries:'보고',bank_reserves:'보고',tga:'보고',
  fed_target_range:'보고',m2:'보고',cpi_headline:'보고',cpi_core:'보고/차트 참고',
  ppi_headline:'보고',ppi_core:'보고',pce_headline:'보고/계산',pce_core:'보고/계산'
 };
 const kinds={...official,
  dow:'보고',nasdaq:'보고',cnn_fear_greed:'보고 · 2차 마감 보도 · 공식 종가 미확인',
  retail_buying:'추정',algo_buying:'추정',institutional_buying:'추정 · ICI 별도 참고',
  sp500_forward_pe:'보고/선행 추정',nasdaq100_forward_pe:'보고/선행 추정',
  sox_forward_pe:'보고/추정',dram_price:'보고',nand_price:'보고',hbm_price:'보고/추정',gpu_price:'호가 추정'
 };
 const reports={};
 for(const [id,kind] of Object.entries(kinds)){
  // The visible CNN chart is capped and excludes same-day articles. Use
  // the retained reports instead, keeping publication and close distinct.
  const samples=id==='cnn_fear_greed'?CNN_BENZINGA_HISTORY.points.map(p=>({
   ...p,source:CNN_BENZINGA_HISTORY.source,publicationKind:'2차 마감 보도 · 공식 종가 미확인'
  })):referencePlot(id,asOf)?.samples??[];
  for(const point of samples){
   const {date,source,release,editionDate}=point;
   const published=official[id]?release?.day:point.published;
   if(!validDay(published)||published>asOf||!validDay(date)||date>asOf)continue;
   if(editionDate&&editionDate!==published)continue;
   const decision=id==='fed_target_range'&&point.decision?.url;
   const url=official[id]?decision||release.link:point.url;
   if((date>published&&!decision)||!source?.trim()||!url?.startsWith('https://'))continue;
   const publicationKind=official[id]?(decision?'결정일 · 관측일은 효력일':
    release.afterClose?'공식 발표 · 장 마감 후':'공식 발표'):point.publicationKind;
   const observationUrl=official[id]?point.url:undefined;
   (reports[id]??=[]).push({date,published,source,url,kind,publicationKind,observationUrl});
  }
 }
 // These references have citations but no comparable chart series.
 // Keep unknown estimate dates null, even when the article date is known.
 function cite(id,{source,url,kind},date,published,scope){
  if(!validDay(published)||published>asOf||!source?.trim()||!url?.startsWith('https://')||!kind)return;
  if(date!=null&&(!validDay(date)||date>published))return;
  const publicationKind=scope+(date==null?' · 산정일 미확인':'');
  (reports[id]??=[]).push({date:date??null,published,source,url,kind,publicationKind});
 }
 for(const id of ['pension_buying','sp500_growth_margin','nasdaq100_growth_margin']){
  const ref=trackerReference(id,null,null,asOf);
  if(ref)cite(id,ref,validDay(ref.date)?ref.date:null,ref.published,ref.publicationKind+' · 전망');
 }
 for(const r of [...NDX_Q2_EARNINGS_RELEASES,...NDX_Q3_OFFICIAL_REPORTS,NDX_NTM_EARNINGS_FORECAST])
  cite('nasdaq100_growth_margin',r,r.asOf,r.published,r.quarter??'향후 12개월');
 for(const r of [PENSION_PRIOR_REPORTS.month,PENSION_PRIOR_REPORTS.quarter,PENSION_NOVEMBER_REPORT])
  cite('pension_buying',r,r.modelAsOf,r.publishedOn,r.target+'까지 전망');
 // The same projection can be cited by different outlets. Index the
 // precise document used for the supplemental pair, not an extra forecast.
 cite('sp500_growth_margin',{...annual,kind:'추정/전망'},null,annual.published,
  annual.target+' 이익 성장률·순이익률 공통 인용판');
 const pension=PENSION_MID_REVISION;
 cite('pension_buying',pension,pension.date,pension.published,pension.target+' 전망 · 별도 인용판');
 const alt=PENSION_MID_REVISION.alternate;
 cite('pension_buying',alt,alt.date,alt.published,alt.target+'까지 별도 기관 전망');
 // Keep citation metadata only. The alternate definitions cannot supply
 // spread changes, monthly margin balances or primary market closes.
 // These articles lack a measurement date. Do not substitute the date
 // of publication or the end of a separate analyst's forecast period.
 cite('retail_buying',{...GS_FLOW,kind:'추정'},null,GS_FLOW.date,'연간 누적 추정 · 종료일 미확인');
 for(const r of HBM_GB_REPORTS)
  cite('hbm_price',{...r,kind:'보고/추정'},null,r.date,'USD/Gb 보도 범위 · 스택당 계약가 제외');
 for(const r of HY_BOUNDARY_SOURCES){
  if(r.proof==='public-release-observation')
   cite('hy_spread',{...r,kind:'보고'},r.asOf,r.publicationDate,'ALFRED 발표판 · 해당 관측일만');
 }
 for(const r of WTS_SOX_REPORT.rows){
  if(r.precision==='day'&&r.comparison==='strictly-below')
   cite('sox_forward_pe',WTS_SOX_REPORT,r.asOf,WTS_SOX_REPORT.publishedOn,'상한 미만 · 점 추정 제외');
 }
 const original=earlierGpuOffer(asOf);
 if(original)cite('gpu_price',original,original.date,original.event.published,'eBay 매물 3건 평균 · 체결가 제외');
 for(const r of curatedEditions('sox'))
  cite('sox',{...r,source:r.provider,kind:'종가 보도 · 보관본 분류 추정'},r.observation,r.published,'종가 보도 · 공식 원표와 별도');
 for(const [id,next] of [['cdx_ig',CDX_LCH_IG_FOLLOWUP],['cdx_hy',CDX_LCH_HY_FOLLOWUP]]){
  for(const r of [CDX_LCH_REFERENCE,next])
   cite(id,r,r.date,r.published,'LCH '+r.tenor+' 정산가격 · 스프레드(bp) 환산 제외');
 }
 for(const r of RECURRING_RECEIPTS){
  if(r.id!=='margin_debt'||r.series!==Z1_MARGIN_SERIES||r.url!==Z1_MARGIN_SOURCE||
     r.variant!=='primary'||r.missing!==0||!validDay(r.last)||!validDay(r.first)||
     r.count<1||quarterOrdinal(r.last)-quarterOrdinal(r.first)+1!==r.count)continue;
  cite(r.id,{source:'Federal Reserve Board Z.1 · '+r.series,url:r.url,kind:'보고 · 공식 추정 통계'},
   r.last,r.publishedOn,'가계·비영리기관 분기말 부채 · FINRA 월말 잔고와 별도');
 }
 return reports;
}
// Collection proves receipt only. Never promote it to a release date.
export function savedRateReceipts(asOf){
 const receipts={};
 for(const {id,last} of RECURRING_RECEIPTS){
  if(!['on_rrp','srf','sofr'].includes(id)||!validDay(last)||last>asOf)continue;
  const r=nyFedReceipt(id,last,asOf);
  if(!r)continue;
  (receipts[id]??=[]).push({date:last,source:'Federal Reserve Bank of New York',
   kind:'보고',url:r.url,collectedAt:r.collectedAt,afterSnapshotClose:r.late});
 }
 return receipts;
}
// The first close strictly after publication is not a scored v3 window.
// Never bridge missing sessions or assume a same-day release preceded close.
export function followUp(rows,published){
 const start=rows.findIndex(r=>r.date>published);
 if(start<0)return {status:'후속 종가 없음'};
 const first=rows[start];
 if(!validDay(published)||!validDay(first.date)||indexGap(published,first.date)||
    !Number.isFinite(first.close)||first.close<=0||first.breakBefore)
  return {status:'첫 후속 종가 확인 보류'};
 let n=0;
 while(n<proposal.horizon&&consecutiveIndexCloses(rows[start+n],rows[start+n+1]))n++;
 const last=rows[start+n];
 return {first:first.date,close:first.close,sessionsAfterFirst:n,through:last.date,
  status:n===proposal.horizon?'10거래일 종가 확보':start+n+1<rows.length?'거래일 공백':'후속 거래일 부족'};
}
// Only these specific page pairs represent comparable observations.
// Matching hosts or matching numbers alone are not sufficient.
const chartRoutes=new Map([
 ['sofr',['https://www.newyorkfed.org/markets/reference-rates/sofr/','https://fred.stlouisfed.org/series/SOFR','%','SOFR 유효일']],
 ['us2y',['https://home.treasury.gov/resource-center/data-chart-center/interest-rates','https://fred.stlouisfed.org/data/DGS2','%','미 국채 2년 CMT 관측일']],
 ['sox',['https://indexes.nasdaq.com/index/overview/SOX','https://indexes.nasdaq.com/Index/History/SOX','pt','Nasdaq SOX 종가']],
 ['fear_greed',['https://api.alternative.me/fng/','https://alternative.me/crypto/fear-and-greed-index/','포인트','Alternative.me 일별 지수']]
]);

// Compare only like-for-like chart points. A shared calendar day alone
// cannot establish the same quote, session or instrument.
export function checkReferencePoint(id,ref,plot){
 const result=matchPoint(id,ref,plot);
 if(result.value===undefined)return result;
 const selected=ref.afterCutoff?ref.earlier:ref;
 const classify=kind=>['추정','계산','보고'].find(label=>kind?.includes(label));
 if(!classify(plot.kind)||classify(plot.kind)!==classify(selected.kind))
  throw Error(id+' 그래프 보고·추정·계산 구분 불일치');
 return {...result,kind:plot.kind};
}

function matchPoint(id,ref,plot){
 if(!ref)return {status:'별도 참고값 없음'};
 if(ref.conflict)return {status:'출처 충돌 · 수치 대조 보류'};
 const selected=ref.afterCutoff?ref.earlier:ref;
 if(!selected?.display)return {status:'기준일 이내 확정 표시값 없음'};
 if(!plot?.samples?.length)return {status:'별도 그래프 표본 없음'};
 // CTA plots use the article date, not the earlier model calculation date.
 const article=id==='algo_buying'&&!ref.afterCutoff;
 const date=article?ref.release?.published:selected.date;
 if(!date)return {status:'보도일 미확인'};
 const {display}=selected;
 const matches=plot.samples.filter(p=>p.date.slice(0,date.length===7?7:10)===date.slice(0,10));
 if(matches.length!==1)return {status:matches.length?'복수 관측 · 대조 보류':'동일 기간 표본 없음'};
 const [point]=matches;
 const links=ref.afterCutoff?selected.links:[selected.url];
 const release=!ref.afterCutoff&&ref.release;
 const official=release&&point.release&&release.published===point.release.day&&
  release.url===point.release.link&&links.includes(point.decision?.url??point.release.link);
 const corroborated=id==='nand_price'&&release&&release.published===point.published&&release.url===point.url;
 const route=chartRoutes.get(id);
 const paired=route&&links?.[0]===route[0]&&point.url===route[1]&&date===point.date;
 if(!point.url||!(links?.includes(point.url)||official||corroborated||paired)){
  const basis=id==='srf'?operationBasis.srf:id==='btc'?'장중 보도와 UTC 일말 기준가격 · 관측 시점 다름':null;
  return basis?{status:'관측 기준 차이 · 비교 제외',basis,date:point.date,source:point.source,url:point.url}:
   {status:'별도 출처 또는 관측 기준'};
 }
 if(date.includes('T')&&(!['dram_price','nand_price'].includes(id)||date.slice(11,16)+' GMT+8'!==point.session||!date.endsWith('+08:00')))
  return {status:'동일 세션 미확인'};
 const units=Object.keys(plot.lines);
 const index=plot.samples.indexOf(point);
 if(id==='fed_target_range'&&official){
  const {lower,upper}=point.value;
  if(!Number.isFinite(lower)||!Number.isFinite(upper)||lower>upper||units.length!==2||
     plot.lines['하한 %']?.[index]!==lower||plot.lines['상한 %']?.[index]!==upper||
     display!==lower.toFixed(2)+'~'+upper.toFixed(2)+'%')throw Error('정책금리 범위 대조 필요');
  return {status:'동일 발표판 표시 일치',date:point.date,basis:'효력일',value:point.value,
   unit:'%',source:point.source,url:point.url,upperUrl:point.upperUrl};
 }
 if(paired&&(units.length!==1||units[0]!==route[2]))throw Error(id+' 대조 단위 불일치');
 if(units.length!==1)return {status:'복수 계열 · 단일값 대조 제외'};
 const [unit]=units;
 const value=point.value;
 if(!Number.isFinite(value)||plot.lines[unit][index]!==value)
  throw Error(id+' 그래프 원값 불일치');
 let expected;
 if(ref.afterCutoff&&selected.source===point.source&&links[0]===point.url&&
    !['vix','cnn_fear_greed','fear_greed'].includes(id))
  expected=value.toLocaleString('ko-KR',{maximumFractionDigits:3})+' '+unit;
 else if(paired&&id==='sox')expected=value.toFixed(2)+' pt';
 else if(paired&&id==='fear_greed')expected=value+(ref.afterCutoff?'점':' 점');
 else if(id==='m2'&&unit==='USD 십억')expected=value+' 십억 USD';
 else if(id==='dram_price'&&unit==='USD/칩'||id==='nand_price'&&unit==='USD/wafer')expected=value+' '+MEMORY_SPOT.unit;
 else if(id==='gpu_price'&&unit==='USD')expected=gpuOfferPair.sku+' · '+value.toLocaleString('en-US')+' USD/card';
 else expected=(/^(cpi|ppi|pce)_(core|headline)$/.test(id)?value.toFixed(1):String(value))+' '+unit;
 if(display!==expected)throw Error(id+' 참고값·그래프 단위 대조 필요');
 if(paired)return {status:'출처 경로 간 표시 일치',basis:route[3],date,value,unit,source:point.source,url:point.url};
 const status=corroborated?'재확인 보도 표시 일치':official?'동일 발표판 표시 일치':'동일 출처·기간 표시 일치';
 return {status,date:point.date,basis:article?'보도일':'관측 기간',value,unit,source:point.source,url:point.url};
}

// Audit the point actually selected by the reference, not the last plot row.
// Never bridge a missing month or treat a same-provider interval as a day.
export function chartComparison(id,chart,plot){
 if(chart.value===undefined)return;
 const fail=()=>{throw Error(id+' 그래프 비교 기준·변화량 불일치');};
 const index=plot.samples.findIndex(p=>p.date===chart.date);
 const point=plot.samples[index];
 if(!point)fail();
 const monthly=point.monthly;
 const change=point.sameSource??point.estimateChange??point.balance??point.daily;
 if(monthly?.gap)return {hold:monthly.note};
 if(!change&&!monthly&&!point.bounds)return {hold:point.comparisonHold||'비교 근거 없음'};
 const month=monthly||change?.prior.length===7;
 const period=p=>month?p.date.slice(0,7):p.date;
 const j=point.sameSource?plot.samples.findIndex(p=>p.date===change.prior):index-1;
 const prev=plot.samples[j];
 if(!prev||j>=index||!validDay(prev.date)||period(prev)>=period(point)||!prev.url?.startsWith('https://')||!prev.source)fail();
 const meta={prior:period(prev),date:period(point),source:prev.source,url:prev.url,unit:chart.unit};
 if(point.bounds){
  if(point.bounds.length!==2||!prev.upperUrl?.startsWith('https://')||
     prev.value.lower>prev.value.upper)fail();
  for(const [i,key] of ['lower','upper'].entries()){
   const q=point.bounds[i];
   if(q.prior!==prev.date||q.value!==prev.value[key]||q.unit!=='bp'||
      q.url!==(i?prev.upperUrl:prev.url)||plot.lines[i?'상한 %':'하한 %'][j]!==q.value||
      q.delta!==Math.round((point.value[key]-q.value)*100))fail();
  }
  return {...meta,upperUrl:prev.upperUrl,basis:'효력일 하한·상한 순서',
   from:[prev.value.lower,prev.value.upper],to:[point.value.lower,point.value.upper],
   delta:point.bounds.map(q=>q.delta),changeUnit:'bp'};
 }
 if(!Number.isFinite(prev.value)||plot.lines[chart.unit][j]!==prev.value)fail();
 if(monthly){
  const next=new Date(period(prev)+'-01T00:00:00Z');
  next.setUTCMonth(next.getUTCMonth()+1);
  if(next.toISOString().slice(0,7)!==period(point)||monthly.url!==prev.url||chart.unit!=='%')fail();
  const from=Number(prev.value.toFixed(1)),to=Number(point.value.toFixed(1));
  const delta=Number((to-from).toFixed(1));
  if(monthly.label!==('전월 대비 '+(delta>0?'+':'')+delta.toFixed(1)+'%p'))fail();
  return {...meta,basis:'전월 대비 · 표시값 기준',from,to,delta,changeUnit:'%p'};
 }
 const changeUnit=chart.unit==='%'?'bp':chart.unit;
 const delta=Number(((point.value-prev.value)*(chart.unit==='%'?100:1)).toFixed(3));
 if(change.prior!==period(prev)||change.unit!==changeUnit||change.delta!==delta||
    (change.value!==undefined&&change.value!==prev.value)||(change.url&&change.url!==prev.url)||
    (point.sameSource&&prev.source!==point.source))fail();
 const basis=point.sameSource?'동일 출처 · 직전 관측 아님':change.gap?'관측 간격 있음 · 전일 대비 아님':
  point.estimateChange?'추정값 간 차이':point.balance?'잔액 차이':'직전 관측 대비';
 const result={...meta,basis,from:prev.value,to:point.value,delta,changeUnit};
 if(id==='sox'&&point.sameSource){
  // The Nasdaq interval skips the FRED session used by the tracker.
  // Keep the two starting prices separate even when the end close agrees.
  const q=plot.samples[index-1];
  if(j>=index-1||prev.url!==point.url||!validDay(q.date)||q.date<=prev.date||q.date>=point.date||
     !q.source||!q.url?.startsWith('https://')||q.estimated||!Number.isFinite(q.value)||q.value<=0)fail();
  result.previousObservation={date:q.date,value:q.value,url:q.url};
 }
 return result;
}

// File/series checks are distinct from chart matches. Do not substitute
// a later Yahoo FX quote for H.10, or an adjacent day for a missing quote.
export function supplementalCheck(id,ref,inputs,files,asOf){
 if(!ref||ref.conflict)return;
 const quote=ref.afterCutoff?ref.earlier:ref;
 if(!quote?.display)return;
 const {date,display}=quote;
 let value,unit,source,path,expected,comparison;
 if(id==='nasdaq100'&&inputs[id]?.date===date){
  const input=inputs[id];
  value=input.pair.current;
  unit='pt';source=input.source;path=input.file;
  expected=value.toFixed(2)+' pt';
 }else if(id==='usdkrw'&&quote.source==='Yahoo Finance KRW=X'){
  const data=files.get('recent-usdkrw-history');
  const rows=data?.rows?.filter(r=>r.date===date);
  if(!rows?.length)return;
  if(rows.length!==1)throw Error('Yahoo 환율 중복');
  if(data.source!==quote.source||rows[0].ticker!=='USDKRW'||!reportedClose(rows[0])||
     !fxSourceMatches(rows[0],true))throw Error('Yahoo 환율 출처·보고 구분 불일치');
  value=rows[0].close;
  unit='KRW/USD';source=quote.source;path='recent-usdkrw-history.json';
  expected=Number(value).toFixed(2)+' '+unit;
 }else if(id==='vix'&&quote.source==='Yahoo Finance · ^VIX 종가'){
  const r=scalarSources.get(id);
  if(r?.date===date&&r.symbol==='VIXCLS'){
   ({value,unit,source}=r);path=r.url;
  }else{
   const saved=yahooBase.find(([day])=>day===date);
   if(!saved||quote.links?.[0]!==yahooHistory||quote.kind!=='보고')return;
   value=saved[1];source=quote.source;path=yahooHistory;unit='점';
  }
  expected=value+(ref.afterCutoff?'점':' 점');
  if(ref.afterCutoff&&quote.prior){
   const prior=yahooBase.findLast(([d])=>d<date);
   if(!prior||indexGap(prior[0],date)||date>asOf||quote.kind!=='보고'||
      !quote.links?.includes(yahooHistory)||quote.prior!==prior[0]+' '+prior[1]+'점')
    throw Error('VIX 직전 종가 근거 불일치');
   const delta=Number((value-prior[1]).toFixed(2));
   if(quote.comparison!==prior[0]+' 대비 '+(delta>0?'+':'')+delta+'점 (계산)')
    throw Error('VIX 종가 변화량 불일치');
   comparison={prior:prior[0],date,from:prior[1],to:value,unit,delta,changeUnit:'점',
    source:quote.source,url:yahooHistory,basis:'Yahoo Finance VIX 직전 종가 대비 · 모델 제외'};
  }
 }else if(id==='gpu_price'&&ref.afterCutoff){
  const original=earlierGpuOffer(asOf);
  if(!original||original.date!==date||quote.kind!==original.kind||quote.source!==original.source||
     quote.event?.published!==original.event.published||quote.links?.[0]!==original.url||
     quote.event?.url!==original.url||quote.display!==original.value||ref.display!==quote.display)
   throw Error('GPU 보관 호가 판본 불일치');
  return {date,value:gpuOfferPair.value,unit:'USD/card',source:original.source,path:original.url,
   kind:original.kind,status:'보관 호가 일치 · 재보도 중복 제외 · 체결가 아님'};
 }else if(id==='sofr'&&quote.url===chartRoutes.get(id)[0]&&quote.kind==='보고'){
  const rows=scalarSources.get(id).rows.filter(p=>p.date===date);
  if(rows.length!==1||rows[0].estimated!==false||rows[0].sourceUrl!==chartRoutes.get(id)[1])return;
  ({value,source,sourceUrl:path}=rows[0]);unit='%';expected=value+' %';
 }else return;
 if(!Number.isFinite(value)||display!==expected)throw Error(id+' 보관 자료 표시값 불일치');
 return {date,value,unit,source,path,kind:'보고',status:'동일 관측일 보관값 표시 일치',...(comparison?{comparison}:{})};
}

// Reconcile --roles with the exact snapshot used for the replay. File
// creation is not evidence that a quote was public before a given close.
export function currentBindings(rows,items,files,fx,plots){
 const asOf=rows.at(-1).date;
 const selected=forecast(rows,focusModel,items,true);
 const inputs=verifiedInputs(selected.coverage.used,files,asOf);
 const references={};
 for(const {id} of trackerDefinitions){
  const input=selected.coverage.used.find(r=>r.id===id);
  const ref=publicReference(id,trackerReference(id,input,fx,asOf),asOf);
  const key=id+'@'+asOf;
  const plot=plots?.has(key)?plots.get(key):referencePlot(id,asOf);
  plots?.set(key,plot);
  const held=heldCheck(id,ref,plot,asOf);
  if(held&&input)throw Error(id+' 보류 자료 직접 입력 확인 필요');
  const chart=checkReferencePoint(id,ref,plot);
  references[id]={ref,held,...(id==='btc'?{periodChecks:btcPeriodChecks(plot,asOf)}:{}),reportCheck:reportCheck(id,ref),
   supplemental:chart.value===undefined?supplementalCheck(id,ref,inputs,files,asOf):undefined,chart:{...chart,comparison:chartComparison(id,chart,plot)}};
 }
 return {asOf,model:selected.model,inputs,references,path:selected.estimates.map(p=>+p.close.toFixed(2))};
}
// A citation can cover several periods or several metrics. Match its actual
// publication and observation, not just the provider or a shared URL.
export function linkSupplement(id,point,reports,asOf){
 const {date,published,url}=point;
 if(!published){
  const reason={
   btc:date===asOf?'StatMuse 당일 일말 · 미국 증시 종가 전 공개 미확인':'StatMuse 일말 관측일만 확인',
   nasdaq100_futures:'정규장 세션 날짜만 확인',
   btc_etf:'제공사 대조 점검일은 발표일과 별도',
   nasdaq100_growth_margin:'Chart in Motion 조회 기준일만 확인 · 산정일 미확인',
   cpi_headline:'BLS 갱신형 역사표 · 최초 발표판 미연결',
   cpi_core:'BLS 후속 발표판의 과거 관측 · 최초 발표판 미연결'
  }[id];
  return ['발표·보도일 미확인',reason].filter(Boolean).join(' · ');
 }
 if(!validDay(published)||published<date)throw Error(id+' 별도 근거 발표일 오류');
 if(published>asOf)return '기준일 이후 발표·보도';
 const matches=reports.filter(r=>r.published===published&&(r.url===url||r.observationUrl===url)&&
  (id==='sp500_growth_margin'?r.date===null&&date===published:r.date?.slice(0,date.length)===date));
 if(matches.length!==1)throw Error(id+' 별도 근거 발표판 누락·중복');
 if(published===asOf)return '기준일 당일 · 종가 전 공개 미확인';
 return id==='sp500_growth_margin'?'이전 발표판 · 산정일 미확인':'이전 발표·보도';
}

// Join the existing audited tracker comparison to the same replay snapshot.
// Chart and tracker changes can use different units, periods or providers.
export function trackerComparison({id,comparison,changeAudit:a},bindings){
 const {ref,chart}=bindings.references[id];
 const input=bindings.inputs[id];
 const check=ok=>{if(!ok)throw Error(id+' 트래커 비교 근거 불일치');};
 check((input||ref)&&!!comparison.change!==!!comparison.hold);
 if(comparison.hold){
  check(!input&&a.basis==='비교 보류'&&!(a.supplement&&a.context));
  const extra=a.supplement??a.context;
  if(!extra)return {hold:comparison.hold};
  const {basis,amount,unit}=extra;
  const points=[extra.a,extra.b].map(({date,published,url,value,label,unit})=>{
   check(validDay(date.length===7?date+'-01':date)&&Number.isFinite(value)&&url?.startsWith('https://')&&
    (!published||validDay(published)));
   return {date,published,url,value,label,unit};
  });
  const afterCutoff=points.some(p=>p.date>bindings.asOf||p.published>bindings.asOf);
  if(a.supplement)check(points[0].date<points[1].date&&Number.isFinite(amount)&&unit);
  else check(amount===undefined&&afterCutoff===extra.afterCutoff);
  return {hold:comparison.hold,extra:{basis,points,afterCutoff,amount,unit}};
 }
 const {basis,old,period,before,after,valueUnit,priorUrl,amount,unit}=a;
 const date=input?.date??(id==='algo_buying'?ref.release?.published:ref.date.slice(0,10));
 const afterCutoff=!input&&ref.afterCutoff;
 check(date&&Number.isFinite(amount)&&unit&&(date<=bindings.asOf||afterCutoff));
 let alignment=id==='srf'?'국채 담보만 · 전체 담보 및 정규 SRF와 별도':'별도 근거';
 const c=chart.comparison??bindings.references[id].reportCheck?.comparison;
 if(input){
  check(old===input.previousDate&&before===input.pair.previous&&after===input.pair.current&&
   amount===(input.change.delta??0)&&unit===input.change.unit);
  alignment='직접 입력 일치';
 }else if(afterCutoff){
  alignment='사후 참고';
 }else if(c?.prior){
  if(id==='fed_target_range'){
   check(c.date===date&&c.delta.every(d=>d===amount)&&unit===c.changeUnit);
   alignment='결정문과 상하한 일치';
  }else{
   check(c.date===date&&c.to===after);
   if(old!==c.prior){
    const q=c.previousObservation;
    check(id==='sox'&&c.prior<old&&q?.date===old&&q.value===before&&q.url===priorUrl&&
     !indexGap(old,date)&&valueUnit==='pt'&&c.unit==='pt'&&unit==='%'&&before>0&&
     Number((100*(after-before)/before).toFixed(2))===amount);
    alignment='직전 거래일 변동률 일치 · 동일 출처 비교일 다름';
   }else{
    check(c.from===before);
    alignment='두 관측값·증감 일치';
    if(id==='hy_spread')check(priorUrl===c.url&&c.unit===valueUnit&&unit==='bp');
    if(id==='m2'){
     check(unit==='십억 USD'&&valueUnit===unit&&c.unit==='USD 십억'&&c.changeUnit===c.unit&&c.delta===amount);
    }else if(unit==='%'){
     // The chart shows an absolute move. Recompute the percentage only
     // for matching periods and the same instrument / quote convention.
     const expected={dow:'pt',nasdaq:'pt',margin_debt:'USD 백만',nand_price:'USD/wafer',gpu_price:'USD/card'}[id];
     check(expected&&valueUnit===expected&&c.from>0&&
      c.unit===(id==='gpu_price'?'USD':expected)&&c.changeUnit===c.unit&&
      Number((c.to-c.from).toFixed(3))===c.delta&&Number((100*c.delta/c.from).toFixed(2))===amount);
     alignment='두 관측값·절대 변화량·변동률 일치';
    }else check(unit===c.changeUnit&&c.delta===amount);
   }
  }
 }
 if(old)check(period===date&&old<period&&Number.isFinite(before)&&Number.isFinite(after)&&
  priorUrl?.startsWith('https://'));
 else check(id==='dram_price'||id==='fed_target_range');
 return {display:comparison.change,basis,old,date,before,after,valueUnit,priorUrl,afterCutoff,alignment};
}

async function main(){
 if(!process.argv[2])throw Error('게시 자료 경로 필요');
 const files=new Map();
 const today=new Date();
 const data=await publishedSnapshot(process.argv[2],today,files);
 const {indices,items,reads,fx}=data;
 const args=process.argv.slice(3);
 if(args.length===3&&args[0]==='--cutoff'&&args[1]==='--saved-edition'){
  const [here,there]=await Promise.all([stat(process.argv[2]),stat(args[2])]);
  if(here.dev===there.dev&&here.ino===there.ino)throw Error('서로 다른 저장본 필요');
  const archived=new Map();
  const saved=await publishedSnapshot(args[2],today,archived);
  const comparison=compareCutoffs(data,saved,files,archived);
  const roles=async(dir,data,files)=>publicRoles(await audit(dir,today,{savedSnapshot:{data,files}}));
  const roleReview=compareRoles(await roles(args[2],saved,archived),await roles(process.argv[2],data,files));
  console.log(JSON.stringify({scope:'저장본 공통 기간 사후 대조 · 실제 발행 실적 제외',
   referenceScope:'공통 참고 라이브러리와 각 저장본 환율을 적용한 사후 비교 · 당시 공개 여부 미확인',
   model:focusModel,...comparison,roleReview},null,2));
  return;
 }
 if(args.length===1&&args[0]==='--cutoff'){
  const historyStarts=Object.fromEntries(directSeries.map(id=>[id,items.get(id)?.rows?.[0]?.date]));
  const cache=new Map();
  const sessions=Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,checkCutoffs(symbol,rows,items,files,fx,cache)]));
  const coverage=Object.fromEntries(Object.entries(sessions).map(([symbol,days])=>[symbol,cutoffCoverage(days)]));
  console.log(JSON.stringify({scope:'저장본 기준일 이후 종가 제외 대조 · 실제 발행 실적 제외',
   model:focusModel,reads:Object.fromEntries(reads),historyStarts,coverage,sessions},null,2));
  return;
 }
 const period=['--previous','--both','--bundle'].includes(args[0])?args.shift():'--recent';
 const bundle=period==='--bundle';
 const edition=bundle&&args[0]==='--saved-edition';
 if(args.length&&(args.length!==2||(!edition&&args[0]!=='--saved-trends')))throw Error('--cutoff [--saved-edition 보관폴더] 또는 [--previous|--both|--bundle] [--saved-trends 보관본.json | --bundle 사용 시 --saved-edition 보관폴더]');
 let saved=null;
 if(args.length){
  const active=resolve(process.argv[2],'market-trends-public-review.json');
  const path=edition?resolve(args[1],'market-trends-public-review.json'):args[1];
  const [a,b]=await Promise.all([stat(active),stat(path)]);
  if(a.dev===b.dev&&a.ino===b.ino)throw Error('게시 파일과 동일한 보관본은 별도 대조에서 제외');
  saved=JSON.parse(await readFile(path,'utf8'));
  if(!saved)throw Error('시장 동향 보관본 확인 필요');
  if(isDeepStrictEqual(saved,files.get('market-trends-public-review')))throw Error('게시본 복사본은 별도 대조에서 제외');
 }
 const run=previous=>Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,replay(previous?rows.slice(0,-25*proposal.horizon):rows,items,{symbol,files})]));
 const periods=(bundle||period==='--both')?{recent:run(false),prior:run(true)}:null;
 const results=periods?null:run(period==='--previous');
 const plots=new Map();
 const output=periods?{periods}:{results};
 if(periods){
  const asOf=[...indices.values()].map(rows=>rows.at(-1).date).sort()[0];
  output.currentBindings=Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,currentBindings(rows,items,files,fx,plots)]));
  output.datedReports=datedReports(asOf);
  output.rateReceipts={asOf,records:savedRateReceipts(asOf)};
  const dates=new Set(Object.values(output.datedReports).flat().map(r=>r.published));
  output.followUps=Object.fromEntries([...dates].map(day=>[day,
   Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,followUp(rows,day)]))]));
 }
 if(bundle){
  // Both paths use exactly the same in-memory files, even during a 1.5 refresh.
  const review=await audit(process.argv[2],today,{savedSnapshot:{data,files}});
  output.roles=publicRoles(review);
  for(const symbol of indices.keys()){
   const [model]=review.results[symbol].models;
   const bindings=output.currentBindings[symbol];
   const {path}=bindings;
   for(const d of review.results[symbol].definitions){
    const tracker=trackerComparison(d,bindings);
    if(tracker.extra){
     const {points}=tracker.extra;
     tracker.extra.series=supplementalSeries(d.id,points,plots.get(d.id+'@'+bindings.asOf),bindings.asOf);
     for(const p of points)p.timing=linkSupplement(d.id,p,output.datedReports[d.id]??[],bindings.asOf);
    }
    bindings.references[d.id].tracker=tracker;
   }
   if(review.results[symbol].models.length!==1||model.name!==models[focusModel]||
      path.length!==proposal.horizon||model.path.length!==path.length||path.some((v,i)=>!Number.isFinite(v)||model.path[i]!==v))
    throw Error(symbol+' v3 전망 경로 불일치');
  }
 }
 if(edition){
  const archived=new Map([['market-trends-public-review',saved]]);
  for(const file of ['market-index-benchmarks','portfolio-public-history'])
   archived.set(file,JSON.parse(await readFile(resolve(args[1],file+'.json'),'utf8')));
  output.editionCheck=compareReplayCloses(output,files,archived);
 }
 if(saved)output.savedTrends=savedTrendGaps(periods?Object.values(periods):[results],saved);
 console.log(JSON.stringify({scope:'제안 · 현 게시본 관측일 기준 사후 비교 · 실제 발행 실적 제외',
  source:'Yahoo Finance 보고 · 연준 H.10 DEXKOUS 보고',reads:Object.fromEntries(reads),...output},null,2));
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await main();
