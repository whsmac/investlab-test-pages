// Recover only previously generated public-reference metadata in registered
// private runs. No network, source approval, market observations or receipts.
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorText} from './phase15-local-input.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {intakeRunRecord} from './phase15-intake-run-history.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory,samePublicResearchContent} from '../src/market/phase15-public-research-history.mjs';
const LIMIT=2*1024*1024,MAX_READ=32*1024*1024;
const check=x=>{if(!x)throw Error('invalid-public-history-recovery');};
export async function recoverPublicHistory(initial,dirs,{now=new Date(),allowDraftFallback=true}={}){
 const base=initial.history??null;
 const result=(status,extra={})=>({status,history:base,recovered:0,duplicates:0,stored:false,...extra});
 if(initial.status==='checkpoint-invalid')return result('prior-invalid-retained');
 if(!dirs.length)return result('not-configured');
 try{
  const unique=[...new Set(dirs)],knownAt=now.toISOString();
  check(unique.length<=129);
  let history=base,recovered=0,duplicates=0,bytes=0;
  for(const dir of unique){
   await assertPrivateRunDir(dir);
   async function read(name){
    const body=await readCollectorText(join(dir,name),LIMIT,{privateFile:true});
    bytes+=Buffer.byteLength(body);check(bytes<=MAX_READ);
    return JSON.parse(body);
   }
   let prior;
   try{prior=parsePublicResearchHistory(await read('tracker-public-research-history.json'),+now);}
   catch(e){
    // A crash between writing the draft and its separate public history can
    // leave the same validated metadata in the draft. Never override a
    // corrupt canonical file or count the fallback as current-run completion.
    if(e.code!=='ENOENT')throw e;
    if(!allowDraftFallback)continue;
    let draft;
    try{draft=await read('tracker-daily-review-draft.json');}
    catch(error){if(error.code==='ENOENT')continue;throw error;}
    if(!['P15_DAILY_REVIEW_DRAFT_2','P15_DAILY_REVIEW_DRAFT_3'].includes(draft?.format)){
     if(draft?.format==='P15_DAILY_REVIEW_DRAFT_1'&&!Object.hasOwn(draft,'publicHistory'))continue;
     throw Error('invalid-public-history-draft');
    }
    const parsed=parseIntakeAuditPreview(draft,+now);
    check(parsed.researchHistory&&parsed.reviewDraft?.suppliedDecisions===0&&parsed.reviewDraft.reviewedAt===parsed.completedAt&&draft.trackerAudit?.completedAt===parsed.completedAt);
    const actual=intakeRunRecord(await read('tracker-intake-audit.json'));
    const embedded=intakeRunRecord(draft.trackerAudit);
    check(actual.completedAt===embedded.completedAt&&actual.projectionDigest===embedded.projectionDigest);
    prior=parsed.researchHistory;
   }
   const merged=history?mergePublicResearchHistory([history,prior],{knownAt}):prior;
   check(Buffer.byteLength(JSON.stringify(merged)+'\n')<=LIMIT);
   if(samePublicResearchContent(history,merged))duplicates++;else{recovered++;history=merged;}
  }
  return result(recovered?'recovered':duplicates?'already-contained':'no-history',{history,recovered,duplicates});
 }catch{return result('public-history-recovery-review-required');}
}
export const publicHistoryRecoverySummary=({status,recovered,duplicates})=>({status,recovered,duplicates,stored:false});
