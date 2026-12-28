// B187: four separate published forecasts for one target quarter. Private file
// receipt only; no values copied into the repo, DB, current values or acceptance.
import {MEMORY_RECEIPT,parseMemorySameProduct} from './phase15-memory-same-product-local-report.mjs';
export const MEMORY_PRIOR_RECEIPT=Object.freeze({sha:'ce8ee41acbe61fbf1c63893ff25b4738c083781aa61d1d1c869a87fb8a44e854',bytes:1056,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T21:31:18Z'});
export const MEMORY_PRIOR_SOURCES=Object.freeze([
 {id:'jan',date:'2026-01-05',url:'https://www.trendforce.com/presscenter/news/20260105-12860.html'},
 {id:'feb',date:'2026-02-02',url:'https://www.trendforce.com/presscenter/news/20260202-12911.html'}
].map(Object.freeze));
export const MEMORY_PRIOR_BASIS=Object.freeze({format:'INVESTLAB_TRENDFORCE_2026Q1_MEMORY_PRIOR_V1',source:'TrendForce',target:'2026-Q1',unit:'% QoQ',classification:'forecast-range',observationDate:null,publicationTime:null});
export const MEMORY_PRIOR_COORDS=Object.freeze(MEMORY_PRIOR_SOURCES.flatMap(s=>['conventional_dram','total_nand'].map(product=>Object.freeze({product,sourceId:s.id}))));
const check=x=>{if(!x)throw Error('초기 메모리 전망 판본 확인 실패');};
const range=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&a>0&&b>=a;
export function parseMemoryPrior(text){
 check(typeof text==='string'&&text.length<=20000);const j=JSON.parse(text),r=MEMORY_PRIOR_RECEIPT;
 check(j&&Object.entries(MEMORY_PRIOR_BASIS).every(([k,v])=>j[k]===v)&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&
  Array.isArray(j.sources)&&j.sources.length===MEMORY_PRIOR_SOURCES.length&&j.sources.every((s,i)=>Object.entries(MEMORY_PRIOR_SOURCES[i]).every(([k,v])=>s[k]===v))&&Array.isArray(j.rows)&&j.rows.length===MEMORY_PRIOR_COORDS.length);
 return j.rows.map((v,i)=>{const c=MEMORY_PRIOR_COORDS[i];check(v&&v.product===c.product&&v.sourceId===c.sourceId&&range(v.lowPct,v.highPct));return {...c,lowPct:v.lowPct,highPct:v.highPct};});
}
export function memoryPriorSpec(c){
 const s=MEMORY_PRIOR_SOURCES.find(v=>v.id===c.sourceId),label=c.product==='conventional_dram'?'일반 DRAM':'NAND 전체';
 return Object.freeze({id:c.product==='conventional_dram'?'dram':'ssd_nand',label:label+' · 1Q26 '+(s.id==='jan'?'초기 전망':'수정 전망'),source:'TrendForce',unit:'% QoQ',kind:'forecast-range',target:'2026-Q1',asOf:null,sourceDate:s.date,dateKind:'발표일',url:s.url});
}
export const MEMORY_PRIOR_COMPARE_SPECS=Object.freeze(MEMORY_PRIOR_COORDS.map(memoryPriorSpec));
export function createMemoryPriorReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 초기 전망 판본 미선택',readAt:null,rows:null};
 const publish=s=>{state=s;onChange();};
 function clear(){gen++;if(state.status!=='idle')publish({status:'idle',message:'초기 전망 판본 해제',readAt:null,rows:null});}
 async function open(file){const g=++gen;publish({status:'loading',message:'초기 전망 판본 확인 중…',readAt:null,rows:null});
  try{const r=MEMORY_PRIOR_RECEIPT;check(file&&file.size===r.bytes&&typeof file.arrayBuffer==='function');const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');check(sha===r.sha);
   const rows=parseMemoryPrior(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'초기·수정 전망 4범위 확인 · 실제 계약 아님',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'초기 전망 파일 판본 확인 실패 · 수치 표시 없음',readAt:null,rows:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'Q1 일반 DRAM·전체 NAND 초기/수정 전망 4범위 · 개인 파일 · 장치 읽기 '+state.readAt:null};
}
export function memoryPriorRows(s){
 if(s?.status!=='ready')return null;
 try{return parseMemoryPrior(JSON.stringify({...MEMORY_PRIOR_BASIS,retrievedOn:MEMORY_PRIOR_RECEIPT.retrievedOn,recordedAt:MEMORY_PRIOR_RECEIPT.recordedAt,sources:MEMORY_PRIOR_SOURCES,rows:s.rows}));}catch{return null;}
}
export function memoryQ1RevisionRows(prior,existing){
 const earlier=memoryPriorRows(prior);let later=null;
 if(existing?.status==='ready')try{later=parseMemorySameProduct(JSON.stringify({format:'INVESTLAB_MEMORY_SAME_PRODUCT_PUBLIC_REFERENCES_V1',retrievedOn:MEMORY_RECEIPT.retrievedOn,recordedAt:MEMORY_RECEIPT.recordedAt,classification:'private-research-public-contract-change-ranges',rows:existing.rows}));}catch{}
 return ['conventional_dram','total_nand'].map(product=>{
  const editions=MEMORY_PRIOR_SOURCES.map(src=>{const v=earlier?.find(r=>r.product===product&&r.sourceId===src.id);return {sourceDate:src.date,kind:src.id==='jan'?'초기 전망':'수정 전망',url:src.url,lowPct:v?.lowPct??null,highPct:v?.highPct??null};});
  const latest=later?.find(r=>r.product===product&&r.quarter==='2026-Q1');
  editions.push({sourceDate:latest?.sourceDate??(product==='conventional_dram'?'2026-06-01':'2026-03-31'),kind:product==='conventional_dram'?'사후 근사 보고':'분기 말 추정(E)',url:latest?.articleUrl??(product==='conventional_dram'?'https://www.trendforce.com/presscenter/news/20260601-13070.html':'https://www.trendforce.com/presscenter/news/20260331-12995.html'),lowPct:latest?.lowPct??null,highPct:latest?.highPct??null});
  return {product,editions:editions.map((v,i)=>({...v,lowDelta:i&&range(editions[i-1].lowPct,editions[i-1].highPct)&&range(v.lowPct,v.highPct)?v.lowPct-editions[i-1].lowPct:null,highDelta:i&&range(editions[i-1].lowPct,editions[i-1].highPct)&&range(v.lowPct,v.highPct)?v.highPct-editions[i-1].highPct:null}))};
 });
}
