// Project the existing collector audit onto all 47 tracker IDs without more
// requests or raw data. This is NOT a daily receipt, source proof or PASS.
import {intakeRoutePlan,intakeAuditFeeds,SECTION_AUDIT_FEEDS} from '../src/market/phase15-intake-route-plan.mjs';
import {validAuditDate} from '../src/market/phase15-intake-audit-dates.mjs';
import {safeTrackerAuditUrl} from './phase15-tracker-routes.mjs';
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
  // Retain explicit HTTP failures/reasons before routine checks when abridging.
  const indices=checks.map((_,i)=>i).sort((a,b)=>Number(!!(checks[b].httpStatus||checks[b].reason))-Number(!!(checks[a].httpStatus||checks[a].reason))).slice(0,limit).sort((a,b)=>a-b);
  return {...r,checks:indices.map(i=>checks[i]),omittedChecks:checks.length-limit};
 });
}
const kinds=Object.freeze({cdx_ig:'보고',cdx_hy:'보고/환산 추정','cdx-note':'보고/환산 추정',fsr:'추정',annual:'추정',spx:'보고',ndx:'보고',gpu:'보고/추정',contracts:'보고/추정',hbm:'보고/추정',lta:'보고','inventory-research':'추정','inventory-quantity':'보고/추정'});
const time=(s,at)=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s&&Date.parse(s)<=Date.parse(at)?s:null;
const feedToken=s=>typeof s==='string'&&(/^[a-z][a-z0-9_-]{0,79}$/.test(s)||['WRESBAL','WTREGEN'].includes(s))?s:null;
const targetQuarter=s=>typeof s==='string'&&/^20\d\d-Q[1-4]$/.test(s)?s:null;
const quarter=(s,at)=>typeof s==='string'&&/^20\d\d-Q[1-4]$/.test(s)&&s<=at.slice(0,4)+'-Q'+Math.ceil(Number(at.slice(5,7))/3)?s:null;
const token=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(s)?s:null;
function entry(a,completedAt,shared){
 const feed=feedToken(a.feed),status=token(a.status);
 if(!feed||!status)return null;
 const sourceUrl=safeTrackerAuditUrl(a.sourceUrl??a.url??a.source);
 const date=s=>validAuditDate(s,completedAt,{feed,source:sourceUrl})?s:null;
 const httpStatus=Number.isInteger(a.httpStatus)&&a.httpStatus>=300&&a.httpStatus<=599?a.httpStatus:null;
 return {feed,status,scope:shared?'shared-feed':'indicator',reason:token(a.reason),httpStatus,
  availability:httpStatus===402?'payment-required':httpStatus===401?'authentication-required':httpStatus===403?'access-denied':httpStatus===429?'rate-limited':null,
  sourceUrl,retrievedAt:time(a.retrievedAt,completedAt),
  peerSourceUrl:safeTrackerAuditUrl(a.peerSourceUrl),peerRetrievedAt:time(a.peerRetrievedAt,completedAt),period:quarter(a.latest,completedAt),membership:date(a.membership),
  omittedWindows:Number.isSafeInteger(a.omittedWindows)&&a.omittedWindows>0?a.omittedWindows:0,
  observation:date(a.asOf??a.latest??a.month),reportDay:date(a.reportDay??(feed==='hbm'?a.day:null)),sourceThrough:date(a.through??a.sourceThrough),publishedOn:date(a.published??a.latestReport),kind:['보고','추정','전망'].includes(a.kind)?a.kind:kinds[feed]??'보고',targetPeriod:targetQuarter(a.quarter),
  candidates:Number.isSafeInteger(a.candidates)&&a.candidates>=0?a.candidates:null,
  // Do not conflate an actual source response with a reused key or pending review.
  stored:false};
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
   return [entry({...a,omittedWindows:a.feed==='bounds'&&Array.isArray(a.windows)?Math.max(0,a.windows.length-windows.length):0},completedAt,shared),...windows.map(w=>entry({...w,feed:a.feed,through:w.end},completedAt,shared))];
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
