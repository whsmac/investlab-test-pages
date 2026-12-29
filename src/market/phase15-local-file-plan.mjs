import {AP_CLOSE_RECEIPT,AP_CLOSE_BASIS} from './phase15-ap-close-local-report.mjs';
import {MEMORY_PRIOR_RECEIPT,MEMORY_PRIOR_SOURCES} from './phase15-memory-prior-local-report.mjs';
import {CTA_ADDITIONAL_RECEIPT,CTA_ADDITIONAL_SOURCES} from './phase15-cta-additional-local-report.mjs';
import {CITI_MEMORY_RECEIPT,CITI_MEMORY_BASIS} from './phase15-citi-memory-local-report.mjs';
import {GPU_POET_MONTHLY_RECEIPT,GPU_POET_MONTHLY_COORDS} from './phase15-gpu-poet-monthly-local-report.mjs';
import {FACTSET_GROWTH_PRIOR_RECEIPT,FACTSET_GROWTH_PRIOR_COORDS} from './phase15-factset-growth-prior-local-report.mjs';
import {FACTSET_QUARTERLY_RECEIPT,FACTSET_QUARTERLY_SOURCES} from './phase15-factset-quarterly-local-report.mjs';
import {MEMORY_RECEIPT,MEMORY_NEW_COORDS} from './phase15-memory-same-product-local-report.mjs';
import {DJIA_RECEIPT} from './phase15-djia-local-history.mjs';
import {GIW_RECEIPTS,GIW_B195_RECEIPTS} from './phase15-giw-local-history.mjs';
import {DDR5_RECEIPT,DDR5_SOURCE} from './phase15-server-ddr5-contract-local-report.mjs';
import {GPU_PUBLIC_RECEIPT,GPU_PUBLIC_SOURCES} from './phase15-gpu-public-reports.mjs';
import {HY_BOUNDARY_RECEIPT,HY_BOUNDARY_SOURCES} from './phase15-hy-boundary-local-report.mjs';
// Shared B159/B160 receipt manifest; browser-safe constants, no network/IO.
import {NQ_YAHOO_SOURCE} from './phase15-nq-yahoo-local-history.mjs';
import {VIX_CBOE_HISTORY,VIX_FRED_SERIES} from './phase15-vix-policy.mjs';
import {FRED_LOCAL_SOURCES} from './phase15-fred-local-history.mjs';
import {NASDAQ_LOCAL_RECEIPTS,NASDAQ_TRADER_URL} from './phase15-nasdaq-local-history.mjs';
import {FED_PE_REPORT_RECEIPT,FED_PE_REPORT_URL} from './phase15-fed-pe-local-history.mjs';
import {BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_DOC} from './phase15-btc-etf-local-history.mjs';
import {FACTSET_ANNUAL_RECEIPT,FACTSET_ANNUAL_URL} from './phase15-factset-annual-local-report.mjs';
import {GPU_OFFER_RECEIPT,GPU_OFFER_URL} from './phase15-gpu-offer-local-history.mjs';
import {NQ_SENTIMENT_SOURCES,FEARGREEDFLOW_SOURCE,FEARGREEDFLOW_POSTCLOSE} from './phase15-nq-sentiment-local-history.mjs';
import {NDX_MEMBER_RECEIPT,NDX_MEMBER_URL} from './phase15-ndx-member-local-history.mjs';
import {HBM_RANGE_RECEIPT,HBM_RANGE_SOURCES} from './phase15-hbm-range-local-report.mjs';
import {MUSE_PUBLIC_RECEIPT,MUSE_PUBLIC_SOURCES} from './phase15-muse-public-reference.mjs';
import {NQ_ANNUAL_RECEIPT,NQ_ANNUAL_URL} from './phase15-nq-annual-local-history.mjs';
import {SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES} from './phase15-sox-public-pe-reference.mjs';
import {HBM_VENDOR_RECEIPT,HBM_VENDOR_COORDS} from './phase15-hbm-vendor-per-gb-local-report.mjs';
import {HBM_SKU_RECEIPT,HBM_SKU_PAGE} from './phase15-hbm-sku-local-report.mjs';
import {SSD_POSTQUARTER_RECEIPT,SSD_POSTQUARTER_SOURCES} from './phase15-ssd-postquarter-local-report.mjs';
import {CTA_MONTHLY_PRIOR_RECEIPT,CTA_MONTHLY_PRIOR_SOURCES} from './phase15-cta-monthly-local-report.mjs';
import {CTA_PRIOR_RECEIPT,CTA_PRIOR_SOURCES} from './phase15-cta-prior-editions-local-report.mjs';
const row=(name,ids,storage,receipt,source,reader,additionalReceipts=[])=>Object.freeze({name,ids:Object.freeze(ids),storage,
 additionalReceipts:Object.freeze(additionalReceipts.map(r=>Object.freeze({sha:r.sha,bytes:r.bytes}))),sha:receipt?(receipt.jsonSha??receipt.sha):null,bytes:receipt?(receipt.jsonBytes??receipt.bytes):null,source,reader});
