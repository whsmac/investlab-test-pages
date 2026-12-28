// Public, as-filed SEC portfolio facts. Descriptive snapshot only, not daily price or PIT research.
import {SEC_NPORT_FILINGS} from './phase15-sec-nport-data.mjs';
import {validDay} from './phase15-model.mjs';
const identities=Object.freeze({DIA:['1041130',''],QQQ:['1067839','S000101292'],SOXX:['1100663','S000004354']});
export const SEC_NPORT_CHECKED_ON='2026-12-28';
const n=v=>typeof v==='number'&&Number.isFinite(v);
const utc=s=>typeof s==='string'&&validDay(s.slice(0,10))&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s)&&Number.isFinite(Date.parse(s));
const security=s=>typeof s==='string'&&/^(CUSIP:[A-Z0-9*@#]{9}|ISIN:[A-Z]{2}[A-Z0-9]{10})$/.test(s);
export function validateNportFiling(f){
 const identity=identities[f?.etf];
 if(!identity||f.cik!==identity[0]||f.series!==identity[1]||!/^\d{10}-\d{2}-\d{6}$/.test(f.accession)||!validDay(f.date)||!utc(f.acceptedAt)||f.date>f.acceptedAt.slice(0,10)||!n(f.netAssets)||f.netAssets<=0||f.miscAssets!==0||!Array.isArray(f.rows)||!Number.isSafeInteger(f.recordCount)||f.recordCount!==f.rows.length||!f.rows.length)throw Error('SEC 공시 정체성/기준일/전체 원표 확인 실패');
 const root='https://www.sec.gov/Archives/edgar/data/'+f.cik+'/'+f.accession.replaceAll('-','')+'/';
 if(f.sourceUrl!==root+'xslFormNPORT-P_X01/primary_doc.xml'||![root+f.accession+'-index.htm',root+f.accession+'-index.html'].includes(f.indexUrl))throw Error('SEC 원문 출처 확인 실패');
 const seen=new Set(),lines=new Set();
 for(const r of f.rows){
  if(!r||typeof r.name!=='string'||!r.name.trim()||!['equity','cash-vehicle','derivative'].includes(r.category)||!n(r.weight)||!n(r.value)||!Number.isSafeInteger(r.line)||r.line<1||lines.has(r.line)||Math.abs(r.value/f.netAssets*100-r.weight)>1e-8)throw Error('SEC 공시 비중·평가액 불일치');
  lines.add(r.line);
  if(r.category==='equity'){
   if(!security(r.securityId)||seen.has(r.securityId)||r.weight<=0||r.value<=0)throw Error('SEC 주식 식별/비중 오류');
   seen.add(r.securityId);
  }
 }
 if(!seen.size)throw Error('SEC 주식 구성 없음');
 return f;
}
// Only the public snapshot whose existence was actually checked, no backdating its availability
// to the SEC acceptance timestamp; acceptance and first public dissemination are not identical.
export function secNportView(etf,{filings=SEC_NPORT_FILINGS,now=new Date(),date=null}={}){
 const hold=detail=>({status:'보류',detail,tiles:[],history:[]});
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())||now.toISOString().slice(0,10)<SEC_NPORT_CHECKED_ON)return hold('공시 자료 실제 확인일 이전 조회 불가');
 const matches=filings.filter(f=>f?.etf===etf);
 if(!matches.length)return hold('검증된 SEC 공시판 없음');
 let f;try{
  const editions=matches.map(validateNportFiling);
  if(new Set(editions.map(r=>r.date)).size!==editions.length||new Set(editions.map(r=>r.accession)).size!==editions.length)throw Error();
  f=editions.filter(r=>(date===null||r.date===date)&&Date.parse(r.acceptedAt)<=now.getTime()).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  if(!f)throw Error();
 }catch{return hold('SEC 공시판 검증 실패');}
 const tiles=f.rows.filter(r=>r.category==='equity').map(r=>({...r,ticker:null,change:null}));
 const other=f.rows.filter(r=>r.category!=='equity'),weight=tiles.reduce((s,r)=>s+r.weight,0),total=f.rows.reduce((s,r)=>s+r.weight,0);
 // Do not clip / normalize exposures to force 100%: some filings exceed NAV.
 return {status:'SEC 공시 구성 조회',compositionScope:'sec-filing',source:'SEC EDGAR Form NPORT-P',sourceUrl:f.sourceUrl,indexUrl:f.indexUrl,version:f.accession,date:f.date,acceptedAt:f.acceptedAt,checkedOn:SEC_NPORT_CHECKED_ON,collectionAt:null,priceDate:null,baseline:null,tiles,other,weight,total,unallocated:weight<=100?100-weight:null,recordCount:f.recordCount,filingDates:matches.map(r=>r.date).sort(),history:[],breadth:null,pointInTimeEligible:false,detail:'공시 당시 순자산 대비 주식 구성 · 현재/일별 구성, 종가 등락, 과거 상승비율 미확인'};
}
