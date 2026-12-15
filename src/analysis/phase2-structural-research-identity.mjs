// Local content identity, NOT source authentication or proof of historical availability.
import {splitEventRows} from './phase2-event-discovery.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const text=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=1000;
const ids=v=>Array.isArray(v)&&v.length>0&&v.length<=10000&&new Set(v).size===v.length&&v.every(text);
export async function structuralResearchIdentity(rows,c,context){
 req(c?.kind==='structural-risk-candidate'&&['NDX','SPX'].includes(c.ticker)&&
 c.modelEligible===false&&c.operationalAlert===false&&c.firstObservationDate<=c.qualificationDate&&
 text(c.id)&&ids(c.memberIds)&&ids(c.families)&&ids(c.kinds)&&c.memberCount===c.memberIds.length,'후보 식별 오류');
 req(context&&['public-history','manual-csv','local-input'].includes(context.sourceMode)&&
 [context.source,context.calendar,context.priceBasis].every(text),'자료 선언 오류');
 splitEventRows(rows);
 const prefix=rows.filter(x=>x.date<=c.qualificationDate).map(x=>[x.date,x.close]);
 const segment=splitEventRows(rows.filter(x=>x.date<=c.qualificationDate)).at(-1);
 req(segment?.at(-1)?.date===c.qualificationDate&&segment.at(-1).close===c.qualificationClose&&
 segment.some(x=>x.date===c.firstObservationDate),'후보와 입력 관측 불일치');
 const payload=['INVESTLAB_STRUCTURAL_RESEARCH_ID_V1',c.id,c.ticker,c.firstObservationDate,
 c.qualificationDate,c.qualificationClose,[...c.memberIds].sort(),[...c.families].sort(),[...c.kinds].sort(),
 context.sourceMode,context.source,context.calendar,context.priceBasis,prefix];
 req(globalThis.crypto?.subtle,'기기 내 SHA-256 사용 불가');
 const hash=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload)));
 const sha256=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 return {id:['SRV1',c.ticker,c.qualificationDate,sha256].join('-'),candidateId:c.id,sha256,
   observationCount:prefix.length,qualificationDate:c.qualificationDate,sourceVerified:false,
   firstAvailableVerified:false,modelEligible:false,operationalAlert:false};
}
