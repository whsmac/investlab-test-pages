import {mergeInternalRetryPlan} from './phase15-lane-retry.mjs';
import {beginIntakeStage,completeIntakeCandidateStage} from './phase15-intake-stage.mjs';
import {preparePriorCandidateRecovery} from './phase15-prior-candidate-recovery.mjs';
import {decodeOriginalPrivateBatch} from './phase15-original-private-batch.mjs';
import {inspectPreviousPrivateBatches} from './phase15-private-batch-index.mjs';
import {readCollectorJson,LARGE_COLLECTOR_INPUT,needsBenchmarkInput} from './phase15-local-input.mjs';
import {inspectCollectorInputs} from './phase15-collector-preflight.mjs';
import {writeRunReviewArtifacts,readScheduledPublicReviewInputs} from './phase15-run-review-artifacts.mjs';
import {beginReviewStateStore,inspectReviewStateStore} from './phase15-review-state-store.mjs';
import {projectIntakeAudit} from './phase15-intake-audit.mjs';
import {intakeRoutePlan} from '../src/market/phase15-intake-route-plan.mjs';
import {dailyFngHandoff} from './prepare-phase15-fng-intake.mjs';
import {reviewMemorySpot} from './phase15-memory-spot-review.mjs';
import {reviewFinra} from './phase15-finra-review.mjs';
import {beginReviewLaneStaging} from './phase15-review-lane-staging.mjs';
// Scheduled, credential-free public intake. Only aggregate results go to stdout.
// Personal SQL batches go to a new private directory outside the checkout.
import {collectCredit,creditHandoffs} from './phase15-credit-median.mjs';
import {createHash} from 'node:crypto';
import {scheduledSourceGate,guardedLoader,scheduledIntakeMode,publicHttpFailure,httpIssueFields} from './phase15-source-gate.mjs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {writePrivatePendingCandidate} from './phase15-private-pending.mjs';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {btcTrailingUnconfirmedDates} from '../src/market/phase15-btc-farside-audit.mjs';
import {sharedResponseLoader,reviewRetrievalInRun} from './phase15-shared-response.mjs';
import {writeRetryResponses} from './phase15-retry-response.mjs';
import {batchId,dailyPlan} from './phase15-account-proof.mjs';
import {accountFeeds} from '../src/market/phase15-account-receipts.mjs';
import {validYahooReceipt} from '../src/market/phase15-yahoo-receipts.mjs';
import {previewLinks,previewIdentity,previewKey,validPreview,parsePreview,earningsIndex} from '../src/market/phase15-annual-preview.mjs';
import {inspectSources} from './phase15-source-timing.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {DAILY,fredIndex,commonSessions,collectionBoundary,boundaryReceipts,isoDay,dailyUrl,closeDay,validPrice,validRecord,identityOf} from '../src/market/phase15-account-daily.mjs';
import {WEEKLY,baselineKey,weekDue,weeklyUrl,parseWeekly,weeklyIdentity,validWeekRecord} from '../src/market/phase15-account-weekly.mjs';
import {parseHistorySheet} from '../src/market/phase15-giw-sheet.mjs';
import {readGiwNextSheet} from '../src/market/phase15-giw-next-zip.mjs';
import {INDEX,BASE_EDITION,editions,reportUrls,parseEdition,reportKey,reportIdentity,validReport} from '../src/market/phase15-account-fsr.mjs';
import {gpuUrl,dueMonths,parseGpuMonth,gpuIdentity,gpuKey,validGpu} from '../src/market/phase15-account-gpu.mjs';
import {parseBounds,rateUrls,rateWindows,RATE_START,parseQuarters,pairIdentity,pairKey,validPair,QUARTERS,RATE_BASE,RATE_DIGEST,NDX_DIGEST} from '../src/market/phase15-account-pairs.mjs';
import {hbmReport,hbmFreshness} from '../src/market/phase15-hbm-freshness.mjs';
import {quantityIdentity,validQuantity} from '../src/market/phase15-inventory-quantity.mjs';
import {contractIdentity,validContract} from '../src/market/phase15-contract-release.mjs';
import {researchIdentity,validResearch,inventoryIdentity,validInventory} from '../src/market/phase15-account-inventory.mjs';
import {collectResearch,collectInventory,collectChips,validLta} from './phase15-chip-intake.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const ensure=(ok,why='invalid-source')=>{if(!ok)throw Error(why)};
const decimal=s=>{ensure(/^[-]?\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(+s));return +s};
const usDate=s=>{
 const m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);ensure(m);
 return m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0');
};
const anchors={
 giwcomp:'42fd1146791ef6dc29ddd97333c1ee8b0a632486b4f85d2c5f6db0fa8398df6d',
 giwsox:'4119c5f74e7e397ddeb723ab8594bf16d04ddad10fd5c3173c864841448472a9'
};
const HEADERS={
 vix:'DATE,OPEN,HIGH,LOW,CLOSE',vixfred:'observation_date,VIXCLS',
 sentiment:'date,value,rating',nq:'Date,Open,Close,High,Low,Volume,Adj Close'
};
function btcRows(s){
 const j=JSON.parse(s);
 ensure(j.success===true&&j.asset==='BTC'&&j.unit==='million_usd'&&Array.isArray(j.data)&&
  j.days===j.data.length&&j.count===j.days&&j.data[0]?.date==='2024-01-11');
 let sum=0;
 const rows=j.data.map(r=>{
  ensure(Number.isFinite(r.flow)&&Number.isFinite(r.cum));
  sum+=r.flow;ensure(Math.abs(sum-r.cum)<=1e-6);
  return {date:r.date,value:r.flow};
 });
 ensure(j.latest?.date===rows.at(-1).date&&j.latest.flow===rows.at(-1).value&&
  Number.isFinite(j.latest.cum_total)&&Math.abs(sum-j.latest.cum_total)<=1e-6);
 return rows;
}
function csvRows(feed,text){
 const lines=text.trimEnd().split(/\r?\n/),head=lines.shift();
 if(feed==='trader')ensure(head.startsWith('"Date","N100","Financial100","Composite","Composite_Hi","Composite_Low",')&&head.split(',').length===23);
 else ensure(head===(HEADERS[feed]||'observation_date,'+DAILY[feed].symbol));
 const rows=[];
 for(const line of lines){
  const fields=line.split(',');ensure(fields.length===head.split(',').length);
  let [date,raw]=fields;
  if(feed==='vix'){
   date=usDate(date);raw=fields[4];
   fields.slice(1).forEach(decimal);
  }else if(feed==='trader'){
   ensure(date.endsWith(' 0:00:00'));date=usDate(date.split(' ')[0]);raw=fields[3];
   ensure(decimal(fields[5])<=decimal(raw)&&decimal(raw)<=decimal(fields[4]));
  }else if(feed==='nq'){
   const [op,cl,hi,lo,vol,adj]=fields.slice(1).map(decimal);
   ensure(lo>0&&lo<=Math.min(op,cl)&&Math.max(op,cl)<=hi&&vol>=0&&Number.isSafeInteger(vol)&&adj>0);raw=fields[2];
  }else if(feed==='sentiment'){
   const n=decimal(raw);ensure(fields[2]===(n<25?'Extreme Fear':n<45?'Fear':n<55?'Neutral':n<75?'Greed':'Extreme Greed'));
  }else if(raw===''||raw==='.'){ensure(isoDay(date));continue;}
  rows.push({date,value:decimal(raw)});
 }
 return rows;
}
// Yahoo daily bars can carry binary float tails. Use the published two-decimal close.
function yahooVix(text,allowPrefix){
 const chart=JSON.parse(text).chart;
 ensure(chart?.error===null&&chart.result?.length===1,'yahoo-result');
 const {meta:m,timestamp:t,indicators}=chart.result[0];
 ensure(m.symbol==='^VIX'&&m.instrumentType==='INDEX'&&m.dataGranularity==='1d'&&
  ['America/New_York','America/Chicago'].includes(m.exchangeTimezoneName)&&m.priceHint===2,'yahoo-definition');
 const values=indicators.quote?.[0]?.close;
 ensure(Array.isArray(t)&&Array.isArray(values)&&indicators.quote.length===1&&values.length===t.length);
 const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:m.exchangeTimezoneName});
 let pending=null;
 const rows=[];
 let prev='';
 for(const [i,stamp] of t.entries()){
  ensure(Number.isSafeInteger(stamp),'yahoo-incomplete');
  const date=calendar.format(new Date(stamp*1000));
  ensure(isoDay(date)&&date>prev&&![0,6].includes(new Date(date).getUTCDay()),'yahoo-calendar');
  prev=date;
  // Keep only a continuous prefix, never advance the cursor past an explicit null.
  if(values[i]===null&&allowPrefix&&rows.length>0){pending??=date;continue;}

  ensure(Number.isFinite(values[i])&&values[i]>0,'yahoo-incomplete');
  const value=Number(values[i].toFixed(2));
  ensure(Math.abs(value-values[i])<0.00001,'yahoo-precision');
  if(!pending)rows.push({date,value});
 }
 return {rows,pending,last:prev};
}
export async function parseFeed(feed,body,end,{allowPrefix=false}={}){
 ensure(isoDay(end)&&body.length>0&&body.length<=2000000,'size-or-day');
 let rows,pending=null;
 if(Object.hasOwn(anchors,feed)){
  const xml=await readGiwNextSheet(new Blob([body]));
  const result=parseHistorySheet(xml,{source:DAILY[feed].series,sourceUrl:dailyUrl(feed,end)},end,{allowPending:true});
  rows=result.rows;pending=result.pendingDate;
  const base=rows.filter(r=>r.date>='2026-11-30'&&r.date<='2026-12-28').map(r=>[r.date,r.value]);
  ensure(base.length===20&&sha(JSON.stringify(base))===anchors[feed],'giw-overlap');
 }else{
  const text=new TextDecoder('utf-8',{fatal:true}).decode(body);
  if(feed==='yvix'){
   const parsed=yahooVix(text,allowPrefix);
   ensure(parsed.last<=end,'yahoo-window');
   ({rows,pending}=parsed);
  }else rows=feed==='btc'?btcRows(text):csvRows(feed,text);
 }
 // FearGreedFlow can already carry the next calendar day's provisional row.
 // Quarantine only that one tail. All completed observations still require full checks.
 if(feed==='sentiment'&&rows.at(-1)?.date>end){
  const last=rows.at(-1);
  ensure(isoDay(last.date)&&Date.parse(last.date)===Date.parse(end)+86400000&&validPrice(feed,last.value),'invalid-row');
  pending=rows.pop().date;
 }
 let prev='';
 for(const r of rows){
  ensure(isoDay(r.date)&&r.date>prev&&r.date<=end&&validPrice(feed,r.value),'invalid-row');
  ensure(feed==='hy'||![0,6].includes(new Date(r.date).getUTCDay()),'weekend');
  prev=r.date;
 }
 ensure(rows.length>0,'empty');
 return {rows,pending};
}
export async function download(feed,end,delta=false,start){
 const url=Object.hasOwn(WEEKLY,feed)?weeklyUrl(feed,end,delta):dailyUrl(feed,end,start);
 return downloadPublic(url,2000000);
}
let sourceGate=null,loadGuarded=null;
async function downloadPublic(url,max){
 if(!sourceGate||!loadGuarded)throw Error('source-gate-missing');
 return loadGuarded(url,max);
}
async function downloadRaw(url,max){
 let stdout;
 try{({stdout}=await promisify(execFile)('curl',['-q','--silent','--show-error','--fail','--max-time','18','--max-filesize',String(max),'--proto','=https','--write-out','%{http_code}',url],{encoding:'buffer',timeout:22000,maxBuffer:max+1000}));}
 catch(error){
  const code=error?.stdout?.subarray?.(-3)?.toString();
  if(error.code===22&&/^[345]\d\d$/.test(code))throw publicHttpFailure(Number(code));
  throw error;
 }
 const code=stdout.subarray(-3).toString();
 if(code!=='200')throw publicHttpFailure(Number(code));
 return {body:stdout.subarray(0,-3),url,retrievedAt:new Date().toISOString()};
}
const dailyKey=payload=>'p15obs_'+payload.feed+'_'+payload.asOf.replaceAll('-','')+'_'+sha(identityOf(payload)).slice(0,24);
function build(feed,row,meta,state,peer){
 const {file,id,series,unit}=DAILY[feed],asOf=row.date;
 const data={format:'P15_DAILY_2',scope:'private-descriptive-only',feed,file,id,series,unit,
  kind:'관측',asOf,value:row.value,published:null,state,...meta};
 if(peer)Object.assign(data,{compareUrl:peer.url,compareValue:row.value,compareReceipt:peer.receipt,comparedAt:peer.retrievedAt});
 // A new retrieval timestamp, changed XLSX container or query window never creates another observation.
 const document_key=dailyKey(data);
 ensure(validRecord(document_key,data),'invalid-output');
 return {document_key,payload:data};
}
function checkpointKeys(seen){
 const keys=new Set(seen.map(d=>typeof d==='string'?d:d.document_key));
 ensure([...keys].every(k=>/^p15release\d{8}_fsCY20\d{2}_[a-f0-9]{12}_[a-f0-9]{24}$/.test(k)||/^p15inventory_qty_(?:ssd|dram)_20[0-9]{2}Q[1-4]_[re](?:_tf(?:[0-9]|1[01]))?_[a-f0-9]{24}$/.test(k)||/^p15release[0-9]{8}_tf(?:SSD|DRAM)20[0-9]{2}Q[1-4]_[a-f0-9]{24}$/.test(k)||/^p15inventory_research_[0-9]{8}_[a-f0-9]{24}$/.test(k)||/^p15inventory_[0-9]{6}_[a-f0-9]{24}$/.test(k)||/^p15release\d{8}_vlsiLta_[a-f0-9]{24}$/.test(k)||/^p15pair_(?:bounds_\d{8}|(?:ndx|spx)_\d{4}Q[1-4])_[a-f0-9]{24}$/.test(k)||/^p15gpu_\d{6}_(?:closed|partial)_[a-f0-9]{24}$/.test(k)||/^(?:p15fsr|p15obs_[a-z]+|p15week_(?:WTREGEN|WRESBAL))_\d{8}_[a-f0-9]{24}$/.test(k)),'invalid-checkpoint');
 return keys;
}
// Compare published precision only. Never join, round or replace stored series.
export function compareIndexCloses(feed,fred,giw){
 ensure(['comp','sox'].includes(feed),'unsupported-index');
 const values=new Map(giw.map(x=>[x.date,x.value]));
 const dates=fred.filter(x=>values.has(x.date));
 const differences=dates.filter(x=>x.value!==Number(values.get(x.date).toFixed(2)));
 return {peer:'giw'+feed,decimals:2,commonDays:dates.length,lastCommon:dates.at(-1)?.date??null,
  differences:differences.length,lastDifference:differences.at(-1)?.date??null};
}
// Reuse dated keys only with a verified phase-one calendar. The latest stored
// observation anchors each request so provider corrections remain detectable.
export function indexWindows(feed,end,known,sessions){
 ensure(fredIndex(feed)&&isoDay(end));
 const base=DAILY[feed].through,stored=new Set([base]),expected=new Set(sessions);
 for(const k of known){
  const m=/^p15obs_(comp|sox|djia|giwcomp|giwsox|trader)_(\d{4})(\d{2})(\d{2})_/.exec(k);
  if(!m)continue;
  const day=m.slice(2).join('-');
  if(!isoDay(day)||day<=base||day>end||[0,6].includes(new Date(day).getUTCDay()))continue;
  if(m[1]===feed)stored.add(day);
  if(DAILY[m[1]].id===DAILY[feed].id)expected.add(day);
 }
 const dates=[...stored].sort(),last=dates.at(-1),ranges=new Map();
 for(const d of [...expected].sort()){
  if(d>base&&d<last&&!stored.has(d))ranges.set(dates.findLast(day=>day<d),d);
 }
 let tail=end;
 while([0,6].includes(new Date(tail).getUTCDay()))tail=new Date(Date.parse(tail)-86400000).toISOString().slice(0,10);
 if(tail>last)ranges.set(last,tail);
 return {last,expected,windows:new Map([...ranges].map(([a,b])=>[b,a]))};
}
// Nasdaq publishes a whole calendar year (Trader) or a fixed-anchor
// workbook (GIW). Only request a file when it can fill an uncovered date.
// Phase-one sessions and sibling feeds provide dates, never replacement values.
const wholeIndex=k=>['trader','giwcomp','giwsox'].includes(k);
export function indexFiles(feed,end,known,calendar){
 ensure(wholeIndex(feed)&&isoDay(end));
 const base=DAILY[feed].through,stored=new Set(),expected=new Set();
 const dates=[...calendar].filter(d=>d<=end).sort();
 for(const day of dates)if(day>base)expected.add(day);
 for(const key of known){
  const m=/^p15obs_(comp|sox|giwcomp|giwsox|trader)_(\d{4})(\d{2})(\d{2})_/.exec(key);
  if(!m||DAILY[m[1]].id!==DAILY[feed].id)continue;
  const day=m.slice(2).join('-');
  if(!isoDay(day)||day<=base||day>end||[0,6].includes(new Date(day).getUTCDay()))continue;
  expected.add(day);
  if(m[1]===feed)stored.add(day);
 }
 const gaps=[...expected].filter(d=>!stored.has(d)).sort();
 const requests=[],covered=[];
 const year=Number(end.slice(0,4));
 for(let y=feed==='trader'?2026:year;y<=year;y++){
  const to=y===year?end:y+'-12-31';
  const from=feed==='trader'&&y>2026?(y-1)+'-12-31':base;
  let tail=to;
  while([0,6].includes(new Date(tail).getUTCDay()))tail=new Date(Date.parse(tail)-86400000).toISOString().slice(0,10);
  const range=dates.filter(d=>d>from&&d<=tail);
  // A truncated benchmark or an unconfirmed final weekday cannot close a year.
  const spans=tail<=base||range.at(-1)===tail&&range.every((d,i)=>
   Date.parse(d)-Date.parse(i?range[i-1]:from)<=4*86400000);
  if(spans&&!gaps.some(d=>d>from&&d<=tail))covered.push(to);
  else requests.push(to);
 }
 return {requests,covered,expected};
}
// The ETF and post-close sentiment sources deliver whole history. Do not
// request that same file again when a verified phase-one session calendar and
// unambiguous account keys already cover every required post-anchor session.
// A gap, conflicting key, stale calendar, or next trading day forces review.
export function coveredPostCloseFile(feed,end,known,calendar){
 if(!['btc','sentiment'].includes(feed)||!isoDay(end)||!(calendar instanceof Set))return false;
 let tail=end;
 while([0,6].includes(new Date(tail).getUTCDay()))tail=new Date(Date.parse(tail)-86400000).toISOString().slice(0,10);
 const base=collectionBoundary(feed);
 if(tail<=base||!calendar.has(tail))return false;
 const needed=[...calendar].filter(d=>d>base&&d<=tail);
 if(!needed.length)return false;
 const counts=new Map();
 for(const key of known){
  const m=new RegExp('^p15obs_'+feed+'_(\\d{4})(\\d{2})(\\d{2})_[a-f0-9]{24}$').exec(key);
  if(m){const d=m.slice(1).join('-');counts.set(d,(counts.get(d)||0)+1);}
 }
 return needed.every(d=>counts.get(d)===1);
}
export async function collect({now=new Date(),load=download,loadStatus=load===download?downloadPublic:null,feeds=Object.keys(DAILY),reuse=[],seen=[],benchmarks=null}={}){
 const known=checkpointKeys(seen);
 const end=closeDay(now),result=[],audit=[],entries=new Map();
 ensure(isoDay(end)&&end>='2026-12-28'&&feeds.every(k=>Object.hasOwn(DAILY,k)));
 // Resume at the last stored date to check revisions. A failed day never advances the cursor.
 const yahooEnd=closeDay(now,17);
 const yahooDates=new Set([DAILY.yvix.through]),cboeDates=new Set();
 for(const key of known){
  const m=/^p15obs_(yvix|vix)_(\d{4})(\d{2})(\d{2})_/.exec(key);
  if(!m)continue;
  const date=m.slice(2).join('-');
  if(isoDay(date)&&date>DAILY.yvix.through&&date<=yahooEnd&&![0,6].includes(new Date(date).getUTCDay()))
   (m[1]==='yvix'?yahooDates:cboeDates).add(date);
 }
 let sessions=new Set(),sessionCheck='not-supplied';
 let indexSessions,calendar,postCloseCalendar;
 if(benchmarks&&feeds.some(k=>(k==='yvix'||fredIndex(k)||wholeIndex(k)||['btc','sentiment'].includes(k))&&!reuse.includes(k))){
  try{
   const pair=validateMarketBenchmarkReport(benchmarks,{today:now});
   sessions=commonSessions(pair.get('SPX'),pair.get('NDX'),yahooEnd);
   indexSessions=commonSessions(pair.get('SPX'),pair.get('NDX'),end,DAILY.comp.through);
   calendar=commonSessions(pair.get('SPX'),pair.get('NDX'),end,'2026-12-21');
   // If either existing index file contains an unpaired date, do not infer
   // coverage from the intersection for these full-history collectors.
   const union=new Set([...pair.get('SPX'),...pair.get('NDX')].map(r=>r.date).filter(d=>d>'2026-12-21'&&d<=end));
   if([...union].every(d=>calendar.has(d)))postCloseCalendar=calendar;
   sessionCheck='phase1-dates';
  }catch{sessionCheck='invalid-or-stale';}
 }
 const sorted=[...yahooDates].sort(),cursor=sorted.at(-1);
 // A later checkpoint must not strand a missed earlier Yahoo observation. Cboe supplies
 // only the trading dates. Query one bounded range per hole, never use its level.
 const gaps=new Map();
 for(const date of [...new Set([...cboeDates,...sessions])].sort()){
  if(date>=cursor||yahooDates.has(date))continue;
  const anchor=sorted.findLast(d=>d<date);
  gaps.set(anchor,date);
 }
 const windows=new Map([...gaps].map(([a,d])=>[d,a]));
 // A weekend alone does not create a new Yahoo daily bar.
 let tail=yahooEnd;
 while([0,6].includes(new Date(tail).getUTCDay()))tail=new Date(Date.parse(tail)-86400000).toISOString().slice(0,10);
 if(tail>cursor)windows.set(tail,cursor);
 const plans=new Map();
 if(indexSessions?.size)for(const feed of feeds){
  if(!fredIndex(feed)||reuse.includes(feed))continue;
  const plan=indexWindows(feed,end,known,indexSessions);
  plans.set(feed,plan);
  if(!plan.windows.size)audit.push({feed,status:'covered-or-preclose',latest:plan.last,sessionCheck});
 }
 async function read(key,through,onResponse){
  const start=key==='yvix'?windows.get(through):plans.get(key)?.windows.get(through);
  const url=dailyUrl(key,through,start),res=await load(key,through,false,start);
  const at=Date.parse(res.retrievedAt);
  ensure(res.url===url&&Number.isFinite(at)&&new Date(at).toISOString()===res.retrievedAt,'source-mismatch');
  // The response coordinate is valid even if the source's format, date
  // boundary or observation definition fails below. No value or receipt yet.
  onResponse({sourceUrl:url,retrievedAt:res.retrievedAt});
  ensure(through<=closeDay(at),'source-mismatch');
  const {rows,pending}=await parseFeed(key,res.body,through,{allowPrefix:key==='yvix'});
  if(plans.has(key))ensure(rows[0].date===start,'index-anchor');
  if(key==='yvix')ensure(through<=closeDay(at,17)&&rows[0].date===start,'yahoo-window');
  return {rows,pending,meta:{...(start?{start}:{}),url,end:through,retrievedAt:res.retrievedAt,receipt:sha(res.body)}};
 }
 const history=new Map();
 for(const key of known){
  const m=/^p15obs_([a-z]+)_(\d{8})_/.exec(key);
  if(m)history.set(m[0],(history.get(m[0])||0)+1);
 }
 const jobs=[...new Set(feeds.filter(k=>!reuse.includes(k)))];
 if(jobs.includes('vix'))jobs.push('vixfred');
 // Year-specific exchange files must include missed trading days across New Year.
 const wholePlans=new Map();
 const requests=jobs.flatMap(k=>{
  if(coveredPostCloseFile(k,end,known,postCloseCalendar)){audit.push({feed:k,status:'covered-or-preclose',sessionCheck,reason:'known-common-session-keys-reused'});return [];}
  if(wholeIndex(k)&&calendar?.size){
   const plan=indexFiles(k,end,known,calendar);
   wholePlans.set(k,plan);
   for(const through of plan.covered)audit.push({feed:k,through,status:'covered-or-preclose',sessionCheck});
   return plan.requests.map(through=>[k,through]);
  }
  const ranges=k==='yvix'?windows:plans.get(k)?.windows;
  if(ranges)return [...ranges.keys()].map(d=>[k,d]);
  if(k!=='trader')return [[k,end]];
  const year=Number(end.slice(0,4));
  return Array.from({length:year-2025},(_,i)=>[k,2026+i===year?end:(2026+i)+'-12-31']);
 });
 if(jobs.includes('yvix')&&!windows.size)audit.push({feed:'yvix',status:'covered-or-preclose',latest:cursor});
 // Keep a failed catch-up window independent from the normal daily tail.
 for(let i=0;i<requests.length;i+=4){
  await Promise.all(requests.slice(i,i+4).map(async([feed,through])=>{
   let responseCoordinate=null;
   try{const r=await read(feed,through,coordinate=>{responseCoordinate=coordinate;});
    if(feed==='trader')ensure(r.rows.every(x=>x.date.slice(0,4)===through.slice(0,4)));
    entries.set(feed+'@'+through,{feed,...r});
   }catch(e){
    const plan=plans.get(feed);
    audit.push({feed,through,...(plan?{start:plan.windows.get(through),backfill:through<plan.last,sessionCheck}:{}),status:'retry',reason:e.code===22?'http-error':e.code===28?'timeout':/^[a-z-]+$/.test(e.message)?e.message:'read-or-format',...(responseCoordinate??{}),...httpIssueFields(e)});}
  }));
 }
 for(const k of feeds)if(reuse.includes(k))audit.push({feed:k,status:'phase1-reuse'});
 const fred=entries.get('vixfred@'+end);
 const match=new Map(fred?.rows.map(r=>[r.date,r.value]));
 const peerDates=new Map();
 for(const {feed,rows} of entries.values()){
  const id=feed==='vixfred'?'vix':DAILY[feed].id;
  if(!peerDates.has(id))peerDates.set(id,new Set());
  for(const r of rows)peerDates.get(id).add(r.date);
 }
 for(const {feed,rows,pending,meta} of entries.values()){
  const through=collectionBoundary(feed),latest=rows.at(-1).date;
  const report={feed,latest,pending,status:'checked',sourceUrl:meta.url,retrievedAt:meta.retrievedAt,candidates:0,conflicts:0,existing:0};
  audit.push(report);
  // Peer dates identify a gap for review, never a source of replacement values.
  const here=new Set(rows.map(r=>r.date)),id=feed==='vixfred'?'vix':DAILY[feed].id;
  const start=feed==='vixfred'?DAILY.vix.through:meta.start||through;
  if(feed==='yvix'){
   const cboe=new Map(entries.get('vix@'+end)?.rows.map(r=>[r.date,r.value]));
   report.peers=[['vix',cboe],['vixfred',match]].map(([source,values])=>{
    const common=rows.filter(r=>values.has(r.date));
    const peer=entries.get(source+'@'+end);
    return {source,common:common.length,different:common.filter(r=>values.get(r.date)!==r.value).map(r=>r.date),
     ...(peer?{sourceUrl:peer.meta.url,retrievedAt:peer.meta.retrievedAt,sourceThrough:peer.rows.at(-1)?.date}:{})};
   });
   if(report.peers.some(p=>p.different.length))report.status='peer-review';
  }
  if(feed==='yvix'){
   report.start=meta.start;report.end=meta.end;
   if(meta.end<cursor)report.backfill=true;
   if(pending)report.status='incomplete-retry';
  }
  const plan=plans.get(feed);
  if(plan)Object.assign(report,{start,end:meta.end,sessionCheck,backfill:meta.end<plan.last});
  const whole=wholePlans.get(feed);
  if(whole)Object.assign(report,{end:meta.end,sessionCheck});
  const expected=feed==='yvix'?new Set([...peerDates.get(id),...cboeDates,...sessions]):
   whole||plan?new Set([...peerDates.get(id),...(whole||plan).expected]):peerDates.get(id);
  const missing=[...expected].filter(d=>d>start&&d<=meta.end&&!here.has(d)&&
   (feed!=='trader'||d.slice(0,4)===meta.end.slice(0,4))).sort();
  if(missing.length)Object.assign(report,{peerGap:missing.length,firstMissing:missing[0],lastMissing:missing.at(-1),status:'peer-gap-retry'});
  if(feed==='vixfred')continue;
  // A missing tail does not invalidate completed rows. An internal gap with no durable
  // peer receipt needs the previous cursor for retry, so quarantine just that suffix.
  const holdFrom=feed==='yvix'?missing.find(d=>!cboeDates.has(d)):null;
  // Yahoo may return a valid anchor only, or an incomplete tail after
  // earlier observations. Neither proves an exchange holiday or a fresh close.
  if(feed==='yvix'&&latest<meta.end){
   report.sourceThrough=latest;
   report.requestedThrough=meta.end;
   report.tailPending=true;
   if(report.status==='checked')report.status='source-through-prior-date';
  }
  if(feed==='yvix'&&missing.length){
   report.commonEquityMissing=missing.filter(d=>sessions.has(d));
   report.otherCalendarReview=missing.filter(d=>!sessions.has(d));
  }
  if(plan&&latest<meta.end){
   report.sourceThrough=latest;report.requestedThrough=meta.end;report.tailPending=true;
   if(report.status==='checked')report.status='source-through-prior-date';
  }
  if(feed==='comp'||feed==='sox'){
   const giw=entries.get('giw'+feed+'@'+end);
   if(giw){
    report.crossCheck={...compareIndexCloses(feed,rows,giw.rows),sourceUrl:giw.meta.url,retrievedAt:giw.meta.retrievedAt};
    if((report.crossCheck.differences||!report.crossCheck.commonDays)&&!missing.length)report.status='peer-review';
   }
  }
  if(pending&&feed==='sentiment')report.status='preclose-retry';
  if(latest<through){report.status='stale-retry';continue;}
  // CoinBoss may publish placeholder zeroes before ETF reports arrive. Keep
  // all earlier observations, but never turn an unsettled tail into a receipt.
  const held=feed==='btc'?btcTrailingUnconfirmedDates(rows):[];
  if(held.length)Object.assign(report,{pendingDates:held,status:'unconfirmed-zero-retry',
   confirmedThrough:rows[rows.length-held.length-1]?.date??null});
  for(const row of rows){
   if(held.length&&row.date>=held[0])continue;
   if(row.date<through||holdFrom&&row.date>=holdFrom)continue;
   let state='observation';
   if(row.date===through){
    if(!Object.hasOwn(boundaryReceipts,feed)||boundaryReceipts[feed]===sha(JSON.stringify([feed,row.date,row.value])))continue;
    state='revision';report.conflicts++;
   }
   if(feed==='vix'){
    if(match.has(row.date)&&match.get(row.date)!==row.value){report.conflicts++;continue;}
    state=match.has(row.date)?'matched':'single';

   }
   const candidate=build(feed,row,meta,state,state==='matched'?fred.meta:null);
   if(row.date>through){
    // Check all dated feeds against the existing key set without fetching their values.
    // A new FRED confirmation of the same Cboe print is evidence, not a price correction.
    const count=history.get(candidate.document_key.slice(0,-24))||0;
    const other=feed==='vix'&&count?dailyKey({...candidate.payload,state:state==='single'?'matched':'single'}):null;
    const same=Number(known.has(candidate.document_key))+Number(!!other&&known.has(other));
    if(count>same){report.conflicts++;report.lastRevision=row.date}
    if(state==='single'&&other&&known.has(other)){report.existing++;continue}
   }
   if(known.has(candidate.document_key)){report.existing++;continue;}
   result.push(candidate);report.candidates++;
  }
 }
 for(const report of audit)if(report.feed==='yvix'&&report.status!=='phase1-reuse'){
  report.sessionCheck=sessionCheck;
  if(report.status==='retry'&&report.through<cursor)report.backfill=true;
 }
 await inspectSources(entries,audit,loadStatus);
 return {end,audit:audit.sort((a,b)=>a.feed.localeCompare(b.feed)),documents:result.sort((a,b)=>a.document_key.localeCompare(b.document_key))};
}

