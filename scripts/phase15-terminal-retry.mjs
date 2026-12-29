// Private short-lived record of actually observed terminal HTTP statuses.
// No response body, data value, access authorization or payment is produced.
import {mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
import {safeTrackerAuditUrl} from './phase15-tracker-routes.mjs';
import {internalRetryCurrent} from './phase15-lane-retry.mjs';
const FILE='terminal-http-retry.json',FORMAT='P15_TERMINAL_HTTP_RETRY_1',LIMIT=256*1024,MAX=200;
const statuses=new Set([401,402,403,404,410]);
export const terminalHttpStatus=x=>statuses.has(x);
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function validTerminalRetryRecord(r){
 return exact(r,['url','status','observedAt'])&&typeof r.url==='string'&&safeTrackerAuditUrl(r.url)===r.url&&terminalHttpStatus(r.status)&&utc(r.observedAt);
}
export const usableTerminalRetryRecord=(r,now)=>validTerminalRetryRecord(r)&&internalRetryCurrent(r.observedAt,now,r.url);
const check=x=>{if(!x)throw Error('invalid-terminal-http-retry');};
async function readState(dir,now){
 if(!dir)return {status:'not-configured',count:0,records:[]};
 try{
  await assertPrivateRunDir(dir);
  const r=await readCollectorJson(join(dir,FILE),LIMIT,{privateFile:true});
  check(exact(r,['format','records','stored','formalOutcome'])&&r.format===FORMAT&&r.stored===false&&r.formalOutcome===null&&Array.isArray(r.records)&&r.records.length<=MAX);
  const seen=new Set(),records=[];
  for(const x of r.records){
   check(validTerminalRetryRecord(x)&&Date.parse(x.observedAt)<=+now&&!seen.has(x.url));
   seen.add(x.url);if(usableTerminalRetryRecord(x,now))records.push(x);
  }
  return {status:records.length?'ready':r.records.length?'expired':'empty',count:records.length,records};
 }catch(e){return {status:e.code==='ENOENT'?'not-retained':'invalid-or-unreadable',count:0,records:[]};}
}
async function writeState(dir,records){
 const json=JSON.stringify({format:FORMAT,records,stored:false,formalOutcome:null})+'\n';check(Buffer.byteLength(json)<=LIMIT);
 const temp=await mkdtemp(join(dir,'.phase15-terminal-'));
 try{const p=join(temp,FILE);await writeFile(p,json,{mode:0o600,flag:'wx'});await rename(p,join(dir,FILE));}
 finally{await rm(temp,{recursive:true,force:true});}
}
export async function inspectTerminalRetry(dir,{now=new Date()}={}){
 const {status,count}=await readState(dir,now);return {status,count,stored:false};
}
// One open under the existing state lock; serialized writes for parallel
// fetches. A reused status keeps its original observation time and expires.
export async function openTerminalRetry(dir,{now=new Date(),explicit=false}={}){
 const off=status=>({status,count:0,records:[],save:async()=>({status,count:0}),summary:()=>({status,count:0})});
 if(!dir)return off('not-configured');
 const previous=await readState(dir,now);
 if(previous.status==='invalid-or-unreadable')return off('invalid-or-unreadable');
 try{await writeState(dir,[]);}catch{return off('invalidation-failed');}
 if(explicit)return off('explicit-shared-priority');
 let records=[],failed=0,queue=Promise.resolve();
 function save(record,{now:at=new Date()}={}){
  const task=queue.then(async()=>{
   if(!usableTerminalRetryRecord(record,at))return {status:'not-eligible',count:records.length};
   const next=records.filter(x=>x.url!==record.url&&usableTerminalRetryRecord(x,at));
   if(next.length>=MAX){failed++;return {status:'size-limit',count:records.length};}
   next.push({...record});
   try{await writeState(dir,next);records=next;return {status:'retained-for-retry',count:records.length};}
   catch{failed++;return {status:'save-failed',count:records.length};}
  });
  queue=task.catch(()=>{});return task;
 }
 return {...previous,save,summary:()=>({status:failed?'partial-retention':records.length?'retained-for-retry':'empty',count:records.length,failed})};
}
