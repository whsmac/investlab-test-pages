// Approved report metadata only, not new collection or verified source rights.
// Preserve the captured X prefix, official target, saved edition and monitoring plan separately.
import {HANSUK_REPORT_CAPTURE as capture} from './phase2-hansuk-report-capture-20261225.mjs';
import {HANSUK_REPORT_ACQUISITION as prior} from './phase2-hansuk-report-acquisition-20261225.mjs';
import {HANSUK_REPORT_COMPLETE as complete} from './phase2-hansuk-report-complete-20261225.mjs';
import {HANSUK_REPORT_MUSE as muse} from './phase2-hansuk-report-muse-20261225.mjs';
import {reviewCompleteReportAcquisition} from './phase2-institution-complete-acquisition.mjs';
import {reviewMuseReportConfirmation} from './phase2-institution-muse-confirmation.mjs';
import {normalizePublicEvidenceUrl} from './shared-evidence-review.mjs';
const publicPlain=x=>{try{return typeof x==='string'&&!/[?#]/.test(x)?normalizePublicEvidenceUrl(x):null;}catch{return null;}};
const idFor=n=>'captured-report-2027-'+String(n).padStart(2,'0');
// The two exact Hansuk-provided official display parameters are public and fixed.
// Do NOT generalize to arbitrary query parameters, tracking, tokens, or modified URLs.
function permittedInline(n,url){
 try{
  const u=new URL(url);
  return !u.username&&!u.password&&!u.port&&!u.hash&&u.protocol==='https:'&&(
   n===12&&u.hostname==='research-center.amundi.com'&&u.search==='?inline='||
   n===17&&u.hostname==='docs.columbiathreadneedle.com'&&u.search==='?inline=true');
 }catch{return false;}
}
export function confirmedReportWatchTargets({consent=false}={}){
 if(consent!==true)throw Error('보존 목록 이용 확인 필요');
 const saved=reviewCompleteReportAcquisition(complete,prior,capture,{consent:true});
 const confirmed=reviewMuseReportConfirmation(muse,complete,capture,{consent:true});
 const rows=capture.reports.map(r=>{
  const g=confirmed.groups.find(x=>x.number===r.number);
  const main=saved.files.find(x=>x.number===r.number&&x.part==='main');
  const priorTarget=prior.rows.find(x=>x.number===r.number)?.officialUrl??null;
  // ING full report exact download URL is unknown. Only its older summary
  // has a known source; do not claim it is the full original URL.
  const currentOriginalUrl=r.number===13?null:main.url;
  const savedEditionUrl=main.url;
  const sourceUrl=(r.number===20?publicPlain(priorTarget):publicPlain(main.url))??
   (permittedInline(r.number,main.url)?main.url:null);
  return {number:r.number,id:idFor(r.number),groupId:g.groupId,providerId:g.providerId,
   providerName:r.providerName,title:r.title,name:r.providerName+' · '+r.title+(r.number===13?' (기존 요약판 출처)':''),
   visibleUrlPrefix:r.visibleUrlPrefix,originalXUrl:null,currentOriginalUrl,savedEditionUrl,
   sourceUrl,sourceKind:r.number===13?'historical-summary':r.number===20?'official-landing':sourceUrl===null?'manual-address-required':'retained-source',
   priority:confirmed.priorities.some(p=>p.groupId===g.groupId),
   rightsVerified:false,automatic:false,modelEligible:false};
 });
 if(rows.length!==26||new Set(rows.map(x=>x.groupId)).size!==23)throw Error('확정 보고서 목록 대조 오류');
 return rows;
}
// This exception is a closed match against already approved fixed public URLs.
// The generic watchlist still rejects all other query strings.
export function isExactApprovedReportInline(item){
 if(typeof item?.sourceUrl!=='string'||!item.sourceUrl.includes('?'))return false;
 const n=item.id==='captured-report-2027-12'?12:item.id==='captured-report-2027-17'?17:null;
 if(n===null||!permittedInline(n,item.sourceUrl))return false;
 const target=confirmedReportWatchTargets({consent:true}).find(x=>x.number===n);
 return item.sourceUrl===target.sourceUrl&&item.groupId===target.groupId&&item.name===target.name;
}
