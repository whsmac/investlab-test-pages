// Generated from phase15-b690-gap-disposition-20261230.json via scripts/phase25-gap-snapshot.mjs
export default {
 "checkedOn": "2026-12-30",
 "preparedAt": "2026-12-30T01:11:11.830Z",
 "items": [
  {
   "id": "cdx_ig",
   "required": "IG47V1 북미 5Y 동일 시각 원호가",
   "reason": "공개 DTCC 중앙값/청산가격과 딜러 원호가 다름. 무료 원호가 미확인; 유료 필수 여부 불확정",
   "classification": "free-exact-unconfirmed",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "cdx_hy",
   "required": "HY47V2 북미 5Y 동일 시각 원호가",
   "reason": "가격 pt와 등가 스프레드 bp 분리. 무료 원호가 미확인; 유료 필수 여부 불확정",
   "classification": "free-exact-unconfirmed",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "margin_debt",
   "required": "FINRA 월말 차변잔고 동일 트래커 원행",
   "reason": "공식 무료 월말 표 기존 확보; 분기 Z.1과 구분. 원본 미대조",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "retail_buying",
   "required": "동일 개인 현물 순매수 추정",
   "reason": "공개 주간/기간 보도 및 분기 Z.1과 동일 일별 모집단 불일치",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "algo_buying",
   "required": "동일 Goldman Sachs CTA 모델 일별 추정 원표",
   "reason": "공개 조건부 1주·1개월 전망은 실제 순매수 또는 같은 일별 추정 원표 아님",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": [
    {
     "condition": "access-failed",
     "url": "https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16",
     "checkedOn": "2026-12-30",
     "kind": "전망 추정"
    }
   ]
  },
  {
   "id": "pension_buying",
   "required": "동일 연기금 실제 또는 예상 매수",
   "reason": "공개 연말/월말 추정·실적 정의 다름; 분기 대안 별도",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "institutional_buying",
   "required": "동일 기관 현물 순매수 추정",
   "reason": "글로벌 리밸런싱 전망·펀드 유입·CFTC 파생 포지션 별도",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "sp500_forward_pe",
   "required": "동일 NTM 상세 장기 원표 및 제품형 데이터",
   "reason": "공개 표시 및 FSR 대안은 사용 가능, 상세 원표·제품용 데이터 별도 조건",
   "classification": "license-limited",
   "unavailable": false,
   "constraints": [
    {
     "condition": "product-license",
     "url": "https://dollarliquidity.com/en/license",
     "checkedOn": "2026-12-29",
     "kind": "보고"
    }
   ]
  },
  {
   "id": "nasdaq100_forward_pe",
   "required": "동일 NTM 산식·판본",
   "reason": "공개 표시 및 저장 API 이력의 산식/기준일 트래커 원본 미대조",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": [
    {
     "condition": "product-license",
     "url": "https://dollarliquidity.com/en/license",
     "checkedOn": "2026-12-29",
     "kind": "보고"
    }
   ]
  },
  {
   "id": "sox_forward_pe",
   "required": "동일 SOX NTM 상세 장기 원표 및 제품형 데이터",
   "reason": "공개 표시값 및 중앙값/추정판과 지수 원표 정의 다름; 별도 원표 조건",
   "classification": "license-limited",
   "unavailable": false,
   "constraints": [
    {
     "condition": "product-license",
     "url": "https://dollarliquidity.com/en/license",
     "checkedOn": "2026-12-29",
     "kind": "보고"
    },
    {
     "condition": "product-license",
     "url": "https://historyofmarket.com/license/data/",
     "checkedOn": "2026-12-29",
     "kind": "보고"
    }
   ]
  },
  {
   "id": "nasdaq100_growth_margin",
   "required": "Nasdaq-100 CY2027 순이익률 전망",
   "reason": "같은 지수/기간/순이익·매출 정의의 공개 전망 미확인. EPS/TTM 대체 불가",
   "classification": "free-exact-unconfirmed",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "dram_price",
   "required": "동일 DRAM 규격 및 현물/계약 단위",
   "reason": "제품별 공개 현물 호가 및 PPI 대안은 동일 트래커 원행 아님",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "nand_price",
   "required": "동일 NAND 규격 및 현물/계약 단위",
   "reason": "제품별 공개 현물 호가 및 PPI 대안은 동일 트래커 원행 아님",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "hbm_price",
   "required": "동일 HBM 규격·계약일·단위 실제 계약가격",
   "reason": "모델/혼합 ASP·LTA 보도와 실제 계약가 별도. 공개 연속 원장 미확인",
   "classification": "free-exact-unconfirmed",
   "unavailable": false,
   "constraints": [
    {
     "condition": "paid-detail",
     "url": "https://siliconanalysts.com/market-data/hbm-pricing",
     "checkedOn": "2026-12-29",
     "kind": "보고"
    },
    {
     "condition": "paid-detail",
     "url": "https://memoryindex.io/hbm-price",
     "checkedOn": "2026-12-29",
     "kind": "보고"
    },
    {
     "condition": "access-failed",
     "url": "https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/",
     "checkedOn": "2026-12-30",
     "kind": "보고"
    },
    {
     "condition": "supplier-nondisclosure",
     "url": "https://stockanalysis.com/quote/krx/000660/transcripts/653208-q2-2026/",
     "checkedOn": "2026-12-30",
     "kind": "보고"
    }
   ]
  },
  {
   "id": "inventory",
   "required": "서버 DRAM/eSSD 공급사별 정량 재고",
   "reason": "TrendForce 12/16 상세 DRAM 표 기존 조회 결제 요구; 공개 정성/회사 회계 재고/리드타임은 별도. eSSD 동일 재고량 공개 미확인",
   "classification": "paid-detail-observed",
   "unavailable": false,
   "constraints": [
    {
     "condition": "paid-detail",
     "url": "https://www.trendforce.com/research/download/RP261216WI",
     "checkedOn": "2026-12-30",
     "kind": "보고"
    },
    {
     "condition": "paid-detail",
     "url": "https://www.trendforce.com/research/download/RP261216BP",
     "checkedOn": "2026-12-30",
     "kind": "보고"
    },
    {
     "condition": "paid-detail",
     "url": "https://www.trendforce.com/research/download/RP160412RH",
     "checkedOn": "2026-12-30",
     "kind": "보고"
    }
   ]
  }
 ]
};
