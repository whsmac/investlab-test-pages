// Sanitized diagnostic evidence from already parsed response metadata.
// No raw values, account identifiers, receipts or inferred formal outcomes.
const labels=Object.freeze({
 'conflicts':'상충 기록','gaps':'누락 구간','peer-gap':'비교 누락','revisions':'수정판',
 'pending-dates':'미확정 날짜','pending-tail':'미확정 후행 구간','pending':'원천 미확정',
 'partial':'부분 자료','sample-difference':'모집단 차이','metric-sample-difference':'지표별 표본 차이'
});
const count=x=>Number.isSafeInteger(x)&&x>0?x:Array.isArray(x)&&x.length?x.length:null;
export function projectReviewIssues(a){
 const result=[];
 for(const [key,value] of [['conflicts',a.conflicts],['gaps',a.gaps],['peer-gap',a.peerGap],['revisions',a.revisions],['pending-dates',a.pendingDates]]){
  const n=count(value);if(n!==null)result.push([key,n]);
 }
 for(const [key,value] of [['pending-tail',a.tailPending],['pending',a.pending],['partial',a.partial],['sample-difference',a.sampleDifference],['metric-sample-difference',a.metricSampleDifference]])
  if(value===true||key==='pending'&&typeof value==='string'&&value.length>0)result.push([key,null]);
 return result;
}
export function validReviewIssues(items){
 return Array.isArray(items)&&items.length>0&&items.length<=Object.keys(labels).length&&new Set(items.map(r=>r?.[0])).size===items.length&&items.every(r=>Array.isArray(r)&&r.length===2&&Object.hasOwn(labels,r[0])&&(['conflicts','gaps','peer-gap','revisions','pending-dates'].includes(r[0])?Number.isSafeInteger(r[1])&&r[1]>0:r[1]===null));
}
export const reviewIssueSummary=items=>(items??[]).map(([key,n])=>labels[key]+(n===null?'':(' '+n+'건'))).join(' · ');
export function auditCheckPriority(c){
 if(c.httpStatus)return 3;
 if(c.reason||c.reviewIssues?.length||c.differenceCount>0)return 2;
 return /(?:^|-)(?:conflict|discrepancy|review|retry|hold|unconfirmed|incomplete|capacity|failed)(?:-|$)/.test(c.status)?1:0;
}
