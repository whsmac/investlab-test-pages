import {fngSourceLimit} from '../src/market/phase15-fng-policy.mjs';
// Project the existing collector audit onto all 47 tracker IDs without more
// requests or raw data. This is NOT a daily receipt, source proof or PASS.
import {intakeRoutePlan,intakeAuditFeeds,SECTION_AUDIT_FEEDS} from '../src/market/phase15-intake-route-plan.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
import {validAuditDate} from '../src/market/phase15-intake-audit-dates.mjs';
import {safeTrackerAuditUrl} from './phase15-tracker-routes.mjs';
import {projectReviewIssues,auditCheckPriority} from '../src/market/phase15-intake-audit-issues.mjs';
// A single diagnostic file is also embedded in the daily draft. Keep the
// projected detail bounded across all rows, retaining at least one check for
// every nonempty row and directing the reader to the unabridged runner audit.
const ROW_LIMIT=150,TOTAL_LIMIT=240;
function boundedRows(rows){
 const sizes=rows.map(r=>Math.min(r.checks.length,ROW_LIMIT)),granted=sizes.map(()=>0);
 let remaining=TOTAL_LIMIT;
 for(let level=0;level<ROW_LIMIT&&remaining;level++){
  for(let i=0;i<rows.length&&remaining;i++)if(sizes[i]>level){granted[i]++;remaining--;}
 }
 return rows.map((r,i)=>{
  const limit=granted[i],checks=r.checks;
  if(checks.length<=limit)return {...r,omittedChecks:0};
  // Keep HTTP failures and actual review evidence ahead of routine checks.
  const indices=checks.map((_,i)=>i).sort((a,b)=>auditCheckPriority(checks[b])-auditCheckPriority(checks[a])).slice(0,limit).sort((a,b)=>a-b);
  return {...r,checks:indices.map(i=>checks[i]),omittedChecks:checks.length-limit};
 });
}
const kinds=Object.freeze({cdx_ig:'보고',cdx_hy:'보고/환산 추정','cdx-note':'보고/환산 추정',fsr:'추정',annual:'추정',spx:'보고',ndx:'보고',gpu:'보고/추정',contracts:'보고/추정',hbm:'보고/추정',lta:'보고','inventory-research':'추정','inventory-quantity':'보고/추정'});
const time=(s,at)=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s&&Date.parse(s)<=Date.parse(at)?s:null;
const feedToken=s=>typeof s==='string'&&(/^[a-z][a-z0-9_-]{0,79}$/.test(s)||['WRESBAL','WTREGEN'].includes(s))?s:null;
const targetQuarter=s=>typeof s==='string'&&/^20\d\d-Q[1-4]$/.test(s)?s:null;
const quarter=(s,at)=>typeof s==='string'&&/^20\d\d-Q[1-4]$/.test(s)&&s<=at.slice(0,4)+'-Q'+Math.ceil(Number(at.slice(5,7))/3)?s:null;
const counts=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const sourceTime=(s,at)=>typeof s==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(s)&&Number.isFinite(Date.parse(s))&&Date.parse(s)<=Date.parse(at)?new Date(s).toISOString():null;
const token=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(s)?s:null;
function entry(a,completedAt,shared){
 const feed=feedToken(a.feed),status=token(a.status);
 if(!feed||!status)return null;
 const sourceUrl=safeTrackerAuditUrl(a.sourceUrl??a.url??a.source);
 const date=s=>validAuditDate(s,completedAt,{feed,source:sourceUrl})?s:null;
 const httpStatus=Number.isInteger(a.httpStatus)&&a.httpStatus>=300&&a.httpStatus<=599?a.httpStatus:null;
 const httpObservedAt=httpStatus?time(a.httpObservedAt,completedAt):null;
 const reviewIssues=projectReviewIssues(a);
 return {feed,status,...(reviewIssues.length?{reviewIssues}:{}),role:a.role==='source-status'?(feed==='vixfred'?'comparison-status':'source-status'):(['vix','vixfred'].includes(feed)||a.role==='comparison'&&['giwcomp','giwsox'].includes(feed))?'comparison':null,scope:shared?'shared-feed':'indicator',reason:token(a.reason),httpStatus,...(httpObservedAt?{httpObservedAt,reusedHttpFailure:a.reusedHttpFailure===true}:{}),
  availability:httpStatus===402?'payment-required':httpStatus===401?'authentication-required':httpStatus===403?'access-denied':httpStatus===429?'rate-limited':null,
  sourceUrl,retrievedAt:time(a.retrievedAt,completedAt),sourceUpdatedAt:sourceTime(a.sourceUpdatedAt,completedAt),nextReleaseOn:isoDay(a.nextReleaseOn)?a.nextReleaseOn:null,overlapCount:counts(a.overlapCount),differenceCount:counts(a.differenceCount),
  peerSourceUrl:safeTrackerAuditUrl(a.peerSourceUrl),peerRetrievedAt:time(a.peerRetrievedAt,completedAt),period:quarter(a.latest,completedAt),membership:date(a.membership),
  omittedWindows:Number.isSafeInteger(a.omittedWindows)&&a.omittedWindows>0?a.omittedWindows:0,
  observation:date(a.asOf??a.latest??(feed==='gpu'&&status==='retry'?null:a.month)),reportDay:date(a.reportDay??(feed==='hbm'&&status!=='retry'?a.day:null)),sourceThrough:date(status==='retry'?a.sourceThrough:a.through??a.sourceThrough),publishedOn:date(a.published??a.latestReport??(feed==='fsr'?a.edition??a.latestEdition:null)),kind:['보고','추정','전망','보고/추정','보고/환산 추정'].includes(a.kind)?a.kind:kinds[feed]??'보고',targetPeriod:targetQuarter(a.quarter),
  candidates:Number.isSafeInteger(a.candidates)&&a.candidates>=0?a.candidates:null,
  // Do not conflate an actual source response with a reused key or pending review.
  stored:false};
}
// Existing metadata responses only. A status page or intraday snapshot is
// not a second observation, nor proof of the finalized daily close.
function sourceChecks(a,at,shared){
 const extra=[];
 if(['hy','vixfred'].includes(a.feed)&&a.publication){
  const p=a.publication;
  extra.push(entry({feed:a.feed,role:'source-status',status:'publication-'+p.alignment,url:p.url,retrievedAt:p.retrievedAt,
   sourceThrough:p.day,sourceUpdatedAt:p.modified,nextReleaseOn:p.nextReleaseDate},at,shared));
 }
 if(a.feed==='sentiment'&&a.snapshot){
  const p=a.snapshot;
  extra.push(entry({feed:a.feed,role:'source-status',status:a.snapshotReview?'snapshot-review':'snapshot-checked',url:p.url,retrievedAt:p.retrievedAt,
   sourceThrough:p.tailAhead?null:p.tail,sourceUpdatedAt:p.asOf,overlapCount:p.common,differenceCount:p.differences,
   reason:p.tailAhead?'tail-ahead-of-market-day':p.latestAgrees===false?'snapshot-value-review':'final-close-unconfirmed'},at,shared));
 }
 if(a.feed==='yvix'&&Array.isArray(a.peers)){
  for(const p of a.peers.filter(p=>p&&['vix','vixfred'].includes(p.source)).slice(0,2)){
   if(!Number.isSafeInteger(p.common)||p.common<0||!Array.isArray(p.different)||p.different.length>p.common)continue;
   extra.push(entry({feed:p.source,status:p.different.length?'peer-differences':p.common?'peer-agree':'peer-no-overlap',
    overlapCount:p.common,differenceCount:p.different.length,sourceUrl:p.sourceUrl,retrievedAt:p.retrievedAt,sourceThrough:p.sourceThrough,
    peerSourceUrl:a.sourceUrl,peerRetrievedAt:a.retrievedAt},at,shared));
  }
 }
 if(['comp','sox'].includes(a.feed)&&a.crossCheck){
  const p=a.crossCheck;
  // Keep the actual overlapping date range and distinct source provenance.
  // This is a comparison at published precision, not a second close.
  if(p.peer==='giw'+a.feed&&p.decimals===2&&Number.isSafeInteger(p.commonDays)&&p.commonDays>=0&&
   Number.isSafeInteger(p.differences)&&p.differences>=0&&p.differences<=p.commonDays&&
   (!p.commonDays||isoDay(p.lastCommon)&&validAuditDate(p.lastCommon,at,{feed:p.peer,source:p.sourceUrl}))){
   extra.push(entry({feed:p.peer,role:'comparison',status:p.differences?'peer-differences':p.commonDays?'peer-agree':'peer-no-overlap',
    overlapCount:p.commonDays,differenceCount:p.differences,sourceUrl:p.sourceUrl,retrievedAt:p.retrievedAt,
    sourceThrough:p.commonDays?p.lastCommon:null,peerSourceUrl:a.sourceUrl,peerRetrievedAt:a.retrievedAt,
    reason:'published-precision-two-decimals'},at,shared));
  }
 }
 if(a.feed==='crypto-fng'&&Array.isArray(a.sourceIssues)){
  for(const p of a.sourceIssues.slice(0,2)){
   if(!p||fngSourceLimit(p.url)!==1||!['shared-response-invalid','source-gate-mismatch'].includes(p.reason))continue;
   extra.push(entry({feed:a.feed,role:'source-status',status:'shared-response-review',url:p.url,retrievedAt:p.retrievedAt,reason:p.reason},at,shared));
  }
 }
 if(a.feed==='crypto-fng'&&a.status==='shared-response-review'&&Array.isArray(a.checkedSources)){
  for(const p of a.checkedSources.slice(0,1)){
   if(!p||fngSourceLimit(p.source)!==1||!time(p.retrievedAt,at)||!isoDay(p.asOf)||!validAuditDate(p.asOf,p.retrievedAt,{feed:a.feed,source:p.source}))continue;
   extra.push(entry({feed:a.feed,role:'source-status',status:'shared-response-checked-withheld',sourceUrl:p.source,retrievedAt:p.retrievedAt,sourceThrough:p.asOf,reason:'paired-source-review'},at,shared));
  }
 }
 // Conflicting one-row shared responses are already retained in the private
 // review candidate. Preserve only each exact source/date/time in diagnostics.
 if(a.feed==='crypto-fng'&&a.status==='same-date-conflict'&&Array.isArray(a.observations)){
  for(const p of a.observations.slice(0,2)){
   if(!p||fngSourceLimit(p.source)!==1||!time(p.retrievedAt,at)||!isoDay(p.asOf)||!validAuditDate(p.asOf,p.retrievedAt,{feed:a.feed,source:p.source}))continue;
   extra.push(entry({feed:a.feed,role:'source-status',status:'shared-response-conflict',sourceUrl:p.source,retrievedAt:p.retrievedAt,sourceThrough:p.asOf,reason:'same-date-conflict'},at,shared));
  }
 }
 if(['hy','vixfred','sentiment'].includes(a.feed)&&a.metadataRetry){
  extra.push(entry({feed:a.feed,role:'source-status',status:'metadata-retry',url:a.metadataIssue?.url,retrievedAt:a.metadataIssue?.retrievedAt,httpStatus:a.metadataIssue?.httpStatus,httpObservedAt:a.metadataIssue?.httpObservedAt,reusedHttpFailure:a.metadataIssue?.reusedHttpFailure,
   reason:a.metadataIssue?.reason??'metadata-source-or-definition'},at,shared));
 }
 return extra;
}
export function projectIntakeAudit(audit,{completedAt}={}){
 if(!time(completedAt,completedAt)||!Array.isArray(audit)||audit.length>10000)throw Error('invalid-intake-audit');
 const plan=intakeRoutePlan();
 const items=plan.map(r=>{
  const related=audit.filter(a=>{
   if(!a||typeof a!=='object'||!feedToken(a.feed))return false;
   if(!intakeAuditFeeds(r).includes(a.feed))return false;
   if(typeof a.id==='string'&&a.id!==r.id)return false;
   if(Array.isArray(a.ids)&&!a.ids.includes(r.id))return false;
   return true;
  }).flatMap(a=>{
   const shared=!a.id&&!Array.isArray(a.ids)&&plan.filter(x=>intakeAuditFeeds(x).includes(a.feed)).length>1;
   // A paired-rate aggregate can hide failed windows and two actual source reads.
   // Keep each existing window's own metadata alongside the aggregate.
   const windows=a.feed==='bounds'&&Array.isArray(a.windows)?a.windows.slice(0,100):[];
   return [entry({...a,omittedWindows:a.feed==='bounds'&&Array.isArray(a.windows)?Math.max(0,a.windows.length-windows.length):0},completedAt,shared),...windows.flatMap(w=>{
    const failures=w.status==='retry'&&Array.isArray(w.failures)?w.failures.slice(0,2):[];
    return failures.length?failures.map(f=>entry({...f,feed:a.feed,status:'retry'},completedAt,shared)):[entry({...w,feed:a.feed,through:w.end},completedAt,shared)];
   }),...sourceChecks(a,completedAt,shared)];
  }).filter(Boolean);
  return {id:r.id,label:r.label,mode:r.mode,plannedSource:r.source,checks:related,
   status:related.length?'audit-evidence-only':'no-account-audit',
   otherPath:r.reuseRoute??r.recurringRoute??null,stored:false,formalOutcome:null};
 });
 const sections=Object.entries(SECTION_AUDIT_FEEDS).map(([id,feeds])=>{
  const rows=audit.filter(a=>a&&feeds.includes(a.feed));
  const checks=rows.flatMap(a=>[entry(a,completedAt,a.feed==='contracts'),...(Array.isArray(a.editions)?a.editions.map(e=>entry({...e,feed:a.feed},completedAt,a.feed==='contracts')):[])]).filter(Boolean);
  return {id,stored:false,formalOutcome:null,checks};
 });
 const bounded=boundedRows([...items,...sections]);
 return {format:'P15_TRACKER_INTAKE_AUDIT_1',completedAt,stored:false,formalOutcome:null,items:bounded.slice(0,items.length),sections:bounded.slice(items.length)};
}
