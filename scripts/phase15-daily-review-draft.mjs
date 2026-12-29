// Offline staging bridge from an existing runner audit to the daily review record.
// No fetch, account connection, ledger append, success inference or receipt creation.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {projectIntakeAudit} from './phase15-intake-audit.mjs';
import {dailyReviewWorklist,prepareTrackerDailyRun} from '../src/market/phase15-daily-review.mjs';
const check=x=>{if(!x)throw Error('invalid-daily-review-draft');};
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
export function prepareDailyReviewDraft({audit,completedAt,reviewedAt=completedAt,confirmed=[],publicNotes=[]}={}){
 check(utc(completedAt)&&utc(reviewedAt)&&reviewedAt>=completedAt&&kst(reviewedAt)===kst(completedAt)&&Array.isArray(confirmed));
 const projected=projectIntakeAudit(audit,{completedAt});
 const publicResearch=preparePublicResearchNotes({completedAt:reviewedAt,items:publicNotes}),researchIds=new Set(publicResearch.items.map(r=>r.id));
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
  action:checks.length?'review-existing-audit':researchIds.has(proposed.id)?'review-public-reference':otherPath?'review-existing-route':'review-public-source',otherPath,checks}));
 return {format:'P15_DAILY_REVIEW_DRAFT_1',notRecorded:true,stored:false,formalOutcome:null,auditCompletedAt:completedAt,
  suppliedDecisions:confirmed.length,confirmedIds:[...known.keys()],trackerAudit:projected,...(publicResearch.items.length?{publicResearch}:{}),followups,draft};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{console.log(JSON.stringify(prepareDailyReviewDraft(JSON.parse(readFileSync(0,'utf8'))),null,2));}
 catch{console.error('일일 점검 준비표 입력 오류');process.exitCode=1;}
}
