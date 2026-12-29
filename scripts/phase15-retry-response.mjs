// Private, short-lived retry handoff for completely parsed daily close windows.
// No network, account receipts, or publication claims are created here.
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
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
export async function writeRetryResponses(dir,audit,peek,{now=new Date(),explicit=false}={}){
 if(explicit)return {status:'explicit-shared-priority',count:0};
 await assertPrivateRunDir(dir);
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
  if(!r||r.url!==row.url||r.retrievedAt!==row.retrievedAt||!Buffer.isBuffer(r.body)||!r.body.length||r.body.length>LIMIT)continue;
  const item={...row,via:'tracker',status:200,free:true,bodyBase64:r.body.toString('base64'),sha256:digest(r.body)};
  if(byUrl.has(row.url)&&byUrl.get(row.url).sha256!==item.sha256)ambiguous.add(row.url);
  byUrl.set(row.url,item);
 }
 const rows=[...byUrl.values()].filter(r=>!ambiguous.has(r.url));
 const bundle={schemaVersion:1,windowStart:rows.map(r=>r.retrievedAt).sort()[0],responses:rows};
 if(!rows.length)return {status:'no-eligible-response',count:0};
 const json=JSON.stringify(bundle);
 if(Buffer.byteLength(json)>LIMIT)return {status:'size-limit',count:0};
 await writeFile(join(dir,FILE),json,{mode:0o600,flag:'wx'});
 return {status:'retained-for-retry',count:rows.length};
}
export async function readRetryResponses(dir,{now=new Date(),explicit=false}={}){
 if(explicit)return {status:'explicit-shared-priority',count:0};
 if(!dir)return {status:'not-configured',count:0};
 try{
  await assertPrivateRunDir(dir);
  const bundle=await readCollectorJson(join(dir,FILE),LIMIT,{privateFile:true});
  if(bundle?.schemaVersion!==1||!canonical(bundle.windowStart)||!Array.isArray(bundle.responses)||!bundle.responses.length)throw Error('invalid');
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
