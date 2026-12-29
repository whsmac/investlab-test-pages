// B161: explicit personal file selection, exact receipt routing and existing
// reader calls only. No upload, fetch, storage, new values, or formal verdict.
import {LOCAL_FILE_PLAN,exactFileReceipts} from './phase15-local-file-plan.mjs';
const byName=new Map(LOCAL_FILE_PLAN.map(s=>[s.name,s]));
const names={
 ap_close:['AP_DJIA_COMP_reported_closes_20261228.json'],
 citi_memory:['Citi_memory_contract_ASP_2027_forecast_revisions_20261229.json'],
 memory_prior:['TrendForce_2026Q1_memory_prior_forecast_editions_20261229.json'],
 memory_same_product:['TrendForce_memory_same_product_quarters_20261229.json'],
 spdjia:['SPDJI_DJIA_Performance_Graph.xls'],
 giw_nasdaq:['Nasdaq_GIW_COMP_EOD_20231215_20261224.xlsx'],
 giw_sox:['Nasdaq_GIW_SOX_EOD_20231215_20261224.xlsx'],
 giw_nasdaq_next:['Nasdaq_GIW_COMP_EOD_20231215_20261228.xlsx'],giw_sox_next:['Nasdaq_GIW_SOX_EOD_20231215_20261228.xlsx'],
 nasdaq:['NasdaqTrader_daily2026_20261228.txt','NASDAQCOM.csv'],
 vix:['VIX_History.csv','VIXCLS.csv'],
 cnn:['FearGreedFlow_daily_20261229_postclose.csv','FearGreedFlow_daily_20261228.csv','CNN_FearGreed_Darthh_archive_20260814.csv'],
 dow:['DJIA.csv'],sox:['NASDAQSOX.csv'],hy_spread:['BAMLH0A0HYM2.csv'],
 fed_pe:['2026-november-financial-stability-report-accessibility-tables.htm'],
 btc_etf:['CoinBoss_BTC_ETF_daily_20261228.json'],
 factset:['FactSet_SP500_annual_margin_growth_20261218.json'],
 factset_quarterly:['FactSet_SP500_quarterly_margin_revisions_20261229.json'],
 factset_growth_prior:['FactSet_SP500_CY2027_growth_prior_editions_20261229.json'],
 gpu_poet:['GPU_Poet_H100_PCIe_monthly_public_reports_20261229.json'],
 gpu:['GPUDojo_H100_PCIE_80GB_offers_20261228.json'],
 nq_sample:['TradingCommodity_NQ_public_close_20261224.json'],
 ndx_member:['FilingsReport_NDX_member_quarterly_20261223.json'],
 hbm:['HBM3E_original_currency_report_ranges_20261229.json'],
 muse:['Muse_CTA_HBM_public_reference_20261229.json'],
 nq_annual:['MarketParquet_NQ_annual_adjusted_closes_20261224.json'],
 nq_yahoo:['Yahoo_NQ_daily_20261224.csv'],
 sox_pe:['SOX_forward_PE_public_reports_20261229.json'],
 hbm_vendor:['HBM3E_vendor_and_per_gb_reports_20261229.json'],
 hbm_sku:['HBM3E_SEMIX_SKU_display_audit_20261229.json'],
 ddr5_public:['TrendForce_server_DDR5_contract_public_editions_20261229.json'],
 ssd_postquarter:['TrendForce_enterprise_SSD_postquarter_20261229.json'],
 gpu_public:['H100_PCIe_retail_and_executed_public_reports_20261229.json'],
 hy_boundary:['ICE_HY_OAS_boundary_public_reports_20261229.json'],
 cta_additional:['Goldman_CTA_US_Nov03_Dec04_reported_forecasts_20261229.json'],
 cta_prior:['Goldman_CTA_US_weekly_prior_reports_20261229.json'],
 cta_monthly_prior:['Goldman_CTA_US_monthly_prior_reports_20261229.json']
};
export const LOCAL_BATCH_GROUPS=Object.freeze(Object.fromEntries(Object.entries(names).map(([key,files])=>[key,Object.freeze(files)])));
const manifest=Object.values(LOCAL_BATCH_GROUPS).flat();
if(manifest.length!==byName.size||new Set(manifest).size!==byName.size||manifest.some(n=>!byName.has(n)))throw Error('개인 파일 일괄 경로 불일치');
// Explicitly opt in to previously temporary, structure-validatable files.
// NQ and every saved receipt remain exact-only.
export const NEW_EDITION_NAMES=Object.freeze(['SPDJI_DJIA_Performance_Graph.xls','NASDAQCOM.csv','DJIA.csv','NASDAQSOX.csv','BAMLH0A0HYM2.csv','2026-november-financial-stability-report-accessibility-tables.htm']);
// Leave bounded selection headroom for duplicate/irrelevant downloads as the
// receipt manifest grows. Byte limits and exact routing remain unchanged.
export const LOCAL_BATCH_LIMITS=Object.freeze({maxCount:Math.max(40,manifest.length+8),maxBytes:24_000_000,maxFile:4_000_000});
const {maxCount:MAX_COUNT,maxBytes:MAX_BYTES,maxFile:MAX_FILE}=LOCAL_BATCH_LIMITS;
const valid=f=>f&&typeof f.name==='string'&&typeof f.arrayBuffer==='function'&&Number.isSafeInteger(f.size)&&f.size>0&&f.size<=MAX_FILE;
const snapshot=(name,bytes)=>Object.assign(new Blob([bytes]),{name});
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const blank=()=>LOCAL_FILE_PLAN.map(s=>({name:s.name,ids:s.ids,state:'not-selected'}));
const idle=()=>({status:'idle',message:'개인 자료 미선택',files:[],unknownCount:0,duplicateCount:0,openedFiles:0,openedGroups:0,selectedCount:0});
export function createLocalFileBatch({readers,onChange=()=>{}}){
 if(Object.keys(readers).length!==Object.keys(LOCAL_BATCH_GROUPS).length||Object.keys(LOCAL_BATCH_GROUPS).some(k=>typeof readers[k]?.open!=='function'||typeof readers[k]?.clear!=='function'||typeof readers[k]?.status!=='function'))throw Error('개인 파일 reader 경로 누락');
 let gen=0,state=idle();
 // Track only the readers touched by the last batch; an unrelated individual
 // selection is not treated as part of this batch.
 const touched=new Set();
 const publish=s=>{state=s;onChange();};
 function clear(){
  gen++;state={...idle(),status:'loading'};
  for(const r of Object.values(readers))r.clear();
  touched.clear();
  publish({...idle(),message:'개인 자료 및 일괄 열기 결과 해제'});
 }
 async function open(selection,{allowNewEditions=false}={}){
  if(state.status==='loading')return;
  const files=Array.from(selection||[]),g=++gen;
  // A replacement selection is a new batch, even if it is incomplete or
  // invalid. Clear earlier batch readers before publishing its result.
  if(touched.size){
   state={...idle(),status:'loading'};
   for(const key of touched)readers[key].clear();
   touched.clear();
  }
  if(!files.length||files.length>MAX_COUNT||files.some(f=>!valid(f))||files.reduce((n,f)=>n+f.size,0)>MAX_BYTES){
   publish({...idle(),status:'error',message:'1~'+MAX_COUNT+'개 일반 파일, 파일당 4MB·전체 24MB 이하에서 선택해 주세요.'});return;
  }
  publish({...idle(),status:'loading',message:'개인 파일 판본 확인 및 일괄 열기 중…'});
  const results=blank(),status=new Map(results.map(r=>[r.name,r])),matched=new Map(),ambiguous=new Set(),fresh=new Map(),freshAmbiguous=new Set(),freshUsed=new Set();let unknownCount=0,duplicateCount=0,openedGroups=0;
  try{
   // Only explicit selection. Unknown sizes/names are not read. Renamed exact
   // receipts may match via size + SHA; VIX has no fixed SHA, so exact names only.
   // Except for the two strictly checked GIW sheets, only explicit opt-in allows the explicitly named prior-temporary candidates to be read without a fixed SHA.
   for(const file of files){
    if(g!==gen)return;
    const named=byName.get(file.name);
    if(named&&!named.sha){
     if(file.size>2_000_000){status.get(named.name).state='size-mismatch';continue;}
     if(matched.has(named.name)){matched.delete(named.name);ambiguous.add(named.name);status.get(named.name).state='ambiguous-pair';duplicateCount++;continue;}
     if(ambiguous.has(named.name)){duplicateCount++;continue;}
     try{const bytes=await file.arrayBuffer();if(g!==gen)return;if(bytes.byteLength!==file.size)throw Error('size');
      matched.set(named.name,snapshot(named.name,bytes));status.get(named.name).state='pair-unverified';
     }catch{if(g!==gen)return;status.get(named.name).state='read-error';}
     continue;
    }
    const candidates=LOCAL_FILE_PLAN.filter(s=>exactFileReceipts(s).some(r=>r.bytes===file.size));
    const sheetCandidate=named&&[names.giw_nasdaq_next[0],names.giw_sox_next[0]].includes(named.name)&&file.size<=524288;
    const canUseFresh=sheetCandidate||allowNewEditions===true&&named&&NEW_EDITION_NAMES.includes(named.name)&&file.size<=(named.name.endsWith('.csv')?2_000_000:MAX_FILE);
    if(!candidates.length&&!canUseFresh){if(named&&status.get(named.name).state==='not-selected')status.get(named.name).state='size-mismatch';else unknownCount++;continue;}
    let sha,bytes;try{bytes=await file.arrayBuffer();if(g!==gen)return;if(bytes.byteLength!==file.size)throw Error('size');sha=await digest(bytes);}catch{if(g!==gen)return;if(named&&status.get(named.name).state==='not-selected')status.get(named.name).state='read-error';else unknownCount++;continue;}
    if(g!==gen)return;
    const spec=candidates.find(s=>exactFileReceipts(s).some(r=>r.bytes===file.size&&r.sha===sha));
    if(sheetCandidate&&spec&&spec!==named){status.get(named.name).state='hash-mismatch';continue;}
    if(!spec){
     if(canUseFresh){
      if(freshAmbiguous.has(named.name)||fresh.has(named.name)){fresh.delete(named.name);freshAmbiguous.add(named.name);duplicateCount++;}
      else fresh.set(named.name,snapshot(named.name,bytes));
     }else if(named&&status.get(named.name).state==='not-selected')status.get(named.name).state='hash-mismatch';else unknownCount++;
     continue;
    }
    if(matched.has(spec.name)){duplicateCount++;continue;}
    matched.set(spec.name,snapshot(spec.name,bytes));status.get(spec.name).state='exact-receipt';
   }
   // Exact receipt always wins independent of selection order. Ambiguous fresh names fail closed.
   for(const n of freshAmbiguous)if(!matched.has(n))status.get(n).state='ambiguous-pair';
   for(const [n,file] of fresh)if(!matched.has(n)){matched.set(n,file);freshUsed.add(n);status.get(n).state='new-edition-unverified';}
   for(const [group,keys] of Object.entries(LOCAL_BATCH_GROUPS)){
    if(g!==gen)return;
    const selected=keys.filter(n=>matched.has(n));
    if(!selected.length)continue;
    if(group==='nasdaq'&&freshUsed.has('NASDAQCOM.csv')&&!matched.has(keys[0])){status.get('NASDAQCOM.csv').state='nasdaq-pair-required';continue;}
    if(group.endsWith('_next')&&group.startsWith('giw_')&&!matched.has(LOCAL_BATCH_GROUPS[group.slice(0,-5)][0])){status.get(selected[0]).state='giw-base-required';continue;}
    if(group==='vix'&&selected.length!==2){for(const n of selected)status.get(n).state='pair-required';continue;}
    let used=selected,args=keys.map(n=>matched.get(n));
    if(group==='cnn'){
     used=[selected[0]];args=[matched.get(used[0])];for(const n of selected.slice(1))status.get(n).state='alternate-not-opened';
    }
    let ok=false;
    try{touched.add(group);await readers[group].open(...args);if(g!==gen)return;ok=readers[group].status()==='ready';}catch{if(g!==gen)return;}
    if(ok)openedGroups++;
    for(const n of used)status.get(n).state=ok?(group==='vix'?'pair-opened':freshUsed.has(n)?group.startsWith('giw_')?'sheet-opened':'new-edition-opened':'exact-opened'):'reader-rejected';
   }
   if(g!==gen)return;
   const openedFiles=results.filter(r=>['sheet-opened','exact-opened','pair-opened','new-edition-opened'].includes(r.state)).length;
   publish({status:'complete',message:'최근 일괄 열기 결과 · '+openedFiles+'개 파일 / '+openedGroups+'개 조회 경로 · 공식 수용/온라인 갱신 아님',files:results,openedFiles,openedGroups,unknownCount,duplicateCount,selectedCount:files.length});
  }catch{if(g===gen)publish({...idle(),status:'error',message:'일괄 판본 확인 실패 · 개별 자료 카드를 확인해 주세요.'});}
 }
 return {open,clear,view:()=>state};
}
