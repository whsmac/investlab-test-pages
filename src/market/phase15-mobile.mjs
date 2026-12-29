// Display projections only. No writeback to the source series or acceptance ledger.
import {contractReportBand} from './phase15-daily-report-facts.mjs';
export const topics=[
 ['주요 지수','nasdaq100 sp500 sox nasdaq dow'],
 ['신용과 투자심리','vix hy_spread cnn_fear_greed cdx_ig cdx_hy fear_greed'],
 ['금리·환율·원자재','us10y us2y usdkrw wti nasdaq100_futures btc'],
 ['연준과 유동성','fed_target_range bank_reserves tga on_rrp srf sofr fed_assets fed_treasuries m2'],
 ['반도체 가격','dram_price nand_price hbm_price gpu_price'],
 ['수급과 레버리지','retail_buying institutional_buying pension_buying algo_buying margin_debt btc_etf'],
 ['기업 실적과 가치평가','sp500_forward_pe nasdaq100_forward_pe sox_forward_pe sp500_growth_margin nasdaq100_growth_margin'],
 ['물가','cpi_headline cpi_core ppi_headline ppi_core pce_headline pce_core']
].map(([name,ids])=>({name,ids:ids.split(' ')}));
export function compareIndices(a,b){
 const valid=m=>m?.view.change?.unit==='%'&&m.view.baseline===m.points[0]?.date&&
  m.view.latest?.date===m.points.at(-1)?.date&&m.points.every((p,i)=>Number.isFinite(p.value)&&p.value>0&&(!i||!p.breakBefore&&p.date>m.points[i-1].date));
 if(!valid(a)||!valid(b))return null;
 const byDate=new Map(b.points.map(p=>[p.date,p.value]));
 const rows=a.points.filter(p=>byDate.has(p.date)).map(p=>[p.date,p.value,byDate.get(p.date)]);
 if(rows.length<2)return null;
 const start=rows[0][0],end=rows.at(-1)[0];
 // A stale series must not quietly change a daily pair to some older day.
 if([a,b].some(m=>m.view.baseline!==start||m.view.latest.date!==end))return null;
 const lines=[1,2].map(i=>{
  const points=rows.map(r=>({date:r[0],value:100*(r[i]/rows[0][i]-1)}));
  const low=rows.reduce((u,v)=>u[i]<=v[i]?u:v),high=rows.reduce((u,v)=>u[i]>=v[i]?u:v);
  return {points,last:rows.at(-1)[i],change:points.at(-1).value,low:low[0],high:high[0],min:low[i],max:high[i],
   rebound:100*(rows.at(-1)[i]/low[i]-1)};
 });
 return {start,end,lines,spread:lines[0].change-lines[1].change};
}
export function contractCharts({ddr,ssd,facts=[]}={}){
 const bands=contractReportBand(facts);
 const [dram,nand]=[0,1].map(i=>bands.map(({quarter,cells})=>{
  const c=cells[i];
  return {quarter,label:c.label,lo:c.lower,hi:c.upper,kind:c.publicationKind?(c.forecast?'전망':'보고'):'',source:c.referenceEdition};
 }));
 const server=ddr?.status==='ready'?ddr.rows.map(r=>({quarter:r.quarter,lo:r.lowPct,hi:r.highPct,
  kind:({reported:'보고',estimate:'추정',forecast:'전망'})[r.kind]})):[];
 // After-quarter Q1 wording does not identify a QoQ denominator. Do not substitute NAND.
 const enterprise=nand.slice(0,4).map((c,i)=>{
  if(!i&&c.label==='기업용 SSD')return c;
  const r=ssd?.status==='ready'&&ssd.rows.find(x=>x.quarter===c.quarter);
  const base={quarter:c.quarter};
  if(r?.precision==='direction-only'&&r.direction==='up')return {...base,kind:'방향만',direction:'상승',source:r};
  if(r?.precision==='nearly'&&Number.isFinite(r.reportedChangePct))return {...base,kind:'보고',near:r.reportedChangePct,source:r};
  return base;
 });
 return {server,enterprise,dram,nand};
}
// Public secondary report. Time windows are verbatim observation precision, not quarter ends inferred from publication.
export const pcRelease={
 published:'2026-10-30',source:'RPRNA · TrendForce 인용',unit:'주',kind:'보고',asOf:null,
 url:'https://www.rprna.com/pc-dram-contract-prices-still-rising-in-q4-2026-but-gains-are-slowing-trendforce-says/',
 rows:[{quarter:'2026-Q3',window:'3분기 말',lo:6,hi:9},{quarter:'2026-Q4',window:'4분기 초',lo:7,hi:10}]
};
export function inventoryReports(releases){
 return releases.filter(r=>r.id==='inventory'&&r.unit==='주'&&r.asOf===null&&
  ['P15_INVENTORY_1','P15_INVENTORY_RESEARCH_1'].includes(r.format)).map(r=>{
   const research=r.format==='P15_INVENTORY_RESEARCH_1';
   return {date:r.published,source:r.source,url:r.url,title:research?'메모리 3사 재고 추정':'D램 공급업체 평균 재고',
    text:research?r.reportDay+' 추정 · 공급 3사 약 '+r.supplierApprox+'주 · 미국 클라우드 '+r.cloudLow+'~'+r.cloudHigh+'주':
     r.month+' 보고 · '+r.low+'~'+r.high+'주'};
  }).sort((a,b)=>b.date.localeCompare(a.date));
}
