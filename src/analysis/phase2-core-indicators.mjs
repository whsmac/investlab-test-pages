// Source: approved 14-2 original, docs branch @ 20cbe138fd81f08d303b0f7ab551553a9731ff59.
// Original labels/source/cadence are not an assertion of API access or model validity.
// Local IDs are registry keys, not new requirement numbers.
import {selectObservationVintages} from './phase2-vintage-selection.mjs';
const freezeRows=rows=>Object.freeze(rows.map(Object.freeze));
export const RISK_DOMAINS=freezeRows([
  {
    "id": "R01",
    "label": "통화·시장 유동성"
  },
  {
    "id": "R02",
    "label": "금리·통화정책"
  },
  {
    "id": "R03",
    "label": "변동성·투자심리"
  },
  {
    "id": "R04",
    "label": "기업 신용·부채"
  },
  {
    "id": "R05",
    "label": "기업 실적·회계 신뢰성"
  },
  {
    "id": "R06",
    "label": "경기·고용·소비"
  },
  {
    "id": "R07",
    "label": "자산 고평가·버블"
  },
  {
    "id": "R08",
    "label": "시장 내부 건전성"
  },
  {
    "id": "R09",
    "label": "레버리지·파생상품·수급"
  },
  {
    "id": "R10",
    "label": "외환시장·달러 위험"
  },
  {
    "id": "R11",
    "label": "캐리 트레이드·국제 자금이동"
  },
  {
    "id": "R12",
    "label": "은행·비은행 금융기관"
  },
  {
    "id": "R13",
    "label": "단기자금·담보시장"
  },
  {
    "id": "R14",
    "label": "국가부채·국채시장"
  },
  {
    "id": "R15",
    "label": "원자재·공급망"
  },
  {
    "id": "R16",
    "label": "정치·지정학·돌발사건"
  }
]);
export const CORE_INDICATORS=freezeRows([
  {
    "id": "I01",
    "domainId": "R01",
    "label": "M2 통화량",
    "source": "FRED · M2SL",
    "frequency": "월간"
  },
  {
    "id": "I02",
    "domainId": "R01",
    "label": "연준 총자산",
    "source": "FRED · WALCL",
    "frequency": "주간"
  },
  {
    "id": "I03",
    "domainId": "R01",
    "label": "은행 지급준비금",
    "source": "FRED · WRESBAL",
    "frequency": "주간"
  },
  {
    "id": "I04",
    "domainId": "R01",
    "label": "역레포 잔액",
    "source": "FRED · RRPONTSYD",
    "frequency": "일간"
  },
  {
    "id": "I05",
    "domainId": "R01",
    "label": "재무부 일반계정",
    "source": "FRED · WTREGEN",
    "frequency": "주간"
  },
  {
    "id": "I06",
    "domainId": "R02",
    "label": "미국 기준금리 상단",
    "source": "FRED · DFEDTARU",
    "frequency": "일간"
  },
  {
    "id": "I07",
    "domainId": "R02",
    "label": "미국 2년물 국채금리",
    "source": "FRED · DGS2",
    "frequency": "일간"
  },
  {
    "id": "I08",
    "domainId": "R02",
    "label": "미국 10년물 국채금리",
    "source": "FRED · DGS10",
    "frequency": "일간"
  },
  {
    "id": "I09",
    "domainId": "R02",
    "label": "10년물 실질금리",
    "source": "FRED · DFII10",
    "frequency": "일간"
  },
  {
    "id": "I10",
    "domainId": "R03",
    "label": "VIX",
    "source": "FRED · VIXCLS",
    "frequency": "일간"
  },
  {
    "id": "I11",
    "domainId": "R03",
    "label": "VXN",
    "source": "CBOE / FRED",
    "frequency": "일간"
  },
  {
    "id": "I12",
    "domainId": "R03",
    "label": "실제 주가 변동성",
    "source": "지수 데이터 자체 계산",
    "frequency": "일간"
  },
  {
    "id": "I13",
    "domainId": "R04",
    "label": "하이일드 신용스프레드",
    "source": "FRED · BAMLH0A0HYM2",
    "frequency": "일간"
  },
  {
    "id": "I14",
    "domainId": "R04",
    "label": "Baa 신용스프레드",
    "source": "FRED · BAA10Y",
    "frequency": "일간"
  },
  {
    "id": "I15",
    "domainId": "R04",
    "label": "초과채권 프리미엄",
    "source": "연준 · EBP",
    "frequency": "월간"
  },
  {
    "id": "I16",
    "domainId": "R05",
    "label": "기업 EPS 증가율",
    "source": "SEC / S&P",
    "frequency": "분기"
  },
  {
    "id": "I17",
    "domainId": "R05",
    "label": "영업현금흐름 및 순이익 괴리",
    "source": "SEC",
    "frequency": "분기"
  },
  {
    "id": "I18",
    "domainId": "R06",
    "label": "실업률",
    "source": "FRED · UNRATE",
    "frequency": "월간"
  },
  {
    "id": "I19",
    "domainId": "R06",
    "label": "신규 실업수당",
    "source": "FRED · ICSA",
    "frequency": "주간"
  },
  {
    "id": "I20",
    "domainId": "R06",
    "label": "산업생산",
    "source": "FRED · INDPRO",
    "frequency": "월간"
  },
  {
    "id": "I21",
    "domainId": "R07",
    "label": "Shiller CAPE",
    "source": "Shiller",
    "frequency": "월간"
  },
  {
    "id": "I22",
    "domainId": "R07",
    "label": "M2 대비 주가지수",
    "source": "FRED / 자체 계산",
    "frequency": "월간"
  },
  {
    "id": "I23",
    "domainId": "R08",
    "label": "동일가중 대비 시가총액가중 수익률",
    "source": "시장가격 자료",
    "frequency": "일간"
  },
  {
    "id": "I24",
    "domainId": "R08",
    "label": "업종별 수익률 확산·괴리",
    "source": "시장가격 자료",
    "frequency": "일간"
  },
  {
    "id": "I25",
    "domainId": "R09",
    "label": "신용융자 잔액",
    "source": "FINRA",
    "frequency": "월간"
  },
  {
    "id": "I26",
    "domainId": "R09",
    "label": "금융선물 투기적 포지션",
    "source": "CFTC COT",
    "frequency": "주간"
  },
  {
    "id": "I27",
    "domainId": "R10",
    "label": "DXY 달러인덱스",
    "source": "시장가격 자료",
    "frequency": "일간"
  },
  {
    "id": "I28",
    "domainId": "R10",
    "label": "연준 광의 달러지수",
    "source": "FRED · DTWEXBGS",
    "frequency": "일간 관측·주간 발표"
  },
  {
    "id": "I29",
    "domainId": "R10",
    "label": "주요국 환율",
    "source": "FRED / BIS / 시장가격 자료",
    "frequency": "일간"
  },
  {
    "id": "I30",
    "domainId": "R11",
    "label": "미·일 국채금리 차이",
    "source": "미국·일본 공식자료",
    "frequency": "일간 목표"
  },
  {
    "id": "I31",
    "domainId": "R11",
    "label": "엔화 레버리지 자금 순포지션",
    "source": "CFTC TFF",
    "frequency": "주간"
  },
  {
    "id": "I32",
    "domainId": "R12",
    "label": "미국 은행 예금잔액",
    "source": "FRED · DPSACBW027SBOG",
    "frequency": "주간"
  },
  {
    "id": "I33",
    "domainId": "R12",
    "label": "연준 긴급대출",
    "source": "연준 H.4.1",
    "frequency": "주간"
  },
  {
    "id": "I34",
    "domainId": "R13",
    "label": "SOFR",
    "source": "FRED · SOFR",
    "frequency": "일간"
  },
  {
    "id": "I35",
    "domainId": "R13",
    "label": "SOFR와 지급준비금 이자율 차이",
    "source": "FRED · IORB / 자체 계산",
    "frequency": "일간"
  },
  {
    "id": "I36",
    "domainId": "R14",
    "label": "국가부채/GDP",
    "source": "FRED / IMF",
    "frequency": "분기"
  },
  {
    "id": "I37",
    "domainId": "R15",
    "label": "WTI 원유가격",
    "source": "FRED · DCOILWTICO",
    "frequency": "일간"
  },
  {
    "id": "I38",
    "domainId": "R15",
    "label": "금/구리 가격비율",
    "source": "세계은행 / 시장가격 자료",
    "frequency": "월간 우선"
  },
  {
    "id": "I39",
    "domainId": "R15",
    "label": "글로벌 공급망 압력지수",
    "source": "뉴욕 연은",
    "frequency": "월간"
  },
  {
    "id": "I40",
    "domainId": "R16",
    "label": "지정학적 위험지수",
    "source": "GPR 연구기관",
    "frequency": "월간·일간 자료"
  }
]);
const ids=new Set(CORE_INDICATORS.map(x=>x.id));