const saved=(name,ids,receipt,source,reader)=>row(name,ids,'library-saved',receipt,source,reader);
const temp=(name,id,receipt,source,reader,additionalReceipts)=>row(name,[id],'prior-temporary-read',receipt,source,reader,additionalReceipts);
export const exactFileReceipts=spec=>spec.sha?[{sha:spec.sha,bytes:spec.bytes},...spec.additionalReceipts]:[];
export const LOCAL_FILE_PLAN=Object.freeze([
 saved('AP_DJIA_COMP_reported_closes_20261228.json',['dow','nasdaq'],AP_CLOSE_RECEIPT,AP_CLOSE_BASIS.sourceUrl,'AP 종가 보도 개인 파일'),
 temp('SPDJI_DJIA_Performance_Graph.xls','dow',DJIA_RECEIPT,DJIA_RECEIPT.sourceUrl,'S&P DJI DJIA 개인 원본 XLS'),
 saved('Nasdaq_GIW_COMP_EOD_20231215_20261224.xlsx',['nasdaq'],GIW_RECEIPTS.nasdaq,GIW_RECEIPTS.nasdaq.sourceUrl,'Nasdaq GIW COMP EOD 원본 XLSX'),
 saved('Nasdaq_GIW_SOX_EOD_20231215_20261224.xlsx',['sox'],GIW_RECEIPTS.sox,GIW_RECEIPTS.sox.sourceUrl,'Nasdaq GIW SOX EOD 원본 XLSX'),
 temp('Nasdaq_GIW_COMP_EOD_20231215_20261228.xlsx','nasdaq',GIW_B195_RECEIPTS.nasdaq,GIW_B195_RECEIPTS.nasdaq.downloadUrl,'Nasdaq GIW COMP B195 신규 확인 원본 (구판과 함께)'),
 temp('Nasdaq_GIW_SOX_EOD_20231215_20261228.xlsx','sox',GIW_B195_RECEIPTS.sox,GIW_B195_RECEIPTS.sox.downloadUrl,'Nasdaq GIW SOX B195 신규 확인 원본 (구판과 함께)'),
 saved('NasdaqTrader_daily2026_20261228.txt',['nasdaq'],NASDAQ_LOCAL_RECEIPTS.trader,NASDAQ_TRADER_URL,'나스닥 공식 TXT'),
 ...Object.entries(FRED_LOCAL_SOURCES).map(([id,s])=>temp(s.symbol+'.csv',id,s.receipt,s.fileUrl,id==='nasdaq'?'나스닥 FRED CSV (TXT와 대조)':'FRED 개인 CSV',s.additionalReceipts)),
 row('VIX_History.csv',['vix'],'existing-user-file',null,VIX_CBOE_HISTORY,'VIX 보관 CSV 두 개 함께'),
 row('VIXCLS.csv',['vix'],'existing-user-file',null,VIX_FRED_SERIES,'VIX 보관 CSV 두 개 함께'),
 temp('2026-november-financial-stability-report-accessibility-tables.htm','sp500_forward_pe',FED_PE_REPORT_RECEIPT,FED_PE_REPORT_URL,'연준 FSR 공개 HTML'),
 saved('CoinBoss_BTC_ETF_daily_20261228.json',['btc_etf'],BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_DOC,'BTC ETF 대안 원자료'),
 saved('FactSet_SP500_annual_margin_growth_20261218.json',['sp500_growth_margin'],FACTSET_ANNUAL_RECEIPT,FACTSET_ANNUAL_URL,'FactSet 대상연도 보고'),
 saved('FactSet_SP500_CY2027_growth_prior_editions_20261229.json',['sp500_growth_margin'],FACTSET_GROWTH_PRIOR_RECEIPT,FACTSET_GROWTH_PRIOR_COORDS[0].url,'FactSet CY2027 성장 전망 이전 판본'),
 saved('FactSet_SP500_quarterly_margin_revisions_20261229.json',['sp500_growth_margin'],FACTSET_QUARTERLY_RECEIPT,FACTSET_QUARTERLY_SOURCES.oct,'FactSet 분기 보고판 및 CY2027 매출 전망 수정'),
 saved('GPU_Poet_H100_PCIe_monthly_public_reports_20261229.json',['gpu_price'],GPU_POET_MONTHLY_RECEIPT,GPU_POET_MONTHLY_COORDS[0].url,'GPU Poet 월별 호가 보고'),
 saved('GPUDojo_H100_PCIE_80GB_offers_20261228.json',['gpu_price'],GPU_OFFER_RECEIPT,GPU_OFFER_URL,'GPU 호가'),
 saved('CNN_FearGreed_Darthh_archive_20260814.csv',['cnn_fear_greed'],NQ_SENTIMENT_SOURCES.cnn_fear_greed.receipt,NQ_SENTIMENT_SOURCES.cnn_fear_greed.page,'CNN 2차 과거 판본'),
 saved('FearGreedFlow_daily_20261228.csv',['cnn_fear_greed'],FEARGREEDFLOW_SOURCE.receipt,FEARGREEDFLOW_SOURCE.page,'CNN 2차 후속 판본'),
 saved('FearGreedFlow_daily_20261229_postclose.csv',['cnn_fear_greed'],FEARGREEDFLOW_POSTCLOSE.receipt,FEARGREEDFLOW_POSTCLOSE.page,'CNN 2차 장 마감 이후 후속 판본'),
 saved('TradingCommodity_NQ_public_close_20261224.json',['nasdaq100_futures'],NQ_SENTIMENT_SOURCES.nasdaq100_futures.receipt,NQ_SENTIMENT_SOURCES.nasdaq100_futures.page,'NQ 근월물 15일'),
 saved('FilingsReport_NDX_member_quarterly_20261223.json',['nasdaq100_growth_margin'],NDX_MEMBER_RECEIPT,NDX_MEMBER_URL,'NDX 구성 공시 분기 실적'),
 saved('HBM3E_original_currency_report_ranges_20261229.json',['hbm_price'],HBM_RANGE_RECEIPT,HBM_RANGE_SOURCES[0].url,'HBM 원통화 보고'),
 saved('Muse_CTA_HBM_public_reference_20261229.json',['algo_buying','hbm_price'],MUSE_PUBLIC_RECEIPT,MUSE_PUBLIC_SOURCES.algo_buying[0],'CTA 1개월 / HBM 모델 한 파일'),
 saved('MarketParquet_NQ_annual_adjusted_closes_20261224.json',['nasdaq100_futures'],NQ_ANNUAL_RECEIPT,NQ_ANNUAL_URL,'NQ 비율조정 연도 집계'),
 temp('Yahoo_NQ_daily_20261224.csv','nasdaq100_futures',NQ_YAHOO_SOURCE.receipt,NQ_YAHOO_SOURCE.url,'Yahoo NQ 일별 2차 CSV'),
 saved('SOX_forward_PE_public_reports_20261229.json',['sox_forward_pe'],SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES.corgi.url,'SOX 선행 PER 개별 보고'),
 saved('HBM3E_vendor_and_per_gb_reports_20261229.json',['hbm_price'],HBM_VENDOR_RECEIPT,HBM_VENDOR_COORDS[0].source,'HBM 공급사·Gb 분리 보고'),
 saved('HBM3E_SEMIX_SKU_display_audit_20261229.json',['hbm_price'],HBM_SKU_RECEIPT,HBM_SKU_PAGE,'HBM SKU 표시·갱신 참고'),
 saved('TrendForce_enterprise_SSD_postquarter_20261229.json',['contracts_table','contracts_band'],SSD_POSTQUARTER_RECEIPT,SSD_POSTQUARTER_SOURCES[0].url,'기업용 SSD 사후 보고'),
 saved('H100_PCIe_retail_and_executed_public_reports_20261229.json',['gpu_price'],GPU_PUBLIC_RECEIPT,GPU_PUBLIC_SOURCES.retail,'H100 과거 소매 공개 설명 / 중고 거래 집계'),
 saved('ICE_HY_OAS_boundary_public_reports_20261229.json',['hy_spread'],HY_BOUNDARY_RECEIPT,HY_BOUNDARY_SOURCES[0].url,'HY 3년 비교 기준점 공개 관측'),
 saved('Citi_memory_contract_ASP_2027_forecast_revisions_20261229.json',['contracts_table','contracts_band'],CITI_MEMORY_RECEIPT,CITI_MEMORY_BASIS.source,'Citi DRAM/NAND 계약 ASP 전망 수정 보도'),
 saved('TrendForce_2026Q1_memory_prior_forecast_editions_20261229.json',['contracts_table','contracts_band'],MEMORY_PRIOR_RECEIPT,MEMORY_PRIOR_SOURCES[0].url,'일반 DRAM·전체 NAND Q1 이전 전망'),
 saved('TrendForce_memory_same_product_quarters_20261229.json',['contracts_table','contracts_band'],MEMORY_RECEIPT,MEMORY_NEW_COORDS[0].articleUrl,'일반 DRAM·전체 NAND 동일 품목 신규 참고'),
 saved('TrendForce_server_DDR5_contract_public_editions_20261229.json',['contracts_table','contracts_band'],DDR5_RECEIPT,DDR5_SOURCE.tableUrl,'서버 DDR5 공개 분기 보고·추정/전망'),
 saved('Goldman_CTA_US_Nov03_Dec04_reported_forecasts_20261229.json',['algo_buying'],CTA_ADDITIONAL_RECEIPT,CTA_ADDITIONAL_SOURCES[0].url,'CTA 미국 1주·1개월 추가 보도'),
 saved('Goldman_CTA_US_weekly_prior_reports_20261229.json',['algo_buying'],CTA_PRIOR_RECEIPT,CTA_PRIOR_SOURCES[0].url,'CTA 미국 1주 이전 조건부 전망'),
 saved('Goldman_CTA_US_monthly_prior_reports_20261229.json',['algo_buying'],CTA_MONTHLY_PRIOR_RECEIPT,CTA_MONTHLY_PRIOR_SOURCES[0].url,'CTA 미국 1개월 이전 조건부 전망')
]);