export async function collectWeekly({now=new Date(),load=download,seen=[],reuse=[]}={}){
 const end=now.toISOString().slice(0,10),known=checkpointKeys(seen);
 const documents=[],audit=[];
 for(const feed of Object.keys(WEEKLY)){
  if(reuse.includes(feed)){audit.push({feed,status:'phase1-reuse'});continue;}
  if(!weekDue(feed,known,end)){audit.push({feed,status:'not-due'});continue;}
  let responseCoordinate=null;
  try{
   const delta=known.has(baselineKey(feed));
   const response=await load(feed,end,delta);
   if(response.url===weeklyUrl(feed,end,delta)&&Number.isFinite(Date.parse(response.retrievedAt))&&new Date(response.retrievedAt).toISOString()===response.retrievedAt)
    responseCoordinate={sourceUrl:response.url,retrievedAt:response.retrievedAt};
   const {documents:batch,gaps,latest}=await parseWeekly(feed,response,end,delta);
   const pending=batch.filter(d=>!known.has(d.document_key));
   const conflicts=pending.filter(d=>[...known].some(k=>k.startsWith(d.document_key.slice(0,-24)))).length;
   documents.push(...pending);
   const current=new Set([...known,...batch.map(d=>d.document_key)]);
   audit.push({feed,latest,gaps,conflicts,status:gaps||weekDue(feed,current,end)?'stale-retry':'checked',
    sourceUrl:response.url,retrievedAt:response.retrievedAt,candidates:pending.length,observations:pending.reduce((n,d)=>n+d.payload.rows.length,0)});
  }catch(e){audit.push({feed,status:'retry',reason:'weekly-source-or-baseline',...(responseCoordinate??{}),...httpIssueFields(e)});}
 }
 return {audit,documents};
}
// Discover editions from the Board's list. Do not download unchanged reports on every run.
export async function collectFsr({now=new Date(),load=downloadPublic,seen=[],reuse=[]}={}){
 const known=checkpointKeys(seen),feed='fsr',audit=[],documents=[];
 if(reuse.includes(feed))return {documents,audit:[{feed,status:'phase1-reuse'}]};
 const end=now.toISOString().slice(0,10);
 async function get(url,max){
  const r=await load(url,max);
  ensure(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=max&&
   new Date(r.retrievedAt).toISOString()===r.retrievedAt&&r.retrievedAt.slice(0,10)>=end);
  return {text:new TextDecoder('utf-8',{fatal:true}).decode(r.body),receipt:sha(r.body),retrievedAt:r.retrievedAt};
 }
 let published,indexResponse;
 try{indexResponse=await get(INDEX,1000000);published=editions(indexResponse.text,end);}
 catch(e){return {documents,audit:[{feed,status:'retry',reason:'fsr-index',...(indexResponse?{sourceUrl:INDEX,retrievedAt:indexResponse.retrievedAt}:{}),...httpIssueFields(e)}]};}
 for(const edition of published){
  if(edition===BASE_EDITION||[...known].some(k=>k.startsWith('p15fsr_'+edition.replaceAll('-','')+'_')))continue;
  const [info,table]=reportUrls(edition);
  // Wait for both already-started requests. A failed request must not discard
  // its successful companion's retrieval coordinates or borrow its timestamp.
  const [overviewResult,reportResult]=await Promise.allSettled([get(info,1000000),get(table,12000000)]);
  if(overviewResult.status==='rejected'||reportResult.status==='rejected'){
   for(const [url,result,peerUrl,peer] of [[info,overviewResult,table,reportResult],[table,reportResult,info,overviewResult]]){
    if(result.status!=='rejected')continue;
    audit.push({feed,edition,status:'retry',reason:'fsr-edition',sourceUrl:url,...(peer.status==='fulfilled'?{peerSourceUrl:peerUrl,peerRetrievedAt:peer.value.retrievedAt}:{}),...httpIssueFields(result.reason)});
   }
   continue;
  }
  const overview=overviewResult.value,report=reportResult.value;
  try{
   const p={format:'P15_FSR_1',scope:'private-descriptive-only',published:null,
    ...parseEdition(edition,overview.text,report.text),receipt:report.receipt,overviewReceipt:overview.receipt,
    retrievedAt:report.retrievedAt};
   const digest=sha(reportIdentity(p)),key=reportKey(edition,digest);
   ensure(validReport(key,p,digest));
   documents.push({document_key:key,payload:p});
   audit.push({feed,edition,latest:p.close,months:p.months.length,status:'checked',sourceUrl:table,retrievedAt:report.retrievedAt,candidates:1});
  }catch(e){audit.push({feed,edition,status:'retry',reason:'fsr-edition',...(report?{sourceUrl:table,retrievedAt:report.retrievedAt,peerSourceUrl:info,peerRetrievedAt:overview.retrievedAt}:{}),...httpIssueFields(e)});}
 }
 if(!audit.length)audit.push({feed,status:'no-new-edition',latestEdition:published.at(-1),sourceUrl:INDEX,retrievedAt:indexResponse.retrievedAt,candidates:0});
 return {documents,audit};
}
export async function collectGpu({now=new Date(),load=downloadPublic,seen=[],reuse=[]}={}){
 const known=checkpointKeys(seen),feed='gpu',audit=[],documents=[];
 if(reuse.includes(feed))return {documents,audit:[{feed,status:'phase1-reuse'}]};
 const end=now.toISOString().slice(0,10);
 for(const month of dueMonths(end,known)){
  const url=gpuUrl(month);let sourceAt;
  try{
   const r=await load(url,500000);
   if(r.url===url&&Number.isFinite(Date.parse(r.retrievedAt))&&new Date(r.retrievedAt).toISOString()===r.retrievedAt)sourceAt=r.retrievedAt;
   ensure(r.url===url&&r.body.byteLength<=500000&&r.retrievedAt.slice(0,10)>=end);
   const p={format:'P15_GPU_1',scope:'private-descriptive-only',published:null,url,
    ...parseGpuMonth(month,new TextDecoder('utf-8',{fatal:true}).decode(r.body)),
    retrievedAt:r.retrievedAt,receipt:sha(r.body)};
   const digest=sha(gpuIdentity(p)),key=gpuKey(p,digest);
   ensure(validGpu(key,p,digest));
   if(!known.has(key))documents.push({document_key:key,payload:p});
   const partial=key.includes('_partial_');
   audit.push({feed,month,partial,sourceUrl:r.url,retrievedAt:r.retrievedAt,status:partial&&month<end.slice(0,7)?'stale-retry':'checked',candidates:known.has(key)?0:1});
  }catch(e){audit.push({feed,month,status:'retry',reason:'gpu-month',sourceUrl:url,...(sourceAt?{retrievedAt:sourceAt}:{}),...httpIssueFields(e)});}
 }
 return {documents,audit};
}
// One provider error never discards a valid release belonging to another series.
export async function collectPairs({now=new Date(),load=downloadPublic,seen=[],reuse=[]}={}){
 const end=closeDay(now),known=checkpointKeys(seen),audit=[],documents=[];
 async function get(url,max){
  const r=await load(url,max);
  ensure(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=max&&new Date(r.retrievedAt).toISOString()===r.retrievedAt);
  return {text:new TextDecoder('utf-8',{fatal:true}).decode(r.body),meta:{url,receipt:sha(r.body),retrievedAt:r.retrievedAt}};
 }
 for(const feed of ['bounds',...Object.keys(QUARTERS)]){
  if(reuse.includes(feed)){audit.push({feed,status:'phase1-reuse'});continue;}
  let quarterCoordinate=feed==='bounds'?{}:{sourceUrl:QUARTERS[feed].url};
  try{
   const base={format:'P15_PAIR_1',scope:'private-descriptive-only',feed,published:null};
   const pending=[],stats={feed,status:'checked',candidates:0};
   const stage=p=>{
    const digest=sha(pairIdentity(p)),document_key=pairKey(p,digest);
    ensure(validPair(document_key,p,digest));
    if(feed==='ndx'&&digest===NDX_DIGEST){stats.status='account-base-reuse';return;}
    if(!known.has(document_key))pending.push({document_key,payload:p});
   };
   if(feed==='bounds'){
    const windows=rateWindows(known,end);
    const dated=new Set(),conflicts=new Set();
    for(const key of known){
     const day=/^p15pair_bounds_(\d{8})_/.exec(key)?.[1];
     if(!day||day>end.replaceAll('-',''))continue;
     if(dated.has(day))conflicts.add(day);
     dated.add(day);
    }
    stats.conflicts=[...conflicts].sort().map(d=>d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6));
    stats.windows=[];stats.days=0;
    if(!windows.length)stats.status='account-base-reuse';
    for(const {start,end:through} of windows){
     const offset=pending.length,full=start===RATE_START;
     const [lowerUrl,upperUrl]=rateUrls(through,start);
     // Both sources are independently requested already. Await both so the
     // failure of either cannot discard the companion's exact response.
     const results=await Promise.allSettled([get(lowerUrl,160000),get(upperUrl,160000)]);
     if(results.some(r=>r.status==='rejected')){
      const urls=[lowerUrl,upperUrl],failures=[];
      for(let i=0;i<2;i++){
       const r=results[i],peer=results[1-i];
       if(r.status==='fulfilled')continue;
       failures.push({...httpIssueFields(r.reason),sourceUrl:urls[i],peerSourceUrl:urls[1-i],
        ...(peer.status==='fulfilled'?{peerRetrievedAt:peer.value.meta.retrievedAt}:{})});
      }
      stats.windows.push({start,end:through,status:'retry',failures});
      stats.status='retry';stats.reason='pair-source-or-definition';
      // A full archive cannot use an unverified baseline; no staged rows.
      if(full)break;
      continue;
     }
     const [l,u]=results.map(r=>r.value);
     const coordinate={sourceUrl:l.meta.url,retrievedAt:l.meta.retrievedAt,peerSourceUrl:u.meta.url,peerRetrievedAt:u.meta.retrievedAt};
     try{
      const {rows,pending:lag}=parseBounds(l.text,u.text,through,start);
      const common={...base,...l.meta,end:through,...(full?{}:{start}),upperUrl:u.meta.url,upperReceipt:u.meta.receipt,upperAt:u.meta.retrievedAt};
      if(full){
       const baseline=rows.filter(r=>r[0]<=RATE_BASE);
       ensure(sha(JSON.stringify(baseline))===RATE_DIGEST,'revised-baseline');
       stage({...common,rows:baseline});
      }
      for(const row of rows)if(row[0]>RATE_BASE)stage({...common,rows:[row]});
      if(rows.length)stats.latest=rows.at(-1)[0];
      stats.days+=rows.length;
      stats.windows.push({start,end:through,latest:rows.at(-1)?.[0]??null,status:lag?'stale-retry':'checked',...coordinate});
      if(lag&&stats.status==='checked')stats.status='stale-retry';
     }catch(e){
      pending.length=offset;
      const reason=e.message==='revised-baseline'?'revised-baseline':'pair-source-or-definition';
      stats.windows.push({start,end:through,status:'retry',reason,...coordinate});
      stats.status='retry';stats.reason=reason;
      if(full)break;
     }
    }
    if(stats.conflicts.length&&['account-base-reuse','checked'].includes(stats.status))stats.status='revision-review';
   }else{
    const r=await get(QUARTERS[feed].url,14000000);
    quarterCoordinate={sourceUrl:r.meta.url,retrievedAt:r.meta.retrievedAt};
    const series=parseQuarters(feed,r.text);
    ensure(series.membership<=end);
    stage({...base,...r.meta,...series});
    stats.membership=series.membership;stats.latest=series.rows.at(-1)[0];stats.sourceUrl=r.meta.url;stats.retrievedAt=r.meta.retrievedAt;stats.quarters=series.rows.length;
    stats.sampleDifference=series.coverage[0]!==series.coverage[2];
    stats.metricSampleDifference=series.coverage[3]!==series.coverage[4];
   }
   documents.push(...pending);stats.candidates=pending.length;audit.push(stats);
  }catch(e){audit.push({feed,status:'retry',reason:e.message==='revised-baseline'?e.message:'pair-source-or-definition',...quarterCoordinate,...httpIssueFields(e)});}
 }
 return {audit,documents};
}
export async function reviewHbm({now=new Date(),load=downloadPublic,reuse=[]}={}){
 const day=now.toISOString().slice(0,10);
 if(reuse.includes('hbm'))return {feed:'hbm',status:'phase1-reuse'};
 const url=hbmReport(day);let sourceAt;
 try{
  const r=await load(url,500000);
  if(r.url===url&&reviewRetrievalInRun(r.retrievedAt,now)&&r.retrievedAt.slice(0,10)===day)sourceAt=r.retrievedAt;
  ensure(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=500000&&
   reviewRetrievalInRun(r.retrievedAt,now)&&r.retrievedAt.slice(0,10)===day);
  return {...hbmFreshness(day,new TextDecoder('utf-8',{fatal:true}).decode(r.body)),retrievedAt:r.retrievedAt};
 }catch(e){return {feed:'hbm',day,status:'retry',reason:'daily-report-unavailable-or-changed',sourceUrl:url,...(sourceAt?{retrievedAt:sourceAt}:{}),...httpIssueFields(e)};}
}
const guardedOwner=`select o.user_id from public.investlab_phase2_pilot_owner o
 where (select count(*) from public.investlab_phase2_pilot_owner)=1
 and (select count(*) from public.investlab_phase2_documents d where d.user_id=o.user_id
 and d.module='research_reference' and d.document_key ~ '^phase15_history_b197_[0-9]+$')=30`;