// No assumption that a latest revised series is a verified historical vintage.
// This is a coverage view for the approved registry, not a risk score.
export function coreIndicatorCoverage(records,asOf){
 if(!Array.isArray(records))throw new TypeError('Invalid core observations');
 const scoped=records.filter(r=>ids.has(r?.seriesId));
 const selection=selectObservationVintages(scoped,asOf);
 const byId=new Map();
 for(const r of selection.selected){
   if(!byId.has(r.seriesId))byId.set(r.seriesId,[]);
   byId.get(r.seriesId).push(r);
 }
 const indicators=CORE_INDICATORS.map(i=>{
   const rows=byId.get(i.id)??[];
   const latest=rows.reduce((d,r)=>r.observationDate>d?r.observationDate:d,'');
   const groups=selection.reviewGroups.filter(g=>g.seriesId===i.id);
   const latestKnown=groups.reduce((d,g)=>g.observationDate>d?g.observationDate:d,'');
   const latestGroups=groups.filter(g=>g.observationDate===latestKnown);
   const latestNumeric=latestGroups.filter(g=>g.status==='numeric');
   // Do not present an older observation as current after a known missing/conflicting release.
   return {...i,observationCount:rows.length,latestObservationDate:latest||null,latestKnownObservationDate:latestKnown||null,
     latestQualityReasons:latestGroups.map(g=>g.status),
     status:!latestNumeric.length?'unavailable':latestGroups.length>1?'multiple-source-review':'available-for-review',
     modelEligible:false};
 });
 const domains=RISK_DOMAINS.map(d=>{
   const members=indicators.filter(i=>i.domainId===d.id);
   return {...d,expected:members.length,availableForReview:members.filter(i=>i.status==='available-for-review').length,
     multipleSourceReview:members.filter(i=>i.status==='multiple-source-review').length,
     unavailable:members.filter(i=>i.status==='unavailable').length,riskScore:null,modelEligible:false};
 });
 return {asOf,indicators,domains,excluded:selection.excluded,outOfRegistry:records.length-scoped.length,modelEligible:false};
}

