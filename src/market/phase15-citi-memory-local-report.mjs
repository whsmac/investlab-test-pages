// B183: secondary public report facts only; Citi model is not TrendForce or a tracker original.
export const CITI_MEMORY_RECEIPT=Object.freeze({sha:'f27ba6a39564ad3142998a91f10e7863396a9ffaa569d37202b500def0930fc5',bytes:1918,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T20:50:56Z',rows:8,facts:16});
export const CITI_MEMORY_BASIS=Object.freeze({
 format:'INVESTLAB_CITI_MEMORY_CONTRACT_ASP_REVISIONS_V1',provider:'Citi',classification:'secondary-reported-forecast-not-tracker-contract-table',unit:'% QoQ',reportedOn:'2026-12-17',
 source:'https://ng.investing.com/news/stock-market-news/citi-expects-memory-market-conditions-to-soften-in-1h27-93CH-2865685',
 corroboration:'https://stocktwits.com/news-articles/markets/equity/memory-market-to-soften-in-the-first-half-of-2027-ddr-5-prices-could-fall-to-1-700-says-citi-mu-skhy-sndk-in-focus/cNdcgUYRa27?.tsrc=rss',
 translation:'https://kr.investing.com/news/stock-market-news/article-93CH-2212853',
 currentMemoDate:null,priorMemoDate:null,observationDate:null,scope:'contract ASP growth; exact product basket, weighting, and report edition unverified'
});
export const CITI_MEMORY_COORDS=Object.freeze(['dram','nand'].flatMap(product=>[1,2,3,4].map(q=>Object.freeze({product,quarter:'2027-Q'+q}))));
const check=ok=>{if(!ok)throw Error('Citi 공개 보도 판본 확인 실패');};
export function parseCitiMemory(text){
 const r=CITI_MEMORY_RECEIPT;check(typeof text==='string'&&text.length<=20_000);const j=JSON.parse(text);
 check(j&&Object.entries(CITI_MEMORY_BASIS).every(([k,v])=>j[k]===v)&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&Array.isArray(j.rows)&&j.rows.length===r.rows);
 return j.rows.map((v,i)=>{const c=CITI_MEMORY_COORDS[i];check(v&&Object.entries(c).every(([k,x])=>v[k]===x)&&[v.priorForecastPct,v.revisedForecastPct].every(x=>Number.isFinite(x)&&x>=-100));
  return {...c,priorForecastPct:v.priorForecastPct,revisedForecastPct:v.revisedForecastPct};});
}
export function createCitiMemoryReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 Citi 전망 보도 미선택',readAt:null,rows:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 Citi 전망 보도 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 Citi 전망 보도 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===CITI_MEMORY_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');check(sha===CITI_MEMORY_RECEIPT.sha);
   const rows=parseCitiMemory(new TextDecoder('utf-8',{fatal:true}).decode(b)),at=now();check(new Date(at.getTime()+9*3600000).toISOString().slice(0,10)>=CITI_MEMORY_RECEIPT.retrievedOn);
   if(g===gen)publish({status:'ready',message:'B183 DRAM/NAND 4분기×2품목 전망 두 판본 확인 · 동일 트래커 원표 아님',readAt:at.toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'자료 판본 확인 실패 · 값 표시하지 않음',readAt:null,rows:null});}}
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'Citi 계약 ASP 전망 16개(이전 8·수정 8, 12/17 보도) · 공식 갱신 아님 · 장치 읽기 '+state.readAt:null};
}
