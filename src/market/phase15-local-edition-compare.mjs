import {apCloseComparisonRows} from './phase15-ap-close-local-report.mjs';
import {memoryPriorRows,memoryPriorSpec} from './phase15-memory-prior-local-report.mjs';
import {existingReportGroups} from './phase15-local-report-existing-editions.mjs';
// B177: compare only the SAME public report edition; not actual contracts,
// actual trade data or the official 354 cells. No private values in results.
import {FACTSET_GROWTH_PRIOR_RECEIPT,parseFactSetGrowthPrior,growthPriorSpec} from './phase15-factset-growth-prior-local-report.mjs';
import {MEMORY_NEW_COORDS,MEMORY_RECEIPT,parseMemorySameProduct} from './phase15-memory-same-product-local-report.mjs';
import {FACTSET_QUARTERLY_RECEIPT,FACTSET_QUARTERLY_SOURCES,parseFactSetQuarterlyFacts} from './phase15-factset-quarterly-local-report.mjs';
import {HBM_VENDOR_COORDS,HBM_VENDOR_RECEIPT,parseHbmVendorReport} from './phase15-hbm-vendor-per-gb-local-report.mjs';
const fields=['id','label','source','unit','kind','target','asOf','sourceDate','dateKind','url'];
const make=(id,label,source,unit,kind,target,asOf,sourceDate,dateKind,url)=>Object.freeze({id,label,source,unit,kind,target,asOf,sourceDate,dateKind,url});
const memorySpec=v=>make(v.product==='conventional_dram'?'dram':'ssd_nand',
 (v.product==='conventional_dram'?'일반 DRAM':'NAND 전체')+' · '+v.printed+' · '+(v.approximate?'근사 보도 범위':v.kind==='estimate'?'추정 범위':'보고 범위')+(v.tableEdition?' · 원표 '+v.tableEdition:''),
 v.source,v.unit,v.kind==='estimate'?'forecast-range':'reported-range',v.quarter,null,v.sourceDate,v.dateKind,v.tableUrl||v.articleUrl);
const quarter=n=>Math.floor(n/4)+'-Q'+(n%4+1);
const factsetSpec=(q,status,reportDate,source)=>make('sp500_growth_margin',
 'S&P 500 분기 순이익률 · '+({reported:'보고',blended:'혼합 추정','reported-finality-unverified':'후기 보고·최종 미확인'}[status]),
 'FactSet Research Systems Inc.','percent',status==='blended'?'reported-estimate':'reported-margin',q,null,reportDate,'보고서 발표일',FACTSET_QUARTERLY_SOURCES[source]);
const revenueSpec=(asOf,reportDate,source,basis)=>make('sp500_growth_margin',
 'S&P 500 CY2027 매출 YoY 전망 · '+(basis==='retrospective-reference'?'과거 기준 사후 인용':'당일 발표판'),
 'FactSet Research Systems Inc.','percent','forecast-estimate','CY2027',asOf,reportDate,'보고서 발표일',FACTSET_QUARTERLY_SOURCES[source]);
const hbmSpec=v=>make('hbm_price',
 'HBM3E · '+(v.vendor||'공급사 미기재')+' · '+v.sourceConfiguration+' · '+v.classification+' · '+v.kind,
 v.sourceLabel,v.unit,'reported-range',null,null,v.reportedOn,'보도일',v.source);
