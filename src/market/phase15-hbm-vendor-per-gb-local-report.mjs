// B176: exact private receipt; separate reported ranges, never contract observations.
export const HBM_VENDOR_RECEIPT=Object.freeze({sha:'eeccc834fbbc1a003cbb57271cbcda593efa6f09011116501950a6542147dd65',bytes:4058,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T19:25:08.120Z'});
export const HBM_VENDOR_COORDS=Object.freeze([{"id":"nov-hynix","reportedOn":"2025-11-27","originalPriorPublishedOn":"2025-11-26","source":"https://market.vlsi.kr/markets/memory/hbm/","originalUrl":"https://dealsite.co.kr/articles/152153","sourceLabel":"VLSI Korea Market / Dealsite","vendor":"SK hynix","unit":"USD/stack","kind":"secondary-standardized-report","classification":"Contract (LTA)","sourceConfiguration":"36GB 12-Hi (VLSI classification)","originalConfiguration":"12-Hi; capacity not explicit in price paragraph","originalNumericRangeVerified":false,"originalSourceRead":true,"actualContractDate":null,"publisherRangeDirect":false},{"id":"nov-samsung","reportedOn":"2025-11-27","originalPriorPublishedOn":"2025-11-26","source":"https://market.vlsi.kr/markets/memory/hbm/","originalUrl":"https://dealsite.co.kr/articles/152153","sourceLabel":"VLSI Korea Market / Dealsite","vendor":"Samsung","unit":"USD/stack","kind":"secondary-standardized-report","classification":"Contract (LTA)","sourceConfiguration":"36GB 12-Hi (VLSI classification)","originalConfiguration":"HBM3E; exact capacity and stack not explicit in price paragraph","originalNumericRangeVerified":false,"originalSourceRead":true,"actualContractDate":null,"publisherRangeDirect":false},{"id":"jul-per-gb","reportedOn":"2026-07-12","originalPriorPublishedOn":null,"source":"https://en.sedaily.com/market/2026/07/12/hbm4-prices-to-double-next-year-as-samsung-sk-hynix-keep","originalUrl":"https://www.sedaily.com/article/20066763","sourceLabel":"Seoul Economic Daily (English translation), citing DigiTimes","vendor":null,"unit":"USD/Gb","kind":"reported-range-translation","classification":"current reported HBM3E price; contract terms unverified","sourceConfiguration":"capacity/stack unspecified","originalConfiguration":null,"originalNumericRangeVerified":false,"originalSourceRead":false,"actualContractDate":null,"publisherRangeDirect":true},{"id":"oct-per-gb","reportedOn":"2026-10-26","originalPriorPublishedOn":null,"source":"https://market.vlsi.kr/markets/memory/hbm/","originalUrl":"https://www.businesskorea.co.kr/news/articleView.html?idxno=279697","sourceLabel":"VLSI Korea Market / BusinessKorea","vendor":null,"unit":"USD/Gb","kind":"secondary-range-report","classification":"Contract (LTA) (VLSI classification)","sourceConfiguration":"capacity/stack unspecified","originalConfiguration":null,"originalNumericRangeVerified":false,"originalSourceRead":false,"actualContractDate":null,"publisherRangeDirect":false}].map(Object.freeze));
const check=ok=>{if(!ok)throw Error('HBM 공급사·단위·보고판 불일치');};
export function parseHbmVendorReport(text){
 check(typeof text==='string'&&text.length<=10000);
 const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_HBM3E_VENDOR_PER_GB_V1'&&j.recordedAt===HBM_VENDOR_RECEIPT.recordedAt&&j.series==='HBM3E'&&j.actualContractDate===null&&Array.isArray(j.rows)&&j.rows.length===HBM_VENDOR_COORDS.length);
 return j.rows.map((v,i)=>{
  const c=HBM_VENDOR_COORDS[i];
  check(v&&Object.entries(c).every(([k,x])=>v[k]===x)&&Number.isFinite(v.low)&&Number.isFinite(v.high)&&v.low>0&&v.high>=v.low);
  return {...c,low:v.low,high:v.high};
 });
}
export function createHbmVendorReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 HBM 공급사·Gb 보고 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 자료 해제',readAt:null,data:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 HBM 보고판 확인 중…',readAt:null,data:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===HBM_VENDOR_RECEIPT.bytes);
   const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===HBM_VENDOR_RECEIPT.sha);
   const data=parseHbmVendorReport(new TextDecoder('utf-8',{fatal:true}).decode(b)),at=now();
   check(new Date(at.getTime()+9*3600000).toISOString().slice(0,10)>=HBM_VENDOR_RECEIPT.retrievedOn);
   if(g===gen)publish({status:'ready',message:'B176 고정 개인 보고판 확인 · 정식 계약 원표 아님',readAt:at.toISOString(),data});
  }catch{if(g===gen)publish({status:'error',message:'판본·공급사·단위 또는 날짜 불일치 · 표시하지 않음',readAt:null,data:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'HBM 공급사별·Gb 개인 보고 4건 · 계약일/원표 미확인 · 장치 읽기 '+state.readAt:null};
}
