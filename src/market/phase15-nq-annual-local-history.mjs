// B156 public yearly summary only, not raw daily bars or unadjusted settlement.
export const NQ_ANNUAL_URL='https://marketparquet.com/data/futures/nq';
export const NQ_ANNUAL_METHOD='https://marketparquet.com/data/futures/continuous';
export const NQ_ANNUAL_RECEIPT=Object.freeze({
 htmlSha:'690f52ed91bf53dabf27cef25b0e27b45d6a15e3176692516e6dccac05d51226',htmlBytes:27971,
 sha:'53d6c35b4eda109aec28ea4ace84cf467c78925a448b8525bcbd93146fa58722',bytes:3292,
 retrievedAt:'2026-12-28T15:45:18.815Z',sourceFirst:'2008-01-02',sourceLast:'2026-12-24',
 firstYear:2008,lastYear:2026,count:19,completedYears:18,advertisedDailyBars:4787,actualDailyRows:0
});
const check=ok=>{if(!ok)throw Error('NQ 연도별 집계 판본 확인 실패');};
export function parseNqAnnualHistory(text){
 check(typeof text==='string'&&text.length<=100_000);const j=JSON.parse(text),r=NQ_ANNUAL_RECEIPT;
 check(j?.format==='INVESTLAB_MARKETPARQUET_NQ_ANNUAL_V1'&&j.source===NQ_ANNUAL_URL&&j.publisher==='MarketParquet'&&j.symbol==='NQ'&&
 j.basis==='continuous-ratio-adjusted-settlement-close'&&j.scope==='yearly-last-close-aggregate'&&j.unit==='index points'&&
 j.archiveFirst===r.sourceFirst&&j.archiveLast===r.sourceLast&&j.archiveDailyBarsAdvertised===r.advertisedDailyBars&&j.retrievedAt===r.retrievedAt&&
 Array.isArray(j.rows)&&j.rows.length===r.count);
 const rows=j.rows.map((f,i)=>{
  const year=r.firstYear+i,partial=year===r.lastYear;
  check(f&&f.year===year&&f.status===(partial?'partial-year':'yearly-reported')&&f.asOf===(partial?r.sourceLast:null)&&Number.isInteger(f.reportedTradingDays)&&f.reportedTradingDays>0&&f.reportedTradingDays<=366&&Number.isFinite(f.lastClose)&&f.lastClose>0);
  return {year,status:f.status,asOf:f.asOf,reportedTradingDays:f.reportedTradingDays,lastClose:f.lastClose};
 });
 check(rows.reduce((n,x)=>n+x.reportedTradingDays,0)===r.advertisedDailyBars);
 return rows;
}
export function createNqAnnualReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 NQ 연도별 집계 파일 미선택',readAt:null,rows:[]};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 연도별 집계 해제',readAt:null,rows:[]});};
 async function open(file){const g=++gen;publish({status:'loading',message:'비율조정 연도별 집계 판본 검증 중…',readAt:null,rows:[]});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===NQ_ANNUAL_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===NQ_ANNUAL_RECEIPT.sha);
   const rows=parseNqAnnualHistory(new TextDecoder('utf-8',{fatal:true}).decode(b));
   if(g===gen)publish({status:'ready',message:'B156 공개 연도별 집계 확인 판본 SHA 일치',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'확인 판본·집계 기간·롤 정의 불일치 · 표시하지 않음',readAt:null,rows:[]});}
 }
 return {open,clear,view(){return state;},summary(){return state.status==='ready'?'개인 NQ 비율조정 연도별 마지막 종가 19개 · 2026-12-24까지 부분연도 · 일별 원자료/정기 수집 아님 · 장치 읽기 '+state.readAt:null;}};
}
