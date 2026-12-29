// Project the existing collector audit onto all 47 tracker IDs without more
// requests or raw data. This is NOT a daily receipt, source proof or PASS.
import {intakeRoutePlan} from '../src/market/phase15-intake-route-plan.mjs';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
import {trackerRoute} from './phase15-tracker-routes.mjs';
const alias=Object.freeze({'cdx-note':['cdx_ig','cdx_hy'],lta:['hbm_price']});
const kinds=Object.freeze({cdx_ig:'보고',cdx_hy:'보고/환산 추정','cdx-note':'보고/환산 추정',fsr:'추정',annual:'추정',spx:'보고',ndx:'보고',gpu:'보고/추정',contracts:'보고/추정',hbm:'보고/추정',lta:'보고'});
const date=(s,at)=>{
 if(typeof s!=='string')return null;
 if(isoDay(s)||/^20\d\d-(0[1-9]|1[0-2])$/.test(s))return s<=at.slice(0,s.length)?s:null;
 if(/^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00$/.test(s)&&Number.isFinite(Date.parse(s))&&Date.parse(s)<=Date.parse(at)&&new Date(Date.parse(s)+8*3600000).toISOString().slice(0,19)===s.slice(0,19))return s;
 return null;
};
const time=(s,at)=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s&&Date.parse(s)<=Date.parse(at)?s:null;
const safeUrl=s=>{try{const u=new URL(s);return typeof s==='string'&&s.length<=800&&u.href===s&&trackerRoute(u)?s:null;}catch{return null;}};
const token=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(s)?s:null;
function entry(a,completedAt,shared){
 const feed=token(a.feed),status=token(a.status);
 if(!feed||!status)return null;
 const httpStatus=Number.isInteger(a.httpStatus)&&a.httpStatus>=300&&a.httpStatus<=599?a.httpStatus:null;
 return {feed,status,scope:shared?'shared-feed':'indicator',reason:token(a.reason),httpStatus,
  availability:httpStatus===402?'payment-required':httpStatus===401?'authentication-required':httpStatus===403?'access-denied':httpStatus===429?'rate-limited':null,
  sourceUrl:safeUrl(a.sourceUrl??a.url??a.source),retrievedAt:time(a.retrievedAt,completedAt),
  observation:date(a.asOf??a.latest??a.month,completedAt),sourceThrough:date(a.through??a.sourceThrough,completedAt),publishedOn:date(a.published??a.latestReport,completedAt),kind:kinds[feed]??'보고',
  candidates:Number.isSafeInteger(a.candidates)&&a.candidates>=0?a.candidates:null,
  // Do not conflate an actual source response with a reused key or pending review.
  stored:false};
}
export function projectIntakeAudit(audit,{completedAt}={}){
 if(!time(completedAt,completedAt)||!Array.isArray(audit)||audit.length>10000)throw Error('invalid-intake-audit');
 const plan=intakeRoutePlan();
 const items=plan.map(r=>{
  const related=audit.filter(a=>{
   if(!a||typeof a!=='object'||!token(a.feed))return false;
   if(!(r.accountFeeds.includes(a.feed)||alias[a.feed]?.includes(r.id)))return false;
   if(typeof a.id==='string'&&a.id!==r.id)return false;
   if(Array.isArray(a.ids)&&!a.ids.includes(r.id))return false;
   return true;
  }).map(a=>entry(a,completedAt,!a.id&&!Array.isArray(a.ids)&&plan.filter(x=>x.accountFeeds.includes(a.feed)||alias[a.feed]?.includes(x.id)).length>1)).filter(Boolean);
  return {id:r.id,label:r.label,mode:r.mode,plannedSource:r.source,checks:related,
   status:related.length?'audit-evidence-only':'no-account-audit',
   otherPath:r.reuseRoute??r.recurringRoute??null,stored:false,formalOutcome:null};
 });
 return {format:'P15_TRACKER_INTAKE_AUDIT_1',completedAt,stored:false,formalOutcome:null,items};
}
