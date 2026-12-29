// Local-only handoff files for the already-created collector run folder.
// No new provider requests, write receipts, account updates, or ledger append.
import {writeFile} from 'node:fs/promises';
import {readCollectorJson} from './phase15-local-input.mjs';
import {parsePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareDailyReviewDraft} from './phase15-daily-review-draft.mjs';
// Optional *local* previous review file. Failure never prevents the normal
// collector or its unlinked audit handoff; no path or raw payload in stdout.
export async function readRunPublicHistory(path,{knownAt}={}){
 if(!path)return {status:'not-supplied',history:null};
 try{
  const now=Date.parse(knownAt);
  if(!Number.isFinite(now))throw Error('invalid-history-time');
  const history=parsePublicResearchHistory(await readCollectorJson(path),now);
  return {status:'loaded',history};
 }catch{return {status:'invalid-or-unreadable',history:null};}
}
export async function readRunPublicReviewInputs(historyPath,notesPath,{knownAt}={}){
 const prior=await readRunPublicHistory(historyPath,{knownAt});
 const result={history:prior.history,historyStatus:prior.status,notesStatus:'not-supplied',mergeStatus:'not-requested'};
 if(!notesPath)return result;
 let note;
 try{
  note=parsePublicResearchNotes(await readCollectorJson(notesPath),Date.parse(knownAt));
  if(note.checkedOn!==new Date(Date.parse(knownAt)+9*3600000).toISOString().slice(0,10))throw Error('not-current-day');
  result.notesStatus='loaded';
 }catch{return {...result,notesStatus:'invalid-or-wrong-day'};}
 if(prior.status==='invalid-or-unreadable')return {...result,mergeStatus:'prior-unavailable-not-merged'};
 try{
  const history=mergePublicResearchHistory(prior.history?[prior.history,note]:[note],{knownAt});
  if(Buffer.byteLength(JSON.stringify(history))>2*1024*1024)throw Error('history-export-size');
  return {...result,history,mergeStatus:prior.history?'merged':'notes-only'};
 }catch{return {...result,mergeStatus:'merge-failed-prior-retained'};}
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
  if(draft.publicHistory){
   const name='tracker-public-research-history.json',content=JSON.stringify(draft.publicHistory)+'\n';
   if(Buffer.byteLength(content)>2*1024*1024)throw Error('history-export-size');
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