export const B177_REPORT_COMPARE_SPECS=Object.freeze([
 ...MEMORY_NEW_COORDS.map(memorySpec),
 ...Array.from({length:20},(_,i)=>factsetSpec(quarter(2021*4+3+i),i===19?'blended':'reported','2026-10-23','oct')),
 ...['2025-Q3','2026-Q3'].map(q=>factsetSpec(q,'reported-finality-unverified','2026-12-18','dec18')),
 ...[
 ['2026-09-30','2026-11-20','nov','retrospective-reference'],
 ['2026-10-23','2026-10-23','oct','report-date'],
 ['2026-11-20','2026-11-20','nov','report-date'],
 ['2026-12-11','2026-12-11','dec11','report-date']
 ].map(x=>revenueSpec(...x)),
 ...HBM_VENDOR_COORDS.map(hbmSpec)
]);
// Readers have already checked exact local hashes; recheck immutable metadata
// as a defense against malformed projection. No matching if any row is invalid.
function memoryRows(s){
 if(s?.status!=='ready')return null;
 try{return parseMemorySameProduct(JSON.stringify({format:'INVESTLAB_MEMORY_SAME_PRODUCT_PUBLIC_REFERENCES_V1',retrievedOn:MEMORY_RECEIPT.retrievedOn,recordedAt:MEMORY_RECEIPT.recordedAt,classification:'private-research-public-contract-change-ranges',rows:s.rows})).map(v=>({c:memorySpec(v),values:[v.lowPct,v.highPct]}));}catch{return null;}
}
function factsetRows(s){
 if(s?.status!=='ready'||!s.data)return null;
 try{const a=s.data,d=parseFactSetQuarterlyFacts(JSON.stringify({
 format:'INVESTLAB_FACTSET_SP500_QUARTERLY_REVISIONS_V1',publisher:'FactSet Research Systems Inc.',index:'S&P 500',unit:'percent',recordedAt:FACTSET_QUARTERLY_RECEIPT.recordedAt,sources:FACTSET_QUARTERLY_SOURCES,
 quarterly:{reportDate:a.reportDate,source:'oct',page:3,latestReportingCompaniesPct:24,rows:a.rows},laterMargins:a.laterMargins,revenueForecasts:a.revenueForecasts
 }),FACTSET_QUARTERLY_RECEIPT.recordedAt.slice(0,10));
 return [
 ...d.rows.map(v=>({c:factsetSpec(v.quarter,v.status,d.reportDate,'oct'),values:[v.netMarginPct]})),
 ...d.laterMargins.map(v=>({c:factsetSpec(v.quarter,v.status,v.reportDate,v.source),values:[v.netMarginPct]})),
 ...d.revenueForecasts.map(v=>({c:revenueSpec(v.asOf,v.reportDate,v.source,v.basis),values:[v.revenueGrowthPct]}))
 ];}catch{return null;}
}
function growthRows(s){
 if(s?.status!=='ready')return null;
 try{const r=FACTSET_GROWTH_PRIOR_RECEIPT;return parseFactSetGrowthPrior(JSON.stringify({format:'INVESTLAB_FACTSET_SP500_CY2027_PRIOR_GROWTH_V1',publisher:'FactSet Research Systems Inc.',index:'S&P 500',unit:'percent',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,rows:s.rows}),r.retrievedOn).map(v=>({c:growthPriorSpec(v),values:[v.valuePct]}));}catch{return null;}
}
function hbmRows(s){
 if(s?.status!=='ready')return null;
 try{return parseHbmVendorReport(JSON.stringify({format:'INVESTLAB_HBM3E_VENDOR_PER_GB_V1',recordedAt:HBM_VENDOR_RECEIPT.recordedAt,series:'HBM3E',actualContractDate:null,rows:s.data})).map(v=>({c:hbmSpec(v),values:[v.low,v.high]}));}catch{return null;}
}
const key=f=>JSON.stringify([f.id,f.sourceDate]);
const equal=(a,b)=>fields.every(k=>a[k]===b[k]);
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)&&(n!==2||v[0]<=v[1]);
export function compareExpandedReportEditions(tracker,{apClose,memoryPrior,memorySameProduct,factsetQuarterly,factsetGrowthPrior,hbmVendor,...existing}={}){
 if(!Array.isArray(tracker))throw Error('개인 보도판 대조 형식 오류');
 const byDay=new Map();
 for(const f of tracker){if(!f||typeof f.id!=='string'||typeof f.sourceDate!=='string')continue;const k=key(f),a=byDay.get(k)||[];a.push(f);byDay.set(k,a);}
 const groups=[];
 for(const [id,label,rows] of [
 ['ap-close-b190','AP 다우·나스닥 12/28 종가 보도(공식 원표 아님)',apCloseComparisonRows(apClose)],
 ['memory-prior-b187','일반 DRAM·전체 NAND Q1 초기/수정 전망(같은 판본만)',memoryPriorRows(memoryPrior)?.map(v=>({c:memoryPriorSpec(v),values:[v.lowPct,v.highPct]}))],
 ['memory-b173','일반 DRAM·전체 NAND 동일 품목 공개판(계약 원표 아님)',memoryRows(memorySameProduct)],
 ['factset-b175','FactSet 분기 순이익률·CY2027 매출 전망 보고판',factsetRows(factsetQuarterly)],
 ['factset-growth-b179','FactSet CY2027 이익·매출 이전 전망 판본',growthRows(factsetGrowthPrior)],
 ['hbm-b176','HBM3E 공급사·Gb 별도 보고 범위(실제 계약 아님)',hbmRows(hbmVendor)],
 ...existingReportGroups(existing)
 ]){
  if(!rows)continue;
  const counts={same:0,different:0,conflict:0,invalid:0,basisGap:0,localOnly:0,withheld:0},coordinates=[];
  for(const {c,values,held} of rows){
   if(held){counts.withheld++;coordinates.push({...held,status:'withheld'});continue;}
   const candidates=byDay.get(key(c))||[],exact=candidates.filter(x=>equal(x,c));
   let status;
   if(!exact.length)status=candidates.length?'basisGap':'localOnly';
   else if(exact.some(f=>!valid(f.values,values.length)))status='invalid';
   else{const vals=new Set(exact.map(f=>JSON.stringify(f.values)));status=vals.size>1?'conflict':vals.has(JSON.stringify(values))?'same':'different';}
   counts[status]++;coordinates.push({indicatorId:c.id,date:c.sourceDate,label:c.label+' · '+(c.target||c.unit)+(c.asOf&&c.asOf!==c.sourceDate?' · 기준일 '+c.asOf:''),status,reason:null});
  }
  groups.push({id,label,sourceRows:rows.length,eligibleRows:rows.length-counts.withheld,counts,coordinates,numericCompared:counts.same+counts.different>0});
 }
 return groups;
}
