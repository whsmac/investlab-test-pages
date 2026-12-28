import {NQ_YAHOO_SOURCE} from '../src/market/phase15-nq-yahoo-local-history.mjs';
// B159: user-selected directory only. No network, DB, upload, market values,
// file writes, recursive search, or actual browser/acceptance claim.
import {createHash} from 'node:crypto';
import {lstatSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validDay} from '../src/market/phase15-model.mjs';
import {projectExistingVixFiles} from '../src/market/phase15-vix-local-files.mjs';
import {VIX_OFFLINE_FILE_CHECK,VIX_CBOE_HISTORY,VIX_FRED_SERIES} from '../src/market/phase15-vix-policy.mjs';
import {FRED_LOCAL_SOURCES} from '../src/market/phase15-fred-local-history.mjs';
import {NASDAQ_LOCAL_RECEIPTS,NASDAQ_TRADER_URL} from '../src/market/phase15-nasdaq-local-history.mjs';
import {FED_PE_REPORT_RECEIPT,FED_PE_REPORT_URL} from '../src/market/phase15-fed-pe-local-history.mjs';
import {BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_DOC} from '../src/market/phase15-btc-etf-local-history.mjs';
import {FACTSET_ANNUAL_RECEIPT,FACTSET_ANNUAL_URL} from '../src/market/phase15-factset-annual-local-report.mjs';
import {GPU_OFFER_RECEIPT,GPU_OFFER_URL} from '../src/market/phase15-gpu-offer-local-history.mjs';
import {NQ_SENTIMENT_SOURCES,FEARGREEDFLOW_SOURCE} from '../src/market/phase15-nq-sentiment-local-history.mjs';
import {NDX_MEMBER_RECEIPT,NDX_MEMBER_URL} from '../src/market/phase15-ndx-member-local-history.mjs';
import {HBM_RANGE_RECEIPT,HBM_RANGE_SOURCES} from '../src/market/phase15-hbm-range-local-report.mjs';
import {MUSE_PUBLIC_RECEIPT,MUSE_PUBLIC_SOURCES} from '../src/market/phase15-muse-public-reference.mjs';
import {NQ_ANNUAL_RECEIPT,NQ_ANNUAL_URL} from '../src/market/phase15-nq-annual-local-history.mjs';
import {SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES} from '../src/market/phase15-sox-public-pe-reference.mjs';
const row=(name,ids,storage,receipt,source,reader)=>Object.freeze({name,ids:Object.freeze(ids),storage,
 sha:receipt?(receipt.jsonSha??receipt.sha):null,bytes:receipt?(receipt.jsonBytes??receipt.bytes):null,source,reader});
