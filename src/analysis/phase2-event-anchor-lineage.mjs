// Offline source-version evidence for event anchors. Not a permanent event ID or actual source proof.
import {fingerprint} from './briefing-review-archive.mjs';
import {eventAnchorKey,validateEventAnchorSet} from './phase2-forecast-events.mjs';
const START='2000-01-01';
export async function buildEventAnchorLineage(packets,{latestDate,candidateKeys=null}={}){
 validateEventAnchorSet(packets,{latestDate});if(candidateKeys!==null&&(!Array.isArray(candidateKeys)||candidateKeys.length>72000||candidateKeys.some(k=>typeof k!=='string'||k.split('|').length!==2||eventAnchorKey(...k.split('|'))!==k)))throw Error('사건 참조 선택 오류');const wanted=candidateKeys===null?null:new Set(candidateKeys),rows=[];
 for(const packet of packets){
  // Same canonical SHA-256 as existing event macro-context packet validation.
  const packetHash=await fingerprint(packet);
  for(const e of packet.events){
   if(e.observation_date<START)continue;
   const candidateKey=eventAnchorKey(packet.ticker,e.id);if(wanted&&!wanted.has(candidateKey))continue;
   const eventHash=await fingerprint({format:'INVESTLAB_LOCAL_EVENT_ANCHOR_CONTENT_V1',ticker:packet.ticker,mode:packet.mode,event:e,source:packet.source,calendar:packet.calendar});
   rows.push({candidateKey,ticker:packet.ticker,mode:packet.mode,id:e.id,date:e.observation_date,confirmationDate:e.context_cutoff_date,kind:e.kind,source:packet.source,calendar:packet.calendar,sourceAsOf:packet.data_as_of,packetHash,eventHash,permanentEventId:null,firstAvailableVerified:false,sourceVerified:false});
  }
 }
 rows.sort((a,b)=>a.candidateKey.localeCompare(b.candidateKey));
 return {format:'INVESTLAB_LOCAL_EVENT_LINEAGE_V1',rows,authoritativeIdentity:false,sourceVerified:false,automaticMerge:false};
}
export async function compareEventAnchorLineage(previous,current,{latestDate}={}){
 const [before,after]=await Promise.all([buildEventAnchorLineage(previous,{latestDate}),buildEventAnchorLineage(current,{latestDate})]);
 const a=new Map(before.rows.map(e=>[e.candidateKey,e])),b=new Map(after.rows.map(e=>[e.candidateKey,e]));
 const keys=[...new Set([...a.keys(),...b.keys()])].sort();
 const changes=keys.map(candidateKey=>{const prior=a.get(candidateKey)??null,next=b.get(candidateKey)??null;
  const status=!prior?'new-candidate':!next?'not-in-current-packet':prior.eventHash!==next.eventHash?'same-key-content-conflict':prior.packetHash!==next.packetHash?'same-content-revised-packet':'exact-packet-and-content';
  return {candidateKey,status,prior,next,automaticMerge:false};
 });
 return {format:'INVESTLAB_LOCAL_EVENT_LINEAGE_COMPARISON_V1',changes,authoritativeIdentity:false,automaticMerge:false,sourceVerified:false};
}
