// Private append/readback files and deterministic index. No DB connection.
import {writeFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {batchId} from './phase15-account-proof.mjs';
import {readCollectorJson,readCollectorText,LARGE_COLLECTOR_INPUT} from './phase15-local-input.mjs';
const check=x=>{if(!x)throw Error('invalid-private-batch-index');};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=s=>createHash('sha256').update(s).digest('hex');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export const PRIVATE_BATCH_INDEX='private-batch-index.json';
export async function assertPrivateRunDir(dir){
 const d=await lstat(dir);
 check(d.isDirectory()&&!d.isSymbolicLink()&&(d.mode&0o077)===0&&(typeof process.getuid!=='function'||d.uid===process.getuid()));
}
export async function writePrivateBatchArtifacts(dir,docs,{sqlFor,groupSize=25}={}){
 await assertPrivateRunDir(dir);
 check(Array.isArray(docs)&&docs.every(d=>typeof d?.document_key==='string')&&new Set(docs.map(d=>d.document_key)).size===docs.length&&
  Number.isSafeInteger(groupSize)&&groupSize>0&&groupSize<=50&&typeof sqlFor==='function');
 const batches=[];
 for(let i=0;i<docs.length;i+=groupSize){
  const group=docs.slice(i,i+groupSize),index=i/groupSize,pair=sqlFor(group);
  for(const name of ['append','verify'])await writeFile(join(dir,index+'-'+name+'.sql'),pair[name],{mode:0o600,flag:'wx'});
  batches.push({index,tag:batchId(group),size:group.length,appendSha:digest(pair.append),verifySha:digest(pair.verify)});
 }
 const manifest={format:'P15_PRIVATE_BATCH_INDEX_1',documents:docs.length,batches,executed:false,stored:false,formalOutcome:null};
 await writeFile(join(dir,PRIVATE_BATCH_INDEX),JSON.stringify(manifest,null,2)+'\n',{mode:0o600,flag:'wx'});
 return manifest;
}
export async function readPrivateBatchIndex(dir){
 await assertPrivateRunDir(dir);
 const raw=await readCollectorJson(join(dir,PRIVATE_BATCH_INDEX),2*1024*1024,{privateFile:true});
 check(exact(raw,['format','documents','batches','executed','stored','formalOutcome'])&&raw.format==='P15_PRIVATE_BATCH_INDEX_1'&&
  raw.executed===false&&raw.stored===false&&raw.formalOutcome===null&&Number.isSafeInteger(raw.documents)&&raw.documents>=0&&Array.isArray(raw.batches));
 const seen=new Set();let total=0;
 raw.batches.forEach((b,i)=>{
  check(exact(b,['index','tag','size','appendSha','verifySha'])&&b.index===i&&hex(b.tag)&&!seen.has(b.tag)&&
   Number.isSafeInteger(b.size)&&b.size>=1&&b.size<=50&&hex(b.appendSha)&&hex(b.verifySha));
  seen.add(b.tag);total+=b.size;
 });
 check(total===raw.documents);
 return raw;
}
export async function readIndexedAppend(dir,b){
 await assertPrivateRunDir(dir);
 const append=await readCollectorText(join(dir,b.index+'-append.sql'),LARGE_COLLECTOR_INPUT,{privateFile:true});
 check(digest(append)===b.appendSha);
 return append;
}
export async function readIndexedVerify(dir,b){
 await assertPrivateRunDir(dir);
 const verify=await readCollectorText(join(dir,b.index+'-verify.sql'),LARGE_COLLECTOR_INPUT,{privateFile:true});
 check(digest(verify)===b.verifySha);
 return verify;
}
export async function readIndexedBatch(dir,b){
 const append=await readIndexedAppend(dir,b);
 const verify=await readIndexedVerify(dir,b);
 return {append,verify};
}

// Inspect the previous run's original private batch files, not actual DB state.
export async function inspectPreviousPrivateBatches(dir,{decode,seen}={}){
 const result=(status,extra={})=>({status,executed:false,stored:false,formalOutcome:null,...extra});
 if(!dir)return result('not-configured');
 let index;
 try{index=await readPrivateBatchIndex(dir);}catch(e){return result(e.code==='ENOENT'?'index-not-retained':'invalid-index');}
 let valid=0,invalid=0,validDocuments=0,seenKeys=0,unseenKeys=0;
 const all=new Set();
 for(const batch of index.batches){
  try{
   const {append,verify}=await readIndexedBatch(dir,batch);
   const original=decode?.(append);
   check(original&&original.tag===batch.tag&&original.docs.length===batch.size&&original.pair.verify===verify);
   const keys=original.docs.map(d=>d.document_key);
   check(keys.every(k=>!all.has(k))&&new Set(keys).size===keys.length);
   keys.forEach(k=>all.add(k));
   valid++;validDocuments+=keys.length;
   if(seen)for(const key of keys){if(seen.has(key))seenKeys++;else unseenKeys++;}
  }catch{invalid++;}
 }
 return result(invalid?'partial-local-review':valid?'exact-readback-needed':'empty-index',{
  batches:index.batches.length,valid,invalid,documents:index.documents,validDocuments,
  ...(seen?{seenKeys,unseenKeys}:{}),receiptCount:0});
}
