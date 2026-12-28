// B157: individual public report facts, not a licensed FactSet/Bloomberg time series.
export const SOX_PE_REPORT_RECEIPT=Object.freeze({
 sha:'633f82c090cbd20b239664dbf0900b4c4af5f6c1c6713c1d305419d11ad4a3a5',bytes:6079,count:9,points:8,averages:1,
 retrievedOn:'2026-12-29',recordedAt:'2026-12-28T16:02:29.923Z',
 directHtmlSha:'7f169e284010414f8cc749eb8766aae851cdfa18adb07768ef757a55f9a45245',directHtmlBytes:393384,directHtmlReadAt:'2026-12-28T16:00:56.466Z'
});
export const SOX_PE_REPORT_SOURCES=Object.freeze({
 corgi:Object.freeze({publisher:'Corgi Asset Management',provider:'Bloomberg 컨센서스 문맥',url:'https://corgiam.com/blog/chip-sell-off-lithography-ai-photonics',published:'2026-12-23',publishedPrecision:'day',access:'direct-public-html'}),
 marketwatch:Object.freeze({publisher:'MarketWatch',provider:'FactSet 컨센서스',url:'https://www.marketwatch.com/story/chip-stocks-are-the-cheapest-theyve-been-in-nearly-seven-years-how-low-is-too-low-7edd732d',published:'2026-11-06',publishedPrecision:'day',access:'public-search-report-excerpt'}),
 alger:Object.freeze({publisher:'Alger',provider:'FactSet 컨센서스',url:'https://www.alger.com/Pages/OnTheMoney.aspx?pageLabel=AOM-When-the-Chips-Are-Down',published:'2026-11',publishedPrecision:'month',access:'public-web-report'})
});
// Actual one-time public file read, no new unique NQ date, no saved row or full history.
export const NQ_LATEST_PUBLIC_AUDIT=Object.freeze({
 source:'https://marketparquet.com/api/data/download/futures_daily/latest.parquet',
 documentation:'https://marketparquet.com/guides/free-nq-mnq-futures-historical-data',
 httpStatus:200,bytes:9099,sha:'60a46f0486d45fc2a74ce736c8e3639e32d6c4f56000d0dd0ca8b948a24770e0',
 readAt:'2026-12-28T16:00:50.775Z',responseRows:107,nqRows:1,date:'2026-12-24',
 sameDateAndCloseB151:true,sameDateAndCloseB156:true,newUniqueDates:0,dataPersisted:false,
 cmeBulletin:'https://www.cmegroup.com/daily_bulletin/current/Section11_Equity_And_Index_Futures.pdf',
 cmeHttpStatus:503,cmeReadAt:'2026-12-28T16:00:59.322Z',officialSettlementVerified:false,historyWebConnected:false
});
const coords=[
 ['corgi','2025-04','month','point',null],['corgi','2026-06-22','day','point',null],
 ['corgi','2026-11','month','point',null],['corgi','2026-12-07','day','point',null],
 ['marketwatch','2022-10-14','day','point',null],['marketwatch','2025-YE','year-end','point',null],
 ['marketwatch','2026-11-05','day','point',null],['alger','2026-11-05','day','point',null],
 ['alger','2026-11-05','day','period-average','2016-11-30']
];
const check=ok=>{if(!ok)throw Error('SOX 보고 참고판 확인 실패');};
export function parseSoxPublicPeReference(t){
 check(typeof t==='string'&&t.length<=100_000);const j=JSON.parse(t),r=SOX_PE_REPORT_RECEIPT;
 check(j?.format==='INVESTLAB_SOX_PUBLIC_PE_REPORT_V1'&&j.batch==='B157'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&Array.isArray(j.rows)&&j.rows.length===r.count);
 const rows=j.rows.map((f,i)=>{
  const [edition,period,precision,kind,start]=coords[i],source=SOX_PE_REPORT_SOURCES[edition];
  check(f&&f.edition===edition&&f.period===period&&f.precision===precision&&f.kind===kind&&f.start===start&&Object.entries(source).every(([k,v])=>f[k]===v)&&
   f.classification==='reported-consensus-forward-pe'&&f.unit==='x'&&Number.isFinite(f.value)&&f.value>0&&typeof f.note==='string'&&f.note.length>0&&f.note.length<=600);
  return {edition,...source,period,precision,kind,start,value:f.value,unit:f.unit,classification:f.classification,note:f.note};
 });
 return rows;
}
export function createSoxPublicPeReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 SOX 보고 참고 파일 미선택',readAt:null,rows:[]};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 SOX 보고 참고 자료 해제',readAt:null,rows:[]});};
 async function open(file){const g=++gen;publish({status:'loading',message:'SOX 확인 판본 검사 중…',readAt:null,rows:[]});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===SOX_PE_REPORT_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===SOX_PE_REPORT_RECEIPT.sha);
   const rows=parseSoxPublicPeReference(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B157 확인 판본 SHA 일치 · 개인 보도 참고',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'확인 판본 또는 보고 기준 불일치 · 표시하지 않음',readAt:null,rows:[]});}
 }
 return {open,clear,view(){return state;},summary(){return state.status==='ready'?'개인 SOX 예상이익 배수 보고 8점·기간평균 1개 · 같은 기준일 출처별 차이 · 연속 원표/정기 수집 아님 · 장치 읽기 '+state.readAt:null;}};
}
