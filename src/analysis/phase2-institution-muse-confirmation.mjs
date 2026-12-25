// Independent attachment receipt reconciles prior archive without rewriting historical outcomes.
// No PDF bytes, Library IDs, source credentials or investment data here.
import {reviewCapturedOriginalList} from './phase2-institution-report-capture.mjs';
import {PRIORITY_GROUPS,ADDITIONAL_RESEARCH_CANDIDATES,RECOVERED_INSTITUTIONS} from './phase2-institution-registry.mjs';
const required=(ok)=>{if(!ok)throw Error('Muse 제공 원문·기존 판본·기관 분류 대조 오류');};
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a));
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const keys=['1:attachment','1:main','3:main','4:main','7:main','8:main','10:main','11:main','12:main','13:main','15:main','16:main','17:main','18:main','19:main','21:main','22:main','23:main','24:main','25:main'];
export function reviewMuseReportConfirmation(raw,complete,capture,{consent=false}={}){
 required(consent===true&&exact(raw,['format','source','priorArchiveSha256','files','missing','ingFullReport','originalXHrefVerified','rightsVerified'])&&raw.format==='INVESTLAB_27_24_MUSE_ATTACHMENT_V1'&&raw.source==='Hansuk-delivered Muse official-source PDFs'&&raw.priorArchiveSha256===complete.privateArchive.sha256&&raw.originalXHrefVerified===false&&raw.rightsVerified===false);
 required(Array.isArray(raw.files)&&raw.files.length===20&&new Set(raw.files.map(f=>f.filename)).size===20&&new Set(raw.files.map(f=>f.sha256)).size===20&&JSON.stringify(raw.files.map(f=>f.number+':'+f.part).sort())===JSON.stringify([...keys].sort()));
 for(const f of raw.files){
  required(exact(f,['number','part','filename','bytes','sha256','pages','previousSha256','previousPages','priorShaMatches','personalLibraryListed'])&&f.personalLibraryListed===true&&typeof f.filename==='string'&&/^\d\d-[^/\\]+\.pdf$/.test(f.filename)&&Number(f.filename.slice(0,2))===f.number&&hash(f.sha256)&&Number.isInteger(f.bytes)&&f.bytes>0&&Number.isInteger(f.pages)&&f.pages>0);
  const p=complete.files.find(x=>x.number===f.number&&x.part===f.part);
  required(p&&p.kind==='pdf'&&f.previousSha256===p.sha256&&f.previousPages===p.pages&&f.priorShaMatches===(f.sha256===p.sha256));
  if(f.number===13)required(!f.priorShaMatches&&f.pages===46&&p.pages===3);
  else required(f.priorShaMatches&&f.pages===p.pages&&f.bytes===p.bytes);
 }
 const ing=raw.ingFullReport;
 required(exact(ing,['number','part','coverDate','historicalSummaryDate','exactDownloadUrl'])&&ing.number===13&&ing.part==='main'&&ing.coverDate==='2026-11-03'&&ing.historicalSummaryDate==='2026-11-10'&&ing.exactDownloadUrl===null);
 required(JSON.stringify(raw.missing)===JSON.stringify([{number:2,reason:'official-web-page-no-pdf',existingKind:'official-web-page'},{number:5,reason:'direct-pdf-http-403',existingKind:'pdf'}]));
 const old=reviewCapturedOriginalList(capture,{consent:true});
 const groups=old.rows.map(r=>{
  if(r.number===17){required(r.providerId===null&&r.providerName==='컬럼비아 스레드니들'&&raw.files.some(f=>f.number===17&&f.priorShaMatches));return {number:r.number,providerId:'columbia-threadneedle',groupId:'columbia-threadneedle',basis:'Muse-original-and-Hansuk-list'};}
  required(r.provisionalGroupId&&r.providerId);
  return {number:r.number,providerId:r.providerId,groupId:r.provisionalGroupId,basis:'existing-provider-group'};
 });
 const groupCount=new Set(groups.map(g=>g.groupId)).size;
 const priorities=PRIORITY_GROUPS.map(id=>({groupId:id,reportNumbers:groups.filter(g=>g.groupId===id).map(g=>g.number)}));
 required(groupCount===23&&groups.length===26&&priorities.length===8&&priorities.filter(p=>p.reportNumbers.length).length===6);
 return {files:structuredClone(raw.files),matchedCount:19,differentCount:1,currentMainCount:26,currentAttachmentCount:2,uniqueDocumentFiles:29,currentIng:structuredClone(raw.files.find(f=>f.number===13)),historicalIng:structuredClone(complete.files.find(f=>f.number===13&&f.part==='main')),ingFullReport:structuredClone(ing),missing:structuredClone(raw.missing),groups,groupCount,priorities,additionalProviderIds:RECOVERED_INSTITUTIONS.filter(p=>p.classification==='additional-priority-provider').map(p=>p.id),additionalResearchCandidates:[...ADDITIONAL_RESEARCH_CANDIDATES],sourceRightsVerified:false,xOriginalHrefExactVerified:false,firstAvailableVerified:false,automaticTransportEnabled:false,modelEligible:false,operationalAccepted:false};
}