const saved=(name,ids,receipt,source,reader)=>row(name,ids,'library-saved',receipt,source,reader);
const temp=(name,id,receipt,source,reader)=>row(name,[id],'prior-temporary-read',receipt,source,reader);
export const LOCAL_FILE_PLAN=Object.freeze([
 saved('NasdaqTrader_daily2026_20261228.txt',['nasdaq'],NASDAQ_LOCAL_RECEIPTS.trader,NASDAQ_TRADER_URL,'나스닥 공식 TXT'),
 ...Object.entries(FRED_LOCAL_SOURCES).map(([id,s])=>temp(s.symbol+'.csv',id,s.receipt,s.fileUrl,id==='nasdaq'?'나스닥 FRED CSV (TXT와 대조)':'FRED 개인 CSV')),
 row('VIX_History.csv',['vix'],'existing-user-file',null,VIX_CBOE_HISTORY,'VIX 보관 CSV 두 개 함께'),
 row('VIXCLS.csv',['vix'],'existing-user-file',null,VIX_FRED_SERIES,'VIX 보관 CSV 두 개 함께'),
 temp('2026-november-financial-stability-report-accessibility-tables.htm','sp500_forward_pe',FED_PE_REPORT_RECEIPT,FED_PE_REPORT_URL,'연준 FSR 공개 HTML'),
 saved('CoinBoss_BTC_ETF_daily_20261228.json',['btc_etf'],BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_DOC,'BTC ETF 대안 원자료'),
 saved('FactSet_SP500_annual_margin_growth_20261218.json',['sp500_growth_margin'],FACTSET_ANNUAL_RECEIPT,FACTSET_ANNUAL_URL,'FactSet 대상연도 보고'),
 saved('GPUDojo_H100_PCIE_80GB_offers_20261228.json',['gpu_price'],GPU_OFFER_RECEIPT,GPU_OFFER_URL,'GPU 호가'),
 saved('CNN_FearGreed_Darthh_archive_20260814.csv',['cnn_fear_greed'],NQ_SENTIMENT_SOURCES.cnn_fear_greed.receipt,NQ_SENTIMENT_SOURCES.cnn_fear_greed.page,'CNN 2차 과거 판본'),
 saved('FearGreedFlow_daily_20261228.csv',['cnn_fear_greed'],FEARGREEDFLOW_SOURCE.receipt,FEARGREEDFLOW_SOURCE.page,'CNN 2차 후속 판본'),
 saved('TradingCommodity_NQ_public_close_20261224.json',['nasdaq100_futures'],NQ_SENTIMENT_SOURCES.nasdaq100_futures.receipt,NQ_SENTIMENT_SOURCES.nasdaq100_futures.page,'NQ 근월물 15일'),
 saved('FilingsReport_NDX_member_quarterly_20261223.json',['nasdaq100_growth_margin'],NDX_MEMBER_RECEIPT,NDX_MEMBER_URL,'NDX 구성 공시 분기 실적'),
 saved('HBM3E_original_currency_report_ranges_20261229.json',['hbm_price'],HBM_RANGE_RECEIPT,HBM_RANGE_SOURCES[0].url,'HBM 원통화 보고'),
 saved('Muse_CTA_HBM_public_reference_20261229.json',['algo_buying','hbm_price'],MUSE_PUBLIC_RECEIPT,MUSE_PUBLIC_SOURCES.algo_buying[0],'CTA 1개월 / HBM 모델 한 파일'),
 saved('MarketParquet_NQ_annual_adjusted_closes_20261224.json',['nasdaq100_futures'],NQ_ANNUAL_RECEIPT,NQ_ANNUAL_URL,'NQ 비율조정 연도 집계'),
 temp('Yahoo_NQ_daily_20261224.csv','nasdaq100_futures',NQ_YAHOO_SOURCE.receipt,NQ_YAHOO_SOURCE.url,'Yahoo NQ 일별 2차 CSV'),
 saved('SOX_forward_PE_public_reports_20261229.json',['sox_forward_pe'],SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES.corgi.url,'SOX 선행 PER 개별 보고')
]);
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const kstDay=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
function localFile(root,spec){
 // Only the named files are inspected. Symlinks/directories/oversize rejected;
 // no reading arbitrary rename candidates, no recursive listing, no path output.
 const p=join(root,spec.name);let stat;
 try{stat=lstatSync(p);}catch(e){return {state:e.code==='ENOENT'?'missing':'unreadable'};}
 if(!stat.isFile()||stat.isSymbolicLink())return {state:'not-regular-file'};
 if(stat.size===0||stat.size>12_000_000)return {state:'size-rejected'};
 if(spec.sha&&stat.size!==spec.bytes)return {state:'different-size-edition'};
 if(!spec.sha&&stat.size>2_000_000)return {state:'size-rejected'};
 try{const bytes=readFileSync(p);if(bytes.length!==stat.size)return {state:'changed-during-read'};
  if(spec.sha)return {state:createHash('sha256').update(bytes).digest('hex')===spec.sha?'exact-receipt':'different-hash-edition'};
  return {state:'pair-comparison-required',bytes};
 }catch{return {state:'unreadable'};}
}
export function filePreflight(directory,{asOf=kstDay()}={}){
 check(typeof directory==='string'&&directory.trim()&&validDay(asOf),'검사할 개인 폴더 및 기준일 필요');
 const root=resolve(directory),stat=lstatSync(root);check(stat.isDirectory()&&!stat.isSymbolicLink(),'개인 일반 폴더를 선택해 주세요');
 const results=LOCAL_FILE_PLAN.map(spec=>({spec,...localFile(root,spec)}));
 let vixPair={state:'pair-missing-or-unreadable'};
 const a=results.find(r=>r.spec.name==='VIX_History.csv'),b=results.find(r=>r.spec.name==='VIXCLS.csv');
 if(a.bytes&&b.bytes)try{
  const decode=v=>new TextDecoder('utf-8',{fatal:true}).decode(v);
  const {audit}=projectExistingVixFiles(decode(a.bytes),decode(b.bytes),asOf),o=audit.overlap;
  const prior=o.first===VIX_OFFLINE_FILE_CHECK.first&&o.last===VIX_OFFLINE_FILE_CHECK.commonThrough&&o.matchingCloses===VIX_OFFLINE_FILE_CHECK.matchingCloses&&o.differentCloses===0&&Object.values(audit.periods).filter(p=>p.available).length===6;
  vixPair={state:prior?'prior-aggregate-match-not-hash':'different-or-partial-pair',matchingCloses:o.matchingCloses,differentCloses:o.differentCloses,first:o.first,last:o.last,periodsAvailable:Object.values(audit.periods).filter(p=>p.available).length};
  a.state=b.state=vixPair.state;
 }catch{vixPair={state:'pair-format-or-date-failed'};a.state=b.state=vixPair.state;}
 const files=results.map(r=>({name:r.spec.name,ids:r.spec.ids,storage:r.spec.storage,state:r.state,reader:r.spec.reader}));
 const counts=Object.fromEntries([...new Set(files.map(r=>r.state))].sort().map(state=>[state,files.filter(r=>r.state===state).length]));
 return {format:'INVESTLAB_PHASE15_LOCAL_FILE_PREFLIGHT_V1',asOf,files,counts,expectedFiles:LOCAL_FILE_PLAN.length,librarySaved:LOCAL_FILE_PLAN.filter(r=>r.storage==='library-saved').length,libraryExact:files.filter(r=>r.storage==='library-saved'&&r.state==='exact-receipt').length,priorTemporary:LOCAL_FILE_PLAN.filter(r=>r.storage==='prior-temporary-read').length,existingUserFiles:2,vixPair,
 warning:'선택 폴더 파일 준비 상태만 검사. 원천 미재조회/실환경 또는 정식 수용 아님. 임시 입수 자료는 저장본 아님; 새 판본은 별도 구조 확인 및 원천 미대조 표시. 파일명은 임시 입수 6개에 대한 권장명.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [mode,directory,asOf]=process.argv.slice(2);
 const output=mode==='--plan'?{files:LOCAL_FILE_PLAN,warning:'임시 입수 6개 권장 파일명, VIX 사용자 기존 파일 2개는 SHA 미고정. 네트워크·저장·수용 없음.'}:mode==='--check'&&directory?filePreflight(directory,asOf?{asOf}:{}):null;
 if(!output)throw Error('Usage: node tools/phase15-local-file-preflight.mjs --plan | --check DIRECTORY [YYYY-MM-DD]');
 process.stdout.write(JSON.stringify(output,null,2)+'\n');
}
