// Only a prior private staged file may suppress a byte-equivalent candidate.
// It is never an account receipt. A missing, invalid or changed handoff restages.
import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
const names=Object.freeze({finra:'finra-pending.json','memory-spot':'memory-spot-pending.json'});
const formats=Object.freeze({finra:'P15_FINRA_REVIEW_1','memory-spot':'P15_MEMORY_SPOT_REVIEW_1'});
const validTime=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
function identity(feed,p){
 if(!p||p.format!==formats[feed]||p.stored!==false||!validTime(p.retrievedAt))return null;
 // Gap-only candidates omit the actual missing rows; never suppress a gap report.
 if(feed==='finra'&&p.gap)return null;
 const {retrievedAt,reviewIdentity,...stable}=p;
 // Generated handoffs use fixed schemas. Object member order is immaterial,
 // whereas array order and every value, period, source and revision are material.
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?
  Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 return createHash('sha256').update(JSON.stringify(canonical(stable))).digest('hex');
}
export function planReviewReplay(feed,pending,prior=null){
 if(!Object.hasOwn(names,feed))throw Error('unknown review feed');
 if(!pending)return {pending:null,audit:null};
 const key=identity(feed,pending);
 const same=key&&identity(feed,prior)===key&&
  (!prior.reviewIdentity||prior.reviewIdentity===key)&&Date.parse(prior.retrievedAt)<=Date.parse(pending.retrievedAt);
 if(same)return {pending:null,audit:{feed,status:'pending-already-staged',reviewIdentity:key,stored:false}};
 return {pending:key?{...pending,reviewIdentity:key}:pending,audit:{feed,status:'pending-stage',reviewIdentity:key,stored:false}};
}
export async function priorReviewFile(dir,feed){
 if(!Object.hasOwn(names,feed))throw Error('unknown review feed');
 if(!dir)return null;
 try{
  const path=join(dir,names[feed]),meta=await stat(path);
  if(!meta.isFile()||meta.size<=0||meta.size>262144)return null;
  const bytes=await readFile(path);if(bytes.length!==meta.size)return null;
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }catch{return null;}
}