// Existing local bundle carries descriptive prior-session VIX and 10-year yield,
// and M2 year-over-year growth (not the approved M2 level). No vintage attestation.
// Keep this inventory separate from coreIndicatorCoverage's verified-time selection.
export function describeLegacyMarketEvidence(macro){
 const available=(value,date)=>Number.isFinite(value)&&typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;
 const observed=new Map();
 if(available(macro?.yieldPct,macro?.dailyDate))observed.set('I08',{status:'descriptive-unverified',observationDate:macro.dailyDate});
 if(available(macro?.vix,macro?.dailyDate))observed.set('I10',{status:'descriptive-unverified',observationDate:macro.dailyDate});
 if(available(macro?.m2YoyPct,macro?.m2PeriodEnd)&&available(macro?.m2YoyPct,macro?.m2DocumentDate)&&macro.m2PeriodEnd<macro.m2DocumentDate)observed.set('I01',{status:'related-metric-only',observationDate:macro.m2PeriodEnd,documentDate:macro.m2DocumentDate,relatedMetric:'M2 전년 동월 증가율'});
 const indicators=CORE_INDICATORS.map(i=>({...i,...(observed.get(i.id)??{status:'not-connected',observationDate:null}),firstAvailableVerified:false,modelEligible:false}));
 return {indicators,descriptiveCount:indicators.filter(i=>i.status==='descriptive-unverified').length,relatedOnlyCount:indicators.filter(i=>i.status==='related-metric-only').length,verifiedCount:0,modelEligible:false};
}
