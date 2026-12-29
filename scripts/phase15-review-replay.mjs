// Only a prior private staged file may suppress a byte-equivalent candidate.
// It is never an account receipt. A missing, invalid or changed handoff restages.
import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
const names=Object.freeze({finra:'finra-pending.json','memory-spot':'memory-spot-pending.json','cdx-note':'cdx-note-pending.json','fng-source':'fng-source-pending.json'});
const formats=Object.freeze({finra:'P15_FINRA_REVIEW_1','memory-spot':'P15_MEMORY_SPOT_REVIEW_1','cdx-note':'P15_CDX_NOTE_REVIEW_1','fng-source':'P15_FNG_SOURCE_REVIEW_1'});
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
const trusted=(feed,p)=>{const key=identity(feed,p);return !!(key&&(!p.reviewIdentity||p.reviewIdentity===key));};
const sign=(feed,p)=>({...p,reviewIdentity:identity(feed,p)});
const boardKey=g=>g.id+'|'+g.board;
const groupTime=(g,p)=>g.reviewRetrievedAt??p.retrievedAt;
const validGroups=p=>Array.isArray(p?.groups)&&p.groups.length>=1&&p.groups.length<=3&&
 p.groups.every(g=>g&&typeof g.id==='string'&&typeof g.board==='string'&&Number.isFinite(Date.parse(g.asOf))&&
 validTime(groupTime(g,p))&&Date.parse(g.asOf)<=Date.parse(groupTime(g,p))&&Date.parse(groupTime(g,p))<=Date.parse(p.retrievedAt)&&Array.isArray(g.rows))&&
 new Set(p.groups.map(boardKey)).size===p.groups.length;
const sameGroup=(a,b)=>{const {reviewRetrievedAt:ta,...x}=a,{reviewRetrievedAt:tb,...y}=b;
 return identity('memory-spot',{format:formats['memory-spot'],stored:false,retrievedAt:'2026-12-29T00:00:00.000Z',groups:[x]})===
 identity('memory-spot',{format:formats['memory-spot'],stored:false,retrievedAt:'2026-12-29T00:00:00.000Z',groups:[y]});};
