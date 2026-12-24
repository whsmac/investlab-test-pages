// 23-179: deterministic append-only archive transport contract.
// No database access, permission change, authenticated identity, or permanence claim.
// A separately protected checkpoint is necessary to detect deletion of a valid suffix.
import {reviewNotebook,NOTEBOOK_FORMAT} from './phase2-event-notebook.mjs';
export const EVENT_REVISION_ARCHIVE_FORMAT='INVESTLAB_EVENT_REVISION_ARCHIVE_V1';
const FORMAT=EVENT_REVISION_ARCHIVE_FORMAT;
const requireValid=ok=>{if(!ok)throw Error('연구 판본 보존 이력 또는 기준점 불일치');};
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
 return v;
}
const json=v=>JSON.stringify(canonical(v));
export const revisionArchiveBodyText=row=>json({ordinal:row.ordinal,number:row.number,previousHash:row.previousHash,entry:row.entry});
async function sha(value){
 const b=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(json(value)));
 return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
}
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const exact=(v,names)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===names.length&&names.every(k=>Object.hasOwn(v,k));
export async function buildEventRevisionArchive(packet,opts){
 const reviewed=reviewNotebook(packet,opts);
 requireValid(reviewed.records.length>0);
 const numbers=new Map(reviewed.records.map(r=>[r.id,r.eventResearchNumber]));
 const rows=[],ids=new Map();let previousHash=null;
 for(const [i,entry] of packet.entries.entries()){
  const body={ordinal:i+1,number:numbers.get(entry.researchId),previousHash,entry:structuredClone(entry)};
  requireValid(typeof body.number==='string');
  if(!ids.has(entry.researchId))ids.set(entry.researchId,await sha(entry.researchId));
  const key='evrev_'+ids.get(entry.researchId)+'_v'+entry.version;
  requireValid(key.length<=80);
  const hash=await sha(body);
  rows.push({key,...body,hash});
  previousHash=hash;
 }
 requireValid(new Set(rows.map(r=>r.key)).size===rows.length);
 return {format:FORMAT,rows,checkpoint:{count:rows.length,headHash:previousHash}};
}
export async function verifyEventRevisionArchive(archive,{checkpoint,...opts}={}){
 requireValid(exact(archive,['format','rows','checkpoint'])&&archive.format===FORMAT&&Array.isArray(archive.rows)&&archive.rows.length>0&&archive.rows.length<=500);
 const actual=await buildEventRevisionArchive({format:NOTEBOOK_FORMAT,entries:archive.rows.map(r=>r?.entry)},opts);
 requireValid(json(actual)===json(archive));
 // Without an independently retained checkpoint the chain proves only its own structure.
 if(checkpoint!==undefined){
  requireValid(exact(checkpoint,['count','headHash'])&&Number.isInteger(checkpoint.count)&&checkpoint.count>0&&checkpoint.count<=actual.rows.length&&hex(checkpoint.headHash)&&actual.rows[checkpoint.count-1].hash===checkpoint.headHash);
 }
 return {packet:{format:NOTEBOOK_FORMAT,entries:actual.rows.map(r=>structuredClone(r.entry))},
  count:actual.rows.length,checkpoint:actual.checkpoint,matchedRetainedPrefix:checkpoint!==undefined,
  retainedPrefixComplete:checkpoint!==undefined&&checkpoint.count===actual.rows.length,
  serverImmutableVerified:false,sourceVerified:false,modelEligible:false};
}
// Only the exact prior archive may be extended; no update/delete commands are emitted.
export async function planEventRevisionAppend(prior,packet,{checkpoint,...opts}={}){
 requireValid(checkpoint!==undefined);
 const verified=await verifyEventRevisionArchive(prior,{checkpoint,...opts});
 // A trusted checkpoint must cover every existing stored record, not just some prefix.
 requireValid(verified.retainedPrefixComplete);
 const next=await buildEventRevisionArchive(packet,opts);
 requireValid(next.rows.length>=prior.rows.length);
 for(const [i,r] of prior.rows.entries())requireValid(json(next.rows[i])===json(r));
 return {retained:prior.rows.length,additions:next.rows.slice(prior.rows.length),checkpoint:next.checkpoint,
  writeAuthorized:false,serverImmutableVerified:false,modelEligible:false};
}
