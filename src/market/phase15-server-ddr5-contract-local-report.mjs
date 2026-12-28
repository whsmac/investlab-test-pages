// B170: original public price-change table, specific server DDR5 only.
export const DDR5_RECEIPT=Object.freeze({sha:'f1c8520f86e5993397c5b5ed3a58566a19159b682c68112a04232b172e2c65ca',bytes:1550,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T18:01:33Z'});
export const DDR5_SOURCE=Object.freeze({source:'TrendForce',product:'server DDR5',unit:'percent QoQ',articlePublishedOn:'2026-08-25',tableEdition:'2026-08',articleUrl:'https://www.trendforce.com/presscenter/news/20260825-13198.html',tableUrl:'https://img.trendforce.com/EDM/2026/08/20260827_114118_y3.jpg',evidenceKind:'direct-public-image-table',classification:'private-research-public-contract-change-ranges',actualObservationDate:null,tablePublicationTimestamp:null});
export const DDR5_COORDINATES=Object.freeze([
 Object.freeze({quarter:'2026-Q1',label:'1Q26',kind:'reported'}),
 Object.freeze({quarter:'2026-Q2',label:'2Q26',kind:'reported'}),
 Object.freeze({quarter:'2026-Q3',label:'3Q26E',kind:'estimate'}),
 Object.freeze({quarter:'2026-Q4',label:'4Q26F',kind:'forecast'})
]);
const check=ok=>{if(!ok)throw Error('서버 DDR5 공개표 판본 확인 실패');};
export function parseServerDdr5Report(text){
 const r=DDR5_RECEIPT;check(typeof text==='string'&&text.length<=100_000);
 const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_TRENDFORCE_SERVER_DDR5_CONTRACT_PUBLIC_V1'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&Object.entries(DDR5_SOURCE).every(([k,v])=>j[k]===v)&&Array.isArray(j.rows)&&j.rows.length===DDR5_COORDINATES.length);
 return j.rows.map((v,i)=>{
  const s=DDR5_COORDINATES[i];
  check(v&&Object.entries(s).every(([k,x])=>v[k]===x)&&Number.isFinite(v.lowPct)&&Number.isFinite(v.highPct)&&v.lowPct>0&&v.highPct>=v.lowPct);
  return {...s,lowPct:v.lowPct,highPct:v.highPct};
 });
}
export function createServerDdr5Reader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 서버 DDR5 공개표 미선택',readAt:null,rows:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 서버 DDR5 공개표 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 공개표 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===DDR5_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===DDR5_RECEIPT.sha);
   const rows=parseServerDdr5Report(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B170 공개 원표의 별도 품목 범위 확인 · 혼합 서버 DRAM 아님',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'파일·품목·판본 불일치 · 표시하지 않음',readAt:null,rows:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'서버 DDR5 공개 범위 4분기 · 보고 2/추정 1/전망 1 · 혼합 계약 원표/공식 갱신 아님 · 장치 읽기 '+state.readAt:null};
}
