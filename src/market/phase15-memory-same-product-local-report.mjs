// B173: like-for-like product references, NOT a single source edition or tracker table.
// New facts come from an exact local receipt; reuse B140 private facts in memory only.
import {publicTableEvidence} from './phase15-contract-public-editions.mjs';
export const MEMORY_RECEIPT=Object.freeze({sha:'cb2ce0e0000afa6166f665e91bda9621edd4c2e140fbd866d7a2cc9228d2a6d2',bytes:2517,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T18:51:16Z'});
const base='https://www.trendforce.com/presscenter/news/',image='https://img.trendforce.com/EDM/2026/';
const row=(product,quarter,kind,printed,sourceDate,page,table,tableEdition,approximate=false)=>Object.freeze({product,quarter,kind,printed,source:'TrendForce',sourceDate,dateKind:'발표일',articleUrl:base+page+'.html',tableUrl:table?image+table:null,tableEdition,unit:'% QoQ',approximate,observationDate:null,tablePublicationTimestamp:null});
export const MEMORY_NEW_COORDS=Object.freeze([
 row('conventional_dram','2026-Q1','reported','1Q26','2026-06-01','20260601-13070',null,null,true),
 row('conventional_dram','2026-Q2','reported','2Q26','2026-07-03','20260703-13134','07/20260703_114253_3.jpg','2026-07'),
 row('conventional_dram','2026-Q3','estimate','3Q26E','2026-09-30','20260930-13258','09/20260930_140539_3.jpg','2026-09'),
 row('total_nand','2026-Q1','estimate','1Q26E','2026-03-31','20260331-12995','03/20260331_155845_3.jpg','2026-03')
]);
const validRange=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>=-100&&a<=b;
const check=x=>{if(!x)throw Error('동일 품목 공개 자료 판본 확인 실패');};
export function parseMemorySameProduct(text){
 check(typeof text==='string'&&text.length<=100000);const j=JSON.parse(text),r=MEMORY_RECEIPT;
 check(j?.format==='INVESTLAB_MEMORY_SAME_PRODUCT_PUBLIC_REFERENCES_V1'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&j.classification==='private-research-public-contract-change-ranges'&&Array.isArray(j.rows)&&j.rows.length===MEMORY_NEW_COORDS.length);
 return j.rows.map((v,i)=>{const s=MEMORY_NEW_COORDS[i];check(v&&Object.entries(s).every(([k,x])=>v[k]===x)&&validRange(v.lowPct,v.highPct)&&v.lowPct>0);return {...s,lowPct:v.lowPct,highPct:v.highPct};});
}
export function createMemorySameProductReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 동일 품목 공개 자료 미선택',readAt:null,rows:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 동일 품목 자료 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 동일 품목 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&file.size===MEMORY_RECEIPT.bytes&&typeof file.arrayBuffer==='function');const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');check(sha===MEMORY_RECEIPT.sha);
   const rows=parseMemorySameProduct(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B173 새 개별 출처 4범위 확인 · 원표 및 실제 트래커 대조 아님',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'파일·품목·판본 불일치 · 신규 값 표시하지 않음',readAt:null,rows:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'동일 품목 신규 참고 4범위 · 보고 2/추정 2 · 기존 자료와 별도 · 장치 읽기 '+state.readAt:null};
}
// B177: later public summary only; no numerical revision of the Q3E range.
export const MEMORY_Q3_DIRECTION=Object.freeze({product:'conventional_dram',quarter:'2026-Q3',kind:'reported-direction',source:'TrendForce',sourceDate:'2026-12-01',dateKind:'기사 발표일',url:'https://www.trendforce.com/presscenter/news/20261201-13333.html',corroboration:'https://www.trendforce.com/research/download/RP261204YG',corroborationDate:'2026-12-04',corroborationDateKind:'보고서 수정일',lowPct:null,highPct:null});
export const MEMORY_PRODUCTS=Object.freeze([{id:'conventional_dram',label:'일반 DRAM (Conventional DRAM)'},{id:'total_nand',label:'전체 NAND Flash'}].map(Object.freeze));
export const MEMORY_QUARTERS=Object.freeze(['2026-Q1','2026-Q2','2026-Q3','2026-Q4','2027-Q1','2027-Q2']);
// Only B140 confirmed public coordinates, never the mixed tracker row labels for
// earlier DRAM or enterprise SSD. No alternate reports chosen if missing/conflict.
export function sameProductReferences(privateFacts=[],localState={}){
 const old=publicTableEvidence(privateFacts).coordinates,newBy=new Map();
 if(localState.status==='ready'&&Array.isArray(localState.rows))for(const v of localState.rows){
  const s=MEMORY_NEW_COORDS.find(c=>c.product===v.product&&c.quarter===v.quarter);
  if(s&&Object.entries(s).every(([k,x])=>v[k]===x)&&validRange(v.lowPct,v.highPct)&&v.lowPct>0){
   const k=s.product+'@'+s.quarter;newBy.set(k,newBy.has(k)?null:v);
  }
 }
 const rows=MEMORY_PRODUCTS.map(p=>({...p,cells:MEMORY_QUARTERS.map(q=>{
  const target=MEMORY_NEW_COORDS.find(c=>c.product===p.id&&c.quarter===q);
  if(target){const v=newBy.get(p.id+'@'+q);return {...target,lowPct:v?.lowPct??null,highPct:v?.highPct??null,origin:'B173',state:v?'available':'개인 자료 미복원'};}
  const e=old.find(c=>c.quarter===q&&(p.id==='conventional_dram'?c.series==='dram'&&c.label==='일반 DRAM':c.series==='ssd_nand'&&c.label==='NAND 전체'));
  if(!e)return {product:p.id,quarter:q,lowPct:null,highPct:null,state:'직접 확인한 동일 품목 수치 없음',origin:null};
  const kind=e.kind==='reported-range'?'reported':e.printed.includes('E ·')?'estimate':'forecast';
  const f=e.fact,valid=f&&validRange(...f.values);
  return {product:p.id,quarter:q,kind,printed:e.printed,source:e.source,sourceDate:e.sourceDate,dateKind:e.dateKind,articleUrl:e.article,tableUrl:e.image,unit:'% QoQ',lowPct:valid?f.values[0]:null,highPct:valid?f.values[1]:null,origin:'B140',state:valid?'available':e.status,approximate:false,observationDate:null,tablePublicationTimestamp:null,newer:e.newer};
 })}));
 const cells=rows.flatMap(p=>p.cells),available=cells.filter(c=>c.state==='available');
 return {rows,available:available.length,newAvailable:available.filter(c=>c.origin==='B173').length,existingAvailable:available.filter(c=>c.origin==='B140').length,expected:11,formalAccepted:0,trackerExact:false};
}
