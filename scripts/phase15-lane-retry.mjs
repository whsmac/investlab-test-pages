import {creditBoundary} from './phase15-credit-boundary.mjs';
import {IRATES_CDX_METHOD,IRATES_CDX_SOURCE} from '../src/market/phase15-irates-cdx-policy.mjs';
// Short-lived private raw-response handoff for fully checked non-daily lanes.
// Never a market observation, account key, proof or new access authorization.
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
import {trackerRoute} from './phase15-tracker-routes.mjs';
import {FINRA_URL} from '../src/market/phase15-finra-reference.mjs';
import {hbmReport} from '../src/market/phase15-hbm-freshness.mjs';
import {MEMORY_SPOT} from '../src/market/phase15-memory-spot-reference.mjs';
import {closeDay} from '../src/market/phase15-account-daily.mjs';
const FILE='lane-retry-responses.json',FORMAT='P15_LANE_RETRY_1',LIMIT=8*1024*1024,TTL=15*60*1000;
const DOCUMENT_LANES=new Set(['weekly','fsr','gpu','pairs','annual','chips','inventory','research']);
const REVIEW_LANES=new Map([
 ['finra',new Set(['phase1-reuse','no-new-month','candidate-review'])],
 ['memory-spot',new Set(['phase1-reuse','no-new-session','candidate-review'])],
 ['hbm',new Set(['phase1-reuse','no-new-quote'])],
 ['credit',new Set(['phase1-reuse','existing','no-new-final','curated-review','no-eligible-prints','saved-public-note-reuse','typed-candidate-reuse'])]
]);
const LANES=new Set([...DOCUMENT_LANES,...REVIEW_LANES.keys()]);
const CLEAN=new Set(['checked','phase1-reuse','not-due','account-base-reuse','no-new-edition','existing','candidate','archive-reuse','index-checked','estimate','reported-range']);
const digest=b=>createHash('sha256').update(b).digest('hex');
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(x+32400000).toISOString().slice(0,10);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const check=x=>{if(!x)throw Error('invalid-lane-retry');};
export function internalRetryCurrent(x,now,url){
 if(!utc(x)||!Number.isFinite(+now))return false;
 const at=Date.parse(x);
 return at<=+now&&+now-at<=TTL&&kst(at)===kst(+now)&&x.slice(0,10)===now.toISOString().slice(0,10)&&
  closeDay(at)===closeDay(now)&&closeDay(at,17)===closeDay(now,17)&&
  (![IRATES_CDX_METHOD,IRATES_CDX_SOURCE].includes(url)||creditBoundary(new Date(at))===creditBoundary(now));
}
function registered(url){
 try{return typeof url==='string'&&new URL(url).href===url&&!!trackerRoute(new URL(url));}catch{return false;}
}
function laneUrl(lane,url,retrievedAt){
 if(lane==='credit')return [IRATES_CDX_METHOD,IRATES_CDX_SOURCE].includes(url);
 if(lane==='finra')return url===FINRA_URL;
 if(lane==='memory-spot')return url===MEMORY_SPOT.url;
 if(lane==='hbm')return url===hbmReport(retrievedAt.slice(0,10));
 return true;
}
function cleanAudit(lane,audit,urls){
 const clear=r=>r===undefined||r===null||r===0||Array.isArray(r)&&!r.length;
 function row(x){
  return x&&typeof x==='object'&&!Array.isArray(x)&&(REVIEW_LANES.get(lane)??CLEAN).has(x.status)&&clear(x.conflicts)&&clear(x.gaps)&&clear(x.excluded)&&!x.partial&&
    !x.pending&&!x.peerGap&&!x.tailPending&&!x.httpStatus&&!x.reason&&clear(x.revisions)&&!x.gap&&!x.metadataRetry&&!x.snapshotReview&&
    ['windows','editions'].every(k=>x[k]===undefined||Array.isArray(x[k])&&x[k].every(row));
 }
 if(!Array.isArray(audit)||!audit.length||!audit.every(row))return false;
 if(lane==='credit'){
  const feeds=['cdx_ig','cdx_hy'];
  if(!audit.every(x=>feeds.includes(x.feed)?['phase1-reuse','existing','no-new-final','curated-review','no-eligible-prints'].includes(x.status):x.feed==='cdx-note')||!feeds.every(f=>audit.filter(x=>x.feed===f).length===1))return false;
  const typed=audit.some(x=>feeds.includes(x.feed)&&['curated-review','no-eligible-prints'].includes(x.status));
  const note=audit.filter(x=>x.feed==='cdx-note');
  // Typed data and a successfully matched/reused public note are independent.
  // If the note fails parsing, differs or is uncovered, keep the route retryable.
  if(typed)return note.length===1&&note.every(x=>['saved-public-note-reuse','typed-candidate-reuse'].includes(x.status))&&urls.includes(IRATES_CDX_METHOD)&&urls.includes(IRATES_CDX_SOURCE);
  return note.length===0&&audit.some(x=>x.status==='no-new-final')&&urls.length===1&&urls[0]===IRATES_CDX_METHOD;
 }
 if(REVIEW_LANES.has(lane)){
  if(!audit.every(x=>x.feed===lane))return false;
  // The shared memory board must have every group checked, not just a
  // successfully parsed subset. A skipped feed has no reusable response.
  if(lane==='memory-spot'){
   if(audit.length!==MEMORY_SPOT.groups.length)return false;
   if(!MEMORY_SPOT.groups.every(g=>audit.filter(x=>x.id===g.id&&x.board===g.board).length===1))return false;
  }else if(audit.length!==1)return false;
 }
 return true;
}
function bundle(rows){
 return rows.length?{schemaVersion:1,windowStart:rows.map(r=>r.retrievedAt).sort()[0],responses:rows}:undefined;
}
function flatten(lanes,excluded=[]){
 const by=new Map(),conflict=new Set(excluded);
 for(const lane of lanes)for(const r of lane.rows){
  const old=by.get(r.url);
  if(old&&old.sha256!==r.sha256)conflict.add(r.url);
  if(!old||r.retrievedAt<old.retrievedAt)by.set(r.url,r);
 }
 return {rows:[...by.values()].filter(r=>!conflict.has(r.url)),conflict};
}
// Internal caches only. Explicit operator/phase-one input never mixes with
// this helper. Conflicting local bytes are omitted for a fresh guarded fetch.
export function mergeInternalRetryPlan(...inputs){
 const available=inputs.filter(Boolean);
 // Do not resurrect a URL already excluded by one cache when another cache
 // happens to retain one of the competing bodies. Exclusions are internal
 // only; the merged response envelope contains no conflict URLs or bodies.
 const excluded=available.flatMap(x=>x.conflictUrls??[]);
 const {rows,conflict}=flatten(available.map(x=>({rows:x.responses})),excluded);
 // Only counts enter the runner summary; never serialize excluded URLs or
 // competing bodies into the merged handoff.
 return {input:bundle(rows),conflictCount:conflict.size};
}
export function mergeInternalRetryInputs(...inputs){return mergeInternalRetryPlan(...inputs).input;}
async function readState(dir,now){
 if(!dir)return {status:'not-configured',lanes:[],count:0};
 try{
  await assertPrivateRunDir(dir);
  const r=await readCollectorJson(join(dir,FILE),LIMIT,{privateFile:true});
  check(exact(r,['format','lanes','stored','formalOutcome'])&&r.format===FORMAT&&r.stored===false&&r.formalOutcome===null&&Array.isArray(r.lanes)&&r.lanes.length<=LANES.size);
  const names=new Set(),lanes=[];
  for(const lane of r.lanes){
   check(exact(lane,['lane','completedAt','rows'])&&LANES.has(lane.lane)&&!names.has(lane.lane)&&utc(lane.completedAt)&&Date.parse(lane.completedAt)<=+now&&Array.isArray(lane.rows)&&lane.rows.length>0);
   names.add(lane.lane);const urls=new Set();let usable=internalRetryCurrent(lane.completedAt,now);
   for(const x of lane.rows){
    check(exact(x,['url','retrievedAt','via','status','free','bodyBase64','sha256'])&&registered(x.url)&&!urls.has(x.url)&&utc(x.retrievedAt)&&x.retrievedAt<=lane.completedAt&&
     x.via==='tracker'&&x.status===200&&x.free===true&&typeof x.bodyBase64==='string'&&laneUrl(lane.lane,x.url,x.retrievedAt));
    urls.add(x.url);
    const body=Buffer.from(x.bodyBase64,'base64');check(body.length>0&&body.toString('base64')===x.bodyBase64&&digest(body)===x.sha256);
    if(!internalRetryCurrent(x.retrievedAt,now,x.url))usable=false;
   }
   if(lane.lane==='credit')check(urls.has(IRATES_CDX_METHOD)&&urls.size<=2);
   if(usable)lanes.push(lane);
  }
  const {rows,conflict}=flatten(lanes);
  // Keep exclusions even if every cached response was conflicting. They
  // must survive until the daily and non-daily inputs are merged.
  const input=conflict.size?{...(bundle(rows)??{schemaVersion:1,windowStart:lanes.flatMap(l=>l.rows.map(r=>r.retrievedAt)).sort()[0],responses:[]}),conflictUrls:[...conflict]}:bundle(rows);
  return {status:rows.length?'ready':r.lanes.length?'expired-or-conflicting':'empty',lanes,count:rows.length,input,...(conflict.size?{conflictCount:conflict.size}:{})};
 }catch(e){return {status:e.code==='ENOENT'?'not-retained':'invalid-or-unreadable',lanes:[],count:0};}
}
async function writeState(dir,lanes){
 const json=JSON.stringify({format:FORMAT,lanes,stored:false,formalOutcome:null})+'\n';check(Buffer.byteLength(json)<=LIMIT);
 const tmp=await mkdtemp(join(dir,'.phase15-lane-retry-'));
 try{const p=join(tmp,FILE);await writeFile(p,json,{mode:0o600,flag:'wx'});await rename(p,join(dir,FILE));}
 finally{await rm(tmp,{recursive:true,force:true});}
}
export async function inspectLaneRetry(dir,{now=new Date()}={}){
 const r=await readState(dir,now);return {status:r.status,count:r.count,lanes:r.lanes.length,...(r.conflictCount?{conflictCount:r.conflictCount}:{}),stored:false};
}
// Called once, while holding the existing private state lock. Invalidate last
// run before exposing its cache; only newly completed clean lanes are retained
// for a subsequent retry. A failed invalidation never grants cache reuse.
export async function openLaneRetry(dir,{now=new Date(),explicit=false}={}){
 const off=(status)=>({status,count:0,save:async()=>({status,count:0})});
 if(!dir)return off('not-configured');
 const previous=await readState(dir,now);
 if(previous.status==='invalid-or-unreadable')return off('invalid-or-unreadable');
 try{await writeState(dir,[]);}catch{return off('invalidation-failed');}
 if(explicit)return off('explicit-shared-priority');
 let lanes=[];
 async function save(lane,audit,urls,peek,{now:at=new Date()}={}){
  if(!LANES.has(lane)||!Array.isArray(urls)||!urls.length||!cleanAudit(lane,audit,urls))return {status:'not-eligible',count:0};
  try{
   const rows=[];
   for(const url of new Set(urls)){
    if(!registered(url))return {status:'not-eligible',count:0};
    const r=await peek(url);
    if(!r||r.url!==url||!internalRetryCurrent(r.retrievedAt,at,url)||!laneUrl(lane,url,r.retrievedAt)||!Buffer.isBuffer(r.body)||!r.body.length||r.body.length>LIMIT)return {status:'not-eligible',count:0};
    rows.push({url,retrievedAt:r.retrievedAt,via:'tracker',status:200,free:true,bodyBase64:r.body.toString('base64'),sha256:digest(r.body)});
   }
   const next=[...lanes.filter(x=>x.lane!==lane&&internalRetryCurrent(x.completedAt,at)),{lane,completedAt:at.toISOString(),rows}];
   if(Buffer.byteLength(JSON.stringify({format:FORMAT,lanes:next,stored:false,formalOutcome:null})+'\n')>LIMIT)return {status:'size-limit',count:0};
   await writeState(dir,next);lanes=next;return {status:'retained-for-retry',count:rows.length};
  }catch{return {status:'save-failed',count:0};}
 }
 return {status:previous.status,count:previous.count,input:previous.input,...(previous.conflictCount?{conflictCount:previous.conflictCount}:{}),save};
}
