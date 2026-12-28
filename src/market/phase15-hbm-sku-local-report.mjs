// B163: separately reported product-price display and broad HBM freshness checks.
// Neither is a confirmed actual trade, contract, or new observed quote.
export const HBM_SKU_RECEIPT=Object.freeze({sha:'73eb0a2948b3c2d3b5adfbf8ccc597424c81e71a6a186b9cc8372fb246bbfa0e',bytes:1496,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T16:52:31Z'});
export const HBM_SKU_PAGE='https://semixclub.com/prices/hbm3e-khbbc4b03c-mc1k-samsung';
export const HBM_SKU='KHBBC4B03C-MC1K';
const dates=['2026-12-26','2026-12-28'];
const check=ok=>{if(!ok)throw Error('HBM 개별 제품 판본 확인 실패');};
export function parseHbmSkuAudit(text){
 check(typeof text==='string'&&text.length<=100_000);
 const j=JSON.parse(text),r=HBM_SKU_RECEIPT;
 check(j?.format==='INVESTLAB_HBM_SKU_DISPLAY_AUDIT_V1'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&j.source==='SEMIXClub'&&j.classification==='public-displayed-spot-reference-not-confirmed-trade'&&j.sku===HBM_SKU&&j.product==='Samsung HBM3E'&&j.currency==='USD'&&j.unit===null&&j.actualQuoteDate===null&&j.productPage===HBM_SKU_PAGE&&/^[a-f0-9]{64}$/.test(j.productPageSha256)&&j.displayedRows?.length===2&&j.dailyStatus?.length===2);
 const displayedRows=j.displayedRows.map((v,i)=>{
  check(v?.displayDate===dates[i]&&Number.isFinite(v.displayedPrice)&&v.displayedPrice>0);
  return {displayDate:v.displayDate,displayedPrice:v.displayedPrice};
 });
 check(displayedRows[0].displayedPrice===displayedRows[1].displayedPrice);
 const dailyStatus=j.dailyStatus.map((v,i)=>{
  check(v?.reportDate===dates[i]&&v.reportScope==='HBM3E Chip (SKU unspecified)'&&v.newPriceRecorded===false&&v.lastReportedNewPriceDate==='2026-09-01'&&v.daysWithoutNewPrice===[116,118][i]&&v.actualQuoteDate===null&&v.url==='https://semixclub.com/report/'+dates[i]&&/^[a-f0-9]{64}$/.test(v.pageSha256));
  return {reportDate:v.reportDate,lastReportedNewPriceDate:v.lastReportedNewPriceDate,daysWithoutNewPrice:v.daysWithoutNewPrice,url:v.url};
 });
 return {displayedRows,dailyStatus};
}
export function createHbmSkuReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 HBM SKU 표시·갱신 참고 미선택',readAt:null,data:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 HBM SKU 자료 해제',readAt:null,data:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 SKU 판본 확인 중…',readAt:null,data:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===HBM_SKU_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===HBM_SKU_RECEIPT.sha);
   const data=parseHbmSkuAudit(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B163 고정 개인 참고 판본 확인 · 실제 새 관측 미확인',readAt:now().toISOString(),data});
  }catch{if(g===gen)publish({status:'error',message:'판본·제품·갱신 기준 불일치 · 표시하지 않음',readAt:null,data:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'개인 HBM SKU 표시 2건·일반 HBM 갱신 미확인 2건 · 신규 실측/공식 갱신 아님 · 장치 읽기 '+state.readAt:null};
}
