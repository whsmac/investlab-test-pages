import {readPrivateBatchIndex,readIndexedBatch,readIndexedAppend} from './phase15-private-batch-index.mjs';
import {accountFeeds} from '../src/market/phase15-account-receipts.mjs';
// Prepare recovery from an original private append file and its fresh exact
// readback. No provider/account connection, no SQL execution, no receipt.
import {privateSql} from './phase15-account-collect.mjs';
import {batchId} from './phase15-account-proof.mjs';
import {readCollectorText,readCollectorJson,LARGE_COLLECTOR_INPUT} from './phase15-local-input.mjs';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const check=x=>{if(!x)throw Error('invalid-batch-recovery-evidence');};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function originalPrivateBatch(sql){
 check(typeof sql==='string'&&Buffer.byteLength(sql)<=LARGE_COLLECTOR_INPUT);
 const matches=[...sql.matchAll(/convert_from\(decode\('([A-Za-z0-9+/=]+)','base64'\),'UTF8'\)::jsonb/g)];
 check(matches.length===1);
 const encoded=matches[0][1],buf=Buffer.from(encoded,'base64');
 check(buf.length>0&&buf.toString('base64')===encoded);
 const docs=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));
 check(Array.isArray(docs)&&docs.length>=1&&docs.length<=50&&docs.every(d=>exact(d,['document_key','payload'])));
 // Regenerate from the same private payload. Reject arbitrary SQL or a
 // modified owner guard. The old append contract remains unchanged.
 const pair=privateSql(docs);
 check(sql===pair.append||sql===pair.append+'\n'||sql===pair.append+'\r\n');
 return {docs,pair,tag:batchId(docs)};
}
export function recoveryVerifySql(appendSql){return originalPrivateBatch(appendSql).pair.verify;}
const coord=d=>d.payload.format==='P15_DAILY_2'?d.payload.feed+'@'+d.payload.asOf:null;
export function prepareBatchRecovery(appendSql,readback,{otherConflicts=new Set(),unknownCoordinates=false}={}){
 const {docs,tag}=originalPrivateBatch(appendSql);
 if(Array.isArray(readback)){check(readback.length===1);readback=readback[0];}
 check(readback?.batch_id===tag&&readback.owners===1&&readback.expected===docs.length&&
  Number.isSafeInteger(readback.verified)&&readback.verified>=0&&readback.verified<=docs.length&&
  Array.isArray(readback.recovery_items)&&readback.recovery_items.length===docs.length);
 const byKey=new Map(docs.map(d=>[d.document_key,d])),rows=new Map();
 for(const r of readback.recovery_items){
  check(exact(r,['key','status','coordinateConflict'])&&byKey.has(r.key)&&!rows.has(r.key)&&
   ['exact','absent','conflict'].includes(r.status)&&typeof r.coordinateConflict==='boolean');
  const p=byKey.get(r.key).payload;
  check(p.format==='P15_DAILY_2'||r.coordinateConflict===false);
  if(p.format==='P15_DAILY_2'&&p.state==='revision')check(r.coordinateConflict===true);
  rows.set(r.key,r);
 }
 check([...rows.values()].filter(r=>r.status==='exact').length===readback.verified);
 // Cross-check the existing exact daily proof and conflict projections. A
 // selectively copied or internally inconsistent readback is not sufficient.
 const sorted=x=>JSON.stringify([...new Set(x)].sort());
 const expectedDaily=docs.filter(d=>accountFeeds.includes(d.payload.feed)&&rows.get(d.document_key).coordinateConflict).map(d=>d.payload.feed+'@'+d.payload.asOf);
 const expectedYahoo=docs.filter(d=>d.payload.feed==='yvix'&&rows.get(d.document_key).coordinateConflict).map(d=>d.payload.asOf);
 const expectedProof=docs.filter(d=>accountFeeds.includes(d.payload.feed)&&d.payload.state==='observation'&&rows.get(d.document_key).status==='exact')
  .map(({payload:p})=>JSON.stringify([p.feed,p.asOf,p.url,p.retrievedAt,p.receipt]));
 check(Array.isArray(readback.daily_review)&&Array.isArray(readback.yahoo_review_days)&&Array.isArray(readback.daily_proof)&&
  readback.daily_review.length===new Set(readback.daily_review).size&&readback.yahoo_review_days.length===new Set(readback.yahoo_review_days).size&&
  sorted(readback.daily_review)===sorted(expectedDaily)&&sorted(readback.yahoo_review_days)===sorted(expectedYahoo)&&
  readback.daily_proof.length===expectedProof.length&&JSON.stringify(readback.daily_proof.map(x=>JSON.stringify(x)).sort())===JSON.stringify(expectedProof.sort()));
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
  const action=r.status==='conflict'||r.coordinateConflict||internalConflict||crossBatchConflict||otherBatchUnknown?'hold-conflict':r.status==='exact'?'retain-exact':'prepare-missing-only';
  if(action==='prepare-missing-only')ready.push(d);
  items.push({key:r.key,status:r.status,coordinateConflict:r.coordinateConflict,internalConflict,crossBatchConflict,otherBatchUnknown,action});
 }
 const summary={format:'P15_PRIVATE_BATCH_RECOVERY_1',originalBatch:tag,expected:docs.length,
  exactReadback:readback.verified,retained:items.filter(r=>r.action==='retain-exact').length,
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
 const originals=new Map(),coordinates=new Map();
 for(const b of manifest.batches)try{
  const original=originalPrivateBatch(await readIndexedAppend(dir,b));
  check(original.tag===b.tag&&original.docs.length===b.size);
  originals.set(b.index,original);
  for(const d of original.docs){const k=coord(d);if(k){const ids=coordinates.get(k)??new Set();ids.add(b.index);coordinates.set(k,ids);}}
 }catch{}
 const otherConflicts=new Set([...coordinates].filter(([,ids])=>ids.size>1).map(([k])=>k));
 const unknownCoordinates=originals.size!==manifest.batches.length;
 const batches=[],retry=[];
 for(const b of manifest.batches){
  if(!results.has(b.tag)){batches.push({index:b.index,status:'readback-missing',expected:b.size});continue;}
  try{
   const pair=await readIndexedBatch(dir,b),original=originalPrivateBatch(pair.append);
   check(original.tag===b.tag&&original.docs.length===b.size&&original.pair.verify===pair.verify);
   const plan=prepareBatchRecovery(pair.append,results.get(b.tag),{otherConflicts,unknownCoordinates});
   batches.push({index:b.index,status:'prepared',...plan.summary});
   if(plan.sql)retry.push({index:b.index,...plan.sql});
  }catch{batches.push({index:b.index,status:'readback-or-file-review',expected:b.size});}
 }
 const sum=k=>batches.reduce((n,b)=>n+(b[k]??0),0);
 const summary={format:'P15_PRIVATE_RUN_RECOVERY_1',expected:manifest.documents,batchCount:manifest.batches.length,
  retained:sum('retained'),missingPrepared:sum('missingPrepared'),held:sum('held'),
  unverified:batches.filter(b=>b.status!=='prepared').reduce((n,b)=>n+b.expected,0),crossBatchCoordinates:otherConflicts.size,unknownCoordinates,batches,
  executed:false,stored:false,formalOutcome:null,finalExactReadbackRequired:true};
 return {summary,retry};
}
// The offline command works on original private local files only. SQL
// containing market values is never printed to stdout or written to checkout.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [mode,path,readbackPath,...extra]=process.argv.slice(2);
  check(!extra.length&&path&&(mode==='--verify'&&!readbackPath||['--recover','--run-recover'].includes(mode)&&readbackPath));
  const result=mode==='--run-recover'?await prepareRunBatchRecovery(path,await readCollectorJson(readbackPath,LARGE_COLLECTOR_INPUT,{privateFile:true})):
   mode==='--verify'?{verification:recoveryVerifySql(await readCollectorText(path,LARGE_COLLECTOR_INPUT,{privateFile:true}))}:
   prepareBatchRecovery(await readCollectorText(path,LARGE_COLLECTOR_INPUT,{privateFile:true}),await readCollectorJson(readbackPath,2*1024*1024,{privateFile:true}));
  const dir=await mkdtemp(join(tmpdir(),'il-recovery-')),emit=(name,body)=>writeFile(join(dir,name),body,{mode:0o600,flag:'wx'});
  if(result.verification)await emit('recovery-verify.sql',result.verification);
  else{
   await emit('recovery-plan.json',JSON.stringify(result.summary,null,2)+'\n');
   if(result.sql){await emit('missing-append.sql',result.sql.append);await emit('missing-verify.sql',result.sql.verify);}
   for(const r of result.retry??[]){await emit('missing-'+r.index+'-append.sql',r.append);await emit('missing-'+r.index+'-verify.sql',r.verify);}
  }
  const s=result.summary;
  console.log(JSON.stringify({dir,status:s?'prepared':'verification-prepared',...(s?{expected:s.expected,retained:s.retained,missingPrepared:s.missingPrepared,held:s.held,...(s.unverified!==undefined?{unverified:s.unverified}: {})}:{}),executed:false,stored:false,formalOutcome:null}));
 }catch{console.error('Private batch recovery evidence incomplete or inconsistent.');process.exitCode=1;}
}
