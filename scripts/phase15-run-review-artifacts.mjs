// Local-only handoff files for the already-created collector run folder.
// No new provider requests, write receipts, account updates, or ledger append.
import {writeFile,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {parsePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareDailyReviewDraft} from './phase15-daily-review-draft.mjs';
// Optional *local* previous review file. Failure never prevents the normal
// collector or its unlinked audit handoff; no path or raw payload in stdout.
export async function readRunPublicHistory(path,{knownAt}={}){
 if(!path)return {status:'not-supplied',history:null};
 let handle;
 try{
  const now=Date.parse(knownAt);
  if(!Number.isFinite(now))throw Error('invalid-history-time');
  handle=await open(path,constants.O_RDONLY|constants.O_NONBLOCK);
  const stat=await handle.stat(),limit=2*1024*1024;
  if(!stat.isFile()||stat.size<1||stat.size>limit)throw Error('invalid-history-file');
  const bytes=Buffer.alloc(stat.size+1);let offset=0;
  while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
  if(offset!==stat.size)throw Error('changed-history-file');
  const history=parsePublicResearchHistory(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset))),now);
  return {status:'loaded',history};
 }catch{return {status:'invalid-or-unreadable',history:null};}
 finally{if(handle)await handle.close().catch(()=>{});}
}
export async function writeRunReviewArtifacts(dir,{audit,completedAt,publicHistory=null}={}){
 const files=[];
 try{
  const draft=prepareDailyReviewDraft({audit,completedAt,publicHistory});
  for(const [name,payload] of [['tracker-intake-audit.json',draft.trackerAudit],['tracker-daily-review-draft.json',draft]]){
   const content=JSON.stringify(payload,null,2)+'\n';
   await writeFile(join(dir,name),content,{mode:0o600,flag:'wx'});
   files.push({name,bytes:Buffer.byteLength(content),sha256:createHash('sha256').update(content).digest('hex')});
  }
  return {status:'prepared',files,items:draft.draft.items.length,confirmed:0,stored:false,formalOutcome:null};
 }catch{
  // Keep any successfully prepared file and the existing stdout audit. A handoff
  // failure should not discard pending SQL/daily batches or claim collection failed.
  return {status:'artifact-error',files,stored:false,formalOutcome:null};
 }
}