export function yahooReceipt({document_key:key,payload:p}){
 ensure(validRecord(key,p)&&p.feed==='yvix'&&p.state==='observation'&&dailyKey(p)===key);
 const receipt={id:'vix',key,last:p.asOf,start:p.start,end:p.end,url:p.url,collectedAt:p.retrievedAt,receipt:p.receipt};
 ensure(validYahooReceipt(receipt));
 return receipt;
}
// Keep corrections in the private archive for comparison, never publish
// them as newly established closes. Check all chunks before splitting SQL.
export function pendingYahoo(documents,seen){
 const keys=checkpointKeys(seen),byDay=new Map(),receipts=[],review=[];
 const dayOf=key=>key.slice(0,-24);
 function add(key){
  if(!key.startsWith('p15obs_yvix_'))return;
  const day=dayOf(key);
  if(!byDay.has(day))byDay.set(day,new Set());
  byDay.get(day).add(key);
 }
 for(const key of keys)add(key);
 for(const {document_key:key} of documents)add(key);
 for(const d of documents){
  if(d.payload.feed!=='yvix')continue;
  const {document_key:key,payload:p}=d;
  ensure(validRecord(key,p)&&dailyKey(p)===key);
  if(keys.has(key))continue;
  keys.add(key);
  if(p.state==='revision'||byDay.get(dayOf(key)).size!==1){review.push(p.asOf);continue;}
  receipts.push(yahooReceipt(d));
 }
 return {receipts,review:[...new Set(review)].sort()};
}
export function privateSql(docs){
 ensure(docs.length>0&&docs.length<=50&&new Set(docs.map(d=>d.document_key)).size===docs.length);
 for(const {document_key:key,payload:p} of docs){
  if(p.format==='P15_ANNUAL_PREVIEW_1')ensure(validPreview(key,p,sha(p.url),sha(previewIdentity(p))));
  else if(p.format==='P15_INVENTORY_QUANTITY_1')ensure(validQuantity(key,p,sha(quantityIdentity(p))));
  else if(p.format==='P15_CONTRACT_RANGE_1')ensure(validContract(key,p,sha(contractIdentity(p))));
  else if(p.format==='P15_INVENTORY_RESEARCH_1')ensure(validResearch(key,p,sha(researchIdentity(p))));
  else if(p.format==='P15_INVENTORY_1')ensure(validInventory(key,p,sha(inventoryIdentity(p))));
  else if(p.format==='P15_RELEASE_1')ensure(validLta(key,p));
  else if(p.format==='P15_PAIR_1')ensure(validPair(key,p,sha(pairIdentity(p))));
  else if(p.format==='P15_GPU_1')ensure(validGpu(key,p,sha(gpuIdentity(p))));
  else if(p.format==='P15_FSR_1')ensure(validReport(key,p,sha(reportIdentity(p))));
  else if(p.format==='P15_WEEK_1')ensure(validWeekRecord(key,p,sha(weeklyIdentity(p.symbol,p.rows))));
  else{
   ensure(validRecord(key,p)&&key.endsWith('_'+sha(identityOf(p)).slice(0,24)));
   if(p.state==='revision')ensure(sha(JSON.stringify([p.feed,p.asOf,p.value]))!==boundaryReceipts[p.feed]);
  }
 }
 const batch=Buffer.from(JSON.stringify(docs)).toString('base64');
 const tag=batchId(docs);
 const daily="i.payload->>'feed' in ("+accountFeeds.map(feed=>"'"+feed+"'").join(',')+")";
 const disputed=`(i.payload->>'state'='revision' or exists (
   select 1 from public.investlab_phase2_documents other
    where other.user_id=o.user_id and other.module='research_reference'
     and other.document_key<>i.document_key
     and left(other.document_key,length(i.document_key)-24)=left(i.document_key,length(i.document_key)-24)
  ))`;
 const common=`with owner_row as (${guardedOwner}), input as (
 select document_key,payload from jsonb_to_recordset(convert_from(decode('${batch}','base64'),'UTF8')::jsonb)
 as r(document_key text,payload jsonb))`;
 return {
 append:common+`, added as (
 insert into public.investlab_phase2_documents(user_id,module,document_key,revision,payload,updated_at)
 select o.user_id,'research_reference',i.document_key,1,i.payload,now() from owner_row o cross join input i
 on conflict do nothing returning 1)
 select '${tag}' as batch_id,(select count(*) from owner_row) as owners,(select count(*) from added) as added;`,
 // An existing value with a different receipt is not evidence of this
 // retrieval. Count the input even when the protected owner is unavailable.
 verify:common+` select '${tag}' as batch_id,(select count(*) from owner_row) as owners,
 (select count(*) from input) as expected,
 count(*) filter(where d.revision=1 and d.payload=i.payload) as verified,
 coalesce(array_agg(distinct i.payload->>'asOf') filter(where i.payload->>'feed'='yvix'
  and ${disputed}),array[]::text[]) as yahoo_review_days,
 coalesce(array_agg(distinct concat(i.payload->>'feed','@',i.payload->>'asOf')) filter(
  where ${daily} and ${disputed}),array[]::text[]) as daily_review,
 coalesce(jsonb_agg(jsonb_build_array(d.payload->>'feed',d.payload->>'asOf',d.payload->>'url',
  d.payload->>'retrievedAt',d.payload->>'receipt')) filter(where ${daily}
  and d.revision=1 and d.payload=i.payload and d.payload->>'state'='observation'),'[]'::jsonb) as daily_proof,
 coalesce(jsonb_agg(jsonb_build_object('key',i.document_key,
  'status',case when d.document_key is null then 'absent' when d.revision=1 and d.payload=i.payload then 'exact' else 'conflict' end,
  'coordinateConflict',case when i.payload->>'format'='P15_DAILY_2' then ${disputed} else false end)
  order by i.document_key),'[]'::jsonb) as recovery_items
 from input i cross join owner_row o left join public.investlab_phase2_documents d on d.user_id=o.user_id
 and d.module='research_reference' and d.document_key=i.document_key;`
 };
}
// Keep the old key-only read query for diagnostics. Scheduled collection uses the
// one-row envelope to distinguish a genuinely empty account from a failed owner guard.
export function seenQuery(envelope=false){
 const root=`with owner_row as (${guardedOwner}), candidate_rows as (
   select d.document_key,d.revision,d.payload->>'format' as format
   from public.investlab_phase2_documents d join owner_row o on d.user_id=o.user_id
   where d.module='research_reference' and (d.document_key ~ '^p15release[0-9]{8}_vlsiLta_' 
   or d.document_key ~ '^p15release[0-9]{8}_tf(SSD|DRAM)'
   or d.document_key ~ '^p15release[0-9]{8}_fsCY'
   or d.document_key like 'p15inventory_%'
   or d.document_key like 'p15obs%' or d.document_key like 'p15pair%'
   or d.document_key like 'p15gpu%' or d.document_key like 'p15fsr%'
   or d.document_key like 'p15week%')
  ), valid_rows as (
   select document_key from candidate_rows where revision=1 and ((document_key ~ '^p15release[0-9]{8}_vlsiLta_[a-f0-9]{24}$' and format='P15_RELEASE_1')
    or (document_key ~ '^p15release[0-9]{8}_tf(SSD|DRAM)20[0-9]{2}Q[1-4]_[a-f0-9]{24}$' and format='P15_CONTRACT_RANGE_1')
    or (document_key ~ '^p15release[0-9]{8}_fsCY20[0-9]{2}_[a-f0-9]{12}_[a-f0-9]{24}$' and format='P15_ANNUAL_PREVIEW_1')
    or (document_key ~ '^p15inventory_qty_(ssd|dram)_20[0-9]{2}Q[1-4]_[re](_tf([0-9]|1[01]))?_[a-f0-9]{24}$' and format='P15_INVENTORY_QUANTITY_1')
    or (document_key ~ '^p15inventory_research_[0-9]{8}_[a-f0-9]{24}$' and format='P15_INVENTORY_RESEARCH_1')
    or (document_key ~ '^p15inventory_[0-9]{6}_[a-f0-9]{24}$' and format='P15_INVENTORY_1')
    or (document_key like 'p15obs%' and format='P15_DAILY_2')
    or (document_key like 'p15pair%' and format='P15_PAIR_1')
    or (document_key like 'p15gpu%' and format='P15_GPU_1')
    or (document_key like 'p15fsr%' and format='P15_FSR_1')
    or (document_key like 'p15week%' and format='P15_WEEK_1'))
  )`;
 if(!envelope)return root+' select document_key from valid_rows order by document_key;';
 return root+` select jsonb_build_object(
  'schemaVersion',1,'ownerCount',(select count(*) from owner_row),
  'candidateCount',(select count(*) from candidate_rows),'keyCount',count(*),
  'keys',coalesce(jsonb_agg(document_key order by document_key),'[]'::jsonb)
 ) as checkpoint from valid_rows;`;
}
export function seenEnvelope(payload){
 ensure(payload&&payload.schemaVersion===1&&payload.ownerCount===1&&
  Number.isSafeInteger(payload.keyCount)&&payload.keyCount>=0&&
  payload.candidateCount===payload.keyCount&&Array.isArray(payload.keys)&&
  payload.keys.every(k=>typeof k==='string')&&payload.keys.length===payload.keyCount,'invalid-seen-envelope');
 const keys=checkpointKeys(payload.keys);
 ensure(keys.size===payload.keyCount,'invalid-seen-envelope');
 return [...keys];
}
export function parseReuse(raw){
 const reuse=(raw||'').split(',').filter(Boolean);
 ensure(reuse.every(k=>['memory-spot','finra','crypto-fng','annual','fsr','gpu','bounds','ndx','spx','hbm','contracts','inventory','inventory-research','cdx_ig','cdx_hy'].includes(k)||Object.hasOwn(DAILY,k)||Object.hasOwn(WEEKLY,k)),'unknown-reuse');
 return reuse;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv[2]==='--prepare-status'){console.log(JSON.stringify(await inspectCollectorInputs(process.env,{checkSeen:seenEnvelope,checkReuse:parseReuse,decodeBatch:sql=>decodeOriginalPrivateBatch(sql,privateSql)}),null,2));process.exit(0);}
 if(process.argv[2]==='--review-state-status'){console.log(JSON.stringify(await inspectReviewStateStore(process.env.PHASE15_REVIEW_STATE_DIR)));process.exit(0);}
 if(process.argv[2]==='--audit-plan'){const input=JSON.parse(readFileSync(0,'utf8'));console.log(JSON.stringify(projectIntakeAudit(input.audit,{completedAt:input.completedAt}),null,2));process.exit(0);}
 if(process.argv[2]==='--route-plan'){console.log(JSON.stringify({format:'P15_INTAKE_ROUTE_PLAN_1',executed:false,stored:false,items:intakeRoutePlan()},null,2));process.exit(0);}
 if(['--seen-query','--seen-envelope-query'].includes(process.argv[2])){
  console.log(seenQuery(process.argv[2]==='--seen-envelope-query'));
  process.exit(0);
 }
 const reuse=parseReuse(process.env.PHASE15_REUSED);
 ensure(!!process.env.PHASE15_SEEN,'seen-checkpoint-required');
 const seen=seenEnvelope(await readCollectorJson(process.env.PHASE15_SEEN,LARGE_COLLECTOR_INPUT));
 const now=new Date();
 const reviewStore=await beginReviewStateStore(process.env.PHASE15_REVIEW_STATE_DIR,{fallbackDir:process.env.PHASE15_REVIEW_PENDING_DIR,now});
 try{
 const previousRunDir=reviewStore.previousRunDir;
 const priorBatches=await inspectPreviousPrivateBatches(previousRunDir,{decode:sql=>decodeOriginalPrivateBatch(sql,privateSql),seen:new Set(seen)});
 const manifest=process.env.PHASE15_SOURCE_GATE===undefined?undefined:
  await readCollectorJson(process.env.PHASE15_SOURCE_GATE);
 sourceGate=scheduledSourceGate(manifest,{now,mode:scheduledIntakeMode(process.env)});
 // Apply source routing even for a local handoff. Do not treat reuse as a new fetch.
 const explicitShared=!!process.env.PHASE15_SHARED_RESPONSES;
 const {input:retryInput,...retryInputStatus}=await reviewStore.readRetry({explicit:explicitShared});
 const laneRetry=await reviewStore.openLaneRetry({explicit:explicitShared}),laneRetryResults=[];
 const internalRetryPlan=explicitShared?null:mergeInternalRetryPlan(retryInput,laneRetry.input);
 const sharedInput=explicitShared?await readCollectorJson(process.env.PHASE15_SHARED_RESPONSES,LARGE_COLLECTOR_INPUT):internalRetryPlan.input;
 const shared=sharedResponseLoader(sharedInput,downloadRaw,now,{internalRetry:!explicitShared});
 const terminalRetry=await reviewStore.openTerminalRetry({explicit:explicitShared});
 loadGuarded=guardedLoader(sourceGate,shared.load,{reuseTerminalHttpFailures:true,priorTerminal:terminalRetry.records,
  hasPositive:shared.hasUsable,onTerminal:terminalRetry.save});
 // Reuse a local phase-one publication if available. Never fetch the file here.
 let benchmarks=null;
 if(needsBenchmarkInput(reuse)){
  const path=process.env.PHASE15_BENCHMARKS||new URL('../data/market-index-benchmarks.json',import.meta.url);
  try{benchmarks=await readCollectorJson(path);}
  catch(error){if(error.code!=='ENOENT'||process.env.PHASE15_BENCHMARKS)benchmarks={};}
 }
 let stage;
 const dir=await reviewStore.makeRunDir(async path=>{stage=await beginIntakeStage(path,{sqlFor:privateSql});});
 const {end,audit,documents}=await collect({now,reuse,seen,benchmarks});
 await stage.record('daily',documents);
 // Persist the fully parsed closes before unrelated weekly/report lanes run.
 const retryCheckpoint=await reviewStore.saveRetry(audit,loadGuarded.peek,{explicit:explicitShared});
 async function runLane(lane,collectLane){
  const finish=loadGuarded.beginCapture();let result,urls;
  try{result=await collectLane();}finally{urls=finish();}
  await stage.record(lane,result.documents);
  laneRetryResults.push({lane,...await laneRetry.save(lane,result.audit,urls,loadGuarded.peek)});
  documents.push(...result.documents);audit.push(...result.audit);
 }
 await runLane('weekly',()=>collectWeekly({now,reuse,seen}));
 await runLane('fsr',()=>collectFsr({now,reuse,seen}));
 await runLane('gpu',()=>collectGpu({now,reuse,seen}));
 await runLane('pairs',()=>collectPairs({now,reuse,seen}));
 await runLane('annual',()=>collectAnnual({now,reuse,seen}));
 await runLane('chips',()=>collectChips({now,reuse,seen,load:downloadPublic}));
 await runLane('inventory',()=>collectInventory({now,reuse,seen,load:downloadPublic}));
 await runLane('research',()=>collectResearch({reuse,seen,load:downloadPublic}));
 // Review-only routes have no SQL candidate stage. Cache a fully parsed
 // response now so interruption before replay/output does not force a fetch.
 async function runReviewLane(lane,review,rows){
  const finish=loadGuarded.beginCapture();let result,urls;
  try{result=await review();}finally{urls=finish();}
  const checks=rows(result);
  laneRetryResults.push({lane,...await laneRetry.save(lane,checks,urls,loadGuarded.peek)});
  audit.push(...checks);return result;
 }
 const reviewLanes=await beginReviewLaneStaging(dir,reviewStore);
 async function retainReview(feed,pending){const entry=await reviewLanes.record(feed,pending);if(entry)audit.push(entry);}
 const {credit,handoff}=await runReviewLane('credit',async()=>{
  const credit=await collectCredit({now,reuse,load:downloadPublic});
  return {credit,handoff:creditHandoffs(credit.facts)};
 },r=>[...r.credit.audit,...r.handoff.audit]);
 // Retain the curated typed plan before unrelated lanes can fail; no SQL write.
 if(handoff.plans.length)await writePrivatePendingCandidate(dir,'cdx',handoff.plans);
 await retainReview('cdx-note',credit.notePending);
 await runReviewLane('hbm',()=>reviewHbm({now,reuse}),r=>[r]);
 const finra=await runReviewLane('finra',()=>reviewFinra({now,reuse,load:downloadPublic}),r=>[r.audit]);
 await retainReview('finra',finra.pending);
 const memorySpot=await runReviewLane('memory-spot',()=>reviewMemorySpot({now,reuse,load:downloadPublic}),r=>r.audit);
 await retainReview('memory-spot',memorySpot.pending);
 const fngSource=await dailyFngHandoff({now,reuse,cached:shared.cached,authorize:sourceGate.authorize});audit.push(fngSource.audit);
 await retainReview('fng-source',fngSource.pending);
 const reviewCheckpoint=await reviewLanes.finish();
 const priorRecovery=await preparePriorCandidateRecovery(reviewStore.previousRecoveryDirs,dir,documents,{seen:new Set(seen),decode:sql=>decodeOriginalPrivateBatch(sql,privateSql),sqlFor:privateSql,readbackPath:process.env.PHASE15_PRIOR_READBACKS,now});
 const {documents:newDocuments,privateBatches,intakeStage}=await completeIntakeCandidateStage(dir,stage,priorRecovery,{sqlFor:privateSql});
 const retryOutput=await writeRetryResponses(dir,audit,loadGuarded.peek,{explicit:explicitShared}).catch(()=>({status:'not-retained',count:0}));
 const plan=dailyPlan(newDocuments,seen);
 if(plan.review.length)audit.push({feed:'account-day',status:'revision-review',coordinates:plan.review});
 if(plan.batches.length)await writePrivatePendingCandidate(dir,'daily',plan);
 const {receipts:yahoo,review}=pendingYahoo(newDocuments,seen);
 if(review.length)audit.push({feed:'yvix',status:'revision-review',dates:review});
 if(yahoo.length)await writePrivatePendingCandidate(dir,'yvix',yahoo);
 const completedAt=new Date().toISOString();
 const trackerAudit=projectIntakeAudit(audit,{completedAt});
 const publicHistory=await readScheduledPublicReviewInputs(process.env.PHASE15_PUBLIC_RESEARCH_HISTORY,process.env.PHASE15_PUBLIC_RESEARCH_NOTES,{knownAt:completedAt,previousRunDir,checkpoint:reviewStore.publicHistory});
 const intakeHistory=await reviewStore.recordIntakeAudit(trackerAudit,{knownAt:completedAt,persist:false});
 const reviewArtifacts=await writeRunReviewArtifacts(dir,{audit,completedAt,publicHistory:publicHistory.history,intakeRunHistory:intakeHistory.history});
 // A persistent diagnostic index must not point to a missing detailed audit.
 const intakeCheckpoint=reviewArtifacts.files.some(f=>f.name==='tracker-intake-audit.json')?
  await reviewStore.recordIntakeAudit(trackerAudit,{knownAt:completedAt}):{status:'audit-artifact-not-retained'};
 const publicCheckpoint=await reviewStore.savePublicHistory(publicHistory.history,{knownAt:completedAt});
 const runPointer=await reviewStore.publishRun(dir,{completedAt,priorStatus:priorRecovery.summary.status,requireReviewCompletion:true,publicHistoryRequired:!!publicHistory.history,publicHistoryExpected:publicHistory.history??undefined});
 console.log(JSON.stringify({end,completedAt,audit,trackerAudit,reviewArtifacts,intakeHistory:{recovery:reviewStore.intakeAuditRecovery,status:intakeCheckpoint.status,preparation:intakeHistory.status,runs:intakeHistory.history?.runs.length??0},publicCheckpoint,publicHistory:{recovery:reviewStore.publicHistoryRecovery??{status:'not-configured'},status:publicHistory.historyStatus,notesStatus:publicHistory.notesStatus,mergeStatus:publicHistory.mergeStatus,baselineStatus:publicHistory.baselineStatus},reviewCheckpoint:{initial:reviewStore.status,handoff:reviewStore.reviewHandoff??{status:'not-configured'},...reviewCheckpoint},shared:shared.report(),retryResponses:{input:retryInputStatus,checkpoint:retryCheckpoint,output:retryOutput,...(internalRetryPlan?{mergedConflictCount:internalRetryPlan.conflictCount}:{})},priorBatches,priorRecovery:priorRecovery.summary,intakeStage,laneRetry:{input:laneRetry.status,inputCount:laneRetry.count,...(laneRetry.conflictCount?{inputConflictCount:laneRetry.conflictCount}:{}),lanes:laneRetryResults},terminalRetry:{input:terminalRetry.status,inputCount:terminalRetry.count,output:terminalRetry.summary()},runPointer:{input:reviewStore.previousRunStatus,priorJournalStatus:reviewStore.journalStatus,priorPendingRunCount:reviewStore.pendingRunCount,...runPointer},sourceGate:{runDay:sourceGate.runDay,requests:sourceGate.report(),httpIssues:loadGuarded.issues()},checkpoint:{ownerCount:1,keyCount:seen.length},candidates:newDocuments.length,parsedCandidates:documents.length,privateBatchCount:privateBatches.batches.length,creditPending:handoff.plans.length,dailyBatches:plan.batches.map(b=>b.index),dir,stored:false}));
 }finally{await reviewStore.release();}
}

