import {reviewCollectionPacket} from './phase2-institution-collection.mjs';
// A first transient failure also needs guidance, while the institution retry policy remains unchanged.
export function eventManualReportGuidance(packet,options){
 const review=reviewCollectionPacket(packet,options);
 return review.results.filter(r=>r.priority==='high'&&(r.manualRequest||r.state==='retry-pending')).map(r=>({
  id:r.id,documentKey:r.documentKey,title:r.title,sourceName:r.sourceName,sourceUrl:r.sourceUrl,needed:r.needed,purpose:r.purpose,
  state:r.state,reason:r.lastFailureReason,requestId:r.manualRequest?.requestId??'REQ-'+r.id,independentlyVerified:false
 }));
}

// Only for validated notebook records and canonical local attachment envelopes.
// File equality does not verify a source or satisfy the collection request.
export function priorReportFiles(records,event,{consent=false,file,request}={}){
 if(!consent||!event||!Array.isArray(records)||(!file&&!request))return [];
 const matches=[];
 for(const record of records){
  if(!['id','ticker','date'].every(k=>event[k]&&event[k]===record.event[k]))continue;
  for(const v of record.versions){
   const note=v.noteRef;
   if(note?.kind!=='attachment')continue;
   const prior=note.attachment;
   const sameContent=!!file&&prior.size===file.size&&!!file.base64&&prior.base64===file.base64;
   const sameName=!!file&&prior.name===file.name;
   const sameDraft=!!request&&note.text===manualReportDraft(request);
   if(sameContent||sameName||sameDraft)matches.push({id:record.id,version:v.version,sameContent,sameName,sameDraft});
  }
 }
 return matches;
}
export function manualReportDraft(j){
 return '사용자 확인 필요 · 수동 확보 요청 '+j.requestId+' · 문서 '+j.documentKey+' · '+j.title;
}
