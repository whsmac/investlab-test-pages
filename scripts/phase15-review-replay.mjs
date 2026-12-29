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
// The rolling checkpoint contains the complete last staged private candidate, not
// a DB receipt or a new candidate. It lets the next run reuse the most recent
// run directory even when that run had nothing new to stage.
export const REVIEW_STATE_FILE='review-replay-state.json';
export function reviewReplayState(entries,now=new Date()){
 const at=now.toISOString(),items={};
 for(const [feed,p] of Object.entries(entries)){
  if(!Object.hasOwn(names,feed))throw Error('unknown review feed');
  const key=identity(feed,p);
  if(key&&(!p.reviewIdentity||p.reviewIdentity===key)&&Date.parse(p.retrievedAt)<=Date.parse(at))
   items[feed]={...p,reviewIdentity:key};
 }
 return {format:'P15_REVIEW_REPLAY_STATE_1',asOf:at,stored:false,items};
}
async function readPrivateJson(path,max){
 const meta=await stat(path);
 if(!meta.isFile()||meta.size<=0||meta.size>max)throw Error('invalid review file');
 const bytes=await readFile(path);if(bytes.length!==meta.size)throw Error('review file changed');
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export async function priorReviewFile(dir,feed){
 if(!Object.hasOwn(names,feed))throw Error('unknown review feed');
 if(!dir)return null;
 try{
  try{return await readPrivateJson(join(dir,names[feed]),262144);}
  catch(e){if(e.code!=='ENOENT')return null;}
  const state=await readPrivateJson(join(dir,REVIEW_STATE_FILE),524288);
  if(state?.format!=='P15_REVIEW_REPLAY_STATE_1'||state.stored!==false||!validTime(state.asOf)||
     !state.items||typeof state.items!=='object'||Array.isArray(state.items)||
     Object.keys(state.items).some(k=>!Object.hasOwn(names,k)))return null;
  const prior=state.items[feed],key=identity(feed,prior);
  return key&&prior.reviewIdentity===key&&Date.parse(prior.retrievedAt)<=Date.parse(state.asOf)?prior:null;
 }catch{return null;}
}
