import {NASDAQ_DEC17_PE_REPORTS} from './phase15-nasdaq-dec17-pe-report.mjs';
import {NDX_XTB_PRIOR_PE} from './phase15-ndx-valuation-report.mjs';
import {wtsSoxEvidence} from './phase15-sox-wts-public-reference.mjs';
import {priorMemorySpotEvidence} from './phase15-memory-spot-prior-report.mjs';
import {hedgeFundEvidence} from './phase15-hedge-fund-public-reference.mjs';
import {fngPublicEvidence} from './phase15-fng-public-reference.mjs';
import {cdxSourceEvidence} from './phase15-cdx-source-review.mjs';
import {closeEvidence,valuationSourceEvidence} from './phase15-close-crosscheck.mjs';
import {memorySpotEvidence} from './phase15-memory-spot-reference.mjs';
import {finraEvidence} from './phase15-finra-reference.mjs';
// Read-only projection of B229/B230 archived public evidence. Never an observation feed.
const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export const PUBLIC_FACTS=freeze([
 {
  "id": "retail_buying",
  "metric": "개인 순매수 누적 추정",
  "population": "Goldman Sachs가 추정한 개인 주식 투자자(미국 증시 기사 문맥, 세부 표본 미공개)",
  "target": "CY2026 기사 시점까지",
  "asOf": null,
  "publishedOn": "2026-12-23",
  "kind": "추정",
  "value": 336.4,
  "unit": "USD 십억",
  "source": "Goldman Sachs / Bloomberg via Financial Advisor",
  "url": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
  "note": "2025 연간 289.5bn 비교치. 정확 누적 종료일 미공개; 일별 순매수 아님."
 },
 {
  "id": "retail_buying",
  "metric": "개인 주간 순유입 추정",
  "population": "JPMorgan 개인 고객/시장 추정(공개 2차 요약, 세부 표본 미확인)",
  "target": "2026-11-18~24",
  "asOf": "2026-11-24",
  "publishedOn": "2026-12-28",
  "originalSourceDate": "2026-11-24",
  "kind": "추정/보도",
  "value": 1.6,
  "unit": "USD 십억",
  "source": "JPMorgan / Unhidea",
  "url": "https://unhidea.com/en/articles/j-p-morgan-retail-weekly-inflows-were-just-1-6-billion-9f68d3f6",
  "note": "보도일과 원자료 기간 분리. 주간 관측 추정이며 12/28 일별값 아님."
 },
 {
  "id": "pension_buying",
  "metric": "월말 주식 매수 예상",
  "population": "미국 연기금, Goldman 모델",
  "target": "2026-12 월말까지",
  "asOf": null,
  "publishedOn": "2026-12-23",
  "kind": "추정/전망",
  "value": 32,
  "unit": "USD 십억",
  "source": "Goldman Sachs / Bloomberg via Financial Advisor",
  "url": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
  "note": "금요일 메모 인용, 정확 메모일과 시작일 미확인. 실제 매수 아님."
 },
 {
  "id": "pension_buying",
  "metric": "연말 미국 주식 매수 예상",
  "population": "미국 연기금, Goldman 모델",
  "target": "2026-12 연말까지",
  "asOf": null,
  "publishedOn": "2026-12-18",
  "kind": "추정/전망",
  "value": 63,
  "unit": "USD 십억",
  "source": "Goldman Sachs / TokenPost",
  "url": "https://www.tokenpost.com/news/investing/78680",
  "corroboration": [
   "https://finance.yahoo.com/markets/stocks/articles/goldmans-63-billion-stock-buying-202258205.html"
  ],
  "note": "월간 조정 21bn·분기 조정 42bn 구성 보고. 12/28 재보도는 새 관측 아님. 32bn 판본과 시작일/잔여 기간/메모 동일성 미확인; 합산하거나 직접 차감하지 않음."
 },
 {
  "id": "institutional_buying",
  "metric": "분기 리밸런싱 주식 매수 예상",
  "population": "미국 DB 연기금, 밸런스 펀드, Norges Bank, 일본 GPIF, 스위스 SNB 등 글로벌 복합",
  "target": "2026년 말",
  "asOf": null,
  "publishedOn": "2026-12-17",
  "kind": "추정/전망",
  "value": 140,
  "unit": "USD 십억",
  "source": "JPMorgan / Bloomberg via Moneycontrol",
  "url": "https://www.moneycontrol.com/news/business/markets/jpmorgan-strategists-see-140-billion-stock-buying-into-year-end-14106200.html",
  "note": "직전 주 100bn 전망 보도. 미국 기관 현물 순매수 단독이 아니고 연기금 포함, 32/63bn과 합산 금지."
 },
 {
  "id": "institutional_buying",
  "metric": "미국 주식형 펀드 주간 순유입 (별도 참고)",
  "population": "LSEG Lipper 미국 주식형 펀드 전체, 투자자별 구분 없음",
  "target": "2026-12-23 종료 주간",
  "asOf": "2026-12-23",
  "publishedOn": "2026-12-28",
  "kind": "보고",
  "value": 34.45,
  "unit": "USD 십억",
  "source": "LSEG Lipper / Reuters",
  "url": "https://www.reuters.com/business/us-equity-funds-record-their-largest-weekly-inflow-five-weeks-2026-12-28/",
  "note": "펀드 자금 유출입이며 기관/개인 현물 순매수의 대체값 아님."
 },
 {
  "id": "contracts_table",
  "metric": "범용 DRAM 계약가격 전망",
  "population": "Conventional DRAM 전체",
  "target": "2027-Q1",
  "asOf": null,
  "publishedOn": "2026-12-29",
  "kind": "전망",
  "range": [
   3,
   8
  ],
  "unit": "% QoQ",
  "source": "TrendForce",
  "url": "https://www.trendforce.com/presscenter/news/20261229-13376.html",
  "note": "12/23 연구소개와 11/27 이전 전망판 별도; 서버 DRAM 단독이나 실제 체결가 아님."
 },
 {
  "id": "contracts_table",
  "metric": "NAND 전체 계약가격 전망",
  "population": "Overall NAND Flash",
  "target": "2027-Q1",
  "asOf": null,
  "publishedOn": "2026-12-29",
  "kind": "전망",
  "range": [
   -8,
   -3
  ],
  "unit": "% QoQ",
  "source": "TrendForce",
  "url": "https://www.trendforce.com/presscenter/news/20261229-13376.html",
  "note": "11/19 이전 전망판과 별도 발표. 기업용 SSD 단독 아님."
 },
 {
  "id": "contracts_table",
  "metric": "기업용 SSD 계약가격 전망",
  "population": "Enterprise SSD",
  "target": "2027-Q1",
  "asOf": null,
  "publishedOn": "2026-12-29",
  "kind": "전망",
  "direction": "flat",
  "unit": "% QoQ",
  "source": "TrendForce",
  "url": "https://www.trendforce.com/presscenter/news/20261229-13376.html",
  "note": "정성적 보합 전망. 0% 실측 또는 수치 범위로 변환 금지."
 }
]);
export const DEFINITION_NOTES=freeze([
 {
  "key": "nasdaq@value_source",
  "date": "2026-12-28",
  "reference": {
   "source": "Nasdaq COMP overview",
   "url": "https://beta.indexes.nasdaq.com/Index/Overview/COMP",
   "last": 25017.48,
   "previousClose": 25187.15,
   "kind": "표시 보고; EOD 시간 미확인"
  },
  "existing": {
   "source": "B195 GIW EOD와 AP 일치 기록; AP 공개 보도",
   "url": "https://apnews.com/article/1ddfc7c05f6a6ae4723282764044f2be",
   "close": 25090.63
  },
  "differencePoints": -73.15,
  "referenceMovePct": -0.6736,
  "apMovePct": -0.3832,
  "verdict": "동일 날짜·지수에도 overview Last와 기존 EOD/보도판 차이. 원본 GIW·FRED 저장을 덮어쓰지 않음, 원표 시각 확인 필요."
 },
 {
  "key": "nasdaq100@value_source",
  "date": "2026-12-28",
  "source": "Nasdaq NDX History",
  "url": "https://indexes.nasdaq.com/index/History/NDX",
  "headlineLast": 27786.31,
  "priorClose": 28003.51,
  "historyRow": "12/28 Index Value 공란·다른 열 0, 12/24 유효",
  "kind": "표시 보고",
  "verdict": "헤더는 정규 EOD 행을 대신하지 않음. 1단계 Yahoo 원자료 재사용, 실측 트래커와 비교 대기."
 },
 {
  "key": "sox@value_source",
  "date": "2026-12-28",
  "source": "Nasdaq SOX Overview",
  "url": "https://indexes.nasdaq.com/index/overview/SOX",
  "headlineLast": 9634.51,
  "previousClose": 9743.25,
  "kind": "표시 보고",
  "verdict": "실제 EOD 행/시각 확인 전 B195 GIW 및 FRED 기존값의 대체 금지."
 },
 {
  "key": "sox_forward_pe@value_source",
  "date": "2026-12-28",
  "value": 18.12,
  "unit": "배",
  "kind": "제3자 계산/추정",
  "source": "MarketGenius",
  "url": "https://marketgenius.app/stocks/indices/sox/metrics/pe-ratio-forward",
  "definition": "SOX 30 구성종목 개별 선행 P/E 중앙값",
  "verdict": "지수 전체 시총·이익 가중 NTM P/E와 비동등. 새 지수 관측 또는 트래커 대체 미등록."
 },
 {
  "key": "gpu_price@value_source",
  "date": null,
  "source": "GPU Poet",
  "url": "https://gpupoet.com/gpu/learn/price/december-2026/nvidia-h100-pcie",
  "kind": "호가 추정",
  "headlineLowestAverage": 47799,
  "currentOffers": 2,
  "lowestCurrentOffer": 45698,
  "unit": "USD/card",
  "verdict": "3개 일별 최저 호가 평균과 현재 2매물 최저 호가를 구분. 페이지에 47,799 정확 관측일 없음. Aliteq 12/29 발행은 12/25 기존 47,811 3매물 평균 재보도, 신규 관측 미등록.",
  "corroboration": "https://aliteq.com/h100-price?v=dec29"
 },
 {
  "key": "gpu_price@value_source",
  "source": "PerUnitPrice",
  "url": "https://perunitprice.com/gpu/nvidia-h100/",
  "kind": "서로 다른 검색 판본 / 혼합 SKU",
  "verdict": "검색 12/29 15매물·본문 12/28 19매물. 80GB SXM·94GB NVL·복수 매물 혼합, PCIe 80GB 3매물 평균에 부적합. 가격 관측 미등록."
 },
 {
  "key": "hbm_price@value_source",
  "kind": "not-found",
  "verdict": "동일 HBM3E 36GB 12Hi 계약/LTA 산식 신규 정량 보도 미확인. 기존 10/2 보고 유지. 유료 필요 확정 아님."
 }
]);
export const publicEvidence=id=>({facts:PUBLIC_FACTS.filter(f=>f.id===id),notes:DEFINITION_NOTES.filter(n=>n.key===id+'@value_source')});
const signed=n=>(n>0?'+':'')+n;
export function evidenceLines(id){
 const {facts,notes}=publicEvidence(id);
 return [...hedgeFundEvidence(id),...memorySpotEvidence(id),...priorMemorySpotEvidence(id),...(id==='margin_debt'?[finraEvidence()]:[]),...[...facts,...(id===NDX_XTB_PRIOR_PE.id?[NDX_XTB_PRIOR_PE]:[]),...NASDAQ_DEC17_PE_REPORTS.filter(r=>r.id===id)].map(f=>({title:f.metric,detail:[f.population,f.target,'기준일 '+(f.asOf??'미확인'),'발표 '+f.publishedOn,f.kind,
  f.range?f.range.map(signed).join(' ~ ')+' '+f.unit:f.direction==='flat'?'정성적 보합 전망 (수치 없음)':f.value+' '+f.unit,f.note].join(' · '),source:f.source,url:f.url})),
 ...notes.map(n=>({title:n.source??n.reference?.source??'신규 동일 정의 자료 미확인',
  detail:['기준일 '+(n.date??'미확인'),n.kind??n.reference?.kind,n.reference?.last!==undefined?'표시 Last '+n.reference.last+' / 기존 종가 '+n.existing.close+' / 차이 '+signed(n.differencePoints)+'pt':null,
  n.headlineLast!==undefined?'헤더 Last '+n.headlineLast:null,n.historyRow,
  n.value!==undefined?n.value+' '+n.unit:null,n.definition,
  n.headlineLowestAverage!==undefined?'최저 호가 평균 '+n.headlineLowestAverage+' '+n.unit+' / 현재 '+n.currentOffers+'매물 최저 '+n.lowestCurrentOffer+' '+n.unit:null,
  n.verdict].filter(Boolean).join(' · '),source:n.source??n.reference?.source,url:n.url??n.reference?.url,
  additionalSource:n.existing?.source,additionalUrl:n.existing?.url})),...closeEvidence(id),...valuationSourceEvidence(id),...wtsSoxEvidence(id),...cdxSourceEvidence(id),...fngPublicEvidence(id)];
}
