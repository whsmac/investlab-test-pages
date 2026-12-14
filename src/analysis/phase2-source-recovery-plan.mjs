// Read-only recovery planning. Actual byte inspection is a historical checkpoint, not a live file scan.
import {PRIOR_ORIGINAL_CANDIDATES,PRIOR_INDEX_COVERAGE} from './phase2-event-source-queue.mjs';
export const RECOVERY_CHECKPOINT_DATE='2026-12-15';
export const RECOVERY_REAUDIT=Object.freeze([{"name":"VIX_History.csv","indicatorId":"I10","bytes":475879,"sha256":"78d57dbee431ece410b33312b85854152107f072e2ccf743a3a12abe3112eb06","rows":9336,"first":"1990-01-02","last":"2026-12-11","duplicateDates":0,"strictAscending":true,"weekendRows":0,"closeMissingOrInvalid":0,"ohlcFlagged":47,"scope2000":{"rows":6812,"closeMissingOrInvalid":0,"ohlcFlagged":4}},{"name":"VXN_History.csv","indicatorId":"I11","bytes":221409,"sha256":"96cf9f18a0d4c19b5e36f58cd553a548d45ff63da6ce1a8f94d1b5d2ee153409","rows":4341,"first":"2009-09-14","last":"2026-12-11","duplicateDates":0,"strictAscending":true,"weekendRows":0,"closeMissingOrInvalid":0,"ohlcFlagged":0,"scope2000":{"rows":4341,"closeMissingOrInvalid":0,"ohlcFlagged":0}}].map(x=>Object.freeze({...x,scope2000:Object.freeze(x.scope2000)})));
const req=(v,m)=>{if(!v)throw Error(m);};
const rights=Object.freeze(['source-identity','exact-series-definition','local-research-rights','automated-access-rights','sharing-rights','release-and-vintage','official-calendar-if-applicable','independent-backup','quality-review']);
export function buildOriginalRecoveryPlan(indicators,acquisition){
 req(Array.isArray(indicators)&&indicators.length===40&&Array.isArray(acquisition?.plans)&&acquisition.plans.length===40,'40개 지표 계획 필요');
 const files=PRIOR_ORIGINAL_CANDIDATES.map(x=>{
  const audit=RECOVERY_REAUDIT.find(a=>a.name===x.name);
  return {name:x.name,indicatorIds:[...x.indicators],source:x.source,priorLocation:x.location,state:audit?'session-bytes-reaudited':'not-located-in-search',audit:audit?{...audit,scope2000:{...audit.scope2000}}:null,action:audit?'review-quality-rights-and-backup':'locate-existing-original-before-collection',sourceVerified:false,rightsVerified:false,persistentBackupVerified:false,modelEligible:false};
 });
 const plans=acquisition.plans.map(p=>({indicatorId:p.indicatorId,method:p.method,frequency:p.frequency,existingFileNames:files.filter(f=>f.indicatorIds.includes(p.indicatorId)).map(f=>f.name),dependencies:[...p.dependencies],candidateRoute:p.directPage??p.registryPage,action:files.some(f=>f.indicatorIds.includes(p.indicatorId))?'resolve-existing-recovery':p.dependencies.length?'validate-components-and-freeze-method':'define-source-and-check-rights',automaticCollectionAllowed:false}));
 // Shared prior filename is a single recovery job. Do not merge distinct original versions merely because their source matches.
 const recoveryJobs=files.map(x=>({name:x.name,indicatorIds:[...x.indicatorIds],action:x.action,state:x.state}));
 const additionalPlans=plans.filter(x=>!x.existingFileNames.length);
 return {asOf:RECOVERY_CHECKPOINT_DATE,files,recoveryJobs,plans,additionalPlans,counts:{priorFiles:files.length,sessionReauditedFiles:files.filter(f=>f.audit).length,notLocatedFiles:files.filter(f=>!f.audit).length,sessionReauditedIndicators:new Set(files.filter(f=>f.audit).flatMap(f=>f.indicatorIds)).size,additionalIndicators:additionalPlans.length,independentlyVerifiedIndicators:0},indexHistory:{NDX:{...PRIOR_INDEX_COVERAGE.NDX},SPX:{...PRIOR_INDEX_COVERAGE.SPX},priorRecoveryOnly:true,persistentBackupVerified:false},rightsChecklist:[...rights],absenceProven:false,automaticCollectionAllowed:false,modelEligible:false};
}