export function planReviewReplay(feed,pending,prior=null){
 if(!Object.hasOwn(names,feed))throw Error('unknown review feed');
 if(!pending)return {pending:null,audit:null,carry:trusted(feed,prior)?prior:null};
 const key=identity(feed,pending),priorOk=trusted(feed,prior);
 const comparable=priorOk&&key&&Date.parse(prior.retrievedAt)<=Date.parse(pending.retrievedAt);
 // A new session on one board must not discard a pending observation on another.
 // Only delta boards are staged; a carried board keeps its own actual retrieval time.
 if(feed==='memory-spot'&&comparable&&validGroups(pending)&&validGroups(prior)&&pending.source===prior.source&&pending.unit===prior.unit&&pending.kind===prior.kind){
  const old=new Map(prior.groups.map(g=>[boardKey(g),{...g,reviewRetrievedAt:groupTime(g,prior)}]));
  const delta=[],behind=[];
  for(const g of pending.groups){
   const k=boardKey(g),p=old.get(k);
   if(p&&Date.parse(g.asOf)<Date.parse(p.asOf)){behind.push(g.board);continue;}
   if(p&&sameGroup(p,g))continue;
   const fresh={...g,reviewRetrievedAt:groupTime(g,pending)};old.set(k,fresh);delta.push(fresh);
  }
  const carried=sign(feed,{...pending,groups:[...old.values()],retrievedAt:pending.retrievedAt});
  const next=delta.length?sign(feed,{...pending,groups:delta}):null;
  return {pending:next,carry:delta.length?carried:prior,audit:{feed,status:next?'pending-stage':behind.length?'source-behind-staged':'pending-already-staged',reviewIdentity:next?.reviewIdentity??prior.reviewIdentity??identity(feed,prior),stored:false,...(behind.length?{olderBoards:behind}:{})}};
 }
 if(feed==='fng-source'&&comparable&&pending.asOf<prior.asOf)return {pending:null,carry:prior,audit:{feed,status:'source-behind-staged',stored:false}};
 if(feed==='fng-source'&&comparable&&pending.asOf===prior.asOf){
  const eq=JSON.stringify(pending.rows)===JSON.stringify(prior.rows);
  if(prior.status==='same-date-conflict'&&(eq||JSON.stringify(pending.rows)===JSON.stringify(prior.previousRows)))return {pending:null,carry:prior,audit:{feed,status:'unresolved-same-date-conflict',stored:false}};
  if(eq&&pending.status===prior.status&&pending.missingDays===prior.missingDays)return {pending:null,carry:prior,audit:{feed,status:'pending-already-staged',stored:false}};
  if(!eq){
   const conflict=sign(feed,{...pending,status:'same-date-conflict',writeInput:null,previousRows:prior.rows,previousSource:prior.source,previousRetrievedAt:prior.retrievedAt});
   return {pending:conflict,carry:conflict,audit:{feed,status:'same-date-conflict',stored:false}};
  }
 }
 if(feed==='cdx-note'&&comparable){
  if(pending.asOf<prior.asOf)return {pending:null,carry:prior,audit:{feed,status:'source-behind-staged',stored:false}};
  if(pending.asOf===prior.asOf&&pending.source===prior.source&&Array.isArray(pending.rows)&&Array.isArray(prior.rows)){
   const coordinate=rows=>JSON.stringify(rows.map(r=>[r.id,r.value,r.unit,r.kind,r.equivalentSpread??null,r.spreadUnit??null,r.spreadKind??null]).sort((a,b)=>a[0].localeCompare(b[0])));
   const latest=coordinate(pending.rows),old=coordinate(prior.rows);
   const history=Array.isArray(prior.previousReports)?prior.previousReports:[];
   const currentSame=latest===old,oldSame=history.some(r=>coordinate(r.rows)===latest);
   if(history.length&&(currentSame||oldSame)){
    // An already seen alternative must not silently resolve an unresolved conflict.
    return {pending:null,carry:prior,audit:{feed,status:'unresolved-same-date-conflict',stored:false}};
   }
   if(!currentSame){
    // Keep actual per-edition retrieval time and both original reported coordinates.
    // Bound the rolling preview. The newly seen full report still has a separate
    // pending file if the bound is reached, rather than silently dropping it.
    if(history.length>=16)return {pending:sign(feed,{...pending,status:'revision-review'}),carry:prior,audit:{feed,status:'same-date-conflict-capacity',stored:false}};
    const next=sign(feed,{...pending,status:'revision-review',previousReports:[...history,{retrievedAt:prior.retrievedAt,rows:prior.rows}]});
    return {pending:next,carry:next,audit:{feed,status:'same-date-conflict',stored:false}};
   }
  }
 }
 const same=comparable&&identity(feed,prior)===key;
 if(same)return {pending:null,carry:prior,audit:{feed,status:'pending-already-staged',reviewIdentity:key,stored:false}};
 const next=key?sign(feed,pending):pending;
 // Gap reports are still staged, but don't wipe the last usable FINRA candidate.
 return {pending:next,carry:key?next:priorOk?prior:null,audit:{feed,status:'pending-stage',reviewIdentity:key,stored:false}};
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
 let direct=null;
 try{direct=await readPrivateJson(join(dir,names[feed]),262144);}
 catch{direct=null;}
 // A damaged delta does not erase the independently validated rolling file.
 if(direct&&!(feed==='finra'&&direct.gap)&&!trusted(feed,direct))direct=null;
 if(direct&&feed==='finra'&&!direct.gap)return direct;
 try{
  const state=await readPrivateJson(join(dir,REVIEW_STATE_FILE),524288);
  if(state?.format!=='P15_REVIEW_REPLAY_STATE_1'||state.stored!==false||!validTime(state.asOf)||
     !state.items||typeof state.items!=='object'||Array.isArray(state.items)||
     Object.keys(state.items).some(k=>!Object.hasOwn(names,k)))return direct;
  const prior=state.items[feed],key=identity(feed,prior);
  if(!key||prior.reviewIdentity!==key||Date.parse(prior.retrievedAt)>Date.parse(state.asOf))return direct;
  if(!direct||feed==='finra'&&direct.gap)return prior;
  if(feed==='cdx-note'&&trusted(feed,direct)&&direct.asOf===prior.asOf&&
    Array.isArray(prior.previousReports)&&prior.previousReports.length===16)return prior;
  // Prefer the complete state only when it actually contains the direct delta.
  if(feed==='memory-spot'&&trusted(feed,direct)&&validGroups(direct)&&validGroups(prior)&&
    direct.source===prior.source&&direct.unit===prior.unit&&direct.kind===prior.kind&&
    direct.retrievedAt===prior.retrievedAt&&direct.groups.every(g=>prior.groups.some(p=>boardKey(p)===boardKey(g)&&sameGroup(p,g)&&groupTime(p,prior)===groupTime(g,direct))))return prior;
  return direct;
 }catch{return direct;}
}
