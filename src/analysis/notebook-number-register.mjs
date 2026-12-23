// Local, append-only comparisons against a separate retained copy. No trust in uploaded flags.
import {reviewNotebook} from './phase2-event-notebook.mjs';
export const REGISTER_FORMAT='INVESTLAB_EVENT_NUMBER_REGISTER_V1';
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(!value||typeof value!=='object')return value;
 return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
}
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
export function makeNumberRegister(input,opts){
 const packet=structuredClone(input),{records}=reviewNotebook(packet,opts);
 if(!records.length)throw Error('등록할 연구 없음');
 const numbers=records.map(r=>({
  number:r.eventResearchNumber,researchId:r.id,event:{...r.event},
  createdAt:r.versions[0].recordedAt,lastVersion:r.versions.length,
  sources:r.versions.filter(v=>v.eventRef).map(v=>({version:v.version,operation:v.eventRef.operation,sourceId:v.eventRef.sourceId}))
 }));
 if(new Set(numbers.map(r=>r.number)).size!==records.length)throw Error('연구번호 중복');
 return {format:REGISTER_FORMAT,numbers,packet};
}
export function readNumberRegister(saved,opts){
 if(saved?.format!==REGISTER_FORMAT)throw Error('연구번호 대장 형식 오류');
 const result=makeNumberRegister(saved.packet,opts);
 if(!same(result,saved))throw Error('연구번호·사건·판본 이력 불일치');
 return result;
}

// A previous number or research ID cannot be reassigned. A revision can only extend
// an exact history, including earlier source attachments and withdrawn links.
export function compareNumberRegister(saved,input,opts){
 const prior=readNumberRegister(saved,opts),current=makeNumberRegister(input,opts);
 const byId=new Map(current.numbers.map(x=>[x.researchId,x]));
 const byNumber=new Map(current.numbers.map(x=>[x.number,x]));
 const histories=p=>{
  const map=new Map();
  for(const e of p.entries){
   if(!map.has(e.researchId))map.set(e.researchId,[]);
   map.get(e.researchId).push(e);
  }
  return map;
 };
 const left=histories(prior.packet),right=histories(current.packet);
 const rows=prior.numbers.map(({researchId,number,lastVersion})=>{
  const match=byNumber.get(number),entry=byId.get(researchId);
  const row={researchId,number,lastVersion,now:entry?.lastVersion??null};
  if(!entry&&!match)return {...row,status:'missing'};
  if(!entry||entry!==match)return {...row,status:'reassigned'};
  const after=right.get(researchId);
  const changed=left.get(researchId).findIndex((v,i)=>i<after.length&&!same(v,after[i]));
  if(changed!==-1)return {...row,status:'changed',firstChanged:changed+1};
  return {...row,status:after.length<lastVersion?'shorter':after.length===lastVersion?'same':'extended'};
 });
 const ids=new Set(prior.numbers.map(x=>x.researchId)),numbers=new Set(prior.numbers.map(x=>x.number));
 for(const x of current.numbers)if(!ids.has(x.researchId)&&!numbers.has(x.number))
  rows.push({researchId:x.researchId,number:x.number,lastVersion:0,now:x.lastVersion,status:'added'});
 return {rows,consistent:rows.every(x=>['same','extended','added'].includes(x.status)),sourceVerified:false,modelEligible:false};
}
