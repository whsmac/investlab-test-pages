// Carry exact local review artifacts over a run-pointer transition, including
// deltas saved before the rolling checkpoint. Never interpret them as receipts.
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,link,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorText} from './phase15-local-input.mjs';
export const PENDING_ARCHIVE='review-pending-archive.json';
const FEEDS=['cdx','cdx-note','finra','memory-spot','fng-source'];
const MAX_RECORDS=512,MAX_ENTRY=2*1024*1024,MAX_ARCHIVE=16*1024*1024,MAX_READ=64*1024*1024;
const digest=s=>createHash('sha256').update(s).digest('hex');
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const check=(x,reason='archive-invalid-or-unreadable')=>{if(!x)throw Object.assign(Error('invalid-pending-archive'),{archiveReason:reason});};
const failureReason=e=>e?.archiveReason??'archive-invalid-or-unreadable';
function record(feed,body){
 check(FEEDS.includes(feed)&&typeof body==='string');
 check(Buffer.byteLength(body)<=MAX_ENTRY,'archive-entry-size-limit');
 const parsed=JSON.parse(body);
 check(feed==='cdx'?Array.isArray(parsed)&&parsed.length>0:parsed&&typeof parsed==='object'&&!Array.isArray(parsed));
 return {feed,sha:digest(body),body};
}
function parse(text){
 const raw=JSON.parse(text);
 check(exact(raw,['format','records','stored','formalOutcome'])&&raw.format==='P15_PENDING_ARCHIVE_1'&&raw.stored===false&&raw.formalOutcome===null&&Array.isArray(raw.records));
 check(raw.records.length<=MAX_RECORDS,'archive-record-limit');
 const keys=new Set();
 return raw.records.map(r=>{
  check(exact(r,['feed','sha','body']));
  const v=record(r.feed,r.body),key=v.feed+'|'+v.sha;
  check(v.sha===r.sha&&!keys.has(key));keys.add(key);return v;
 });
}
async function optional(path,limit){
 try{return await readCollectorText(path,limit,{privateFile:true});}
 catch(e){if(e.code==='ENOENT')return null;throw e;}
}
// Explicit local user selection only; validated bytes remain review artifacts.
export async function readPendingArchiveRecords(dir){
 await assertPrivateRunDir(dir);
 const text=await optional(join(dir,PENDING_ARCHIVE),MAX_ARCHIVE);
 return text===null?null:parse(text);
}
export async function pendingArchiveSeal(dir){
 await assertPrivateRunDir(dir);
 const text=await optional(join(dir,PENDING_ARCHIVE),MAX_ARCHIVE);
 if(text===null)return null;
 parse(text);return digest(text);
}
async function collect(dirs){
 const list=[...new Set(dirs)];check(list.length<=130,'archive-directory-limit');
 const records=new Map();let bytes=0,uniqueBytes=0;
 const charge=text=>{bytes+=Buffer.byteLength(text);check(bytes<=MAX_READ,'archive-read-budget');};
 const add=r=>{
  const key=r.feed+'|'+r.sha,old=records.get(key);
  if(old){check(old.body===r.body);return;}
  uniqueBytes+=Buffer.byteLength(r.body);check(records.size<MAX_RECORDS,'archive-record-limit');
  check(uniqueBytes<=MAX_ARCHIVE,'archive-size-limit');
  records.set(key,r);
 };
 for(const dir of list){
  await assertPrivateRunDir(dir);
  const prior=await optional(join(dir,PENDING_ARCHIVE),MAX_ARCHIVE);
  if(prior!==null){charge(prior);for(const r of parse(prior))add(r);}
  for(const feed of FEEDS){
   const text=await optional(join(dir,feed+'-pending.json'),MAX_ENTRY);
   if(text!==null){charge(text);add(record(feed,text));}
  }
 }
 const values=[...records.values()];
 const body=JSON.stringify({format:'P15_PENDING_ARCHIVE_1',records:values,stored:false,formalOutcome:null});
 check(Buffer.byteLength(body)<=MAX_ARCHIVE,'archive-size-limit');
 return {body,count:values.length};
}
const summary=(status,count=0)=>({status,count,stored:false,formalOutcome:null});
export async function inspectPendingArchive(dirs){
 if(!dirs.length)return summary('not-configured');
 try{const {count}=await collect(dirs);return summary(count?'pending-artifacts-available':'empty',count);}
 catch(e){return {...summary('pending-archive-review-required'),reason:failureReason(e)};}
}
export async function preservePendingArchive(dirs,current){
 try{
  const {body,count}=await collect([...dirs,current]);
  if(!count)return summary('empty');
  const existing=await optional(join(current,PENDING_ARCHIVE),MAX_ARCHIVE);
  if(existing!==null){check(existing===body,'archive-existing-content-conflict');return summary('pending-archive-retained',count);}
  const tmp=await mkdtemp(join(current,'.review-archive-'));
  try{
   const path=join(tmp,PENDING_ARCHIVE);
   await writeFile(path,body,{mode:0o600,flag:'wx'});
   await link(path,join(current,PENDING_ARCHIVE));
  }finally{await rm(tmp,{recursive:true,force:true});}
  return summary('pending-archive-retained',count);
 }catch(e){return {...summary('pending-archive-review-required'),reason:failureReason(e)};}
}
