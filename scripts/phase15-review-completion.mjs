// Verify the current run's durable diagnostic handoff before clearing its
// registration. Only local, already-written metadata; no account receipts.
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
import {recoverIntakeAuditHistory} from './phase15-intake-audit-recovery.mjs';
import {recoverPublicHistory} from './phase15-public-history-recovery.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory,samePublicResearchContent} from '../src/market/phase15-public-research-history.mjs';
const LIMIT=2*1024*1024;
export async function verifyCurrentReviewCompletion(dir,{completedAt,intakeHistory,publicHistory,publicExpected,publicRequired=false}={}){
 const now=new Date(completedAt);
 if(!Number.isFinite(+now)||now.toISOString()!==completedAt||typeof publicRequired!=='boolean')return 'current-review-invalid';
 try{
  const audit=await readCollectorJson(join(dir,'tracker-intake-audit.json'),LIMIT,{privateFile:true});
  if(audit.completedAt!==completedAt)return 'current-intake-audit-not-retained';
  const recovered=await recoverIntakeAuditHistory({history:intakeHistory},[dir],{now});
  if(recovered.status!=='already-indexed'||recovered.duplicates!==1)return 'current-intake-audit-not-retained';
 }catch{return 'current-intake-audit-not-retained';}
 if(publicRequired){
  // The actual runner knows the exact history it attempted to retain. A
  // valid but older subset may be contained in the checkpoint, yet it is
  // not evidence that this run retained all of its expected references.
  if(publicExpected!==undefined){
   try{
    await assertPrivateRunDir(dir);
    const recorded=parsePublicResearchHistory(await readCollectorJson(join(dir,'tracker-public-research-history.json'),LIMIT,{privateFile:true}),+now);
    const expected=parsePublicResearchHistory(publicExpected,+now);
    const checkpoint=parsePublicResearchHistory(publicHistory,+now);
    const merged=mergePublicResearchHistory([checkpoint,recorded],{knownAt:completedAt});
    if(!samePublicResearchContent(recorded,expected)||!samePublicResearchContent(checkpoint,merged))return 'current-public-history-not-retained';
    return 'current-review-retained';
   }catch{return 'current-public-history-not-retained';}
  }
  const recovered=await recoverPublicHistory({history:publicHistory},[dir],{now,allowDraftFallback:false});
  if(recovered.status!=='already-contained'||recovered.duplicates!==1)return 'current-public-history-not-retained';
 }
 return 'current-review-retained';
}
