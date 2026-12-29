// Local-only handoff files for the already-created collector run folder.
// No new provider requests, write receipts, account updates, or ledger append.
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareDailyReviewDraft} from './phase15-daily-review-draft.mjs';
export async function writeRunReviewArtifacts(dir,{audit,completedAt}={}){
 const files=[];
 try{
  const draft=prepareDailyReviewDraft({audit,completedAt});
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
