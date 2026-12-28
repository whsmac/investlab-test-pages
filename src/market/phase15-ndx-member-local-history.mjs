// B153: private, reported-derived quarterly reference. Present-day membership
// backcast is not official NDX, historical constituents, CY2027, or a current forecast.
export const NDX_MEMBER_URL='https://www.filings.report/indices/nasdaq-100';
export const NDX_MEMBER_RECEIPT=Object.freeze({
 htmlSha:'21590d6dd65983ddac8cdf227c0d1e6635b6c806cdc9abc0b1a476089d2e1818',htmlBytes:4867195,
 jsonSha:'3334da8099b3428264d49b4d6cfb1009b7fd10d38ef00a65ab4b869cfeafbfe2',jsonBytes:7463,
 retrievedAt:'2026-12-28T15:21:38.482Z',membershipAsOf:'2026-12-23',statementExtractAsOf:'2026-12-23',
 first:'2009-Q3',last:'2026-Q3',count:69,coveredCompanies:90,totalCompanies:99,latestMarginCompanies:88,latestGrowthCompanies:87
});
const MAX=100_000,check=ok=>{if(!ok)throw Error('분기 참고 실적 파일 확인 실패');};
const ordinal=q=>/^\d{4}-Q[1-4]$/.test(q)?Number(q.slice(0,4))*4+Number(q.at(-1))-1:NaN;
const quarterEnd=q=>q.slice(0,4)+'-'+['03-31','06-30','09-30','12-31'][Number(q.at(-1))-1];
const periodCount=Object.freeze({'6m':3,'1y':5,'3y':13,all:69});
export function parseNdxMemberHistory(text){
 check(typeof text==='string'&&text.length>0&&text.length<=MAX);
 const j=JSON.parse(text),r=NDX_MEMBER_RECEIPT;
 check(j?.format==='INVESTLAB_NDX_MEMBER_QUARTERLY_V1'&&j.source===NDX_MEMBER_URL&&j.publisher==='Filings Report'&&
 j.membershipAsOf===r.membershipAsOf&&j.statementExtractAsOf===r.statementExtractAsOf&&j.publishedOn===null&&j.retrievedAt===r.retrievedAt&&
 j.unit==='percent'&&j.status==='reported-derived'&&j.basis==='current-members-backcast'&&j.precision==='provider-displayed'&&j.forecast===false&&
 j.coveredCompanies===r.coveredCompanies&&j.totalCompanies===r.totalCompanies&&j.latestMarginCompanies===r.latestMarginCompanies&&j.latestGrowthCompanies===r.latestGrowthCompanies&&
 Array.isArray(j.rows)&&j.rows.length===r.count);
 const rows=j.rows.map((row,i)=>{check(row&&ordinal(row.quarter)===ordinal(r.first)+i&&
 typeof row.netMarginPct==='number'&&Number.isFinite(row.netMarginPct)&&row.netMarginPct<=100&&
 typeof row.revenueGrowthPct==='number'&&Number.isFinite(row.revenueGrowthPct)&&row.revenueGrowthPct>=-100);
 return {quarter:row.quarter,netMarginPct:row.netMarginPct,revenueGrowthPct:row.revenueGrowthPct};});
 check(rows.at(-1).quarter===r.last);
 return rows;
}
export function ndxMemberPeriod(rows,p){
 const n=Object.hasOwn(periodCount,p)?periodCount[p]:0;
 const selected=n?rows.slice(-n):[];
 const points=key=>selected.map(r=>({date:quarterEnd(r.quarter),quarter:r.quarter,value:r[key],source:'Filings Report · SEC 공시 집계(대체 실적)',sourceUrl:NDX_MEMBER_URL}));
 return {supported:n>0,rows:selected,margin:{points:points('netMarginPct'),change:null},revenue:{points:points('revenueGrowthPct'),change:null}};
}
export function createNdxMemberLocalReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 분기 참고 실적 파일 미선택',readAt:null,rows:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 분기 참고 실적 자료 해제',readAt:null,rows:null});};
 async function open(file){
  const g=++gen;publish({status:'loading',message:'분기·구성종목 기준·확인 판본 검증 중…',readAt:null,rows:null});
  try{
   check(file&&typeof file.arrayBuffer==='function'&&file.size===NDX_MEMBER_RECEIPT.jsonBytes);
   const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
   check(sha===NDX_MEMBER_RECEIPT.jsonSha);
   const rows=parseNdxMemberHistory(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
   if(g===gen)publish({status:'ready',message:'B153 실제 입수 확인 판본 SHA 일치',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'확인 판본·분기·공시 실적 구분 불일치 · 표시하지 않음',readAt:null,rows:null});}
 }
 return {open,clear,view(p){return {...state,period:state.status==='ready'?ndxMemberPeriod(state.rows,p):null};},
 summary(){return state.status==='ready'?'개인 Nasdaq-100 현재 구성종목 공시 참고 이력 69분기 · 구성 기준 2026-12-23 · 장치 읽기 '+state.readAt+' · 정기 수집/공식 전망 아님':null;}};
}
