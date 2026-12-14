// Metadata cross-check only; matching today's description cannot certify historical identity.
import {ALFRED_CANDIDATES} from './phase2-alfred-vintage-import.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const fields=['unit','frequency','seasonalAdjustment'];
export function reviewAlfredMetadata(metadata,profiles){
 const p=profiles.find(x=>x.indicatorId===metadata?.indicatorId);
 req(p&&ALFRED_CANDIDATES[p.indicatorId]===p.seriesId&&metadata.seriesId===p.seriesId,'series identity mismatch');
 const differences=fields.filter(k=>metadata[k]!==p[k]).map(k=>({field:k,declared:metadata[k]??null,reference:p[k]}));
 return {indicatorId:p.indicatorId,seriesId:p.seriesId,differences,status:differences.length?'metadata-difference':'current-reference-match',historicalMetadataVerified:false,definitionEquivalenceVerified:false,firstAvailableVerified:false,rightsVerified:false,modelEligible:false};
}
export function reviewReleaseChronology(release,asOf){
 const cutoff=instant(asOf),embargo=instant(release?.embargoUntil);
 req(cutoff!==null&&embargo!==null&&typeof release?.releaseId==='string'&&release.releaseId.length>0,'release chronology');
 // Embargo time is a lower bound on intended publication, not first actual public availability.
 return {releaseId:release.releaseId,status:embargo>cutoff?'after-cutoff':'scheduled-time-reached',embargoUntil:release.embargoUntil,firstAvailableAt:null,firstAvailableVerified:false,originalBytesVerified:false,actualTimelineEligible:false,modelEligible:false};
}
