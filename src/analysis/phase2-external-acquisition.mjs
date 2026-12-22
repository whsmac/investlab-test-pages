// Local document-to-collection linkage. No network, storage, mail or rights verification.
import {reviewExternalScenarioCatalog} from './phase2-external-scenario-catalog.mjs';
import {reviewCollectionPacket} from './phase2-institution-collection.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(x);
const operations=['automatic-access','metadata-retention','analysis','redistribution'];
const autoKinds=new Set(['transient-failure','no-new-release','auto-acquired']);
export function reviewExternalAcquisition(p,{consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(p,['format','classification','catalog','collection','links','permissions','submissions'])&&p.format==='INVESTLAB_EXTERNAL_ACQUISITION_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local schema/consent');
 req(p.classification!=='user-supplied-unverified'||p.catalog?.classification!=='synthetic','synthetic catalog cannot be real');
 for(const [a,n] of [[p.links,100],[p.permissions,400],[p.submissions,1000]])req(Array.isArray(a)&&a.length<=n,'local bounds');
 const catalog=reviewExternalScenarioCatalog(p.catalog,{consent,asOf});
 const collection=reviewCollectionPacket(p.collection,{consent,asOf});
 const docs=new Map(catalog.documents.map(d=>[d.id,d])),sources=new Map(collection.sources.map(s=>[s.id,s])),jobs=new Map(collection.results.map(j=>[j.id,j]));
 const catalogSources=new Map(p.catalog.sources.map(s=>[s.id,s]));
 const byJob=new Map(),linkedDocs=new Set();
 for(const l of p.links){
  req(exact(l,['documentId','jobId'])&&docs.has(l.documentId)&&jobs.has(l.jobId)&&!byJob.has(l.jobId)&&!linkedDocs.has(l.documentId),'duplicate or unknown document/job');
  const d=docs.get(l.documentId),j=jobs.get(l.jobId),s=sources.get(j.sourceId),cs=catalogSources.get(d.sourceId);
  req(j.sourceId===d.sourceId&&j.documentKey===d.id&&j.sourceUrl===d.originalUrl&&j.publishedAt===d.publicationInstant&&cs&&Object.keys(cs).every(k=>cs[k]===s[k]),'exact source, document and publication linkage');
  byJob.set(l.jobId,d);linkedDocs.add(l.documentId);
 }
 req(byJob.size===jobs.size,'unlinked collection job');
 const perms=new Map();
 for(const x of p.permissions){
  req(exact(x,['id','documentId','operation','permissionRef','from','until'])&&token(x.id)&&!perms.has(x.id)&&docs.has(x.documentId)&&operations.includes(x.operation)&&typeof x.permissionRef==='string'&&x.permissionRef.length>0&&x.permissionRef.length<=500&&instant(x.from)!==null&&instant(x.from)<=now&&(x.until===null||instant(x.until)!==null&&instant(x.until)>instant(x.from)),'permission declaration');
  const d=docs.get(x.documentId),s=sources.get(d.sourceId);
  req(s.rights==='authorized'&&d.rights==='authorized'&&x.permissionRef===s.permissionRef&&(!s.paid||s.paidApproved),'source and document permission mismatch');
  perms.set(x.id,x);
 }
 function permits(d,operation,t){return [...perms.values()].some(x=>x.documentId===d.id&&x.operation===operation&&instant(x.from)<=t&&(x.until===null||t<instant(x.until)))}
 const events=new Map(p.collection.events.map(e=>[e.id,e])),submissions=new Map();
 for(const x of p.submissions){
  req(exact(x,['eventId','documentId','versionRef','metadataRef','kind'])&&events.has(x.eventId)&&!submissions.has(x.eventId)&&docs.has(x.documentId)&&token(x.versionRef)&&token(x.metadataRef)&&['link-only','rights-reviewed-metadata'].includes(x.kind),'submission metadata');
  const e=events.get(x.eventId),d=byJob.get(e.jobId);
  req(d?.id===x.documentId&&['manual-submitted','auto-acquired'].includes(e.kind)&&e.versionRef===x.versionRef,'exact submission version and document');
  submissions.set(x.eventId,x);
 }
 const rows=collection.results.map(j=>{
  const d=byJob.get(j.id),es=p.collection.events.filter(e=>e.jobId===j.id&&instant(e.at)<=now).sort((a,b)=>instant(a.at)-instant(b.at));
  const versions=new Map(),timeline=[];
  let current=null;
  for(const e of es){
   const t=instant(e.at);
   req(t>=instant(d.recordedDate+'T23:59:59Z'),'event before catalog registration');
   if(autoKinds.has(e.kind))req(j.gate.allowed&&permits(d,'automatic-access',t),'document automatic access not declared');
   if(['manual-submitted','auto-acquired'].includes(e.kind)){
    const x=submissions.get(e.id);req(x,'submission metadata required');
    req(e.kind!=='auto-acquired'||x.kind==='rights-reviewed-metadata','automatic link-only declaration not accepted');
    if(x.kind==='rights-reviewed-metadata')req(permits(d,'metadata-retention',t),'metadata retention not declared');
    const previous=versions.get(x.versionRef)??[];
    const repeat=previous.some(item=>item.metadataRef===x.metadataRef&&item.kind===x.kind);
    const entry={eventId:e.id,at:e.at,origin:e.kind,versionRef:x.versionRef,
     metadataRef:x.metadataRef,kind:x.kind,review:'pending',reviewedAt:null,
     relation:repeat?'repeat':previous.length?'same-version-new-reference':versions.size?'different-version':'initial'};
    timeline.push(entry);previous.push(entry);versions.set(x.versionRef,previous);
    current=x;
   }else if(e.kind==='verified'){
    req(current?.versionRef===e.versionRef,'version mismatch');
    // Link-only review may close a link request, not a research-data request.
    if(current.kind==='rights-reviewed-metadata')req(permits(d,'analysis',t),'analysis permission not declared');
   }
   if(e.kind==='verified'||e.kind==='rejected'){
    const entry=timeline.at(-1);
    req(entry?.versionRef===e.versionRef&&entry.review==='pending','submission status mismatch');
    entry.review=e.kind;entry.reviewedAt=e.at;
    if(e.kind==='rejected')current=null;
   }
  }
  const status=j.state==='verified'?(current?.kind==='link-only'?'link-reviewed-only':'metadata-reviewed-locally'):j.state;
  // Review history is immutable. Current declaration coverage can expire independently.
  const declaredScopes=operations.filter(o=>permits(d,o,now));
  const missingScopes=['metadata-retention','analysis'].filter(o=>!declaredScopes.includes(o));
  const reviewed=status==='metadata-reviewed-locally';
  const unresolved=reviewed?missingScopes.length>0:status!=='review-pending';
  const nextStep=status==='review-pending'?'review-existing':
   reviewed?(missingScopes.length?'recheck-permission':'keep-reviewed'):
   status==='link-reviewed-only'?'check-metadata':
   status==='rejected'?'inspect-rejection':
   status==='rights-blocked'||(status==='not-checked'&&!j.gate.allowed)?'check-rights':
   status==='repeated-failure'?'check-existing':'wait';
  const followUp={nextStep,missingScopes,hasSubmission:timeline.length>0,
   registeredLink:true,requestSameLink:false,requestSameVersion:false,
   activeVersion:current?.versionRef??null,accessAuthorized:false};
  return {followUp,submissionHistory:{timeline,distinctVersions:versions.size,
   repeated:timeline.filter(x=>x.relation==='repeat').length,revisionConfirmed:false},
   documentId:d.id,jobId:j.id,requestId:'REQ-'+j.id,sourceId:j.sourceId,sourceName:j.sourceName,sourceUrl:d.originalUrl,publicationDate:d.publicationDate,publishedAt:d.publicationInstant,needed:j.needed,purpose:j.purpose,priority:j.priority,lastAttemptAt:j.lastAttemptAt,lastFailureReason:j.lastFailureReason,status,submission:current?{...current}:null,manualReviewCandidate:!!j.manualRequest||status==='link-reviewed-only'||(status==='not-checked'&&!j.gate.allowed&&j.priority==='high'),researchMetadataUnresolved:unresolved,declaredScopes,actualDataVerified:false,actualCollectionEnabled:false,actualNotificationEnabled:false};
 });
 return {format:'INVESTLAB_EXTERNAL_ACQUISITION_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,rows,unlinkedDocuments:[...docs.keys()].filter(id=>!linkedDocs.has(id)),rightsVerified:false,sourceVerified:false,actualAcquiredCount:0,actualVerifiedCount:0,automaticCollectionEnabled:false,sendEmail:false,actualAlertsEnabled:false,sharedPublicationAllowed:false,modelEligible:false,requests:0,databaseWrites:0};
}
