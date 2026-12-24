import {ORIGINAL_REPORT_LIST_FORMAT,reviewOriginalReportList,RECOVERED_INSTITUTIONS} from './phase2-institution-registry.mjs';
export const REPORT_CAPTURE_FORMAT='INVESTLAB_HANSUK_REPORT_CAPTURE_V1';
const valid=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const require=ok=>{if(!ok)throw Error('제공 목록의 번호·제목·URL 접두부 또는 출처 구분 오류');};
const plain=(s,max)=>typeof s==='string'&&s.length>0&&s.length<=max&&s===s.trim()&&!/[\u0000-\u001f\u007f]/.test(s);
// A literal screenshot truncation marker is mandatory. Never turn this into a URL, infer its suffix, or request it.
const prefix=s=>plain(s,2048)&&/^[a-zA-Z0-9.-]+\.[A-Za-z]{2,}\/[A-Za-z0-9_~%?=./&+\-]*\.\.\.$/.test(s)&&!s.includes('://');
export function reviewCapturedOriginalList(raw,{consent=false}={}){
 require(consent===true&&valid(raw,['format','listRef','suppliedAt','postedDisplay','sourceType','sections','reports'])&&raw.format===REPORT_CAPTURE_FORMAT&&raw.sourceType==='user-provided-transcription-of-X-capture'&&plain(raw.listRef,500)&&typeof raw.suppliedAt==='string'&&Number.isFinite(Date.parse(raw.suppliedAt))&&plain(raw.postedDisplay,100)&&Array.isArray(raw.sections)&&Array.isArray(raw.reports)&&raw.reports.length===26);
 const sections=new Map();
 for(const x of raw.sections){require(valid(x,['startsAt','label'])&&Number.isInteger(x.startsAt)&&x.startsAt>=1&&x.startsAt<=26&&!sections.has(x.startsAt)&&plain(x.label,200));sections.set(x.startsAt,x.label);}
 const original=new Map();
 for(const r of raw.reports){
  require(valid(r,['number','providerName','title','visibleUrlPrefix','sourceUrl','providerId','attachments'])&&prefix(r.visibleUrlPrefix)&&r.sourceUrl===null&&Array.isArray(r.attachments)&&r.attachments.length<=10);
  for(const a of r.attachments)require(valid(a,['title','visibleUrlPrefix','sourceUrl'])&&plain(a.title,500)&&prefix(a.visibleUrlPrefix)&&a.sourceUrl===null);
  original.set(r.number,r);
 }
 const reviewed=reviewOriginalReportList({format:ORIGINAL_REPORT_LIST_FORMAT,listRef:raw.listRef,reports:raw.reports.map(({number,providerId,providerName,title,sourceUrl})=>({number,providerId,providerName,title,sourceUrl}))},{consent:true});
 require(reviewed.missingPositions.length===0);
 const rows=reviewed.rows.map(r=>({...r,visibleUrlPrefix:original.get(r.number).visibleUrlPrefix,attachments:structuredClone(original.get(r.number).attachments),sectionLabel:sections.get(r.number)??null}));
 const mappedProviders=new Set(rows.map(r=>r.providerId).filter(Boolean));
 const recoveredIds=RECOVERED_INSTITUTIONS.filter(r=>r.classification==='recovered-report-provider').map(r=>r.id);
 return {...reviewed,rows,captured:true,suppliedAt:raw.suppliedAt,postedDisplay:raw.postedDisplay,sourceType:raw.sourceType,
  visiblePrefixes:rows.length,attachmentCount:rows.reduce((n,r)=>n+r.attachments.length,0),
  distinctSuppliedLabels:new Set(rows.map(r=>r.providerName)).size,mappedProviderCount:mappedProviders.size,
  recoveredProviderIdsAbsent:recoveredIds.filter(id=>!mappedProviders.has(id)),fullUrlVerifiedCount:0,
  screenshotBytesVerified:false,sourceReportsVerified:false,sourceRightsVerified:false,scopeComplete:false};
}
