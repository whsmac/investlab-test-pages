// Private, short-lived retry handoff for completely parsed daily close windows.
// No network, account receipts, or publication claims are created here.
import {createHash} from 'node:crypto';
import {writeFile,mkdtemp,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
import {dailyUrl,isoDay,closeDay} from '../src/market/phase15-account-daily.mjs';
const FILE='retry-responses.json',TTL=15*60*1000,LIMIT=8*1024*1024;
const eligible=new Set(['yvix','comp','sox','djia']);
const digest=b=>createHash('sha256').update(b).digest('hex');
const day=t=>new Date(t+32400000).toISOString().slice(0,10);
const canonical=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;
function scope(row,now){
 const {feed,start,end,url,retrievedAt}=row??{};
 if(!eligible.has(feed)||!isoDay(start)||!isoDay(end)||start>=end||!canonical(retrievedAt))return false;
 const at=Date.parse(retrievedAt),cutoff=feed==='yvix'?17:16;
 if(!Number.isFinite(+now)||at>+now||+now-at>TTL||day(at)!==day(+now)||
  end>closeDay(at,cutoff)||closeDay(at,cutoff)!==closeDay(+now,cutoff))return false;
 try{return dailyUrl(feed,end,start)===url;}catch{return false;}
}
export async function buildRetryResponses(audit,peek,{now=new Date(),explicit=false}={}){
 if(explicit)return {status:'explicit-shared-priority',count:0};
 const byUrl=new Map(),ambiguous=new Set();
 for(const a of audit){
  if(!a.sourceUrl||!eligible.has(a.feed))continue;
  const row={feed:a.feed,start:a.start,end:a.end,url:a.sourceUrl,retrievedAt:a.retrievedAt};
  // A retry, revision, missing peer date, incomplete tail, or reference mismatch
  // must be rechecked; a second diagnostic for the same URL cannot override it.
  if(a.status!=='checked'||a.pending!==null||a.conflicts!==0||a.latest!==a.end||!scope(row,now)){
   ambiguous.add(row.url);continue;
  }
  const r=await peek(row.url);
  if(!r||r.url!==row.url||r.retrievedAt!==row.retrievedAt||!Buffer.isBuffer(r.body)||!r.body.length||r.body.length>LIMIT){
   // A second diagnostic for the same exact URL may disagree with the
   // response's original retrieval coordinate. Do not retain either as a
   // clean replay simply because another diagnostic matched.
   ambiguous.add(row.url);continue;
  }
  const item={...row,via:'tracker',status:200,free:true,bodyBase64:r.body.toString('base64'),sha256:digest(r.body)};
  if(byUrl.has(row.url)&&byUrl.get(row.url).sha256!==item.sha256)ambiguous.add(row.url);
  byUrl.set(row.url,item);
 }
 const rows=[...byUrl.values()].filter(r=>!ambiguous.has(r.url));
 const bundle={schemaVersion:1,windowStart:rows.map(r=>r.retrievedAt).sort()[0],responses:rows};
 if(!rows.length)return {status:'no-eligible-response',count:0};
 const json=JSON.stringify(bundle);
 if(Buffer.byteLength(json)>LIMIT)return {status:'size-limit',count:0};
 return {status:'retained-for-retry',count:rows.length,input:bundle};
}
export async function writeRetryResponses(dir,audit,peek,options={}){
 const {input,...status}=await buildRetryResponses(audit,peek,options);
 if(input){await assertPrivateRunDir(dir);await writeFile(join(dir,FILE),JSON.stringify(input),{mode:0o600,flag:'wx'});}
 return status;
}
// Only the review-state store calls this while holding its existing exclusive
// lock. Replace the prior cache atomically after the daily parser completes.
// Empty/explicit/invalidated windows deliberately prevent replaying an older
// cache on the next retry. This is not the cumulative account history.
export async function replaceRetryResponses(dir,audit,peek,{now=new Date(),explicit=false}={}){
 await assertPrivateRunDir(dir);
 const {input,...status}=await buildRetryResponses(audit,peek,{now,explicit});
 const bundle=input??{schemaVersion:1,windowStart:now.toISOString(),responses:[]};
 const temp=await mkdtemp(join(dir,'.phase15-retry-stage-'));
 try{
  const path=join(temp,FILE);
  await writeFile(path,JSON.stringify(bundle),{mode:0o600,flag:'wx'});
  await rename(path,join(dir,FILE));
 }finally{await rm(temp,{recursive:true,force:true});}
 return status;
}
export async function readRetryResponses(dir,{now=new Date(),explicit=false}={}){
 if(explicit)return {status:'explicit-shared-priority',count:0};
 if(!dir)return {status:'not-configured',count:0};
 try{
  await assertPrivateRunDir(dir);
  const bundle=await readCollectorJson(join(dir,FILE),LIMIT,{privateFile:true});
  if(bundle?.schemaVersion!==1||!canonical(bundle.windowStart)||!Array.isArray(bundle.responses)||Date.parse(bundle.windowStart)>+now)throw Error('invalid');
  if(!bundle.responses.length)return {status:'no-eligible-response',count:0};
  const urls=new Set(),rows=[];
  for(const row of bundle.responses){
   if(!scope(row,now))continue;
   if(row.via!=='tracker'||row.status!==200||row.free!==true||row.retrievedAt<bundle.windowStart||
     typeof row.bodyBase64!=='string'||urls.has(row.url))throw Error('invalid');
   const body=Buffer.from(row.bodyBase64,'base64');
   if(!body.length||body.toString('base64')!==row.bodyBase64||digest(body)!==row.sha256)throw Error('invalid');
   urls.add(row.url);rows.push(row);
  }
  if(!rows.length)return {status:'expired-or-out-of-scope',count:0};
  return {status:'ready',count:rows.length,input:{schemaVersion:1,windowStart:rows.map(r=>r.retrievedAt).sort()[0],responses:rows}};
 }catch(e){return {status:e.code==='ENOENT'?'not-retained':'invalid-or-unreadable',count:0};}
}

// A present persistent checkpoint is authoritative even when empty, expired,
// or damaged. Never fall back to an older run after a later invalidation.
export async function selectRetryResponses(dir,fallbackDir,options={}){
 if(options.explicit)return {status:'explicit-shared-priority',count:0};
 if(dir){
  const state=await readRetryResponses(dir,options);
  if(state.status!=='not-retained')return {...state,location:'checkpoint'};
 }
 return {...await readRetryResponses(fallbackDir,options),location:'previous-run'};
}
