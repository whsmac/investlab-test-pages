// B154 public press facts only: different product specification and currency.
// Not actual contract tape, no conversions, synthetic endpoints, or time-series merge.
export const HBM_RANGE_RECEIPT=Object.freeze({
 sha:'ccfe50c24fc607161b6466b150c6ac7e648831bd5a948d01f6d0f946882974b1',bytes:1012,count:2,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T15:29:45.603Z'
});
export const HBM_RANGE_SOURCES=Object.freeze([
 Object.freeze({publishedOn:'2025-12-29',product:'HBM3E 12단',capacityGB:null,layers:12,currency:'USD',source:'아시아경제',url:'https://view.asiae.co.kr/article/2025122909401938862'}),
 Object.freeze({publishedOn:'2026-08-31',product:'HBM3E 36GB',capacityGB:36,layers:null,currency:'KRW',source:'서울경제 · 네이트 전재',url:'https://news.nate.com/view/20260831n28333'})
]);
const check=ok=>{if(!ok)throw Error('HBM 보도 범위 확인 실패');};
export function parseHbmRangeReport(text){
 check(typeof text==='string'&&text.length<=100_000);const j=JSON.parse(text),r=HBM_RANGE_RECEIPT;
 check(j?.format==='INVESTLAB_HBM_REPORTED_RANGES_V1'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&j.classification==='press-reported-approximate-ranges'&&Array.isArray(j.rows)&&j.rows.length===r.count);
 return j.rows.map((f,i)=>{
  const s=HBM_RANGE_SOURCES[i];check(f&&Object.entries(s).every(([k,v])=>f[k]===v)&&f.asOf===null&&typeof f.basis==='string'&&f.basis.length>0&&Number.isFinite(f.lower)&&Number.isFinite(f.upper)&&f.lower>0&&f.lower<=f.upper);
  return {...s,asOf:null,basis:f.basis,lower:f.lower,upper:f.upper};
 });
}
export function createHbmRangeReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 HBM 보도 범위 파일 미선택',readAt:null,rows:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 HBM 보도 범위 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'보도 범위 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===HBM_RANGE_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===HBM_RANGE_RECEIPT.sha);
   const rows=parseHbmRangeReport(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B154 원통화 보도 사실 확인 판본 SHA 일치',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'확인 판본·규격·통화 불일치 · 표시하지 않음',readAt:null,rows:null});}
 }
 return {open,clear,view(){return state;},summary(){return state.status==='ready'?'개인 HBM 보도 범위 2건 · 보도일 기준/실제 계약일 미확인 · 규격·통화 별도 · 장치 읽기 '+state.readAt:null;}};
}
