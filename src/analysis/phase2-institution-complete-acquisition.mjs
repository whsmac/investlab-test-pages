// New private preservation result. Historical attempt and rights evidence remain separate.
import {reviewApprovedReportAcquisition} from './phase2-institution-acquisition-review.mjs';
const req=ok=>{if(!ok)throw Error('개인 보존 원문 목록·해시·요청 범위 불일치');};
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const url=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&![...u.searchParams.keys()].some(k=>/^(api[_-]?key|token|access_token|key|signature)$/i.test(k));}catch{return false;}};
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a));
export function reviewCompleteReportAcquisition(complete,prior,capture,{consent=false}={}){
 req(consent===true&&exact(complete,['format','approval','privateArchive','previousPrivateArchiveSha256','xOriginalHrefExactVerified','optionalFullReport','files'])&&complete.format==='INVESTLAB_27_24_COMPLETE_PRIVATE_V1'&&typeof complete.approval==='string'&&complete.xOriginalHrefExactVerified===false);
 const old=reviewApprovedReportAcquisition(prior,capture,{consent:true});
 req(complete.previousPrivateArchiveSha256===prior.privateArchive.sha256&&exact(complete.privateArchive,['filename','sha256','bytes','fileCount','saved'])&&complete.privateArchive.saved===true&&sha(complete.privateArchive.sha256)&&Number.isInteger(complete.privateArchive.bytes)&&complete.privateArchive.bytes>0&&complete.privateArchive.fileCount===28);
 const extra=complete.optionalFullReport;
 req(exact(extra,['number','url','http','status','reason'])&&extra.number===2&&url(extra.url)&&extra.http===503&&extra.status==='not-acquired'&&typeof extra.reason==='string');
 req(Array.isArray(complete.files)&&complete.files.length===28&&new Set(complete.files.map(f=>f.filename)).size===28&&new Set(complete.files.map(f=>f.sha256)).size===28);
 const files=complete.files.map(f=>{
  req(exact(f,['number','part','filename','url','effectiveUrl','kind','pages','bytes','sha256','http','sourceBasis','priorStatus','previousSha256','priorShaMatches','rightsNotice'])&&Number.isInteger(f.number)&&f.number>=1&&f.number<=26&&['main','attachment'].includes(f.part)&&url(f.url)&&url(f.effectiveUrl)&&f.http===200&&sha(f.sha256)&&Number.isInteger(f.bytes)&&f.bytes>0&&typeof f.rightsNotice==='string'&&f.rightsNotice.length>0&&typeof f.filename==='string'&&!/[\\/]/.test(f.filename));
  const web=f.part==='main'&&[2,6,9,26].includes(f.number);
  req(web?(f.kind==='official-web-page'&&f.pages===null&&f.filename.endsWith('.html')):(f.kind==='pdf'&&Number.isInteger(f.pages)&&f.pages>0&&f.filename.endsWith('.pdf')));
  const p=old.rows.find(r=>r.number===f.number).acquisition;
  const oldDoc=f.part==='main'?p.document:p.attachments.find(a=>a.kind==='pdf');
  req(f.priorStatus===p.status&&f.previousSha256===(oldDoc?.sha256??null)&&f.priorShaMatches===(oldDoc?.sha256?f.sha256===oldDoc.sha256:null));
  if(p.status==='retained-private')req(f.sourceBasis==='existing-private-archive-exact'&&f.priorShaMatches===true);
  else req(['alternate-official-public-link','Hansuk-confirmed-official-url','previously-confirmed-official-url'].includes(f.sourceBasis));
  return structuredClone(f);
 });
 req(JSON.stringify(files.filter(f=>f.part==='main').map(f=>f.number).sort((a,b)=>a-b))===JSON.stringify(Array.from({length:26},(_,i)=>i+1)));
 req(JSON.stringify(files.filter(f=>f.part==='attachment').map(f=>f.number).sort((a,b)=>a-b))===JSON.stringify([1,20]));
 req(files.find(f=>f.number===2&&f.part==='main').url==='https://www.goldmansachs.com/insights/goldman-sachs-research/global-markets-outlook-growing-pains/');
 return {files,mainCount:26,attachmentCount:2,pdfCount:24,webCount:4,allRequestedDocumentsRetained:true,optionalFullReport:structuredClone(extra),xOriginalHrefExactVerified:false,sourceRightsVerified:false,automaticTransportEnabled:false,modelEligible:false,operationalAccepted:false};
}
