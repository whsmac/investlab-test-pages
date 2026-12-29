// Local configuration inspection only. Never opens a network connection,
// starts the collector, acquires a lock, or exports private input contents.
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {scheduledSourceGate,scheduledIntakeMode} from './phase15-source-gate.mjs';
import {sharedResponseLoader} from './phase15-shared-response.mjs';
import {readRunPublicHistory} from './phase15-run-review-artifacts.mjs';
import {inspectReviewStateStore} from './phase15-review-state-store.mjs';
async function readJson(path,limit=2*1024*1024){
 const handle=await open(path,constants.O_RDONLY|constants.O_NONBLOCK);
 try{
  const stat=await handle.stat();
  if(!stat.isFile()||stat.size<1||stat.size>limit)throw Error('invalid-input');
  const bytes=Buffer.alloc(stat.size+1);let offset=0;
  while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
  if(offset!==stat.size)throw Error('changed-input');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset)));
 }finally{await handle.close();}
}
export async function inspectCollectorInputs(env,{now=new Date(),checkSeen,checkReuse}={}){
 const inputs={};
 const check=async(name,fn)=>{
  try{inputs[name]=await fn();}catch{inputs[name]={status:'invalid-or-unreadable'};}
 };
 await check('seen',async()=>env.PHASE15_SEEN?
  {status:'valid',keyCount:checkSeen(await readJson(env.PHASE15_SEEN,64*1024*1024)).length}:
  {status:'required-not-supplied'});
 await check('reuse',async()=>({status:'valid',feedCount:new Set(checkReuse(env.PHASE15_REUSED)).size}));
 await check('sourceGate',async()=>{
  const mode=scheduledIntakeMode(env);
  const manifest=env.PHASE15_SOURCE_GATE===undefined?undefined:await readJson(env.PHASE15_SOURCE_GATE);
  scheduledSourceGate(manifest,{now,mode});
  return {status:manifest!==undefined?'reviewed-manifest':mode==='reviewed'?'reviewed-empty':'tracker-default',mode};
 });
 await check('sharedResponses',async()=>{
  if(!env.PHASE15_SHARED_RESPONSES)return {status:'not-supplied'};
  const report=sharedResponseLoader(await readJson(env.PHASE15_SHARED_RESPONSES,64*1024*1024),
   ()=>{throw Error('preflight-network-disabled');},now).report();
  return {status:report.ignored||report.conflictingOrInvalid?'partial-review':'valid',
   ignored:report.ignored,conflictingOrInvalid:report.conflictingOrInvalid};
 });
 await check('publicHistory',async()=>({status:(await readRunPublicHistory(env.PHASE15_PUBLIC_RESEARCH_HISTORY,{knownAt:now.toISOString()})).status}));
 await check('reviewStore',async()=>await inspectReviewStateStore(env.PHASE15_REVIEW_STATE_DIR,{now}));
 // These are optional runtime inputs; presence is not content verification.
 inputs.pendingFallback={status:env.PHASE15_REVIEW_PENDING_DIR?'configured-not-checked':'not-supplied'};
 inputs.benchmarks={status:env.PHASE15_BENCHMARKS?'configured-not-checked':'repository-default-not-checked'};
 return {format:'P15_COLLECTOR_PREPARE_STATUS_1',readOnly:true,executed:false,stored:false,formalResult:null,inputs};
}
