// 27-24: authorized, bounded source-attempt metadata only. Does not fetch or reproduce reports.
import {reviewCapturedOriginalList} from './phase2-institution-report-capture.mjs';
const REQUIRED=['number','officialUrl','unconfirmedHub','sourceLinkBasis','originalXHrefVerified','initialAvailability','attempted','http','status','rightsNote','document','attachments','followups'];
const STATUSES=['retained-private','rights-limited','access-failed','page-only','restricted-not-attempted','original-unconfirmed'];
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const require=ok=>{if(!ok)throw Error('승인 수집대상·원문 시도 및 보존 상태 불일치');};
const txt=(s,max=4096)=>typeof s==='string'&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
function https(s){
 if(!txt(s,2048))return false;
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&![...u.searchParams.keys()].some(k=>/^(api[_-]?key|token|access_token|key|signature)$/i.test(k));}catch{return false;}
}
function doc(d,retained){
 require(exact(d,['kind','title','http','url','effectiveUrl','sha256','bytes','pages','retainedPrivate'])&&['pdf','official-web-page'].includes(d.kind)&&txt(d.title,500)&&d.http===200&&https(d.url)&&https(d.effectiveUrl)&&sha(d.sha256)&&Number.isInteger(d.bytes)&&d.bytes>0&&d.retainedPrivate===retained);
 require(d.kind==='pdf'?Number.isInteger(d.pages)&&d.pages>0:d.pages===null);
}
export function reviewApprovedReportAcquisition(raw,capture,{consent=false}={}){
 require(consent===true&&exact(raw,['format','approvedAt','approvalScope','xPost','xHttp','xVerified','privateArchive','rows'])&&raw.format==='INVESTLAB_REPORT_ACQUISITION_REVIEW_V1'&&Number.isFinite(Date.parse(raw.approvedAt))&&txt(raw.approvalScope)&&https(raw.xPost)&&raw.xHttp===403&&raw.xVerified===false&&Array.isArray(raw.rows)&&raw.rows.length===26);
 const captured=reviewCapturedOriginalList(capture,{consent:true});
 require(exact(raw.privateArchive,['filename','sha256','bytes','privateLibrarySaved','fileCount'])&&txt(raw.privateArchive.filename,200)&&raw.privateArchive.filename.endsWith('.zip')&&sha(raw.privateArchive.sha256)&&Number.isInteger(raw.privateArchive.bytes)&&raw.privateArchive.bytes>0&&raw.privateArchive.privateLibrarySaved===true&&Number.isInteger(raw.privateArchive.fileCount));
 const numbers=new Set(),counts=Object.fromEntries(STATUSES.map(s=>[s,0]));let retainedFiles=0;
 for(const r of raw.rows){
  require(r&&REQUIRED.every(k=>Object.hasOwn(r,k))&&Object.keys(r).every(k=>REQUIRED.includes(k)||k==='relatedOfficialPage')&&Number.isInteger(r.number)&&r.number>=1&&r.number<=26&&!numbers.has(r.number)&&STATUSES.includes(r.status)&&r.originalXHrefVerified===false&&txt(r.sourceLinkBasis,200)&&txt(r.rightsNote)&&Array.isArray(r.attachments)&&Array.isArray(r.followups));
  numbers.add(r.number);counts[r.status]++;
  const retained=r.status==='retained-private',restricted=r.status==='restricted-not-attempted',missing=r.status==='original-unconfirmed';
  require(missing?(r.officialUrl===null&&https(r.unconfirmedHub)):(https(r.officialUrl)&&r.unconfirmedHub===null));
  require(r.attempted===(!restricted&&!missing)&&r.initialAvailability===(restricted?'restricted':missing?'unconfirmed':'public-candidate'));
  require(r.attempted?(Number.isInteger(r.http)&&r.http>=100&&r.http<=599):r.http===null);
  if(retained||r.status==='rights-limited'){require(r.http===200);doc(r.document,retained);if(retained)retainedFiles++;}
  else require(r.document===null);
  if(r.relatedOfficialPage!==undefined)require(https(r.relatedOfficialPage));
  for(const a of r.attachments){if(a.kind==='not-received'){require(exact(a,['kind','title','retainedPrivate'])&&txt(a.title,500)&&a.retainedPrivate===false);}else{doc(a,retained);if(retained)retainedFiles++;}}
  for(const f of r.followups){require(exact(f,['label','attempted','http','pdfReceived','url','effectiveUrl','note'])&&txt(f.label,300)&&txt(f.note,300)&&typeof f.attempted==='boolean'&&typeof f.pdfReceived==='boolean'&&(f.url===null||https(f.url))&&(f.effectiveUrl===null||https(f.effectiveUrl)));require(f.attempted?Number.isInteger(f.http)&&f.http>=100&&f.http<=599:f.http===null&&!f.pdfReceived&&f.url===null);}
 }
 require(retainedFiles===raw.privateArchive.fileCount);
 const rows=captured.rows.map(r=>({...r,acquisition:structuredClone(raw.rows.find(a=>a.number===r.number))}));
 return {rows,counts,officialUrls:rows.filter(r=>r.acquisition.officialUrl!==null).length,unknownOriginalUrls:rows.filter(r=>r.acquisition.originalXHrefVerified===false).length,attemptedCount:rows.filter(r=>r.acquisition.attempted).length,originalResponses:rows.filter(r=>r.acquisition.document!==null).length,privateFiles:retainedFiles,
 sourceRightsVerified:false,registryComplete:false,automaticTransportEnabled:false,modelEligible:false,operationalAccepted:false,
 xPost:raw.xPost,xHttp:raw.xHttp,approvedAt:raw.approvedAt};
}
