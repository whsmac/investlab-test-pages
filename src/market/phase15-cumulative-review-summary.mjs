// Metadata-only local handoff, never a receipt or acceptance session.
import {dailyReviewWorklist} from './phase15-daily-review.mjs';
import {validDay} from './phase15-model.mjs';
const ids=dailyReviewWorklist().map(x=>x.id),sections=['dram','ssd_nand'];
const fields=['inputRows','datedRows','unclassifiedRows','reportMatches','reportDifferences','reportConflicts','reportBasisGaps','historyGroups','historyComparedGroups','historyExceptionGroups','historyHeldGroups','localReportGroups','localReportComparedGroups','localReportExceptionGroups'];
const sectionFields=fields.slice(-3);
const countNames=['same','different','conflict','invalid','basisGap','localOnly','withheld'];
const nextNames=['tracker-input-missing','basis-review','review-exceptions','compare-existing-first'];
const validCount=x=>Number.isSafeInteger(x)&&x>=0&&x<=1_000_000;
const check=x=>{if(!x)throw Error('invalid-cumulative-review-summary');};
const exact=(o,keys)=>o&&typeof o==='object'&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const project=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]));
const counts=o=>project(o,countNames);
const range=o=>project(o,['days','first','last']);
const dateRange=(r,day)=>exact(r,['days','first','last'])&&validCount(r.days)&&(r.days===0?r.first===null&&r.last===null:
 validDay(r.first)&&validDay(r.last)&&r.first<=r.last&&r.last<=day&&(r.days===1)===(r.first===r.last));
const derivedNext=r=>r.inputRows===0?'tracker-input-missing':r.datedRows===0?'basis-review':r.reportDifferences||r.reportConflicts||r.reportBasisGaps||r.historyExceptionGroups||r.historyHeldGroups||r.localReportExceptionGroups||r.unclassifiedRows?'review-exceptions':'compare-existing-first';
export function prepareCumulativeReviewSummary(result){
 const w=result?.worklist;
 check(w?.total===47&&w.formalResult===null&&w.stored===false&&w.collectionExecuted===false&&result.formalResult===null&&result.formalAccepted===0);
 const projectLocal=r=>({...project(r,sectionFields),localReportCounts:counts(r.localReportCounts)});
 const raw={format:'P15_CUMULATIVE_REVIEW_SUMMARY_1',checkedOn:w.checkedOn,tracked:47,
  selectedFiles:result.selectedFiles,rawTrackerRows:result.rawTrackerRows,duplicateTrackerRows:result.duplicateTrackerRows,trackerTotal:result.trackerTotal,otherRows:w.otherRows,
  items:w.items.map(r=>({id:r.id,...project(r,fields),localReportCounts:counts(r.localReportCounts),observation:range(r.observation),edition:range(r.edition),next:r.next})),
  sections:w.sections.map(r=>({id:r.id,...projectLocal(r)})),formalResult:null,formalAccepted:0,collectionExecuted:false,stored:false};
 return parseCumulativeReviewSummary(raw,w.checkedOn);
}
export function parseCumulativeReviewSummary(raw,knownOn=new Date(Date.now()+9*3600000).toISOString().slice(0,10)){
 check(exact(raw,['format','checkedOn','tracked','selectedFiles','rawTrackerRows','duplicateTrackerRows','trackerTotal','otherRows','items','sections','formalResult','formalAccepted','collectionExecuted','stored'])&&
  raw.format==='P15_CUMULATIVE_REVIEW_SUMMARY_1'&&validDay(raw.checkedOn)&&validDay(knownOn)&&raw.checkedOn<=knownOn&&raw.tracked===47&&
  validCount(raw.selectedFiles)&&raw.selectedFiles>=1&&raw.selectedFiles<=40&&validCount(raw.rawTrackerRows)&&raw.rawTrackerRows<=100000&&raw.rawTrackerRows>0&&
  validCount(raw.duplicateTrackerRows)&&validCount(raw.trackerTotal)&&raw.trackerTotal>0&&raw.rawTrackerRows-raw.duplicateTrackerRows===raw.trackerTotal&&
  (raw.selectedFiles>1||raw.duplicateTrackerRows===0)&&validCount(raw.otherRows)&&raw.formalResult===null&&raw.formalAccepted===0&&raw.collectionExecuted===false&&raw.stored===false&&
  Array.isArray(raw.items)&&raw.items.length===47&&Array.isArray(raw.sections)&&raw.sections.length===2);
 const local=r=>exact(r.localReportCounts,countNames)&&countNames.every(k=>validCount(r.localReportCounts[k]))&&r.localReportComparedGroups<=r.localReportGroups&&r.localReportExceptionGroups<=r.localReportGroups&&
  (r.localReportGroups===0)===countNames.every(k=>r.localReportCounts[k]===0)&&
  (r.localReportComparedGroups===0)===(r.localReportCounts.same+r.localReportCounts.different===0)&&
  (r.localReportExceptionGroups===0)===['different','conflict','invalid','basisGap','withheld'].every(k=>r.localReportCounts[k]===0);
 for(const [i,r] of raw.items.entries()){
  check(exact(r,['id',...fields,'localReportCounts','observation','edition','next'])&&r.id===ids[i]&&fields.every(k=>validCount(r[k]))&&local(r)&&
   r.inputRows===r.datedRows+r.unclassifiedRows&&dateRange(r.observation,raw.checkedOn)&&dateRange(r.edition,raw.checkedOn)&&r.observation.days+r.edition.days<=r.datedRows&&
   r.historyComparedGroups<=r.historyGroups&&r.historyExceptionGroups<=r.historyGroups&&r.historyHeldGroups<=r.historyGroups&&nextNames.includes(r.next)&&derivedNext(r)===r.next);
 }
 for(const [i,r] of raw.sections.entries())check(exact(r,['id',...sectionFields,'localReportCounts'])&&r.id===sections[i]&&sectionFields.every(k=>validCount(r[k]))&&local(r));
 check(raw.items.reduce((n,r)=>n+r.inputRows,raw.otherRows)===raw.trackerTotal);
 return raw;
}
