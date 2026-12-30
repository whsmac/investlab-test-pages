// Verify the current run's durable diagnostic handoff before clearing its
// registration. Only local, already-written metadata; no account receipts.
import {join} from 'node:path';
import {readCollectorJson} from './phase15-local-input.mjs';
import {recoverIntakeAuditHistory} from './phase15-intake-audit-recovery.mjs';
import {recoverPublicHistory} from './phase15-public-history-recovery.mjs';
const LIMIT=2*1024*1024;
export async function verifyCurrentReviewCompletion(dir,{completedAt,intakeHistory,publicHistory,publicRequired=false}={}){
 const now=new Date(completedAt);
 if(!Number.isFinite(+now)||now.toISOString()!==completedAt||typeof publicRequired!=='boolean')return 'current-review-invalid';
 try{
  const audit=await readCollectorJson(join(dir,'tracker-intake-audit.json'),LIMIT,{privateFile:true});
  if(audit.completedAt!==completedAt)return 'current-intake-audit-not-retained';
  const recovered=await recoverIntakeAuditHistory({history:intakeHistory},[dir],{now});
  if(recovered.status!=='already-indexed'||recovered.duplicates!==1)return 'current-intake-audit-not-retained';
 }catch{return 'current-intake-audit-not-retained';}
 if(publicRequired){
  const recovered=await recoverPublicHistory({history:publicHistory},[dir],{now,allowDraftFallback:false});
  if(recovered.status!=='already-contained'||recovered.duplicates!==1)return 'current-public-history-not-retained';
 }
 return 'current-review-retained';
}
