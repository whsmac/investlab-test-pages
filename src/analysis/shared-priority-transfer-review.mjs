// D9-A5 synthetic transfer. Recompute priority; never accept imported rank, model weight or alert.
import {linkResearchToRisk} from './shared-market-risk-link-review.mjs';
import {selectResearchReviewCandidates} from './shared-research-priority-review.mjs';
import {readSharedDemoPacket,SHARED_DEMO_FORMAT} from './shared-knowledge-lookup.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const PRIORITY_TRANSFER_FORMAT='INVESTLAB_PRIORITY_REVIEW_LOCAL_V1';
export const MAX_PRIORITY_TRANSFER_BYTES=2000000;
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const keys=['format','analysisAsOf','recordedAt','riskPacket','researchPacket','mappings'];
export function readPriorityTransfer(packet,{asOf,consent=false,limit=20}={}){
 req(consent===true&&exact(packet,keys)&&packet.format===PRIORITY_TRANSFER_FORMAT&&instant(asOf)!==null&&instant(packet.analysisAsOf)!==null&&instant(packet.recordedAt)!==null&&instant(packet.analysisAsOf)<=instant(packet.recordedAt)&&instant(packet.recordedAt)<=instant(asOf),'검토 기록 또는 이용 시점 오류');
 req(new TextEncoder().encode(JSON.stringify(packet)).length<=MAX_PRIORITY_TRANSFER_BYTES,'연계 파일 크기 한도 초과');
 const records=readSharedDemoPacket(packet.researchPacket,{consent:true});
 req(Array.isArray(packet.mappings)&&packet.mappings.length>=1&&packet.mappings.length<=20&&packet.mappings.every(m=>exact(m,['entryId','domainIds','reviewer'])||exact(m,['entryId','domainIds','reviewer','rapidRule']))&&new Set(packet.mappings.map(m=>m.entryId)).size===packet.mappings.length,'검토 후보 규격 오류');
 const links=packet.mappings.map(m=>linkResearchToRisk({...m,riskPacket:packet.riskPacket,researchPacket:packet.researchPacket},{asOf:packet.analysisAsOf,consent:true}));
 const selection=selectResearchReviewCandidates(links.map(l=>({entryId:l.priority.entryId,rootIds:l.priority.rootIds,assessment:l.priority.assessment,activity:null})),{limit});
 const freshForConsumer=(instant(asOf)-instant(links[0].market.asOf))/86400000<=7;
 return {packet:structuredClone(packet),records,links,selection,freshForConsumer,ticker:links[0].market.ticker,recordedAt:packet.recordedAt,modelEligible:false,alertEligible:false,synthetic:true};
}
export function createPriorityTransfer({records,riskPacket,mappings,analysisAsOf,recordedAt},{consent=false}={}){
 req(consent===true&&Array.isArray(records)&&Array.isArray(mappings)&&mappings.length>=1&&mappings.length<=20,'합성 연구 검토 확인 필요');
 const clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true});
 const by=new Map(clean.map(r=>[r.id,r])),needed=new Set();
 function visit(id){if(needed.has(id))return;req(by.has(id),'원본 누락');needed.add(id);for(const p of by.get(id).parent_ids)visit(p);}
 mappings.forEach(m=>visit(m.entryId));
 const packet={format:PRIORITY_TRANSFER_FORMAT,analysisAsOf,recordedAt,riskPacket:structuredClone(riskPacket),researchPacket:{format:SHARED_DEMO_FORMAT,records:clean.filter(r=>needed.has(r.id))},mappings:structuredClone(mappings)};
 return readPriorityTransfer(packet,{asOf:recordedAt,consent:true}).packet;
}
