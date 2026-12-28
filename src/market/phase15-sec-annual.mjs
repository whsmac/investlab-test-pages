// SPY as-filed N-30D position values, not an issuer daily holding feed.
import {SEC_SPY_ANNUAL_REPORT} from './phase15-sec-annual-data.mjs';
import {SEC_NPORT_CHECKED_ON,secNportView} from './phase15-sec-nport.mjs';
import {validDay} from './phase15-model.mjs';
export function validateSpyAnnual(f){
 const base='https://www.sec.gov/Archives/edgar/data/884394/000119312526480231/';
 if(f?.etf!=='SPY'||f.cik!=='884394'||f.accession!=='0001193125-26-480231'||f.date!=='2026-09-30'||f.acceptedAt!=='2026-11-27T20:59:48Z'||f.indexUrl!==base+'0001193125-26-480231-index.htm'||f.sourceUrl!==base+'d149828dn30d.htm'||!Number.isSafeInteger(f.netAssets)||f.netAssets!==815962265440||!Number.isSafeInteger(f.totalInvestments)||f.totalInvestments!==815719245429||f.recordCount!==504||!Array.isArray(f.rows)||f.rows.length!==f.recordCount)throw Error('SPY 연차보고서 식별 및 원표 합계 오류');
 let sum=0,previous=59;const seen=new Set();
 for(const r of f.rows){
  if(typeof r?.name!=='string'||!r.name.trim()||seen.has(r.name)||!Number.isSafeInteger(r.value)||r.value<=0||!Number.isSafeInteger(r.shares)||r.shares<=0||!Number.isSafeInteger(r.line)||r.line<=previous||r.line>669)throw Error('SPY 원표 보유 행 오류');
  previous=r.line;seen.add(r.name);sum+=r.value;
 }
 if(sum!==f.totalInvestments||f.rows[0].line!==60||f.rows.at(-1).line!==669)throw Error('SPY 보유 명세 전행 평가액 합계 불일치');
 return f;
}
export function spyAnnualView({filing=SEC_SPY_ANNUAL_REPORT,now=new Date()}={}){
 const hold=detail=>({status:'보류',detail,tiles:[],history:[]});
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())||now.toISOString().slice(0,10)<SEC_NPORT_CHECKED_ON)return hold('공시 자료 실제 확인일 이전 조회 불가');
 let f;try{f=validateSpyAnnual(filing);if(!validDay(f.date)||Date.parse(f.acceptedAt)>now.getTime())throw Error();}catch{return hold('SPY 공시판 검증 실패');}
 // No verified CUSIP/ISIN on the schedule; exact line / name identifies the report position only.
 const tiles=f.rows.map(r=>({...r,category:'equity',securityId:null,ticker:null,weight:r.value/f.netAssets*100,change:null}));
 const weight=f.totalInvestments/f.netAssets*100;
 return {status:'SEC 공시 구성 조회',compositionScope:'sec-filing',source:'SEC EDGAR Form N-30D',sourceUrl:f.sourceUrl,indexUrl:f.indexUrl,version:f.accession,date:f.date,acceptedAt:f.acceptedAt,checkedOn:SEC_NPORT_CHECKED_ON,collectionAt:null,priceDate:null,baseline:null,tiles,other:[],weight,total:weight,unallocated:weight<=100?100-weight:null,recordCount:f.recordCount,history:[],breadth:null,pointInTimeEligible:false,weightBasis:'calculated-nav',detail:'공시 평가액과 순자산으로 산출한 당시 구성. CUSIP/ISIN 원표 미제공; 티커·가격 별도 확인; 일별 수익률/상승비율 미산출'};
}
export function secFilingView(id,options){return id==='SPY'?spyAnnualView(options):secNportView(id,options);}
