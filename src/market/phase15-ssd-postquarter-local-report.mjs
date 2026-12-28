// B164: public post-quarter enterprise SSD statements, not a uniform contract table.
export const SSD_POSTQUARTER_RECEIPT=Object.freeze({sha:'0c887aad1d88c5a2b03479cc9ff96ef9dfb445d17edd5287f7fb2104d35e5b19',bytes:1620,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T17:02:43Z'});
export const SSD_POSTQUARTER_SOURCES=Object.freeze([
 Object.freeze({quarter:'2026-Q1',publishedOn:'2026-06-11',precision:'approximate',comparisonBasis:'during-quarter-comparator-not-explicit',url:'https://www.trendforce.com/presscenter/news/20260611-13092.html',pageBytes:149670,pageSha256:'c382d413bb2c616f7e70f8a62ae5b6dcf825a52b45092832f5a59a0b22dac81b'}),
 Object.freeze({quarter:'2026-Q2',publishedOn:'2026-09-01',precision:'direction-only',comparisonBasis:'higher-prices-no-rate',url:'https://www.trendforce.com/presscenter/news/20260901-13210.html',pageBytes:148963,pageSha256:'87e45c6a0ae302526695627f75ff9d5a3ba9bf1be19b86d0f51dcf74148340e5'}),
 Object.freeze({quarter:'2026-Q3',publishedOn:'2026-12-07',precision:'nearly',comparisonBasis:'QoQ',url:'https://www.trendforce.com/presscenter/news/20261207-13341.html',pageBytes:148926,pageSha256:'cc09cb80e2ef5d77b7ad5f1c70362377df5d59e35017ee3df3604b23b3a1cf2d'})
]);
const check=ok=>{if(!ok)throw Error('기업용 SSD 사후 보고 판본 확인 실패');};
export function parseSsdPostquarterReport(text){
 const r=SSD_POSTQUARTER_RECEIPT;check(typeof text==='string'&&text.length<=100_000);
 const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_TRENDFORCE_ENTERPRISE_SSD_POSTQUARTER_V1'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&j.source==='TrendForce'&&j.product==='Enterprise SSD'&&j.classification==='post-quarter-reported-contract-price-change'&&Array.isArray(j.rows)&&j.rows.length===3);
 return j.rows.map((v,i)=>{
  const s=SSD_POSTQUARTER_SOURCES[i];
  check(v&&Object.entries(s).every(([k,x])=>v[k]===x)&&v.actualObservationDate===null&&v.direction==='up'&&(s.precision==='direction-only'?v.reportedChangePct===null:Number.isFinite(v.reportedChangePct)&&v.reportedChangePct>0));
  return {...s,actualObservationDate:null,direction:'up',reportedChangePct:v.reportedChangePct};
 });
}
export function createSsdPostquarterReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 기업용 SSD 사후 보고 미선택',readAt:null,rows:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 기업용 SSD 참고자료 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 사후 보고 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===SSD_POSTQUARTER_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===SSD_POSTQUARTER_RECEIPT.sha);
   const rows=parseSsdPostquarterReport(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B164 고정 개인 참고 판본 확인 · 계약 원표 아님',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'보고 판본·대상 품목·분기 불일치 · 표시하지 않음',readAt:null,rows:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'기업용 SSD 사후 보고 3분기 · 근사 수치 2·방향 1 · 원표/공식 갱신 아님 · 장치 읽기 '+state.readAt:null};
}
