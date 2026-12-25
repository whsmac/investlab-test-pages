// Exact retained personal event archive, not a shared/global registry or historical market signal.
import {existingResearchCheckpoint} from './phase2-event-archive-preservation.mjs';
import {reviewNotebook,NOTEBOOK_FORMAT} from './phase2-event-notebook.mjs';
import {readEventResearchNumber} from './phase2-event-research-identity.mjs';
import {currentEventSource} from './notebook-event-sources.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
export const SEP_EVENT_ARCHIVE_ID='official-sep-event-followup-20260916';
export const SEP_EVENT_RESEARCH_NUMBER='EVR/NDX/2026-09-16/SEP-NDX-2026-09-16';
export const SEP_EVENT_REFERENCE_FRAGMENT='privateSepResearch';
const requireMatch=ok=>{if(!ok)throw Error('본인 보존 연구의 동일 식별자·기준점·기준시각 확인 필요');};
export function privateSepEventReferenceLink(asOf){
 requireMatch(parseResearchInstant(asOf)!==null);
 return 'market-inflection-research.html#'+new URLSearchParams({[SEP_EVENT_REFERENCE_FRAGMENT]:asOf});
}
export function parsePrivateSepEventReferenceLink(hash){
 const p=new URLSearchParams(hash.startsWith('#')?hash.slice(1):hash);
 if(!p.has(SEP_EVENT_REFERENCE_FRAGMENT))return null;
 requireMatch([...p.keys()].length===1&&parseResearchInstant(p.get(SEP_EVENT_REFERENCE_FRAGMENT))!==null);
 return p.get(SEP_EVENT_REFERENCE_FRAGMENT);
}
export function reviewPrivateSepEventReference(restored,{asOf,now}={}){
 const cutoff=parseResearchInstant(asOf),clock=parseResearchInstant(now);
 requireMatch(cutoff!==null&&clock!==null&&cutoff<=clock);
 const checkpoint=existingResearchCheckpoint(SEP_EVENT_ARCHIVE_ID);
 requireMatch(restored?.matchedRetainedPrefix===true&&restored.archive?.rows?.length>=checkpoint.count&&
  restored.archive.rows[checkpoint.count-1].hash===checkpoint.headHash&&restored.packet?.format===NOTEBOOK_FORMAT&&
  restored.packet.entries.length===restored.archive.rows.length);
 // Only the independently retained prefix is referenced here, never an unverified later suffix.
 const rows=restored.archive.rows.slice(0,checkpoint.count),entries=restored.packet.entries.slice(0,checkpoint.count);
 requireMatch(rows.every((r,i)=>r.number===SEP_EVENT_RESEARCH_NUMBER&&JSON.stringify(r.entry)===JSON.stringify(entries[i])));
 const eligible=entries.filter(e=>parseResearchInstant(e.recordedAt)<=cutoff);
 const base={status:'not-yet-recorded',record:null,versions:[],source:null,
  firstAvailableVerified:false,marketCausalityVerified:false,globalRegistryVerified:false,modelEligible:false};
 if(!eligible.length)return base;
 const reviewed=reviewNotebook({format:NOTEBOOK_FORMAT,entries:eligible},{consent:true,asOf});
 requireMatch(reviewed.records.length===1);
 const r=reviewed.records[0],identity=readEventResearchNumber(SEP_EVENT_RESEARCH_NUMBER);
 requireMatch(r.eventResearchNumber===SEP_EVENT_RESEARCH_NUMBER&&r.event.id===identity.id&&r.event.ticker===identity.ticker&&r.event.date===identity.date);
 const linked=currentEventSource(r);
 if(linked)requireMatch(linked.sourceId==='FRB/fomcprojtabl20260916'&&linked.sourceUrl==='https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm');
 return {...base,status:'matched-private-checkpoint',record:{number:r.eventResearchNumber,event:{...r.event}},
  versions:eligible.map((e,i)=>({version:e.version,recordedAt:e.recordedAt,action:e.action,hash:rows[i].hash})),
  source:linked?{date:linked.date,url:linked.sourceUrl}:null};
}
