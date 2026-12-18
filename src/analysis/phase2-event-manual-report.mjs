import {reviewCollectionPacket} from './phase2-institution-collection.mjs';
// A first transient failure also needs guidance, while the institution retry policy remains unchanged.
export function eventManualReportGuidance(packet,options){
 const review=reviewCollectionPacket(packet,options);
 return review.results.filter(r=>r.priority==='high'&&(r.manualRequest||r.state==='retry-pending')).map(r=>({
  id:r.id,documentKey:r.documentKey,title:r.title,sourceName:r.sourceName,sourceUrl:r.sourceUrl,needed:r.needed,purpose:r.purpose,
  state:r.state,reason:r.lastFailureReason,requestId:r.manualRequest?.requestId??'REQ-'+r.id,independentlyVerified:false
 }));
}
