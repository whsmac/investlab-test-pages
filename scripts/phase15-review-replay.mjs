// Only a prior private staged file may suppress a byte-equivalent candidate.
// It is never an account receipt. A missing, invalid or changed handoff restages.
import {fngConflictFields,fngReports,fngDistinctReports,FNG_MAX_PRIOR_REPORTS} from '../src/market/phase15-fng-conflicts.mjs';
import {MEMORY_SPOT_MAX_PRIOR_REPORTS,memorySpotRowsKey} from '../src/market/phase15-memory-spot-conflicts.mjs';
import {FINRA_MAX_PRIOR_REPORTS,FINRA_MAX_OLDER_REPORTS,finraReport,finraEditionKey,finraCoordinates,validFinraOlderTimes} from '../src/market/phase15-finra-conflicts.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {createHash} from 'node:crypto';
import {readCollectorJson} from './phase15-local-input.mjs';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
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
function validOlderFinra(p,at){
 if(!validFinraOlderTimes(p,at))return false;
 if(!p.olderReports?.length)return true;
 try{parseReviewPreview(p,'finra',Date.parse(at));return true;}catch{return false;}
}
const cdxCoordinate=rows=>JSON.stringify(rows.map(r=>[r.id,r.value,r.unit,r.kind,r.equivalentSpread??null,r.spreadUnit??null,r.spreadKind??null]).sort((a,b)=>a[0].localeCompare(b[0])));
const cdxComparisonKey=p=>JSON.stringify([(p.uncovered??[]).slice().sort(),(p.mismatch??[]).slice().sort()]);
const boardKey=g=>g.id+'|'+g.board;
const groupTime=(g,p)=>g.reviewRetrievedAt??p.retrievedAt;
const validGroups=p=>Array.isArray(p?.groups)&&p.groups.length>=1&&p.groups.length<=3&&
 p.groups.every(g=>g&&typeof g.id==='string'&&typeof g.board==='string'&&Number.isFinite(Date.parse(g.asOf))&&
 validTime(groupTime(g,p))&&Date.parse(g.asOf)<=Date.parse(groupTime(g,p))&&Date.parse(groupTime(g,p))<=Date.parse(p.retrievedAt)&&Array.isArray(g.rows))&&
 new Set(p.groups.map(boardKey)).size===p.groups.length;
const sameGroup=(a,b)=>{const {reviewRetrievedAt:ta,...x}=a,{reviewRetrievedAt:tb,...y}=b;
 return identity('memory-spot',{format:formats['memory-spot'],stored:false,retrievedAt:'2026-12-29T00:00:00.000Z',groups:[x]})===
 identity('memory-spot',{format:formats['memory-spot'],stored:false,retrievedAt:'2026-12-29T00:00:00.000Z',groups:[y]});};
