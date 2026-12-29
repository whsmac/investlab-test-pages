// Offline staging bridge from an existing runner audit to the daily review record.
// No fetch, account connection, ledger append, success inference or receipt creation.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {parsePublicResearchHistory,mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {projectIntakeAudit} from './phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {intakeRoutePlan} from '../src/market/phase15-intake-route-plan.mjs';
import {currentPublicReferenceIds,reviewFollowup} from '../src/market/phase15-review-followup.mjs';
import {dailyReviewWorklist,prepareTrackerDailyRun} from '../src/market/phase15-daily-review.mjs';
const check=x=>{if(!x)throw Error('invalid-daily-review-draft');};
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
// Reuse the sanitized file saved by the runner instead of fetching raw source
// responses again. Reconstruct from validated fields, dropping arbitrary extras.
function reuseProjectedAudit(raw,completedAt){
 check(raw?.format==='P15_TRACKER_INTAKE_AUDIT_1'&&raw.completedAt===completedAt);
 const p=parseIntakeAuditPreview(raw,Date.parse(completedAt));
 const checks=rows=>rows.map(c=>({...c,availability:c.httpStatus===402?'payment-required':c.httpStatus===401?'authentication-required':c.httpStatus===403?'access-denied':c.httpStatus===429?'rate-limited':null,stored:false}));
 const items=intakeRoutePlan().map(r=>({id:r.id,label:r.label,mode:r.mode,plannedSource:r.source,checks:checks(p.items.get(r.id)),
  status:p.items.get(r.id).length?'audit-evidence-only':'no-account-audit',otherPath:r.reuseRoute??r.recurringRoute??null,stored:false,formalOutcome:null,omittedChecks:p.itemOmitted.get(r.id)}));
 const sections=[...p.sectionChecks].map(([id,rows])=>({id,stored:false,formalOutcome:null,checks:checks(rows),omittedChecks:p.sectionOmitted.get(id)}));
 check([...items,...sections].reduce((n,r)=>n+r.checks.length,0)<=240);
 return {format:raw.format,completedAt,stored:false,formalOutcome:null,items,...(raw.sections!==undefined?{sections}:{})};
}
export function prepareDailyReviewDraft({audit,trackerAudit,completedAt=trackerAudit?.completedAt,reviewedAt=completedAt,confirmed=[],publicNotes=[],publicHistory=null}={}){
 check(utc(completedAt)&&utc(reviewedAt)&&reviewedAt>=completedAt&&kst(reviewedAt)===kst(completedAt)&&Array.isArray(confirmed));
 check((audit===undefined)!==(trackerAudit===undefined));
 const projected=trackerAudit===undefined?projectIntakeAudit(audit,{completedAt}):reuseProjectedAudit(trackerAudit,completedAt);
 const publicResearch=preparePublicResearchNotes({completedAt:reviewedAt,items:publicNotes}),researchIds=new Set(publicResearch.items.map(r=>r.id));
 const history=publicHistory===null?null:publicResearch.items.length?mergePublicResearchHistory([publicHistory,publicResearch],{knownAt:reviewedAt}):parsePublicResearchHistory(publicHistory,Date.parse(reviewedAt));
 const historyIds=new Set(history?.references.map(r=>r.id)??[]);
 const todayIds=currentPublicReferenceIds(history,kst(reviewedAt));
 const followupContext={directIds:history?new Set():researchIds,todayIds,historyIds};

 const work=dailyReviewWorklist(),ids=new Set(work.map(r=>r.id));
 check(work.length===47&&ids.size===47&&confirmed.length<=47&&new Set(confirmed.map(r=>r?.id)).size===confirmed.length);
 const fields=['id','outcome','observedOn','sourceUrl','receiptKey'];
 check(confirmed.every(r=>r&&ids.has(r.id)&&Object.keys(r).length===fields.length&&fields.every(k=>Object.hasOwn(r,k))));
 const known=new Map(confirmed.map(r=>[r.id,r]));
 const review=work.map(w=>{
  const checks=projected.items.find(x=>x.id===w.id).checks;
  // Only express a confirmed decision supplied by the reviewer. Candidate generation,
  // reuse flags, failed HTTP calls, and source metadata do not establish final results.
  const proposed=known.get(w.id)??{id:w.id,outcome:w.mode==='offline'?'offline-only':'not-checked',observedOn:null,sourceUrl:null,receiptKey:null};
  return {proposed,checks,otherPath:projected.items.find(x=>x.id===w.id).otherPath,confirmed:known.has(w.id)};
 });
 const draft=prepareTrackerDailyRun({checkedOn:kst(reviewedAt),completedAt:reviewedAt,items:review.map(x=>x.proposed)});
 const followups=review.filter(r=>!r.confirmed&&r.proposed.outcome==='not-checked').map(({proposed,checks,otherPath})=>({id:proposed.id,
  action:reviewFollowup(proposed.id,checks,otherPath,followupContext),otherPath,checks}));
 return {format:history?(todayIds.size?'P15_DAILY_REVIEW_DRAFT_3':'P15_DAILY_REVIEW_DRAFT_2'):'P15_DAILY_REVIEW_DRAFT_1',notRecorded:true,stored:false,formalOutcome:null,auditCompletedAt:completedAt,
  suppliedDecisions:confirmed.length,confirmedIds:[...known.keys()],trackerAudit:projected,...(!history&&publicResearch.items.length?{publicResearch}:{}),...(history?{publicHistory:history}:{}),followups,draft};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log(JSON.stringify(prepareDailyReviewDraft(JSON.parse(readFileSync(0,'utf8'))),null,2));}
 catch{console.error('일일 점검 준비표 입력 오류');process.exitCode=1;}
}
