import {CURATED_REPORT_RECEIPTS} from '../market/phase15-curated-report-receipts.mjs';
import {TRACKER_FACT_SPECS} from '../market/phase15-tracker-fact-policy.mjs';
import {archiveEditionNote} from './walk-receipts.mjs';
import {VIX_OFFLINE_FILE_CHECK} from '../market/phase15-vix-policy.mjs';
import {Z1_FLOWS} from '../market/phase15-z1-flow-policy.mjs';
import {Z1_MARGIN_ALTERNATIVE} from '../market/phase15-z1-margin-policy.mjs';
import {BOK_MEMORY_ALTERNATIVE} from '../market/phase15-bok-memory-policy.mjs';
import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {OFFICIAL_GAP_KEYS} from '../market/phase15-official-gap-keys.mjs';
import {BOARD_M2_RECEIPTS} from '../market/phase15-m2-receipts.mjs';

// Public receipt descriptions only. Never use these as model observations.
// The review date may be later than the forecast base date.
const limits={
 bank_reserves:'연준 H.4.1 수요일 잔액 · 주간 일평균과 별도 · 조회 전용',
 tga:'연준 H.4.1 수요일 잔액 · 주간 일평균과 별도 · 조회 전용',
 fear_greed:'Alternative.me 암호화폐 심리 · UTC 관측일 기준 · CNN 주식 심리와 별도',
 margin_debt:Z1_MARGIN_ALTERNATIVE,
 ...BOK_MEMORY_ALTERNATIVE,
 ...Object.fromEntries(Object.entries(Z1_FLOWS).map(([id,s])=>[id,s.alternative])),
 on_rrp:'낙찰액과 잔액 정의 대조 필요',
 srf:'익일물 레포 낙찰액과 정례 SRF 사용액 구분 필요',
 btc:'UTC 복합 기준가격과 트래커 원천 대조 필요',
 nasdaq100_forward_pe:'독립 산출 추정치로 동일 컨센서스 원표·이용권 미확인',
 fed_target_range:'효력일 기준 부분 복원',
 sofr:'조회 전용',fed_assets:'조회 전용',fed_treasuries:'조회 전용',us2y:'조회 전용',
 m2:'최초 발표판과 수정판 구분 필요'
};
const records=[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS];
// A source link alone does not verify the forecast, its date or redistribution rights.
const reportLimits={
 cdx_ig:'DTCC 5년물 거래 중앙값 보고(bp) · 딜러 호가와 별도',
 cdx_hy:'DTCC 5년물 환산 스프레드 추정(bp) · 가격 포인트와 별도',
 hbm_price:'HBM3E 36GB 보도 환산 추정 · 고객별 계약가 미확인',
 gpu_price:'H100 PCIe 80GB 호가 표본 보고 · 체결가 미확인',
 sp500_forward_pe:'이전 EPS 기준 자체 추정 · 동일 산식 연속 자료 미확인'
};
const factLimits={
 algo_buying:'Goldman Sachs CTA 시나리오 추정 · 실제 순매수와 별도',
 sox_forward_pe:'선행 P/E 전달 추정 · 이용 조건에 따라 수치 제외',
 sp500_growth_margin:'2027년 매출 성장률·순이익률 추정',
 nasdaq100_growth_margin:'전달 추정 · 링크는 과거 실적 · 전망 출처와 순이익률 미확인'
};
function reportNote(id){
 if(Object.hasOwn(factLimits,id)){
  const {sourceUrl,asOf,publishedOn}=TRACKER_FACT_SPECS[id];
  return [new URL(sourceUrl).hostname,asOf?asOf+' 기준':'기준일 미확인',
   publishedOn?publishedOn+' 발표':'발표일 미확인',factLimits[id]].join(' · ');
 }
 if(!Object.hasOwn(reportLimits,id))return '';
 return CURATED_REPORT_RECEIPTS.filter(r=>r.id===id).sort((a,b)=>a.last.localeCompare(b.last))
  .map(r=>[new URL(r.url).hostname,(r.first===r.last?r.last:r.first+'~'+r.last)+' 기준',
   r.publishedOn?r.publishedOn+' 발표':'발표일 미확인'].join(' · ')).join(' / ')+' · '+reportLimits[id];
}
export function heldEvidence(id){
 const inflation=/^(cpi|ppi|pce)_(headline|core)$/.test(id);
 if(id==='vix'){
  const r=VIX_OFFLINE_FILE_CHECK;
  return 'Cboe / FRED VIXCLS · '+r.first+'~'+r.commonThrough+' 기준 · 보고 종가 · '+r.reviewedOn+' 대조 · 개인용 이력';
 }
 if(!inflation&&!Object.hasOwn(limits,id))return archiveEditionNote(id)||reportNote(id);
 if(id==='m2')return '연준 H.6 · '+BOARD_M2_RECEIPTS.at(-1).releaseDate+' 발표 · 보고 · '+limits[id];
 const rows=records.filter(r=>r.id===id&&r.variant===(inflation?'SA':'primary'));
 const r=rows.sort((a,b)=>a.last.localeCompare(b.last)).at(-1);
 if(!r)return '';
 const kind=id==='nasdaq100_forward_pe'||id==='margin_debt'||Object.hasOwn(Z1_FLOWS,id)?'추정':id==='btc'?'보고된 복합 산출값':'보고';
 return [new URL(r.url).hostname,r.series,r.last+(id==='fed_target_range'?' 효력':' 기준'),
  r.publishedOn?r.publishedOn+' 발표':'발표일 미확인',kind,r.missing?'결측 '+r.missing+'건':'',
  inflation?'계절조정판 · 최초 발표판과 수정판 구분 필요':limits[id]].filter(Boolean).join(' · ');
}
