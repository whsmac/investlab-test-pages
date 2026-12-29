// Current implementation routing, separate from historical receipt / acceptance metadata.
// This is a read-only plan: no source request, account IO, or automatic success inference.
import {INDICATORS} from './phase15-registry.mjs';
import {collectionPlan} from './phase15-recurring-policy.mjs';
import {trackerSourceRoute} from './phase15-tracker-source-routes.mjs';
import {DAILY} from './phase15-account-daily.mjs';
const route=(primary,mode,feeds,scope)=>Object.freeze({primary,mode,feeds:Object.freeze(feeds),scope});
const overrides=Object.freeze({
 bank_reserves:route('기존 H.4.1 수요일 잔액 / FRED WRESBAL 주간 일평균','mixed',['WRESBAL'],'잔액과 주간 일평균은 별도 관측; 합산 금지'),
 tga:route('기존 H.4.1 수요일 잔액 / FRED WTREGEN 주간 일평균','mixed',['WTREGEN'],'잔액과 주간 일평균은 별도 관측; 합산 금지'),
 fed_target_range:route('기존 FOMC 효력일 / FRED DFEDTARL·DFEDTARU','mixed',['bounds'],'정책금리 상·하단 쌍, 동일 날짜의 원천 값만 사용'),
 nasdaq100_futures:route(DAILY.nq.series,'account-preparation',['nq'],'기존 Yahoo NQ=F 연속물 기록 우선; CME 정산·롤 비교 별도'),
 dow:route(DAILY.djia.series,'account-preparation',['djia'],'동일 종가; 기존 Yahoo/보도 이력과 중복 등록 금지'),
 nasdaq:route(DAILY.comp.series,'account-preparation',['comp','trader','giwcomp'],'FRED/거래소 교차 확인, 중복 시계열 합산 금지'),
 sox:route(DAILY.sox.series,'account-preparation',['sox','giwsox'],'FRED/거래소 교차 확인, 중복 시계열 합산 금지'),
 hy_spread:route(DAILY.hy.series,'account-preparation',['hy'],'ICE BofA OAS, 다른 만기/CDX 대체 불가'),
 cdx_ig:route('irates.today 공개 DTCC 거래 중앙값·완료 세션 요약','account-review',['cdx_ig'],'IG 5Y 시리즈/호가 기준 미대조; 보고 후보만'),
 cdx_hy:route('irates.today 공개 DTCC 거래 중앙값·완료 세션 요약','account-review',['cdx_hy'],'HY 가격 포인트와 등가 bp 분리; 보고 후보만'),
 vix:route(DAILY.yvix.series,'account-preparation',['yvix'],'Yahoo ^VIX 일별 종가 우선; Cboe·FRED 비교만'),
 cnn_fear_greed:route(DAILY.sentiment.series,'account-preparation',['sentiment'],'장 마감 후 공개 보관판, CNN 실시간 시각과 별도'),
 fear_greed:route('Alternative.me 공개 API','recurring-shared',['crypto-fng'],'기존 recurring 원응답 인계 우선; 공용 응답 없으면 추가 요청 없이 기존 보관판'),
 margin_debt:route('FINRA 공개 월말 차변잔고 / 기존 Z.1 대안','mixed',['finra'],'월별 FINRA 및 분기 Z.1 별도, 공식 원표 후보'),
 retail_buying:route('기존 Z.1 분기 대안 / 증권사 공개 추정 보도','recurring-reference',[],'개인 현물 순매수 동일 정의는 별도; 보도는 추정'),
 algo_buying:route('Goldman Sachs CTA 공개 추정 보도','public-reference',[],'기존 주간·월간 보도 재사용; 일별 동일 추정 원표 미확보'),
 pension_buying:route('기존 Z.1 분기 대안 / 증권사 공개 추정 보도','recurring-reference',[],'연기금 실제·예상 및 대상 기간 별도'),
 institutional_buying:route('기존 Z.1 분기 대안 / JPMorgan·GS 공개 추정 보도','recurring-reference',[],'기존 기관 매수도 우선, 13F/CFTC로 대체하지 않음'),
 btc_etf:route(DAILY.btc.series,'account-preparation',['btc'],'공표 완료 ETF 순유입만; 미게재 0은 보류'),
 sp500_forward_pe:route('Dollar Liquidity 공개판 / 연준 FSR 대안','account-reference',['fsr'],'동일 일간 선행 P/E는 공개 인용·링크, 별도 라이선스 원표 미편입'),
 sox_forward_pe:route('Dollar Liquidity / History of Market 공개판','public-reference',[],'동일 SOX 장기 원표·제품용 이용 제한; 기존 인용만'),
 sp500_growth_margin:route('FactSet CY 전망 / Filings Report 과거 실적','account-reference',['annual','spx'],'연간 전망과 분기 실적 분리'),
 nasdaq100_growth_margin:route('Filings Report 과거 실적 / Nasdaq·Chart in Motion 공개 전망 참고','account-reference',['ndx'],'동일 CY2027 순이익률 전망 미확보; EPS·매출 성장으로 대체 금지'),
 dram_price:route('TrendForce DRAM 현물/계약 / 기존 BOK PPI 대안','mixed',['memory-spot','contracts'],'현물 호가/계약 전망/PPI 별도'),
 nand_price:route('TrendForce NAND 현물/eSSD 계약 / 기존 BOK PPI 대안','mixed',['memory-spot','contracts'],'칩·wafer·계약 전망/PPI 별도'),
 hbm_price:route('VLSI Korea / TrendForce 공개판','account-reference',['hbm'],'세대/용량/LTA/혼합 ASP 및 추정 분리; 실제 동일 계약가격 미확보'),
 gpu_price:route('GPU Poet 공개 월별 H100 PCIe 가격 / 기존 공개 보도','account-reference',['gpu'],'매물·표본 추정/체결·계약가 구분')
});
const labels=Object.freeze({reuse:'기존 경로 재사용',recurring:'정기 준비 경로','account-preparation':'계정 수집 준비','account-review':'공개 후보 수집 준비','recurring-shared':'정기 경로 원응답 재사용',mixed:'기존 경로 + 공개 후보','recurring-reference':'정기 대안 + 공개 참고','public-reference':'공개 보도 확인','account-reference':'계정 대안/공개 참고'});
export function intakeRouteRow(id){
 const d=INDICATORS.find(x=>x.id===id&&x.tracker);if(!d)return null;
 const p=collectionPlan(id),known=trackerSourceRoute(id);
 const r=overrides[id]??route(d.binding.source??d.binding.candidate??p.route,p.state,[],p.reason);
 if(!Object.hasOwn(labels,r.mode))throw Error('unclassified tracker route: '+id);
 return Object.freeze({id,label:d.label,mode:r.mode,modeLabel:labels[r.mode],source:r.primary,registryCadence:d.cadence,recurringRoute:p.state==='recurring'?p.route:null,reuseRoute:p.state==='reuse'?p.route:null,accountFeeds:r.feeds,scope:r.scope,
  // Only a previously recorded public reference date (not the date of this plan).
  publicReference:known?{asOf:known.asOf,kind:known.kind,limitation:known.limitation}:null,execution:'미실행/실환경 검증 대기'});
}
export const intakeRoutePlan=()=>INDICATORS.filter(d=>d.tracker).map(d=>intakeRouteRow(d.id));
export function intakeRouteLabel(id){
 const r=intakeRouteRow(id);return r?r.modeLabel+' · '+r.source+' · '+r.scope+' · 실제 정기 실행 별도':null;
}

// Diagnostic-only aliases. A replay or note is not an additional source fetch.
const auditAliases=Object.freeze({vix:['vix','vixfred'],'cdx_ig':['cdx-note'],'cdx_hy':['cdx-note'],hbm_price:['lta'],fear_greed:['fng-source']});
export const intakeAuditFeeds=r=>[...r.accountFeeds,...(auditAliases[r.id]??[])];

// Section lanes are diagnostic only; they never add a 48th tracked indicator.
export const SECTION_AUDIT_FEEDS=Object.freeze({
 contracts_table:Object.freeze(['contracts']),
 contracts_band:Object.freeze(['contracts']),
 inventory:Object.freeze(['inventory','inventory-quantity','inventory-research'])
});
