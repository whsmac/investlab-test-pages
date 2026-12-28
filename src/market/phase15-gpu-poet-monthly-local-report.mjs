// B182: personal snapshot of individual GPU Poet public monthly price facts.
// No daily-history reconstruction, market-close value, purchase execution, or automatic feed.
export const GPU_POET_MONTHLY_RECEIPT=Object.freeze({sha:'144cee4d4130e4299474b77449e61d16c14586b3efd896567709a0f6bfa94725',bytes:4069,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T20:41:43Z',months:12,endedMonths:11,partialMonths:1});
const monthNames=['january','february','march','april','may','june','july','august','september','october','november','december'];
export const GPU_POET_MONTHLY_COORDS=Object.freeze(monthNames.map((m,i)=>Object.freeze({month:'2026-'+String(i+1).padStart(2,'0'),status:i===11?'partial-month':'ended-month',url:'https://gpupoet.com/gpu/learn/price/'+m+'-2026/nvidia-h100-pcie',publicationDate:null,observationDay:null})));
export const GPU_POET_MONTHLY_BASIS=Object.freeze({format:'INVESTLAB_GPU_POET_H100_PCIE_MONTHLY_PUBLIC_REPORT_V1',publisher:'GPU Poet',product:'NVIDIA H100 PCIe',capacityGB:80,unit:'USD',method:'eBay listing daily average of three lowest offers; publisher monthly lowest-average summary and daily range',aggregationFormula:'monthly aggregation formula and daily sample count not specified',classification:'reported-listing-estimate-not-executed-price',sourceAccess:'public-web-page-excerpts'});
const check=ok=>{if(!ok)throw Error('GPU Poet 월별 보고 판본 확인 실패');};
export function parseGpuPoetMonthly(text){
 const r=GPU_POET_MONTHLY_RECEIPT;check(typeof text==='string'&&text.length<=20_000);
 const j=JSON.parse(text);check(j&&Object.entries(GPU_POET_MONTHLY_BASIS).every(([k,v])=>j[k]===v)&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&Array.isArray(j.rows)&&j.rows.length===r.months);
 return j.rows.map((v,i)=>{const c=GPU_POET_MONTHLY_COORDS[i],p=[v?.minDayUsd,v?.summaryUsd,v?.maxDayUsd];
  check(v&&Object.entries(c).every(([k,x])=>v[k]===x)&&p.every(n=>Number.isSafeInteger(n)&&n>0)&&p[0]<=p[1]&&p[1]<=p[2]);
  return {...c,summaryUsd:p[1],minDayUsd:p[0],maxDayUsd:p[2]};});
}
export function gpuPoetMonthlyWindow(rows,p){
 const count=({ '1m':1,'6m':6,'1y':12,'3y':36 })[p]??0;
 return {rows:count?rows.slice(-count):[],supported:count>0,completePeriod:false,status:!count?'일별·주별 원표 없음':p==='3y'?'12개월 보고만 확보 · 3년 전체 미확보':p==='1y'?'11개월 종료·12월 부분 보고 · 1년 완결 자료 아님':'월별 제공자 표시값 · 기간 변화율 미산출'};
}
export function createGpuPoetMonthlyReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 GPU Poet 월별 판본 미선택',readAt:null,rows:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 월별 보고 자료 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 월별 보고 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===GPU_POET_MONTHLY_RECEIPT.bytes);
   const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');check(sha===GPU_POET_MONTHLY_RECEIPT.sha);
   const rows=parseGpuPoetMonthly(new TextDecoder('utf-8',{fatal:true}).decode(b)),at=now();check(new Date(at.getTime()+9*3600000).toISOString().slice(0,10)>=GPU_POET_MONTHLY_RECEIPT.retrievedOn);
   if(g===gen)publish({status:'ready',message:'B182 고정 개인 월별 보고 사실 확인 · 트래커 미대조',readAt:at.toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'판본·품목·기간·단위 확인 실패 · 표시하지 않음',readAt:null,rows:null});}}
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'GPU Poet 월별 호가 보고 12개월(종료11·부분1) · 공식/일별 갱신 아님 · 장치 읽기 '+state.readAt:null};
}
