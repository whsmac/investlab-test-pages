import {readIntakeStage} from './phase15-intake-stage.mjs';
import {decodeOriginalPrivateBatch} from './phase15-original-private-batch.mjs';
import {assertPrivateRunDir,readPrivateBatchIndex,readIndexedBatch,readIndexedAppend,readIndexedVerify} from './phase15-private-batch-index.mjs';
import {validateBatchReadback,normalizeRunReadbacks} from './phase15-batch-readback-core.mjs';
export {normalizeRunReadbacks} from './phase15-batch-readback-core.mjs';
// Prepare recovery from an original private append file and its fresh exact
// readback. No provider/account connection, no SQL execution, no receipt.
import {privateSql} from './phase15-account-collect.mjs';
import {batchId} from './phase15-account-proof.mjs';
import {readCollectorText,readCollectorJson,LARGE_COLLECTOR_INPUT} from './phase15-local-input.mjs';
import {mkdtemp,writeFile,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const check=x=>{if(!x)throw Error('invalid-batch-recovery-evidence');};
export function originalPrivateBatch(sql){return decodeOriginalPrivateBatch(sql,privateSql);}
export function recoveryVerifySql(appendSql){return originalPrivateBatch(appendSql).pair.verify;}
const coord=d=>d.payload.format==='P15_DAILY_2'?d.payload.feed+'@'+d.payload.asOf:null;
export function prepareBatchRecovery(appendSql,readback,options={}){
 return planOriginalRecovery(originalPrivateBatch(appendSql),readback,options);
}
// Only internal callers with hash-checked, decoded originals may use this
// projection directly. The standalone entry still decodes the supplied SQL.
function planOriginalRecovery({docs,tag},readback,{otherConflicts=new Set(),unknownCoordinates=false,otherKeys=new Set(),unknownOriginals=false}={}){
 const rows=validateBatchReadback({docs,tag},readback);
 const coordinateCounts=new Map();
 for(const d of docs){const k=coord(d);if(k)coordinateCounts.set(k,(coordinateCounts.get(k)??0)+1);}
 // Preserve original payloads, including retrieval time, source digest and
 // exact value. Same-key conflicts or competing daily coordinates are never
 // replayed. Same-key exact rows are retained even when a separate conflict
 // requires a later definition/revision review.
 const ready=[],items=[];
 for(const d of docs){
  const r=rows.get(d.document_key);
  const internalConflict=(coordinateCounts.get(coord(d))??0)>1;
  const crossBatchConflict=!!coord(d)&&otherConflicts.has(coord(d));
  const otherBatchUnknown=!!coord(d)&&unknownCoordinates&&r.status==='absent';
  const crossKeyConflict=otherKeys.has(d.document_key),otherOriginalUnknown=unknownOriginals&&r.status==='absent';
  const action=r.status==='conflict'||r.coordinateConflict||internalConflict||crossBatchConflict||otherBatchUnknown||crossKeyConflict||otherOriginalUnknown?'hold-conflict':r.status==='exact'?'retain-exact':'prepare-missing-only';
  if(action==='prepare-missing-only')ready.push(d);
  items.push({key:r.key,status:r.status,coordinateConflict:r.coordinateConflict,internalConflict,crossBatchConflict,otherBatchUnknown,...(crossKeyConflict?{crossKeyConflict}:{}),...(otherOriginalUnknown?{otherOriginalUnknown}:{}),action});
 }
 const summary={format:'P15_PRIVATE_BATCH_RECOVERY_1',originalBatch:tag,expected:docs.length,
  exactReadback:[...rows.values()].filter(r=>r.status==='exact').length,retained:items.filter(r=>r.action==='retain-exact').length,
  missingPrepared:ready.length,held:items.filter(r=>r.action==='hold-conflict').length,items,
  retryBatch:ready.length?batchId(ready):null,executed:false,stored:false,formalOutcome:null,
  finalExactReadbackRequired:true};
 return {summary,sql:ready.length?privateSql(ready):null};
}
// A missing or damaged readback is isolated; other complete batches may still
// be prepared. Unknown/swapped/duplicate tags reject the input envelope.
export async function prepareRunBatchRecovery(dir,readbacks){
 const manifest=await readPrivateBatchIndex(dir),tags=new Set(manifest.batches.map(b=>b.tag)),results=new Map();
 check(Array.isArray(readbacks)&&readbacks.length<=tags.size);
 for(const r of readbacks){check(r&&tags.has(r.batch_id)&&!results.has(r.batch_id));results.set(r.batch_id,r);}
 // Inspect original append files even where readback is missing. A competing
 // coordinate in another batch must not be restored as a clean missing value.
 const originals=new Map(),coordinates=new Map(),keys=new Map();
 const add=(map,key,index)=>{const ids=map.get(key)??new Set();ids.add(index);map.set(key,ids);};
 for(const b of manifest.batches)try{
  const append=await readIndexedAppend(dir,b),original=originalPrivateBatch(append);
  check(original.tag===b.tag&&original.docs.length===b.size);
  originals.set(b.index,original);
  for(const d of original.docs){add(keys,d.document_key,b.index);const k=coord(d);if(k)add(coordinates,k,b.index);}
 }catch{}
 const otherConflicts=new Set([...coordinates].filter(([,ids])=>ids.size>1).map(([k])=>k));
 const otherKeys=new Set([...keys].filter(([,ids])=>ids.size>1).map(([k])=>k));
 const unknownCoordinates=originals.size!==manifest.batches.length;
 const batches=[],retry=[];
 for(const b of manifest.batches){
  if(!results.has(b.tag)){batches.push({index:b.index,status:'readback-missing',expected:b.size});continue;}
  try{
   // Use the exact original already included in the run-wide inventory.
   // Re-reading it could compare one payload and prepare a different one.
   const original=originals.get(b.index);check(original);
   const verify=await readIndexedVerify(dir,b);
   check(original.pair.verify===verify);
   const plan=planOriginalRecovery(original,results.get(b.tag),{otherConflicts,unknownCoordinates,otherKeys,unknownOriginals:unknownCoordinates});
   batches.push({index:b.index,status:'prepared',...plan.summary});
   if(plan.sql)retry.push({index:b.index,...plan.sql});
  }catch{batches.push({index:b.index,status:'readback-or-file-review',expected:b.size});}
 }
 const sum=k=>batches.reduce((n,b)=>n+(b[k]??0),0);
 const summary={format:'P15_PRIVATE_RUN_RECOVERY_1',expected:manifest.documents,batchCount:manifest.batches.length,
  retained:sum('retained'),missingPrepared:sum('missingPrepared'),held:sum('held'),
  unverified:batches.filter(b=>b.status!=='prepared').reduce((n,b)=>n+b.expected,0),crossBatchCoordinates:otherConflicts.size,unknownCoordinates,crossBatchKeys:otherKeys.size,unknownOriginals:unknownCoordinates,batches,
  executed:false,stored:false,formalOutcome:null,finalExactReadbackRequired:true};
 return {summary,retry};
}
// One read-only statement per bounded group. Each group returns an array of
// the same exact per-batch readback contract, not a weaker aggregated proof.
// Missing/damaged files stay isolated and never silently regenerate evidence.
export async function prepareRunBatchVerification(dir,{maxBytes=2*1024*1024,maxBatches=12,seenBatches=null}={}){
 check(Number.isSafeInteger(maxBytes)&&maxBytes>0&&maxBytes<=LARGE_COLLECTOR_INPUT&&
  Number.isSafeInteger(maxBatches)&&maxBatches>0&&maxBatches<=50);
 const index=await readPrivateBatchIndex(dir),batches=[],groups=[];
 let entries=[];
 const prefix='select jsonb_agg(result order by ordinal) as readbacks from (\n',
  suffix='\n) as batch_results;',joiner='\nunion all\n';
 const sql=parts=>prefix+parts.map(x=>x.part).join(joiner)+suffix;
 const flush=()=>{if(entries.length){groups.push({index:groups.length,batches:entries.map(x=>x.index),sql:sql(entries)});entries=[];}};
 for(const b of index.batches)try{
  const pair=await readIndexedBatch(dir,b),original=originalPrivateBatch(pair.append);
  check(original.tag===b.tag&&original.docs.length===b.size&&original.pair.verify===pair.verify);
  check(pair.verify.endsWith(';'));
  if(seenBatches?.has(b.tag)){
   const prior=seenBatches.get(b.tag);
   check(prior.appendSha===b.appendSha&&prior.verifySha===b.verifySha&&prior.size===b.size);
   batches.push({index:b.index,status:'duplicate-original',expected:b.size});continue;
  }
  const part='select '+b.index+' as ordinal,to_jsonb(q) as result from (\n'+pair.verify.slice(0,-1)+'\n) as q';
  const entry={index:b.index,part};
  if(entries.length&&(entries.length>=maxBatches||Buffer.byteLength(sql([...entries,entry]))>maxBytes))flush();
  if(Buffer.byteLength(sql([entry]))>maxBytes){batches.push({index:b.index,status:'single-query-required',expected:b.size});continue;}
  entries.push(entry);seenBatches?.set(b.tag,b);batches.push({index:b.index,status:'verification-prepared',expected:b.size});
 }catch{batches.push({index:b.index,status:'file-review',expected:b.size});}
 flush();
 return {summary:{format:'P15_PRIVATE_RUN_VERIFICATION_1',expected:index.documents,batchCount:index.batches.length,groups:groups.map(({index,batches})=>({index,batches})),batches,
  prepared:batches.filter(b=>b.status==='verification-prepared').length,executed:false,stored:false,formalOutcome:null},groups};
}
// Accept SQL editor array wrappers produced by the grouped verification
// statements, as well as the original direct list. Never accept mixed shapes.
export async function checkRunRecovery(dir,raw){
 const {summary}=await prepareRunBatchRecovery(dir,normalizeRunReadbacks(raw));
 const complete=!summary.unknownOriginals&&summary.retained===summary.expected&&summary.held===0&&summary.unverified===0&&summary.missingPrepared===0;
 return {format:'P15_PRIVATE_RUN_FINAL_CHECK_1',status:complete?'all-exact-readback':'unresolved-readback',
  expected:summary.expected,exactUncontested:summary.retained,missing:summary.missingPrepared,held:summary.held,unverified:summary.unverified,
  crossBatchCoordinates:summary.crossBatchCoordinates,unknownCoordinates:summary.unknownCoordinates,crossBatchKeys:summary.crossBatchKeys,unknownOriginals:summary.unknownOriginals,
  executed:false,stored:false,formalOutcome:null};
}
// Prepare read-only groups for both the normal run and its recovery-only
// lane. The file names retain the lane so originals are not accidentally
// applied as normal append SQL.
async function runLanes(dir){
 await assertPrivateRunDir(dir);
 const stage=await readIntakeStage(dir);
 const lanes=stage.status==='interrupted'?stage.lanes.map(x=>({lane:'stage-'+x.lane,dir:x.dir,stageStatus:x.status})):[{lane:'current',dir}],prior=join(dir,'prior-recovery');
 try{await lstat(prior);lanes.push({lane:'prior-recovery',dir:prior});}
 catch(e){if(e.code!=='ENOENT')throw e;}
 return {lanes,stageStatus:stage.status};
}
export async function prepareAllRunVerification(dir){
 const lanes=[],groups=[],seenBatches=new Map(),run=await runLanes(dir);
 for(const {lane,dir:path,stageStatus} of run.lanes)try{
  check(!stageStatus||stageStatus==='ready');
  const result=await prepareRunBatchVerification(path,{seenBatches});
  lanes.push({lane,status:'prepared',...result.summary});
  for(const g of result.groups)groups.push({...g,lane,file:'verify-'+lane+'-group-'+g.index+'.sql'});
 }catch{lanes.push({lane,status:'file-review',expected:null,prepared:0});}
 return {summary:{format:'P15_PRIVATE_ALL_RUN_VERIFICATION_1',intakeStage:run.stageStatus,lanes,groups:groups.map(({lane,file,batches})=>({lane,file,batches})),executed:false,stored:false,formalOutcome:null},groups};
}
// Recover both lanes against a single original-coordinate universe. A damaged
// lane blocks missing-only replay everywhere, not only inside that lane.
// Duplicate identical batch tags are one original; repeated keys in distinct
// batches require review before any recovery append can be prepared.
export async function prepareAllRunRecovery(dir,raw){
 const readbacks=normalizeRunReadbacks(raw),originals=new Map(),lanes=[],byTag=new Map(),conflictingTags=new Set();
 const run=await runLanes(dir);let unknown=false;
 for(const {lane,dir:path,stageStatus} of run.lanes){
  try{
   check(!stageStatus||stageStatus==='ready');
   const manifest=await readPrivateBatchIndex(path);
   lanes.push({lane,expected:manifest.documents,batches:manifest.batches.length,status:'index-read'});
   for(const b of manifest.batches){
    const ref={lane,index:b.index,tag:b.tag,size:b.size,appendSha:b.appendSha,verifySha:b.verifySha},prior=byTag.get(b.tag);
    if(prior){
     if(prior.appendSha!==b.appendSha||prior.verifySha!==b.verifySha||prior.size!==b.size){unknown=true;conflictingTags.add(b.tag);}
    }else byTag.set(b.tag,ref);
    try{
     const pair=await readIndexedBatch(path,b),o=originalPrivateBatch(pair.append);
     check(o.tag===b.tag&&o.docs.length===b.size&&o.pair.verify===pair.verify);
     if(!originals.has(b.tag))originals.set(b.tag,{...o,...ref});
    }catch{unknown=true;}
   }
  }catch{unknown=true;lanes.push({lane,expected:null,batches:null,status:'file-review'});}
 }
 const supplied=new Map();
 for(const r of readbacks){check(r&&byTag.has(r.batch_id)&&!supplied.has(r.batch_id));supplied.set(r.batch_id,r);}
 const coords=new Map(),keys=new Map();
 const add=(m,k,tag)=>{if(!m.has(k))m.set(k,new Set());m.get(k).add(tag);};
 for(const [tag,o] of originals)for(const d of o.docs){
  add(keys,d.document_key,tag);const c=coord(d);if(c)add(coords,c,tag+':'+d.document_key);
 }
 const otherConflicts=new Set([...coords].filter(([,ids])=>ids.size>1).map(([k])=>k));
 const otherKeys=new Set([...keys].filter(([,ids])=>ids.size>1).map(([k])=>k));
 const batches=[],retry=[];
 for(const [tag,b] of byTag){
  const ref={lane:b.lane,index:b.index,expected:b.size};
  if(!originals.has(tag)||conflictingTags.has(tag)){batches.push({...ref,status:'file-review'});continue;}
  if(!supplied.has(tag)){batches.push({...ref,status:'readback-missing'});continue;}
  try{
   const plan=planOriginalRecovery(originals.get(tag),supplied.get(tag),{otherConflicts,otherKeys,unknownOriginals:unknown});
   batches.push({...ref,status:'prepared',...plan.summary});
   if(plan.sql)retry.push({lane:b.lane,index:b.index,...plan.sql});
  }catch{batches.push({...ref,status:'readback-or-file-review'});}
 }
 const sum=k=>batches.reduce((n,b)=>n+(b[k]??0),0);
 return {summary:{format:'P15_PRIVATE_ALL_RUN_RECOVERY_1',intakeStage:run.stageStatus,lanes,batches,expected:sum('expected'),batchCount:batches.length,
  retained:sum('retained'),missingPrepared:sum('missingPrepared'),held:sum('held'),
  unverified:batches.filter(b=>b.status!=='prepared').reduce((n,b)=>n+b.expected,0),
  crossBatchCoordinates:otherConflicts.size,crossBatchKeys:otherKeys.size,unknownOriginals:unknown,
  executed:false,stored:false,formalOutcome:null,finalExactReadbackRequired:true},retry};
}
export async function checkAllRunRecovery(dir,raw){
 const {summary:s}=await prepareAllRunRecovery(dir,raw);
 const complete=!s.unknownOriginals&&s.retained===s.expected&&s.held===0&&s.unverified===0&&s.missingPrepared===0;
 return {format:'P15_PRIVATE_ALL_RUN_FINAL_CHECK_1',status:complete?(s.intakeStage==='interrupted'?'staged-originals-exact-readback':'all-exact-readback'):'unresolved-readback',intakeStage:s.intakeStage,expected:s.expected,
  exactUncontested:s.retained,missing:s.missingPrepared,held:s.held,unverified:s.unverified,crossBatchCoordinates:s.crossBatchCoordinates,
  crossBatchKeys:s.crossBatchKeys,unknownOriginals:s.unknownOriginals,executed:false,stored:false,formalOutcome:null};
}
// Format actual externally supplied readback results as the prior-candidate
// envelope. The operator supplies the observed UTC check time; this does not
// run a query, infer a timestamp, or certify storage.
export async function packRunReadbacks(dir,raw,checkedAt,{now=new Date()}={}){
 check(typeof checkedAt==='string'&&Number.isFinite(Date.parse(checkedAt))&&new Date(Date.parse(checkedAt)).toISOString()===checkedAt&&
  Number.isFinite(+now)&&Date.parse(checkedAt)<=+now&&+now-Date.parse(checkedAt)<=30*60*1000);
 const readbacks=normalizeRunReadbacks(raw),byTag=new Map(),seen=new Set();
 for(const {dir:path,stageStatus} of (await runLanes(dir)).lanes){
  check(!stageStatus||stageStatus==='ready');
  const index=await readPrivateBatchIndex(path);
  for(const b of index.batches){
   const old=byTag.get(b.tag);
   check(!old||old.batch.appendSha===b.appendSha&&old.batch.verifySha===b.verifySha&&old.batch.size===b.size);
   if(!old)byTag.set(b.tag,{path,batch:b});
  }
 }
 check(readbacks.length>0&&readbacks.length<=byTag.size);
 for(const r of readbacks){
  check(!seen.has(r.batch_id)&&byTag.has(r.batch_id));seen.add(r.batch_id);
  const {path,batch}=byTag.get(r.batch_id),{append,verify}=await readIndexedBatch(path,batch),original=originalPrivateBatch(append);
  check(original.tag===batch.tag&&original.docs.length===batch.size&&original.pair.verify===verify);
  validateBatchReadback(original,r);
 }
 return {format:'P15_PRIOR_EXACT_READBACK_1',checkedAt,readbacks};
}
// The offline command works on original private local files only. SQL
// containing market values is never printed to stdout or written to checkout.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [mode,path,readbackPath,...extra]=process.argv.slice(2);
  if(mode==='--pack-readbacks'){
   check(path&&readbackPath&&extra.length===1);
   const envelope=await packRunReadbacks(path,await readCollectorJson(readbackPath,LARGE_COLLECTOR_INPUT,{privateFile:true}),extra[0]);
   const dir=await mkdtemp(join(tmpdir(),'il-readbacks-'));
   await writeFile(join(dir,'prior-readbacks.json'),JSON.stringify(envelope)+'\n',{mode:0o600,flag:'wx'});
   console.log(JSON.stringify({dir,status:'readbacks-packaged',batches:envelope.readbacks.length,executed:false,stored:false,formalOutcome:null}));process.exit(0);
  }
  check(!extra.length&&path&&(['--verify','--run-verify','--run-verify-all'].includes(mode)&&!readbackPath||['--recover','--run-recover','--run-check','--run-recover-all','--run-check-all'].includes(mode)&&readbackPath));
  if(mode==='--run-check-all'){console.log(JSON.stringify(await checkAllRunRecovery(path,await readCollectorJson(readbackPath,LARGE_COLLECTOR_INPUT,{privateFile:true}))));process.exit(0);}
  if(mode==='--run-check'){console.log(JSON.stringify(await checkRunRecovery(path,await readCollectorJson(readbackPath,LARGE_COLLECTOR_INPUT,{privateFile:true}))));process.exit(0);}
  const result=mode==='--run-recover-all'?await prepareAllRunRecovery(path,await readCollectorJson(readbackPath,LARGE_COLLECTOR_INPUT,{privateFile:true})):mode==='--run-verify-all'?await prepareAllRunVerification(path):mode==='--run-verify'?await prepareRunBatchVerification(path):mode==='--run-recover'?await prepareRunBatchRecovery(path,normalizeRunReadbacks(await readCollectorJson(readbackPath,LARGE_COLLECTOR_INPUT,{privateFile:true}))):
   mode==='--verify'?{verification:recoveryVerifySql(await readCollectorText(path,LARGE_COLLECTOR_INPUT,{privateFile:true}))}:
   prepareBatchRecovery(await readCollectorText(path,LARGE_COLLECTOR_INPUT,{privateFile:true}),await readCollectorJson(readbackPath,2*1024*1024,{privateFile:true}));
  const dir=await mkdtemp(join(tmpdir(),'il-recovery-')),emit=(name,body)=>writeFile(join(dir,name),body,{mode:0o600,flag:'wx'});
  if(result.groups){
   await emit('run-verification-plan.json',JSON.stringify(result.summary,null,2)+'\n');
   for(const g of result.groups)await emit(g.file??('verify-group-'+g.index+'.sql'),g.sql);
   console.log(JSON.stringify({dir,status:'verification-prepared',...(result.summary.lanes?{lanes:result.summary.lanes.map(({lane,status,prepared})=>({lane,status,prepared}))}:{expected:result.summary.expected,prepared:result.summary.prepared}),groups:result.groups.length,executed:false,stored:false,formalOutcome:null}));process.exit(0);
  }
  if(result.verification)await emit('recovery-verify.sql',result.verification);
  else{
   await emit('recovery-plan.json',JSON.stringify(result.summary,null,2)+'\n');
   if(result.sql){await emit('missing-append.sql',result.sql.append);await emit('missing-verify.sql',result.sql.verify);}
   for(const r of result.retry??[]){const prefix='missing-'+(r.lane?r.lane+'-':'')+r.index;await emit(prefix+'-append.sql',r.append);await emit(prefix+'-verify.sql',r.verify);}
  }
  const s=result.summary;
  console.log(JSON.stringify({dir,status:s?'prepared':'verification-prepared',...(s?{expected:s.expected,retained:s.retained,missingPrepared:s.missingPrepared,held:s.held,...(s.unverified!==undefined?{unverified:s.unverified}: {})}:{}),executed:false,stored:false,formalOutcome:null}));
 }catch{console.error('Private batch recovery evidence incomplete or inconsistent.');process.exitCode=1;}
}