// Discovery only. The 2026-12-18 article is already linked. Do not request it again.
export async function collectAnnual({now=new Date(),load=downloadPublic,seen=[],reuse=[]}={}){
 const feed='annual',audit=[],documents=[],known=[...checkpointKeys(seen)];
 const done=(status,extra={})=>({audit:[{feed,status,...extra}],documents});
 if(reuse.includes(feed))return done('phase1-reuse');
 // Check Saturday KST after the Friday publication cycle. In December also check daily.
 const kst=new Date(+now+9*3600000);
 if(kst.getUTCMonth()!==11&&kst.getUTCDay()!==6)return done('not-due');
 async function get(url){
  const r=await load(url,1500000);
  ensure(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=1500000&&new Date(r.retrievedAt).toISOString()===r.retrievedAt);
  return {html:new TextDecoder('utf-8',{fatal:true}).decode(r.body),receipt:sha(r.body),retrievedAt:r.retrievedAt};
 }
 let urls,indexAt;
 try{
  const {html,retrievedAt}=await get(earningsIndex);indexAt=retrievedAt;
  ensure(html.includes('insight.factset.com')&&html.includes('Earnings'));
  urls=previewLinks(html);
 }catch(e){return done('index-retry',{sourceUrl:earningsIndex,...(indexAt?{retrievedAt:indexAt}:{}),...httpIssueFields(e)})}
 if(!urls.length)return done('no-new-preview-link',{sourceUrl:earningsIndex,retrievedAt:indexAt});
 // The index and linked forecasts are distinct responses. A checked index
 // does not establish any forecast observation or publication date.
 audit.push({feed,status:'index-checked',sourceUrl:earningsIndex,retrievedAt:indexAt});
 const staged=new Map();
 for(const url of urls){
  const urlHash=sha(url);
  if(known.some(k=>k.startsWith('p15release')&&k.includes('_fsCY')&&k.includes('_'+urlHash.slice(0,12)+'_'))){
   audit.push({feed,status:'existing',sourceUrl:url});continue;
  }
  let sourceAt;
  try{
   const {html,receipt,retrievedAt}=await get(url);sourceAt=retrievedAt;
   const payload={...parsePreview(url,html),receipt,retrievedAt};
   const hash=sha(previewIdentity(payload)),document_key=previewKey(payload,urlHash,hash);
   ensure(validPreview(document_key,payload,urlHash,hash));
   const prefix=document_key.slice(0,-37);
   if(known.some(k=>k.startsWith(prefix))||staged.has(prefix)){
    staged.set(prefix,null);audit.push({feed,status:'revision-review',sourceUrl:url,retrievedAt,published:payload.published});continue;
   }
   staged.set(prefix,{document_key,payload});
  }catch(e){audit.push({feed,status:'source-review',sourceUrl:url,...(sourceAt?{retrievedAt:sourceAt}:{}),...httpIssueFields(e)})}
 }
 for(const doc of staged.values())if(doc){
  documents.push(doc);
  audit.push({feed,status:'candidate',sourceUrl:doc.payload.url,retrievedAt:doc.payload.retrievedAt,published:doc.payload.published,target:doc.payload.target,candidates:1});
 }
 return {documents,audit};
}
