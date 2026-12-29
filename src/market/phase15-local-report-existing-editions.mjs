// B181: reuse already acquired report facts, never compare unlike editions or promote acceptance.
import {CTA_ADDITIONAL_RECEIPT,CTA_ADDITIONAL_BASIS,CTA_ADDITIONAL_SOURCES,parseCtaAdditional,ctaAdditionalSpec} from './phase15-cta-additional-local-report.mjs';
import {FACTSET_ANNUAL_RECEIPT,FACTSET_ANNUAL_URL,parseFactSetAnnualFacts} from './phase15-factset-annual-local-report.mjs';
import {DDR5_RECEIPT,DDR5_SOURCE,DDR5_COORDINATES,parseServerDdr5Report} from './phase15-server-ddr5-contract-local-report.mjs';
import {HBM_RANGE_RECEIPT,HBM_RANGE_SOURCES,parseHbmRangeReport} from './phase15-hbm-range-local-report.mjs';
import {SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES,parseSoxPublicPeReference} from './phase15-sox-public-pe-reference.mjs';
import {HY_BOUNDARY_RECEIPT,HY_BOUNDARY_SOURCES,parseHyBoundaryReport} from './phase15-hy-boundary-local-report.mjs';
const make=(id,label,source,unit,kind,target,asOf,sourceDate,dateKind,url)=>Object.freeze({id,label,source,unit,kind,target,asOf,sourceDate,dateKind,url});
const annual=(year,metric)=>make('sp500_growth_margin','S&P 500 연간 '+(metric==='margin'?'순이익률':'매출 YoY 성장률')+' · '+(year<=2025?'보고':'전망 추정'), 'FactSet Research Systems Inc.','percent',year<=2025?'reported-margin':'forecast-estimate','CY'+year,null,FACTSET_ANNUAL_RECEIPT.reportDate,'보고서 발표일',FACTSET_ANNUAL_URL);
const ddr5=v=>make('dram','서버 DDR5 · '+v.label+' · 2026-08 원표 · '+({reported:'보고',estimate:'추정 E',forecast:'전망 F'}[v.kind]),DDR5_SOURCE.source,DDR5_SOURCE.unit,v.kind==='reported'?'reported-range':'forecast-range',v.quarter,null,DDR5_SOURCE.articlePublishedOn,'기사 발표일',DDR5_SOURCE.tableUrl);
// Original currencies; do not infer a stack/capacity, contract date or convert FX.
const hbmBasis=Object.freeze(['업계 전언 제품 가격 수준(계약 체결가 미확인)','공급계약(LTA) 보도 추정 범위(실제 계약일·상대 미확인)']);
const hbm=(s,i)=>make('hbm_price',s.product+' · '+hbmBasis[i],s.source,s.currency,'reported-range',null,null,s.publishedOn,'보도일',s.url);
const sox=(edition,period)=>{const s=SOX_PE_REPORT_SOURCES[edition];return make('sox_forward_pe','SOX 12개월 예상이익 배수 · '+(edition==='corgi'?'Bloomberg 블렌드 보도':'FactSet 구성종목 가중 보도'),s.publisher+' · '+s.provider,'x','reported-estimate','NTM',period,s.published,'보도일',s.url);};
const soxExact=Object.freeze([['corgi','2026-06-22'],['corgi','2026-12-07'],['marketwatch','2022-10-14'],['marketwatch','2026-11-05']].map(Object.freeze));
const hy=s=>make('hy_spread','ICE BofA US HY OAS · BAMLH0A0HYM2 공개 발표판',s.source,'%','reported-observation',null,s.asOf,s.publicationDate,'발표일',s.url);
export const B181_REPORT_COMPARE_SPECS=Object.freeze([
 ...Array.from({length:12},(_,i)=>annual(2016+i,'margin')),...[2026,2027].map(y=>annual(y,'revenue')),
 ...DDR5_COORDINATES.map(ddr5),...HBM_RANGE_SOURCES.map(hbm),...soxExact.map(v=>sox(...v)),hy(HY_BOUNDARY_SOURCES[1])
]);
const row=(c,values)=>({c,values});
const held=(indicatorId,date,label,reason)=>({held:{indicatorId,date,label,reason}});
function annualRows(s){
 if(s?.status!=='ready'||s.data?.verified!==true)return null;
 try{const data=parseFactSetAnnualFacts(JSON.stringify({format:'INVESTLAB_FACTSET_SP500_ANNUAL_V1',publisher:'FactSet Research Systems Inc.',source:FACTSET_ANNUAL_URL,reportDate:s.data.reportDate,unit:'percent',rows:s.data.rows}),FACTSET_ANNUAL_RECEIPT.reportDate);
 return [...data.rows.map(v=>row(annual(v.year,'margin'),[v.netMarginPct])),...data.rows.filter(v=>v.status==='estimate').map(v=>row(annual(v.year,'revenue'),[v.revenueGrowthPct]))];}catch{return null;}
}
function ddr5Rows(s){
 if(s?.status!=='ready')return null;
 try{return parseServerDdr5Report(JSON.stringify({format:'INVESTLAB_TRENDFORCE_SERVER_DDR5_CONTRACT_PUBLIC_V1',retrievedOn:DDR5_RECEIPT.retrievedOn,recordedAt:DDR5_RECEIPT.recordedAt,...DDR5_SOURCE,rows:s.rows})).map(v=>row(ddr5(v),[v.lowPct,v.highPct]));}catch{return null;}
}
function hbmRows(s){
 if(s?.status!=='ready')return null;
 try{const rr=parseHbmRangeReport(JSON.stringify({format:'INVESTLAB_HBM_REPORTED_RANGES_V1',retrievedOn:HBM_RANGE_RECEIPT.retrievedOn,recordedAt:HBM_RANGE_RECEIPT.recordedAt,classification:'press-reported-approximate-ranges',rows:s.rows}));
 if(!rr.every((v,i)=>v.basis===hbmBasis[i]))return null;
 return rr.map((v,i)=>row(hbm(v,i),[v.lower,v.upper]));}catch{return null;}
}
function soxRows(s){
 if(s?.status!=='ready')return null;
 try{const rr=parseSoxPublicPeReference(JSON.stringify({format:'INVESTLAB_SOX_PUBLIC_PE_REPORT_V1',batch:'B157',retrievedOn:SOX_PE_REPORT_RECEIPT.retrievedOn,recordedAt:SOX_PE_REPORT_RECEIPT.recordedAt,rows:s.rows}));
 return rr.map(v=>soxExact.some(([e,p])=>e===v.edition&&p===v.period)?row(sox(v.edition,v.period),[v.value]):held('sox_forward_pe',v.published,v.publisher+' · '+v.period, v.kind==='period-average'?'기간평균은 단일 관측값 아님':v.publishedPrecision!=='day'?'보고서 정확 발표일 미확인':'정확 관측일 미확인'));}catch{return null;}
}
function hyRows(s){
 if(s?.status!=='ready')return null;
 try{const rr=parseHyBoundaryReport(JSON.stringify({format:'INVESTLAB_HY_OAS_BOUNDARY_REPORTS_V1',retrievedOn:HY_BOUNDARY_RECEIPT.retrievedOn,recordedAt:HY_BOUNDARY_RECEIPT.recordedAt,series:'BAMLH0A0HYM2',unit:'%',classification:'reported-observation',rows:s.data?.rows})).rows;
 return [held('hy_spread',rr[0].asOf,'HY OAS · Equibles 2차 관측','공표일/공식 발표판 미확인'),row(hy(rr[1]),[rr[1].value])];}catch{return null;}
}
function ctaAdditionalRows(s){
 if(s?.status!=='ready')return null;
 try{const r=CTA_ADDITIONAL_RECEIPT;return parseCtaAdditional(JSON.stringify({...CTA_ADDITIONAL_BASIS,retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,sources:CTA_ADDITIONAL_SOURCES,rows:s.rows})).map(v=>{const c=ctaAdditionalSpec(v);return c?row(c,[v.valueUsdBillion]):held('algo_buying',CTA_ADDITIONAL_SOURCES.find(x=>x.id===v.sourceId).publishedOn,'미국 주식 '+v.horizon+' · '+v.scenario,'상승·하락 가정 폭 미기재');});}catch{return null;}
}
export function existingReportGroups({ctaAdditional,factsetAnnual,ddr5Public,hbmRange,soxPe,hyBoundary}={}){
 return [
 ['cta-additional-b184','CTA 미국 1주·1개월 추가 보도 (횡보만 동일 조건 대조)',ctaAdditionalRows(ctaAdditional)],
 ['factset-annual-b149','FactSet 연간 대상연도 실적/전망 (같은 보고판만)',annualRows(factsetAnnual)],
 ['ddr5-public-b170','서버 DDR5 별도 원표 (혼합 서버 DRAM과 품목 다름)',ddr5Rows(ddr5Public)],
 ['hbm-range-b154','HBM 원통화 근사 보도 (계약 원표 아님)',hbmRows(hbmRange)],
 ['sox-pe-b157','SOX 예상이익 배수 개별 보도 (제공처별 분리)',soxRows(soxPe)],
 ['hy-boundary-b168','HY OAS 별도 비교 기준점 (연속 이력 아님)',hyRows(hyBoundary)]
 ];
}