// An out-of-order *raw* report may already be one of the retained alternatives.
// Suppress only a matching observed edition, not a new comparison or conflict.
function alreadyRetainedEdition(feed,pending,prior){
 try{
  if(pending.kind!==prior.kind||pending.gap||pending.conflictOverflow||pending.olderConflictOverflow)return false;
  parseReviewPreview(pending,feed,Date.parse(pending.retrievedAt));
  if(feed==='finra'){
   if(pending.source!==prior.source||pending.unit!==prior.unit||pending.previousReports?.length||pending.olderReports?.length)return false;
   const key=finraEditionKey(pending);
   return [...(prior.previousReports??[]),...(prior.olderReports??[])].some(r=>finraEditionKey(r)===key);
  }
  if(feed==='memory-spot'){
   if(pending.source!==prior.source||pending.unit!==prior.unit||!validGroups(pending)||!validGroups(prior))return false;
   return pending.groups.every(g=>!g.previousReports?.length&&!g.conflictOverflow&&prior.groups.some(p=>
    boardKey(p)===boardKey(g)&&p.asOf===g.asOf&&p.status===g.status&&[p,...(p.previousReports??[])].some(r=>memorySpotRowsKey(r.rows)===memorySpotRowsKey(g.rows))));
  }
  if(feed==='cdx-note'){
   if(pending.source!==prior.source||pending.asOf!==prior.asOf||pending.previousReports?.length||
    cdxComparisonKey(pending)!==cdxComparisonKey(prior))return false;
   return (prior.previousReports??[]).some(r=>cdxCoordinate(r.rows)===cdxCoordinate(pending.rows));
  }
  if(feed==='fng-source'){
   if(pending.asOf!==prior.asOf||pending.missingDays!==prior.missingDays||pending.status==='same-date-conflict'||pending.previousRows||pending.additionalReports?.length)return false;
   return fngReports(prior).some(r=>r.source===pending.source&&JSON.stringify(r.rows)===JSON.stringify(pending.rows));
  }
 }catch{}
 return false;
}
export function planReviewReplay(feed,pending,prior=null){
 if(!Object.hasOwn(names,feed))throw Error('unknown review feed');
 if(!pending)return {pending:null,audit:null,carry:trusted(feed,prior)?prior:null};
 const key=identity(feed,pending),priorOk=trusted(feed,prior);
 const comparable=priorOk&&key&&Date.parse(prior.retrievedAt)<=Date.parse(pending.retrievedAt);
 // A late-arriving prior response must not overwrite an independently staged
 // newer retrieval, even where a provider reuses the same observation date.
 if(priorOk&&key&&Date.parse(prior.retrievedAt)>Date.parse(pending.retrievedAt)){
  const exact=identity(feed,prior)===key,retained=!exact&&alreadyRetainedEdition(feed,pending,prior),same=exact||retained;
  const status=retained?(feed==='finra'?(prior.olderReports??[]).some(r=>finraEditionKey(r)===finraEditionKey(pending))?'older-edition-already-staged':'unresolved-monthly-edition-conflict':feed==='memory-spot'?'unresolved-same-session-conflict':'unresolved-same-date-conflict'):exact?'pending-already-staged':'older-retrieval-review';
  return {pending:same?null:sign(feed,pending),carry:prior,audit:{feed,status,stored:false}};
 }
 // A new session on one board must not discard a pending observation on another.
 // Only delta boards are staged; a carried board keeps its own actual retrieval time.
 if(feed==='memory-spot'&&comparable&&validGroups(pending)&&validGroups(prior)&&pending.source===prior.source&&pending.unit===prior.unit&&pending.kind===prior.kind){
  const old=new Map(prior.groups.map(g=>[boardKey(g),{...g,reviewRetrievedAt:groupTime(g,prior)}]));
  const delta=[],behind=[],conflicts=[],overflow=[];
  for(const g of pending.groups){
   const k=boardKey(g),p=old.get(k);
   if(p&&Date.parse(g.asOf)<Date.parse(p.asOf)){behind.push(g.board);continue;}
   if(p&&g.asOf===p.asOf){
    const history=p.previousReports??[],key=memorySpotRowsKey(g.rows);
    if(key===memorySpotRowsKey(p.rows)||history.some(r=>memorySpotRowsKey(r.rows)===key)){
     if(history.length)conflicts.push(g.board);
     continue;
    }
    if(history.length>=MEMORY_SPOT_MAX_PRIOR_REPORTS){
     // Keep the complete bounded history; the additional alternative is
     // still available in the separate pending file for this run.
     overflow.push(g.board);delta.push({...g,reviewRetrievedAt:groupTime(g,pending),conflictOverflow:true});
     continue;
    }
    const fresh={...g,reviewRetrievedAt:groupTime(g,pending),previousReports:[...history,{retrievedAt:groupTime(p,prior),rows:p.rows}]};
    conflicts.push(g.board);old.set(k,fresh);delta.push(fresh);continue;
   }
   if(p&&sameGroup(p,g))continue;
   const fresh={...g,reviewRetrievedAt:groupTime(g,pending)};old.set(k,fresh);delta.push(fresh);
  }
  const changed=delta.some(g=>!g.conflictOverflow);
  const carried=sign(feed,{...pending,groups:[...old.values()],retrievedAt:pending.retrievedAt});
  const next=delta.length?sign(feed,{...pending,groups:delta}):null;
  const scoped=overflow.length?overflow:conflicts.length?conflicts:next?delta.map(g=>g.board):behind.length?behind:pending.groups.map(g=>g.board);
  const ids=[...new Set(pending.groups.filter(g=>scoped.includes(g.board)).map(g=>g.id))];
  return {pending:next,carry:changed?carried:prior,audit:{feed,ids,status:overflow.length?'same-session-conflict-capacity':conflicts.length?(next?'same-session-conflict':'unresolved-same-session-conflict'):next?'pending-stage':behind.length?'source-behind-staged':'pending-already-staged',reviewIdentity:next?.reviewIdentity??prior.reviewIdentity??identity(feed,prior),stored:false,...(behind.length?{olderBoards:behind}:{}),...(conflicts.length?{conflictBoards:conflicts}:{}),...(overflow.length?{overflowBoards:overflow}:{})}};
 }
 // A later download may serve a stale FINRA table. Keep later staged months
 // available; changed older values still get a separate review delta.
 if(feed==='finra'&&comparable&&Array.isArray(prior.additions)&&Array.isArray(pending.additions)&&Array.isArray(prior.revisions)&&Array.isArray(pending.revisions)&&
    prior.source===pending.source&&prior.unit===pending.unit&&prior.kind===pending.kind&&
    prior.additions.length&&(!pending.additions.length||pending.additions[0][0]<prior.additions[0][0])){
  const older=prior.olderReports??[];
  if(!validOlderFinra(prior,pending.retrievedAt))return {pending:sign(feed,pending),carry:prior,audit:{feed,status:'older-edition-time-review',stored:false}};
  const current=finraEditionKey(pending);
  if([...older,...(prior.previousReports??[])].some(r=>finraEditionKey(r)===current))
   return {pending:null,carry:prior,audit:{feed,status:'older-edition-already-staged',stored:false}};
  const old=new Map(prior.additions);
  const changed=pending.additions.some(([m,v])=>old.get(m)!==v)||
   pending.revisions.some(r=>!prior.revisions.some(x=>x.month===r.month&&x.previous===r.previous&&x.reported===r.reported));
  if(!changed)return {pending:null,carry:prior,audit:{feed,status:'source-behind-staged',stored:false}};
  if(older.length>=FINRA_MAX_OLDER_REPORTS)return {pending:sign(feed,{...pending,olderConflictOverflow:true}),carry:prior,audit:{feed,status:'older-edition-review-capacity',stored:false}};
  // Preserve the newest edition's actual retrieval time; older revisions have
  // their own retrieval time and never replace or become the latest months.
  const carry=sign(feed,{...prior,olderReports:[...older,finraReport(pending)]});
  return {pending:sign(feed,pending),carry,audit:{feed,status:'older-edition-review',stored:false}};
 }
 // Preserve same/latest-month changed editions during review; an ordinary
 // new month with unchanged previous values does not create a conflict.
 if(feed==='finra'&&comparable&&Array.isArray(prior.additions)&&Array.isArray(pending.additions)&&Array.isArray(prior.revisions)&&Array.isArray(pending.revisions)&&
    pending.source===prior.source&&pending.unit===prior.unit&&pending.kind===prior.kind){
  const history=prior.previousReports??[],older=prior.olderReports??[],current=finraEditionKey(pending),old=finraEditionKey(prior);
  if(!validOlderFinra(prior,pending.retrievedAt))return {pending:sign(feed,pending),carry:prior,audit:{feed,status:'older-edition-time-review',stored:false}};
  const retain=older.length?{olderReports:older}:{};
  if(older.length&&current===old&&!history.length)return {pending:null,carry:prior,audit:{feed,status:'pending-already-staged',stored:false}};
  if(history.length&&(current===old||history.some(r=>finraEditionKey(r)===current)))
   return {pending:null,carry:prior,audit:{feed,status:'unresolved-monthly-edition-conflict',stored:false}};
  const values=finraCoordinates(pending);
  const changed=[...finraCoordinates(prior)].some(([m,v])=>values.get(m)!==v);
  if(changed){
   if(history.length>=FINRA_MAX_PRIOR_REPORTS)return {pending:sign(feed,{...pending,conflictOverflow:true}),carry:prior,audit:{feed,status:'monthly-edition-conflict-capacity',stored:false}};
   const next=sign(feed,{...pending,previousReports:[...history,finraReport(prior)],...retain});
   return {pending:next,carry:next,audit:{feed,status:'monthly-edition-conflict',stored:false}};
  }
  if(history.length&&current!==old){
   const next=sign(feed,{...pending,previousReports:history,...retain});
   return {pending:next,carry:next,audit:{feed,status:'monthly-edition-conflict',stored:false}};
  }
  if(older.length){
   const next=sign(feed,{...pending,...retain});
   return {pending:next,carry:next,audit:{feed,status:'pending-stage',stored:false}};
  }
 }
 if(feed==='fng-source'&&comparable&&pending.asOf<prior.asOf)return {pending:null,carry:prior,audit:{feed,status:'source-behind-staged',stored:false}};
 if(feed==='fng-source'&&comparable&&pending.asOf===prior.asOf){
  const previous=fngDistinctReports(fngReports(prior)),incoming=fngDistinctReports(fngReports(pending));
  const oldKeys=new Set(previous.map(r=>JSON.stringify(r.rows)));
  const novel=incoming.some(r=>!oldKeys.has(JSON.stringify(r.rows)));
  const all=fngDistinctReports([...previous,...incoming]);
  if(prior.status==='same-date-conflict'&&!novel)return {pending:null,carry:prior,audit:{feed,status:'unresolved-same-date-conflict',stored:false}};
  if(all.length>FNG_MAX_PRIOR_REPORTS+1){
   // Preserve the full rolling history, retain the new conflicting report as a separate
   // private delta. The old checkpoint is never replaced by a smaller history.
   return {pending:sign(feed,{...pending,status:'same-date-conflict',writeInput:null,
    ...fngConflictFields(pending,incoming.length>1?incoming:[...incoming,previous[0]])}),
    carry:prior,audit:{feed,status:'same-date-conflict-capacity',stored:false}};
  }
  if(all.length>1){
   const conflict=sign(feed,{...pending,...fngConflictFields(pending,all)});
   return {pending:conflict,carry:conflict,audit:{feed,status:'same-date-conflict',stored:false}};
  }
  if(pending.status===prior.status&&pending.missingDays===prior.missingDays)return {pending:null,carry:prior,audit:{feed,status:'pending-already-staged',stored:false}};

 }
 if(feed==='cdx-note'&&comparable){
  if(pending.asOf<prior.asOf)return {pending:null,carry:prior,audit:{feed,status:'source-behind-staged',stored:false}};
  if(pending.asOf===prior.asOf&&pending.source===prior.source&&Array.isArray(pending.rows)&&Array.isArray(prior.rows)){
   const latest=cdxCoordinate(pending.rows),old=cdxCoordinate(prior.rows);
   const history=Array.isArray(prior.previousReports)?prior.previousReports:[];
   const currentSame=latest===old,oldSame=history.some(r=>cdxCoordinate(r.rows)===latest);
   if(history.length&&(currentSame||oldSame)){
    // Identical quote coordinates can gain/lose typed coverage or mismatch evidence.
    // Keep the conflict, but stage a new comparison only when those flags change.
    if(cdxComparisonKey(pending)===cdxComparisonKey(prior))
     return {pending:null,carry:prior,audit:{feed,status:'unresolved-same-date-conflict',stored:false}};
    // If a known alternative reappears, rotate it to the latest actually
    // checked quote; preserve every distinct coordinate and the other dates.
    // The original edition is retained in previous immutable pending files.
    const previousReports=currentSame?history:[...history.filter(r=>cdxCoordinate(r.rows)!==latest),{retrievedAt:prior.retrievedAt,rows:prior.rows}];
    const next=sign(feed,{...pending,status:'revision-review',previousReports});
    return {pending:next,carry:next,audit:{feed,status:'same-date-conflict',stored:false}};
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
  if(key&&(!p.reviewIdentity||p.reviewIdentity===key)&&Date.parse(p.retrievedAt)<=Date.parse(at)&&(feed!=='finra'||validOlderFinra(p,at)))
   items[feed]={...p,reviewIdentity:key};
 }
 return {format:'P15_REVIEW_REPLAY_STATE_1',asOf:at,stored:false,items};
}
export async function priorReviewFile(dir,feed,{knownAt=null}={}){
 if(!Object.hasOwn(names,feed))throw Error('unknown review feed');
 if(!dir)return null;
 if(knownAt!==null){
  if(!validTime(knownAt))return null;
  try{await assertPrivateRunDir(dir);}catch{return null;}
 }
 const options={privateFile:knownAt!==null};
 const usable=p=>{
  if(knownAt===null)return true;
  if(!p||!validTime(p.retrievedAt)||p.retrievedAt>knownAt)return false;
  try{parseReviewPreview(p,feed,Date.parse(knownAt));return true;}catch{return false;}
 };
 let direct=null;
 try{direct=await readCollectorJson(join(dir,names[feed]),262144,options);}
 catch{direct=null;}
 // A damaged delta does not erase the independently validated rolling file.
 if(direct&&(!(feed==='finra'&&direct.gap)&&!trusted(feed,direct)||!usable(direct)))direct=null;
 try{
  const state=await readCollectorJson(join(dir,REVIEW_STATE_FILE),524288,options);
  if(state?.format!=='P15_REVIEW_REPLAY_STATE_1'||state.stored!==false||!validTime(state.asOf)||knownAt!==null&&state.asOf>knownAt||
     !state.items||typeof state.items!=='object'||Array.isArray(state.items)||
     Object.keys(state.items).some(k=>!Object.hasOwn(names,k)))return direct;
  const prior=state.items[feed],key=identity(feed,prior);
  if(!key||prior.reviewIdentity!==key||Date.parse(prior.retrievedAt)>Date.parse(state.asOf)||feed==='finra'&&!validOlderFinra(prior,state.asOf)||!usable(prior))return direct;
  if(!direct||trusted(feed,direct)&&Date.parse(direct.retrievedAt)<Date.parse(prior.retrievedAt)||feed==='finra'&&(direct.gap||direct.conflictOverflow===true&&prior.previousReports?.length===FINRA_MAX_PRIOR_REPORTS||prior.additions?.length&&(!direct.additions?.length||direct.additions[0][0]<prior.additions[0][0])))return prior;
  if(feed==='fng-source'&&trusted(feed,direct)&&direct.asOf===prior.asOf&&
    fngReports(prior).length===FNG_MAX_PRIOR_REPORTS+1)return prior;
  if(feed==='cdx-note'&&trusted(feed,direct)&&direct.asOf===prior.asOf&&
    Array.isArray(prior.previousReports)&&prior.previousReports.length===16)return prior;
  // Prefer the complete state only when it actually contains the direct delta.
  if(feed==='memory-spot'&&trusted(feed,direct)&&validGroups(direct)&&validGroups(prior)&&
    direct.source===prior.source&&direct.unit===prior.unit&&direct.kind===prior.kind&&
    direct.groups.every(g=>prior.groups.some(p=>boardKey(p)===boardKey(g)&&(g.conflictOverflow===true&&p.asOf===g.asOf&&p.previousReports?.length===MEMORY_SPOT_MAX_PRIOR_REPORTS||direct.retrievedAt===prior.retrievedAt&&sameGroup(p,g)&&groupTime(p,prior)===groupTime(g,direct)))))return prior;
  return direct;
 }catch{return direct;}
}

// Explicit previous run directory only. Inspect the same candidate selection
// that execution uses, never the directory contents or private candidate data.
export async function inspectReviewFallback(dir,{knownAt}={}){
 if(!dir)return {status:'not-supplied'};
 try{
  await assertPrivateRunDir(dir);
  if(!validTime(knownAt))throw Error('invalid-directory');
  const items=await Promise.all(Object.keys(names).map(feed=>priorReviewFile(dir,feed,{knownAt})));
  const usableFeeds=items.filter(Boolean).length;
  return {status:usableFeeds?'usable-candidates':'no-usable-candidates',usableFeeds};
 }catch{return {status:'invalid-or-unreadable'};}
}
