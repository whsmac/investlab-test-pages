export const outlookStudy={
 "asOf": "2026-12-29",
 "sources": [
  "NY Fed SOFR via FRED",
  "Federal Reserve Board H.4.1",
  "Federal Reserve H.6 M2SL · ALFRED realtime_start 재게시",
  "FRED DGS2",
  "TNX",
  "Federal Reserve H.10 DEXKOUS",
  "CL=F",
  "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
  "Yahoo Finance NQ=F · 두 재게시본",
  "SPX",
  "DJI",
  "IXIC",
  "NDX",
  "SOX",
  "ICE BofA OAS via FRED",
  "Cboe VIX",
  "CNN 주식 심리 · 재게시 3종 · 전 거래일 방향 추정",
  "Alternative.me",
  "FINRA Margin Statistics",
  "CFTC TFF NQ 209742 · 공통 시각 대안 · PRE 갱신일 기준 추정",
  "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
  "Trendonify · SPX 월별 선행 P/E · 다음 한 달 제외 후 방향 추정",
  "Trendonify · NDX 월별 선행 P/E · 다음 한 달 제외 후 방향 추정",
  "BLS / FRED CPIAUCNS",
  "BLS / FRED CPILFENS",
  "BLS WPUFD4",
  "BLS WPUFD49104 대안",
  "BEA PCEPI",
  "BEA PCEPILFE",
  "TrendForce 512Gb TLC · 주간 방향 추정",
  "FactSet Earnings Insight · InversionRacional · S&P 500 선행 배수 추정",
  "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
  "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
  "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
  "DDR5 16Gb 4800/5600 · 18:10 방향 추정",
  "CFTC TFF ES 13874A · PRE 갱신일 기준 추정"
 ],
 "NDX": [
  {
   "h": 20,
   "pct": 1.1503,
   "joint": {
    "n": 30,
    "gaps": {
     "liquidity": 11,
     "flows": 8,
     "inflation": 10
    },
    "groups": 6,
    "min": 3,
    "complete": 17,
    "thin": 0,
    "all": 15
   },
   "n": 30,
   "minimum": 15,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 2
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 8
    },
    {
     "id": "fed_assets",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 3
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 29
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 22
    },
    {
     "id": "btc",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 17
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 22
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 29
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 28
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 22
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 8
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 22
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 3
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 3
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 5
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  },
  {
   "h": 60,
   "pct": 0.8786,
   "joint": {
    "n": 30,
    "gaps": {
     "liquidity": 12,
     "flows": 9,
     "inflation": 11
    },
    "groups": 6,
    "min": 3,
    "complete": 16,
    "thin": 0,
    "all": 14
   },
   "n": 30,
   "minimum": 15,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 3
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 8
    },
    {
     "id": "fed_assets",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 3
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 29
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 21
    },
    {
     "id": "btc",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 21
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 29
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 28
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 25
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 21
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 8
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 21
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 4
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 4
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 6
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  },
  {
   "h": 120,
   "pct": 4.6457,
   "joint": {
    "n": 30,
    "gaps": {
     "liquidity": 12,
     "flows": 8,
     "inflation": 11
    },
    "groups": 6,
    "min": 3,
    "complete": 16,
    "thin": 0,
    "all": 13
   },
   "n": 30,
   "minimum": 15,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 1
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 8
    },
    {
     "id": "fed_assets",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 4
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 29
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 21
    },
    {
     "id": "btc",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 15
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 21
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 28
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 28
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 22
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 8
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 22
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 2
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 2
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 6
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  },
  {
   "h": 240,
   "pct": 5.6559,
   "joint": {
    "n": 26,
    "gaps": {
     "liquidity": 12,
     "flows": 6,
     "inflation": 10
    },
    "groups": 6,
    "min": 3,
    "complete": 12,
    "thin": 0,
    "all": 12
   },
   "n": 26,
   "minimum": 13,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 1
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "fed_assets",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 2
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 25
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "btc",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 11
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 18
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 24
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 25
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 23
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 1
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 5
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 5
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 1
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 4
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  }
 ],
 "SPX": [
  {
   "h": 20,
   "pct": 0.7751,
   "joint": {
    "n": 30,
    "gaps": {
     "liquidity": 14,
     "flows": 6,
     "inflation": 11
    },
    "groups": 6,
    "min": 3,
    "complete": 15,
    "thin": 0,
    "all": 15
   },
   "n": 30,
   "minimum": 15,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 1
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 5
    },
    {
     "id": "fed_assets",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 1
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "btc",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 20
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 25
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 28
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 24
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 5
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 24
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 2
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 5
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 5
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 2
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 4
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  },
  {
   "h": 60,
   "pct": 1.8062,
   "joint": {
    "n": 30,
    "gaps": {
     "liquidity": 15,
     "flows": 6,
     "inflation": 11
    },
    "groups": 6,
    "min": 3,
    "complete": 14,
    "thin": 0,
    "all": 14
   },
   "n": 30,
   "minimum": 15,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 1
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "fed_assets",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 13
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 15
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 15
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 15
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 1
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "btc",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 13
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 20
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 25
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 29
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 24
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 24
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 3
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 3
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 5
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  },
  {
   "h": 120,
   "pct": 2.7991,
   "joint": {
    "n": 30,
    "gaps": {
     "liquidity": 14,
     "flows": 7,
     "inflation": 11
    },
    "groups": 6,
    "min": 3,
    "complete": 15,
    "thin": 0,
    "all": 15
   },
   "n": 30,
   "minimum": 15,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 1
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "fed_assets",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 16
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 2
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "btc",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 14
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 20
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 29
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 23
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 30
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 23
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 2
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 7
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 19
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 2
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 5
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  },
  {
   "h": 240,
   "pct": 5.9426,
   "joint": {
    "n": 26,
    "gaps": {
     "liquidity": 13,
     "flows": 6,
     "inflation": 9
    },
    "groups": 6,
    "min": 3,
    "complete": 12,
    "thin": 0,
    "all": 12
   },
   "n": 26,
   "minimum": 13,
   "groups": 6,
   "roles": [
    {
     "id": "on_rrp",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "srf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "뉴욕 연준 재게시 · 시험 제외 SRF 방향 추정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 0
    },
    {
     "id": "sofr",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "NY Fed SOFR via FRED",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "fed_assets",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 12
    },
    {
     "id": "fed_treasuries",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 13
    },
    {
     "id": "bank_reserves",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 13
    },
    {
     "id": "tga",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Federal Reserve Board H.4.1",
     "date": "2026-12-23",
     "previous": "2026-12-16",
     "published": "2026-12-28",
     "estimated": false,
     "comparable": 13
    },
    {
     "id": "fed_target_range",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Federal Reserve Board / FRED DFEDTARL · DFEDTARU",
     "date": "2026-12-10",
     "previous": "2026-09-17",
     "estimated": false,
     "comparable": 2
    },
    {
     "id": "m2",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "us2y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FRED DGS2",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "us10y",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "TNX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "usdkrw",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "wti",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "CL=F",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 18
    },
    {
     "id": "btc",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Coin Metrics Community PriceUSD · UTC 일말 기준가격",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 11
    },
    {
     "id": "nasdaq100_futures",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Yahoo Finance NQ=F · 두 재게시본",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": true,
     "comparable": 18
    },
    {
     "id": "sp500",
     "role": "직접 입력",
     "reason": "기준 종가와 지수 경로 · 방향 가중",
     "source": "SPX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "dow",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "DJI",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 23
    },
    {
     "id": "nasdaq",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "IXIC",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 25
    },
    {
     "id": "nasdaq100",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "NDX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "sox",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "SOX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 23
    },
    {
     "id": "hy_spread",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "ICE BofA OAS via FRED",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "cdx_ig",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "cdx_hy",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "vix",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "Cboe VIX",
     "date": "2026-12-29",
     "previous": "2026-12-28",
     "estimated": false,
     "comparable": 26
    },
    {
     "id": "cnn_fear_greed",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "fear_greed",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Alternative.me",
     "date": "2026-12-28",
     "previous": "2026-12-27",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "margin_debt",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "FINRA Margin Statistics",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "estimated": false,
     "comparable": 20
    },
    {
     "id": "retail_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "algo_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "pension_buying",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "institutional_buying",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "btc_etf",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정",
     "date": "2026-12-28",
     "previous": "2026-12-24",
     "estimated": false,
     "comparable": 1
    },
    {
     "id": "sp500_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "nasdaq100_forward_pe",
     "role": "보류",
     "reason": "기준일 관측 쌍 없음"
    },
    {
     "id": "sox_forward_pe",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "sp500_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "nasdaq100_growth_margin",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "cpi_headline",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "cpi_core",
     "role": "보류",
     "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
    },
    {
     "id": "ppi_headline",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD4",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "ppi_core",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "BLS WPUFD49104 대안",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-15",
     "estimated": false,
     "comparable": 6
    },
    {
     "id": "pce_headline",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPI",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 17
    },
    {
     "id": "pce_core",
     "role": "직접 입력",
     "reason": "방향 가중",
     "source": "BEA PCEPILFE",
     "date": "2026-11-30",
     "previous": "2026-10-31",
     "published": "2026-12-23",
     "estimated": false,
     "comparable": 17
    },
    {
     "id": "dram_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 재게시 · DDR5 16Gb 4800/5600 월별 관측 중앙값 방향 추정",
     "date": "2026-10-30",
     "previous": "2026-09-30",
     "published": "2026-12-01",
     "estimated": true,
     "comparable": 1
    },
    {
     "id": "nand_price",
     "role": "참고",
     "reason": "비교 이력 부족",
     "source": "TrendForce 512Gb TLC · 주간 방향 추정",
     "date": "2026-12-21",
     "previous": "2026-12-14",
     "published": "2026-12-29",
     "estimated": true,
     "comparable": 4
    },
    {
     "id": "hbm_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    },
    {
     "id": "gpu_price",
     "role": "보류",
     "reason": "보관 비교 이력 없음"
    }
   ]
  }
 ]
};
const terms=[
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,8],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,23],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,24],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,24],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,24],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,27],["us2y",3,"2024-02-13","2024-02-14",null,false,30],["us10y",4,"2024-02-13","2024-02-14",null,false,30],["usdkrw",5,"2024-02-13","2024-02-14",null,false,30],["wti",6,"2024-02-13","2024-02-14",null,false,27],["btc",7,"2024-02-12","2024-02-13",null,false,21],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,27],["sp500",9,"2024-02-13","2024-02-14",null,false,30],["dow",10,"2024-02-13","2024-02-14",null,false,30],["nasdaq",11,"2024-02-13","2024-02-14",null,false,30],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,30],["sox",13,"2024-02-13","2024-02-14",null,false,28],["hy_spread",14,"2024-02-13","2024-02-14",null,false,27],["vix",15,"2024-02-13","2024-02-14",null,false,30],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,3],["fear_greed",17,"2024-02-12","2024-02-13",null,false,8],["margin_debt",18,"2023-11-30","2023-12-31",null,false,27],["institutional_buying",19,"2024-01-30","2024-02-06","2024-02-09",true,0],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,22],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,27],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,18],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,18],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,8],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,8]],"joint":{"n":30,"gaps":{"liquidity":3,"flows":3,"valuation":3,"inflation":12},"groups":7,"min":3,"complete":16,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core"],"n":30,"from":"2024-02-14","through":"2024-03-14","pct":0.5564,"actual":1.1634,"hit":true,"error":0.6001,"hold":1.1501},
{"evidence":[["sofr",0,"2024-03-12","2024-03-13",null,false,5],["fed_assets",1,"2024-02-28","2024-03-06","2024-03-07",false,21],["fed_treasuries",1,"2024-02-28","2024-03-06","2024-03-07",false,21],["bank_reserves",1,"2024-02-28","2024-03-06","2024-03-07",false,21],["tga",1,"2024-02-28","2024-03-06","2024-03-07",false,21],["m2",2,"2023-12-31","2024-01-31","2024-02-27",false,25],["us2y",3,"2024-03-13","2024-03-14",null,false,30],["us10y",4,"2024-03-13","2024-03-14",null,false,30],["usdkrw",5,"2024-03-13","2024-03-14",null,false,29],["wti",6,"2024-03-13","2024-03-14",null,false,25],["btc",7,"2024-03-12","2024-03-13",null,false,21],["nasdaq100_futures",8,"2024-03-12","2024-03-13",null,true,24],["sp500",9,"2024-03-13","2024-03-14",null,false,30],["dow",10,"2024-03-13","2024-03-14",null,false,30],["nasdaq",11,"2024-03-13","2024-03-14",null,false,30],["nasdaq100",12,"2024-03-13","2024-03-14",null,false,30],["sox",13,"2024-03-13","2024-03-14",null,false,27],["hy_spread",14,"2024-03-13","2024-03-14",null,false,25],["vix",15,"2024-03-13","2024-03-14",null,false,30],["cnn_fear_greed",16,"2024-03-12","2024-03-13","2024-03-14",true,1],["fear_greed",17,"2024-03-12","2024-03-13",null,false,5],["margin_debt",18,"2023-12-31","2024-01-31",null,false,25],["institutional_buying",19,"2024-02-27","2024-03-05","2024-03-08",true,0],["btc_etf",20,"2024-03-12","2024-03-13",null,false,0],["sp500_forward_pe",21,"2023-12-31","2024-01-31","2024-03-01",true,22],["nasdaq100_forward_pe",22,"2023-12-31","2024-01-31","2024-03-01",true,24],["cpi_headline",23,"2024-01-01","2024-02-01","2024-03-12",false,18],["cpi_core",24,"2024-01-01","2024-02-01","2024-03-12",false,18]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":5,"valuation":6,"inflation":12},"groups":7,"min":3,"complete":15,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf"],"n":30,"from":"2024-03-14","through":"2024-04-12","pct":0.0093,"actual":-0.0628,"hit":false,"error":0.0722,"hold":0.0629},
{"evidence":[["sofr",0,"2024-04-10","2024-04-11",null,false,4],["fed_assets",1,"2024-04-03","2024-04-10","2024-04-11",false,20],["fed_treasuries",1,"2024-04-03","2024-04-10","2024-04-11",false,20],["bank_reserves",1,"2024-04-03","2024-04-10","2024-04-11",false,20],["tga",1,"2024-04-03","2024-04-10","2024-04-11",false,20],["m2",2,"2024-01-31","2024-02-29","2024-03-26",false,25],["us2y",3,"2024-04-11","2024-04-12",null,false,29],["us10y",4,"2024-04-11","2024-04-12",null,false,30],["usdkrw",5,"2024-04-11","2024-04-12",null,false,29],["wti",6,"2024-04-11","2024-04-12",null,false,25],["btc",7,"2024-04-10","2024-04-11",null,false,18],["nasdaq100_futures",8,"2024-04-10","2024-04-11",null,true,25],["sp500",9,"2024-04-11","2024-04-12",null,false,30],["dow",10,"2024-04-11","2024-04-12",null,false,28],["nasdaq",11,"2024-04-11","2024-04-12",null,false,29],["nasdaq100",12,"2024-04-11","2024-04-12",null,false,30],["sox",13,"2024-04-11","2024-04-12",null,false,27],["hy_spread",14,"2024-04-11","2024-04-12",null,false,25],["vix",15,"2024-04-11","2024-04-12",null,false,30],["cnn_fear_greed",16,"2024-04-10","2024-04-11","2024-04-12",true,1],["fear_greed",17,"2024-04-10","2024-04-11",null,false,4],["margin_debt",18,"2024-01-31","2024-02-29",null,false,25],["institutional_buying",19,"2024-03-26","2024-04-02","2024-04-05",true,0],["btc_etf",20,"2024-04-10","2024-04-11",null,false,0],["sp500_forward_pe",21,"2024-01-31","2024-02-29","2024-04-01",true,19],["nasdaq100_forward_pe",22,"2024-01-31","2024-02-29","2024-04-01",true,24],["cpi_headline",23,"2024-02-01","2024-03-01","2024-04-10",false,17],["cpi_core",24,"2024-02-01","2024-03-01","2024-04-10",false,17],["ppi_headline",25,"2024-02-29","2024-03-31","2024-04-11",false,5],["ppi_core",26,"2024-02-29","2024-03-31","2024-04-11",false,5],["pce_headline",27,"2024-01-31","2024-02-29","2024-03-29",false,25],["pce_core",28,"2024-01-31","2024-02-29","2024-03-29",false,25],["nand_price",29,"2024-04-01","2024-04-08","2024-04-12",true,2]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":5,"valuation":6,"inflation":2},"groups":7,"min":3,"complete":24,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","nand_price"],"n":30,"from":"2024-04-12","through":"2024-05-10","pct":0.0483,"actual":0.8759,"hit":true,"error":0.8204,"hold":0.8683},
{"evidence":[["sofr",0,"2024-05-08","2024-05-09",null,false,4],["fed_assets",1,"2024-05-01","2024-05-08","2024-05-09",false,18],["fed_treasuries",1,"2024-05-01","2024-05-08","2024-05-09",false,19],["bank_reserves",1,"2024-05-01","2024-05-08","2024-05-09",false,19],["tga",1,"2024-05-01","2024-05-08","2024-05-09",false,19],["m2",2,"2024-02-29","2024-03-31","2024-04-23",false,24],["us2y",3,"2024-05-09","2024-05-10",null,false,30],["us10y",4,"2024-05-09","2024-05-10",null,false,30],["usdkrw",5,"2024-05-09","2024-05-10",null,false,30],["wti",6,"2024-05-09","2024-05-10",null,false,24],["btc",7,"2024-05-08","2024-05-09",null,false,17],["nasdaq100_futures",8,"2024-05-08","2024-05-09",null,true,24],["sp500",9,"2024-05-09","2024-05-10",null,false,30],["dow",10,"2024-05-09","2024-05-10",null,false,29],["nasdaq",11,"2024-05-09","2024-05-10",null,false,30],["nasdaq100",12,"2024-05-09","2024-05-10",null,false,30],["sox",13,"2024-05-09","2024-05-10",null,false,24],["hy_spread",14,"2024-05-09","2024-05-10",null,false,24],["vix",15,"2024-05-09","2024-05-10",null,false,30],["fear_greed",17,"2024-05-08","2024-05-09",null,false,4],["margin_debt",18,"2024-02-29","2024-03-31",null,false,24],["institutional_buying",19,"2024-04-23","2024-04-30","2024-05-03",true,1],["btc_etf",20,"2024-05-08","2024-05-09",null,false,1],["sp500_forward_pe",21,"2024-02-29","2024-03-31","2024-05-01",true,17],["nasdaq100_forward_pe",22,"2024-02-29","2024-03-31","2024-05-01",true,23],["ppi_headline",25,"2024-02-29","2024-03-31","2024-04-11",false,5],["ppi_core",26,"2024-02-29","2024-03-31","2024-04-11",false,5],["pce_headline",27,"2024-02-29","2024-03-31","2024-04-26",false,22],["pce_core",28,"2024-02-29","2024-03-31","2024-04-26",false,22],["nand_price",29,"2024-04-29","2024-05-06","2024-05-10",true,1]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":7,"inflation":8},"groups":7,"min":3,"complete":21,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","nand_price"],"n":30,"from":"2024-05-10","through":"2024-06-10","pct":0.6691,"actual":5.0299,"hit":true,"error":4.152,"hold":4.789},
{"evidence":[["sofr",0,"2024-06-06","2024-06-07",null,false,6],["fed_assets",1,"2024-05-29","2024-06-05","2024-06-06",false,25],["fed_treasuries",1,"2024-05-29","2024-06-05","2024-06-06",false,26],["bank_reserves",1,"2024-05-29","2024-06-05","2024-06-06",false,26],["tga",1,"2024-05-29","2024-06-05","2024-06-06",false,26],["m2",2,"2024-03-31","2024-04-30","2024-05-28",false,29],["us2y",3,"2024-06-07","2024-06-10",null,false,29],["us10y",4,"2024-06-07","2024-06-10",null,false,30],["usdkrw",5,"2024-06-07","2024-06-10",null,false,29],["wti",6,"2024-06-07","2024-06-10",null,false,28],["btc",7,"2024-06-08","2024-06-09",null,false,25],["nasdaq100_futures",8,"2024-06-06","2024-06-07",null,true,29],["sp500",9,"2024-06-07","2024-06-10",null,false,30],["dow",10,"2024-06-07","2024-06-10",null,false,29],["nasdaq",11,"2024-06-07","2024-06-10",null,false,30],["nasdaq100",12,"2024-06-07","2024-06-10",null,false,30],["sox",13,"2024-06-07","2024-06-10",null,false,30],["hy_spread",14,"2024-06-07","2024-06-10",null,false,29],["vix",15,"2024-06-07","2024-06-10",null,false,30],["cnn_fear_greed",16,"2024-06-06","2024-06-07","2024-06-10",true,1],["fear_greed",17,"2024-06-08","2024-06-09",null,false,6],["margin_debt",18,"2024-03-31","2024-04-30",null,false,29],["institutional_buying",19,"2024-05-28","2024-06-04","2024-06-07",true,1],["btc_etf",20,"2024-06-06","2024-06-07",null,false,1],["sp500_forward_pe",30,"2024-05-30","2024-06-06","2024-06-07",true,2],["nasdaq100_forward_pe",22,"2024-03-31","2024-04-30","2024-06-01",true,28],["ppi_headline",25,"2024-03-31","2024-04-30","2024-05-14",false,7],["ppi_core",26,"2024-03-31","2024-04-30","2024-05-14",false,7],["pce_headline",27,"2024-03-31","2024-04-30","2024-05-31",false,28],["pce_core",28,"2024-03-31","2024-04-30","2024-05-31",false,28],["dram_price",31,"2024-03-25","2024-04-30","2024-06-01",true,0],["nand_price",29,"2024-05-27","2024-06-03","2024-06-10",true,2]],"joint":{"n":30,"gaps":{"liquidity":1,"flows":1,"valuation":2,"inflation":2},"groups":7,"min":3,"complete":27,"thin":0,"all":21},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2024-06-10","through":"2024-07-10","pct":0.1188,"actual":8.3918,"hit":true,"error":7.6325,"hold":7.7421},
{"evidence":[["sofr",0,"2024-07-08","2024-07-09",null,false,7],["fed_assets",1,"2024-06-26","2024-07-03","2024-07-05",false,20],["fed_treasuries",1,"2024-06-26","2024-07-03","2024-07-05",false,20],["bank_reserves",1,"2024-06-26","2024-07-03","2024-07-05",false,20],["tga",1,"2024-06-26","2024-07-03","2024-07-05",false,20],["m2",2,"2024-04-30","2024-05-31","2024-06-25",false,21],["us2y",3,"2024-07-09","2024-07-10",null,false,30],["us10y",4,"2024-07-09","2024-07-10",null,false,30],["usdkrw",5,"2024-07-09","2024-07-10",null,false,30],["wti",6,"2024-07-09","2024-07-10",null,false,21],["btc",7,"2024-07-08","2024-07-09",null,false,16],["nasdaq100_futures",8,"2024-07-08","2024-07-09",null,true,20],["sp500",9,"2024-07-09","2024-07-10",null,false,30],["dow",10,"2024-07-09","2024-07-10",null,false,27],["nasdaq",11,"2024-07-09","2024-07-10",null,false,30],["nasdaq100",12,"2024-07-09","2024-07-10",null,false,30],["sox",13,"2024-07-09","2024-07-10",null,false,27],["hy_spread",14,"2024-07-09","2024-07-10",null,false,22],["vix",15,"2024-07-09","2024-07-10",null,false,30],["cnn_fear_greed",16,"2024-07-08","2024-07-09","2024-07-10",true,0],["fear_greed",17,"2024-07-08","2024-07-09",null,false,7],["margin_debt",18,"2024-04-30","2024-05-31",null,false,22],["institutional_buying",19,"2024-06-25","2024-07-02","2024-07-08",true,0],["btc_etf",20,"2024-07-08","2024-07-09",null,false,0],["sp500_forward_pe",21,"2024-04-30","2024-05-31","2024-07-01",true,18],["nasdaq100_forward_pe",22,"2024-04-30","2024-05-31","2024-07-01",true,20],["ppi_headline",25,"2024-04-30","2024-05-31","2024-06-13",false,7],["ppi_core",26,"2024-04-30","2024-05-31","2024-06-13",false,7],["pce_headline",27,"2024-04-30","2024-05-31","2024-06-28",false,18],["pce_core",28,"2024-04-30","2024-05-31","2024-06-28",false,18],["dram_price",31,"2024-04-30","2024-05-30","2024-07-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":8,"valuation":10,"inflation":12},"groups":7,"min":3,"complete":17,"thin":0,"all":12},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-07-10","through":"2024-08-07","pct":0.4171,"actual":-13.5814,"hit":false,"error":16.1985,"hold":15.7159},
{"evidence":[["sofr",0,"2024-08-05","2024-08-06",null,false,8],["fed_assets",1,"2024-07-24","2024-07-31","2024-08-01",false,16],["fed_treasuries",1,"2024-07-24","2024-07-31","2024-08-01",false,16],["bank_reserves",1,"2024-07-24","2024-07-31","2024-08-01",false,16],["tga",1,"2024-07-24","2024-07-31","2024-08-01",false,16],["m2",2,"2024-05-31","2024-06-30","2024-07-23",false,22],["us2y",3,"2024-08-06","2024-08-07",null,false,30],["us10y",4,"2024-08-06","2024-08-07",null,false,30],["usdkrw",5,"2024-08-06","2024-08-07",null,false,30],["wti",6,"2024-08-06","2024-08-07",null,false,22],["btc",7,"2024-08-05","2024-08-06",null,false,9],["nasdaq100_futures",8,"2024-08-05","2024-08-06",null,true,22],["sp500",9,"2024-08-06","2024-08-07",null,false,30],["dow",10,"2024-08-06","2024-08-07",null,false,28],["nasdaq",11,"2024-08-06","2024-08-07",null,false,29],["nasdaq100",12,"2024-08-06","2024-08-07",null,false,30],["sox",13,"2024-08-06","2024-08-07",null,false,24],["hy_spread",14,"2024-08-06","2024-08-07",null,false,23],["vix",15,"2024-08-06","2024-08-07",null,false,30],["cnn_fear_greed",16,"2024-08-05","2024-08-06","2024-08-07",true,5],["fear_greed",17,"2024-08-05","2024-08-06",null,false,8],["margin_debt",18,"2024-05-31","2024-06-30",null,false,23],["institutional_buying",19,"2024-07-23","2024-07-30","2024-08-02",true,0],["btc_etf",20,"2024-08-05","2024-08-06",null,false,0],["sp500_forward_pe",21,"2024-05-31","2024-06-30","2024-08-01",true,11],["nasdaq100_forward_pe",22,"2024-05-31","2024-06-30","2024-08-01",true,17],["ppi_headline",25,"2024-05-31","2024-06-30","2024-07-12",false,8],["ppi_core",26,"2024-05-31","2024-06-30","2024-07-12",false,8],["pce_headline",27,"2024-05-31","2024-06-30","2024-07-26",false,21],["pce_core",28,"2024-05-31","2024-06-30","2024-07-26",false,21],["dram_price",31,"2024-05-30","2024-06-26","2024-08-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":7,"valuation":13,"inflation":9},"groups":7,"min":3,"complete":16,"thin":0,"all":15},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-08-07","through":"2024-09-05","pct":0.8512,"actual":5.9492,"hit":true,"error":4.8117,"hold":5.6151},
{"evidence":[["sofr",0,"2024-09-03","2024-09-04",null,false,4],["fed_assets",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["fed_treasuries",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["bank_reserves",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["tga",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["m2",2,"2024-06-30","2024-07-31","2024-08-27",false,21],["us2y",3,"2024-09-04","2024-09-05",null,false,30],["us10y",4,"2024-09-04","2024-09-05",null,false,30],["usdkrw",5,"2024-09-04","2024-09-05",null,false,30],["wti",6,"2024-09-04","2024-09-05",null,false,21],["btc",7,"2024-09-03","2024-09-04",null,false,13],["nasdaq100_futures",8,"2024-09-03","2024-09-04",null,true,21],["sp500",9,"2024-09-04","2024-09-05",null,false,30],["dow",10,"2024-09-04","2024-09-05",null,false,28],["nasdaq",11,"2024-09-04","2024-09-05",null,false,28],["nasdaq100",12,"2024-09-04","2024-09-05",null,false,30],["sox",13,"2024-09-04","2024-09-05",null,false,25],["hy_spread",14,"2024-09-04","2024-09-05",null,false,23],["vix",15,"2024-09-04","2024-09-05",null,false,30],["cnn_fear_greed",16,"2024-09-03","2024-09-04","2024-09-05",true,2],["fear_greed",17,"2024-09-03","2024-09-04",null,false,4],["margin_debt",18,"2024-06-30","2024-07-31",null,false,23],["institutional_buying",19,"2024-08-20","2024-08-27","2024-08-30",true,1],["btc_etf",20,"2024-09-03","2024-09-04",null,false,0],["sp500_forward_pe",21,"2024-06-30","2024-07-31","2024-09-01",true,15],["nasdaq100_forward_pe",22,"2024-06-30","2024-07-31","2024-09-01",true,19],["ppi_headline",25,"2024-06-30","2024-07-31","2024-08-13",false,4],["ppi_core",26,"2024-06-30","2024-07-31","2024-08-13",false,4],["pce_headline",27,"2024-06-30","2024-07-31","2024-08-30",false,21],["pce_core",28,"2024-06-30","2024-07-31","2024-08-30",false,21],["dram_price",31,"2024-06-26","2024-07-26","2024-09-01",true,0],["nand_price",29,"2024-08-26","2024-09-02","2024-09-05",true,2]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":7,"valuation":11,"inflation":9},"groups":7,"min":3,"complete":19,"thin":0,"all":15},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2024-09-05","through":"2024-10-03","pct":0.6685,"actual":4.5589,"hit":true,"error":3.7207,"hold":4.3601},
{"evidence":[["sofr",0,"2024-10-01","2024-10-02",null,false,8],["fed_assets",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["fed_treasuries",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["bank_reserves",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["tga",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["m2",2,"2024-07-31","2024-08-31","2024-09-24",false,25],["us2y",3,"2024-10-02","2024-10-03",null,false,30],["us10y",4,"2024-10-02","2024-10-03",null,false,30],["usdkrw",5,"2024-10-02","2024-10-03",null,false,30],["wti",6,"2024-10-02","2024-10-03",null,false,24],["btc",7,"2024-10-01","2024-10-02",null,false,19],["nasdaq100_futures",8,"2024-10-01","2024-10-02",null,true,25],["sp500",9,"2024-10-02","2024-10-03",null,false,30],["dow",10,"2024-10-02","2024-10-03",null,false,30],["nasdaq",11,"2024-10-02","2024-10-03",null,false,29],["nasdaq100",12,"2024-10-02","2024-10-03",null,false,30],["sox",13,"2024-10-02","2024-10-03",null,false,26],["hy_spread",14,"2024-10-02","2024-10-03",null,false,25],["vix",15,"2024-10-02","2024-10-03",null,false,30],["cnn_fear_greed",16,"2024-10-01","2024-10-02","2024-10-03",true,3],["fear_greed",17,"2024-10-01","2024-10-02",null,false,8],["margin_debt",18,"2024-07-31","2024-08-31",null,false,25],["institutional_buying",19,"2024-09-17","2024-09-24","2024-09-27",true,2],["btc_etf",20,"2024-10-01","2024-10-02",null,false,1],["sp500_forward_pe",30,"2024-09-19","2024-09-26","2024-09-27",true,4],["nasdaq100_forward_pe",22,"2024-07-31","2024-08-31","2024-10-01",true,23],["ppi_headline",25,"2024-07-31","2024-08-31","2024-09-12",false,8],["ppi_core",26,"2024-07-31","2024-08-31","2024-09-12",false,8],["pce_headline",27,"2024-07-31","2024-08-31","2024-09-27",false,21],["pce_core",28,"2024-07-31","2024-08-31","2024-09-27",false,21],["dram_price",31,"2024-07-26","2024-08-26","2024-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":5,"valuation":7,"inflation":9},"groups":7,"min":3,"complete":19,"thin":0,"all":16},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-10-03","through":"2024-10-31","pct":1.114,"actual":0.4905,"hit":true,"error":0.6205,"hold":0.4881},
{"evidence":[["sofr",0,"2024-10-29","2024-10-30",null,false,4],["fed_assets",1,"2024-10-16","2024-10-23","2024-10-24",false,20],["fed_treasuries",1,"2024-10-16","2024-10-23","2024-10-24",false,21],["bank_reserves",1,"2024-10-16","2024-10-23","2024-10-24",false,21],["tga",1,"2024-10-16","2024-10-23","2024-10-24",false,21],["m2",2,"2024-08-31","2024-09-30","2024-10-22",false,24],["us2y",3,"2024-10-30","2024-10-31",null,false,30],["us10y",4,"2024-10-30","2024-10-31",null,false,30],["usdkrw",5,"2024-10-30","2024-10-31",null,false,29],["wti",6,"2024-10-30","2024-10-31",null,false,24],["btc",7,"2024-10-29","2024-10-30",null,false,19],["nasdaq100_futures",8,"2024-10-29","2024-10-30",null,true,24],["sp500",9,"2024-10-30","2024-10-31",null,false,30],["dow",10,"2024-10-30","2024-10-31",null,false,30],["nasdaq",11,"2024-10-30","2024-10-31",null,false,30],["nasdaq100",12,"2024-10-30","2024-10-31",null,false,30],["sox",13,"2024-10-30","2024-10-31",null,false,25],["hy_spread",14,"2024-10-30","2024-10-31",null,false,24],["vix",15,"2024-10-30","2024-10-31",null,false,30],["cnn_fear_greed",16,"2024-10-29","2024-10-30","2024-10-31",true,1],["fear_greed",17,"2024-10-29","2024-10-30",null,false,4],["margin_debt",18,"2024-07-31","2024-08-31",null,false,24],["institutional_buying",19,"2024-10-15","2024-10-22","2024-10-25",true,0],["btc_etf",20,"2024-10-29","2024-10-30",null,false,0],["sp500_forward_pe",30,"2024-10-17","2024-10-24","2024-10-25",true,3],["nasdaq100_forward_pe",22,"2024-07-31","2024-08-31","2024-10-01",true,23],["cpi_headline",23,"2024-08-01","2024-09-01","2024-10-10",false,14],["cpi_core",24,"2024-08-01","2024-09-01","2024-10-10",false,14],["ppi_headline",25,"2024-08-31","2024-09-30","2024-10-11",false,4],["ppi_core",26,"2024-08-31","2024-09-30","2024-10-11",false,4],["pce_headline",27,"2024-07-31","2024-08-31","2024-09-27",false,24],["pce_core",28,"2024-07-31","2024-08-31","2024-09-27",false,24],["dram_price",31,"2024-07-26","2024-08-26","2024-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":7,"inflation":6},"groups":7,"min":3,"complete":23,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-10-31","through":"2024-11-29","pct":0.3638,"actual":5.2284,"hit":true,"error":4.6228,"hold":4.9686},
{"evidence":[["sofr",0,"2024-11-26","2024-11-27",null,false,7],["fed_assets",1,"2024-11-13","2024-11-20","2024-11-21",false,19],["fed_treasuries",1,"2024-11-13","2024-11-20","2024-11-21",false,19],["bank_reserves",1,"2024-11-13","2024-11-20","2024-11-21",false,19],["tga",1,"2024-11-13","2024-11-20","2024-11-21",false,19],["fed_target_range",32,"2024-09-19","2024-11-08",null,false,5],["m2",2,"2024-09-30","2024-10-31","2024-11-26",false,23],["us2y",3,"2024-11-27","2024-11-29",null,false,30],["us10y",4,"2024-11-27","2024-11-29",null,false,30],["usdkrw",5,"2024-11-27","2024-11-29",null,false,30],["wti",6,"2024-11-27","2024-11-29",null,false,23],["btc",7,"2024-11-27","2024-11-28",null,false,18],["nasdaq100_futures",8,"2024-11-26","2024-11-27",null,true,21],["sp500",9,"2024-11-27","2024-11-29",null,false,30],["dow",10,"2024-11-27","2024-11-29",null,false,27],["nasdaq",11,"2024-11-27","2024-11-29",null,false,29],["nasdaq100",12,"2024-11-27","2024-11-29",null,false,30],["sox",13,"2024-11-27","2024-11-29",null,false,27],["hy_spread",14,"2024-11-28","2024-11-29",null,false,24],["vix",15,"2024-11-27","2024-11-29",null,false,30],["cnn_fear_greed",16,"2024-11-26","2024-11-27","2024-11-29",true,4],["fear_greed",17,"2024-11-27","2024-11-28",null,false,7],["margin_debt",18,"2024-08-31","2024-09-30",null,false,24],["institutional_buying",19,"2024-11-12","2024-11-19","2024-11-22",true,0],["btc_etf",20,"2024-11-26","2024-11-27",null,false,0],["sp500_forward_pe",21,"2024-08-31","2024-09-30","2024-11-01",true,19],["nasdaq100_forward_pe",22,"2024-08-31","2024-09-30","2024-11-01",true,21],["cpi_headline",23,"2024-09-01","2024-10-01","2024-11-13",false,15],["cpi_core",24,"2024-09-01","2024-10-01","2024-11-13",false,15],["ppi_headline",25,"2024-09-30","2024-10-31","2024-11-14",false,7],["ppi_core",26,"2024-09-30","2024-10-31","2024-11-14",false,7],["pce_headline",27,"2024-09-30","2024-10-31","2024-11-27",false,21],["pce_core",28,"2024-09-30","2024-10-31","2024-11-27",false,21],["dram_price",31,"2024-08-26","2024-09-25","2024-11-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":9,"inflation":6},"groups":7,"min":3,"complete":19,"thin":0,"all":9},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-11-29","through":"2024-12-30","pct":0.4655,"actual":1.2743,"hit":true,"error":0.7986,"hold":1.2583},
{"evidence":[["sofr",0,"2024-12-26","2024-12-27",null,false,4],["fed_assets",1,"2024-12-18","2024-12-25","2024-12-26",false,20],["fed_treasuries",1,"2024-12-18","2024-12-25","2024-12-26",false,20],["bank_reserves",1,"2024-12-18","2024-12-25","2024-12-26",false,20],["tga",1,"2024-12-18","2024-12-25","2024-12-26",false,20],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,3],["m2",2,"2024-10-31","2024-11-30","2024-12-26",false,24],["us2y",3,"2024-12-27","2024-12-30",null,false,30],["us10y",4,"2024-12-27","2024-12-30",null,false,30],["usdkrw",5,"2024-12-27","2024-12-30",null,false,30],["wti",6,"2024-12-27","2024-12-30",null,false,24],["btc",7,"2024-12-28","2024-12-29",null,false,18],["nasdaq100_futures",8,"2024-12-26","2024-12-27",null,true,24],["sp500",9,"2024-12-27","2024-12-30",null,false,30],["dow",10,"2024-12-27","2024-12-30",null,false,29],["nasdaq",11,"2024-12-27","2024-12-30",null,false,29],["nasdaq100",12,"2024-12-27","2024-12-30",null,false,30],["sox",13,"2024-12-27","2024-12-30",null,false,26],["hy_spread",14,"2024-12-27","2024-12-30",null,false,24],["vix",15,"2024-12-27","2024-12-30",null,false,30],["cnn_fear_greed",16,"2024-12-26","2024-12-27","2024-12-30",true,0],["fear_greed",17,"2024-12-28","2024-12-29",null,false,4],["margin_debt",18,"2024-09-30","2024-10-31",null,false,24],["btc_etf",20,"2024-12-26","2024-12-27",null,false,0],["sp500_forward_pe",21,"2024-09-30","2024-10-31","2024-12-01",true,19],["nasdaq100_forward_pe",22,"2024-09-30","2024-10-31","2024-12-01",true,23],["cpi_headline",23,"2024-10-01","2024-11-01","2024-12-11",false,16],["cpi_core",24,"2024-10-01","2024-11-01","2024-12-11",false,16],["ppi_headline",25,"2024-10-31","2024-11-30","2024-12-12",false,5],["ppi_core",26,"2024-10-31","2024-11-30","2024-12-12",false,5],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,24],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,24],["dram_price",31,"2024-09-25","2024-10-22","2024-12-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":7,"inflation":2},"groups":7,"min":3,"complete":23,"thin":0,"all":7},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-12-30","through":"2025-01-30","pct":-0.1632,"actual":1.4673,"hit":false,"error":1.6069,"hold":1.4461},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,9],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,19],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,20],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,20],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,20],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,3],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,25],["us2y",3,"2025-01-29","2025-01-30",null,false,30],["us10y",4,"2025-01-29","2025-01-30",null,false,30],["usdkrw",5,"2025-01-29","2025-01-30",null,false,30],["wti",6,"2025-01-29","2025-01-30",null,false,25],["btc",7,"2025-01-28","2025-01-29",null,false,17],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,25],["sp500",9,"2025-01-29","2025-01-30",null,false,30],["dow",10,"2025-01-29","2025-01-30",null,false,28],["nasdaq",11,"2025-01-29","2025-01-30",null,false,30],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,30],["sox",13,"2025-01-29","2025-01-30",null,false,27],["hy_spread",14,"2025-01-29","2025-01-30",null,false,26],["vix",15,"2025-01-29","2025-01-30",null,false,30],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,5],["fear_greed",17,"2025-01-28","2025-01-29",null,false,9],["margin_debt",18,"2024-10-31","2024-11-30",null,false,26],["institutional_buying",19,"2025-01-14","2025-01-21","2025-01-24",true,3],["btc_etf",20,"2025-01-28","2025-01-29",null,false,2],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,4],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,23],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,13],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,13],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,9],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,9],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,22],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,22],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,1],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,2]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":4,"valuation":7,"inflation":8},"groups":7,"min":3,"complete":20,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-01-30","through":"2025-02-28","pct":0.2551,"actual":-2.8999,"hit":false,"error":3.2492,"hold":2.9865},
{"evidence":[["sofr",0,"2025-02-26","2025-02-27",null,false,5],["fed_assets",1,"2025-02-19","2025-02-26","2025-02-27",false,18],["fed_treasuries",1,"2025-02-19","2025-02-26","2025-02-27",false,18],["bank_reserves",1,"2025-02-19","2025-02-26","2025-02-27",false,18],["tga",1,"2025-02-19","2025-02-26","2025-02-27",false,18],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,2],["m2",2,"2024-12-31","2025-01-31","2025-02-25",false,23],["us2y",3,"2025-02-27","2025-02-28",null,false,30],["us10y",4,"2025-02-27","2025-02-28",null,false,30],["usdkrw",5,"2025-02-27","2025-02-28",null,false,30],["wti",6,"2025-02-27","2025-02-28",null,false,23],["btc",7,"2025-02-26","2025-02-27",null,false,15],["nasdaq100_futures",8,"2025-02-26","2025-02-27",null,true,22],["sp500",9,"2025-02-27","2025-02-28",null,false,30],["dow",10,"2025-02-27","2025-02-28",null,false,28],["nasdaq",11,"2025-02-27","2025-02-28",null,false,28],["nasdaq100",12,"2025-02-27","2025-02-28",null,false,30],["sox",13,"2025-02-27","2025-02-28",null,false,26],["hy_spread",14,"2025-02-27","2025-02-28",null,false,25],["vix",15,"2025-02-27","2025-02-28",null,false,30],["cnn_fear_greed",16,"2025-02-26","2025-02-27","2025-02-28",true,0],["fear_greed",17,"2025-02-26","2025-02-27",null,false,6],["margin_debt",18,"2024-11-30","2024-12-31",null,false,25],["institutional_buying",19,"2025-02-11","2025-02-18","2025-02-21",true,0],["btc_etf",20,"2025-02-26","2025-02-27",null,false,0],["sp500_forward_pe",21,"2024-11-30","2024-12-31","2025-02-01",true,16],["nasdaq100_forward_pe",22,"2024-11-30","2024-12-31","2025-02-01",true,20],["cpi_headline",23,"2024-12-01","2025-01-01","2025-02-12",false,15],["cpi_core",24,"2024-12-01","2025-01-01","2025-02-12",false,15],["ppi_headline",25,"2024-12-31","2025-01-31","2025-02-13",false,6],["ppi_core",26,"2024-12-31","2025-01-31","2025-02-13",false,6],["pce_headline",27,"2024-11-30","2024-12-31","2025-01-31",false,23],["pce_core",28,"2024-11-30","2024-12-31","2025-01-31",false,23],["dram_price",31,"2024-11-22","2024-12-31","2025-02-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":5,"valuation":10,"inflation":2},"groups":7,"min":3,"complete":20,"thin":0,"all":7},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-02-28","through":"2025-03-28","pct":0.6384,"actual":-7.6756,"hit":false,"error":9.0053,"hold":8.3138},
{"evidence":[["sofr",0,"2025-03-26","2025-03-27",null,false,4],["fed_assets",1,"2025-03-19","2025-03-26","2025-03-27",false,10],["fed_treasuries",1,"2025-03-19","2025-03-26","2025-03-27",false,10],["bank_reserves",1,"2025-03-19","2025-03-26","2025-03-27",false,10],["tga",1,"2025-03-19","2025-03-26","2025-03-27",false,10],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,3],["m2",2,"2025-01-31","2025-02-28","2025-03-25",false,18],["us2y",3,"2025-03-27","2025-03-28",null,false,30],["us10y",4,"2025-03-27","2025-03-28",null,false,30],["usdkrw",5,"2025-03-27","2025-03-28",null,false,29],["wti",6,"2025-03-27","2025-03-28",null,false,18],["btc",7,"2025-03-26","2025-03-27",null,false,9],["nasdaq100_futures",8,"2025-03-26","2025-03-27",null,true,18],["sp500",9,"2025-03-27","2025-03-28",null,false,30],["dow",10,"2025-03-27","2025-03-28",null,false,25],["nasdaq",11,"2025-03-27","2025-03-28",null,false,26],["nasdaq100",12,"2025-03-27","2025-03-28",null,false,30],["sox",13,"2025-03-27","2025-03-28",null,false,23],["hy_spread",14,"2025-03-27","2025-03-28",null,false,20],["vix",15,"2025-03-27","2025-03-28",null,false,30],["cnn_fear_greed",16,"2025-03-26","2025-03-27","2025-03-28",true,3],["fear_greed",17,"2025-03-26","2025-03-27",null,false,4],["margin_debt",18,"2024-12-31","2025-01-31",null,false,20],["institutional_buying",19,"2025-03-11","2025-03-18","2025-03-21",true,2],["btc_etf",20,"2025-03-26","2025-03-27",null,false,1],["sp500_forward_pe",21,"2024-12-31","2025-01-31","2025-03-01",true,9],["nasdaq100_forward_pe",22,"2024-12-31","2025-01-31","2025-03-01",true,14],["cpi_headline",23,"2025-01-01","2025-02-01","2025-03-12",false,15],["cpi_core",24,"2025-01-01","2025-02-01","2025-03-12",false,15],["ppi_headline",25,"2025-01-31","2025-02-28","2025-03-13",false,3],["ppi_core",26,"2025-01-31","2025-02-28","2025-03-13",false,3],["pce_headline",27,"2024-12-31","2025-01-31","2025-02-28",false,18],["pce_core",28,"2024-12-31","2025-01-31","2025-02-28",false,18],["dram_price",31,"2024-12-31","2025-01-27","2025-03-01",true,1],["nand_price",29,"2025-03-17","2025-03-24","2025-03-28",true,3]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":10,"inflation":5},"groups":6,"min":3,"complete":18,"thin":0,"all":7},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-03-28","through":"2025-04-28","pct":1.9724,"actual":0.7566,"hit":true,"error":1.2067,"hold":0.7509},
{"evidence":[["srf",33,"2025-04-24","2025-04-25","2025-04-28",true,0],["sofr",0,"2025-04-24","2025-04-25",null,false,6],["fed_assets",1,"2025-04-16","2025-04-23","2025-04-24",false,14],["fed_treasuries",1,"2025-04-16","2025-04-23","2025-04-24",false,14],["bank_reserves",1,"2025-04-16","2025-04-23","2025-04-24",false,14],["tga",1,"2025-04-16","2025-04-23","2025-04-24",false,14],["m2",2,"2025-02-28","2025-03-31","2025-04-22",false,18],["us2y",3,"2025-04-25","2025-04-28",null,false,30],["us10y",4,"2025-04-25","2025-04-28",null,false,30],["usdkrw",5,"2025-04-25","2025-04-28",null,false,29],["wti",6,"2025-04-25","2025-04-28",null,false,17],["btc",7,"2025-04-26","2025-04-27",null,false,10],["nasdaq100_futures",8,"2025-04-24","2025-04-25",null,true,17],["sp500",9,"2025-04-25","2025-04-28",null,false,30],["dow",10,"2025-04-25","2025-04-28",null,false,26],["nasdaq",11,"2025-04-25","2025-04-28",null,false,29],["nasdaq100",12,"2025-04-25","2025-04-28",null,false,30],["sox",13,"2025-04-25","2025-04-28",null,false,25],["hy_spread",14,"2025-04-25","2025-04-28",null,false,20],["vix",15,"2025-04-25","2025-04-28",null,false,30],["cnn_fear_greed",16,"2025-04-24","2025-04-25","2025-04-28",true,4],["fear_greed",17,"2025-04-26","2025-04-27",null,false,7],["margin_debt",18,"2025-01-31","2025-02-28",null,false,19],["institutional_buying",19,"2025-04-15","2025-04-22","2025-04-25",true,2],["btc_etf",20,"2025-04-24","2025-04-25",null,false,1],["sp500_forward_pe",21,"2025-01-31","2025-02-28","2025-04-01",true,11],["nasdaq100_forward_pe",22,"2025-01-31","2025-02-28","2025-04-01",true,15],["cpi_headline",23,"2025-02-01","2025-03-01","2025-04-10",false,14],["cpi_core",24,"2025-02-01","2025-03-01","2025-04-10",false,14],["ppi_headline",25,"2025-02-28","2025-03-31","2025-04-11",false,7],["ppi_core",26,"2025-02-28","2025-03-31","2025-04-11",false,7],["pce_headline",27,"2025-01-31","2025-02-28","2025-03-28",false,17],["pce_core",28,"2025-01-31","2025-02-28","2025-03-28",false,17],["dram_price",31,"2025-01-27","2025-02-17","2025-04-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":11,"valuation":15,"inflation":13},"groups":7,"min":3,"complete":15,"thin":0,"all":14},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-04-28","through":"2025-05-27","pct":0.9843,"actual":10.2315,"hit":true,"error":8.3889,"hold":9.2818},
{"evidence":[["srf",33,"2025-05-22","2025-05-23","2025-05-27",true,0],["sofr",0,"2025-05-22","2025-05-23",null,false,7],["fed_assets",1,"2025-05-14","2025-05-21","2025-05-22",false,17],["fed_treasuries",1,"2025-05-14","2025-05-21","2025-05-22",false,18],["bank_reserves",1,"2025-05-14","2025-05-21","2025-05-22",false,18],["tga",1,"2025-05-14","2025-05-21","2025-05-22",false,18],["m2",2,"2025-02-28","2025-03-31","2025-04-22",false,22],["us2y",3,"2025-05-23","2025-05-27",null,false,30],["us10y",4,"2025-05-23","2025-05-27",null,false,30],["usdkrw",5,"2025-05-23","2025-05-27",null,false,30],["wti",6,"2025-05-23","2025-05-27",null,false,22],["btc",7,"2025-05-25","2025-05-26",null,false,14],["nasdaq100_futures",8,"2025-05-22","2025-05-23",null,true,21],["sp500",9,"2025-05-23","2025-05-27",null,false,30],["dow",10,"2025-05-23","2025-05-27",null,false,25],["nasdaq",11,"2025-05-23","2025-05-27",null,false,27],["nasdaq100",12,"2025-05-23","2025-05-27",null,false,30],["sox",13,"2025-05-23","2025-05-27",null,false,28],["hy_spread",14,"2025-05-26","2025-05-27",null,false,25],["vix",15,"2025-05-23","2025-05-27",null,false,30],["cnn_fear_greed",16,"2025-05-22","2025-05-23","2025-05-27",true,5],["fear_greed",17,"2025-05-25","2025-05-26",null,false,7],["margin_debt",18,"2025-02-28","2025-03-31",null,false,25],["institutional_buying",19,"2025-05-13","2025-05-20","2025-05-23",true,3],["btc_etf",20,"2025-05-22","2025-05-23",null,false,2],["sp500_forward_pe",30,"2025-05-15","2025-05-22","2025-05-23",true,4],["nasdaq100_forward_pe",22,"2025-02-28","2025-03-31","2025-05-01",true,19],["cpi_headline",23,"2025-03-01","2025-04-01","2025-05-13",false,18],["cpi_core",24,"2025-03-01","2025-04-01","2025-05-13",false,18],["ppi_headline",25,"2025-03-31","2025-04-30","2025-05-15",false,7],["ppi_core",26,"2025-03-31","2025-04-30","2025-05-15",false,7],["pce_headline",27,"2025-02-28","2025-03-31","2025-04-30",false,20],["pce_core",28,"2025-02-28","2025-03-31","2025-04-30",false,20],["dram_price",31,"2025-02-17","2025-03-26","2025-05-01",true,0],["nand_price",29,"2025-05-12","2025-05-19","2025-05-27",true,3]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":5,"valuation":11,"inflation":5},"groups":7,"min":3,"complete":19,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-05-27","through":"2025-06-25","pct":0.6744,"actual":3.8419,"hit":true,"error":3.0503,"hold":3.6998},
{"evidence":[["srf",33,"2025-06-23","2025-06-24","2025-06-25",true,0],["sofr",0,"2025-06-23","2025-06-24",null,false,7],["fed_assets",1,"2025-06-11","2025-06-18","2025-06-20",false,25],["fed_treasuries",1,"2025-06-11","2025-06-18","2025-06-20",false,25],["bank_reserves",1,"2025-06-11","2025-06-18","2025-06-20",false,25],["tga",1,"2025-06-11","2025-06-18","2025-06-20",false,25],["m2",2,"2025-04-30","2025-05-31","2025-06-24",false,28],["us2y",3,"2025-06-24","2025-06-25",null,false,30],["us10y",4,"2025-06-24","2025-06-25",null,false,30],["usdkrw",5,"2025-06-24","2025-06-25",null,false,30],["wti",6,"2025-06-24","2025-06-25",null,false,28],["btc",7,"2025-06-23","2025-06-24",null,false,24],["nasdaq100_futures",8,"2025-06-23","2025-06-24",null,true,28],["sp500",9,"2025-06-24","2025-06-25",null,false,30],["dow",10,"2025-06-24","2025-06-25",null,false,30],["nasdaq",11,"2025-06-24","2025-06-25",null,false,30],["nasdaq100",12,"2025-06-24","2025-06-25",null,false,30],["sox",13,"2025-06-24","2025-06-25",null,false,29],["hy_spread",14,"2025-06-24","2025-06-25",null,false,28],["vix",15,"2025-06-24","2025-06-25",null,false,30],["cnn_fear_greed",16,"2025-06-23","2025-06-24","2025-06-25",true,1],["fear_greed",17,"2025-06-23","2025-06-24",null,false,7],["margin_debt",18,"2025-03-31","2025-04-30",null,false,28],["institutional_buying",19,"2025-06-10","2025-06-17","2025-06-23",true,2],["btc_etf",20,"2025-06-23","2025-06-24",null,false,2],["sp500_forward_pe",21,"2025-03-31","2025-04-30","2025-06-01",true,25],["nasdaq100_forward_pe",22,"2025-03-31","2025-04-30","2025-06-01",true,28],["cpi_headline",23,"2025-04-01","2025-05-01","2025-06-11",false,14],["cpi_core",24,"2025-04-01","2025-05-01","2025-06-11",false,14],["ppi_headline",25,"2025-04-30","2025-05-31","2025-06-12",false,8],["ppi_core",26,"2025-04-30","2025-05-31","2025-06-12",false,8],["pce_headline",27,"2025-03-31","2025-04-30","2025-05-30",false,28],["pce_core",28,"2025-03-31","2025-04-30","2025-05-30",false,28],["dram_price",31,"2025-03-26","2025-04-23","2025-06-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":2,"flows":2,"valuation":2,"inflation":2},"groups":7,"min":3,"complete":28,"thin":0,"all":23},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-06-25","through":"2025-07-24","pct":0.2656,"actual":4.4165,"hit":true,"error":3.9753,"hold":4.2297},
{"evidence":[["srf",33,"2025-07-22","2025-07-23","2025-07-24",true,0],["sofr",0,"2025-07-22","2025-07-23",null,false,8],["fed_assets",1,"2025-07-09","2025-07-16","2025-07-17",false,25],["fed_treasuries",1,"2025-07-09","2025-07-16","2025-07-17",false,25],["bank_reserves",1,"2025-07-09","2025-07-16","2025-07-17",false,25],["tga",1,"2025-07-09","2025-07-16","2025-07-17",false,25],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,27],["us2y",3,"2025-07-23","2025-07-24",null,false,30],["us10y",4,"2025-07-23","2025-07-24",null,false,30],["usdkrw",5,"2025-07-23","2025-07-24",null,false,30],["wti",6,"2025-07-23","2025-07-24",null,false,27],["btc",7,"2025-07-22","2025-07-23",null,false,23],["nasdaq100_futures",8,"2025-07-22","2025-07-23",null,true,27],["sp500",9,"2025-07-23","2025-07-24",null,false,30],["dow",10,"2025-07-23","2025-07-24",null,false,30],["nasdaq",11,"2025-07-23","2025-07-24",null,false,30],["nasdaq100",12,"2025-07-23","2025-07-24",null,false,30],["sox",13,"2025-07-23","2025-07-24",null,false,28],["hy_spread",14,"2025-07-23","2025-07-24",null,false,27],["vix",15,"2025-07-23","2025-07-24",null,false,30],["cnn_fear_greed",16,"2025-07-22","2025-07-23","2025-07-24",true,2],["fear_greed",17,"2025-07-22","2025-07-23",null,false,8],["margin_debt",18,"2025-04-30","2025-05-31",null,false,27],["institutional_buying",19,"2025-07-08","2025-07-15","2025-07-18",true,1],["btc_etf",20,"2025-07-22","2025-07-23",null,false,1],["sp500_forward_pe",30,"2025-07-10","2025-07-17","2025-07-18",true,5],["nasdaq100_forward_pe",22,"2025-04-30","2025-05-31","2025-07-01",true,27],["cpi_headline",23,"2025-05-01","2025-06-01","2025-07-15",false,15],["cpi_core",24,"2025-05-01","2025-06-01","2025-07-15",false,15],["ppi_headline",25,"2025-05-31","2025-06-30","2025-07-16",false,8],["ppi_core",26,"2025-05-31","2025-06-30","2025-07-16",false,8],["pce_headline",27,"2025-04-30","2025-05-31","2025-06-27",false,25],["pce_core",28,"2025-04-30","2025-05-31","2025-06-27",false,25],["dram_price",31,"2025-04-23","2025-05-30","2025-07-01",true,1],["nand_price",29,"2025-07-14","2025-07-21","2025-07-24",true,2]],"joint":{"n":30,"gaps":{"liquidity":3,"flows":3,"valuation":3,"inflation":3},"groups":7,"min":3,"complete":26,"thin":0,"all":11},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-07-24","through":"2025-08-21","pct":0.1523,"actual":-0.3329,"hit":false,"error":0.4867,"hold":0.334},
{"evidence":[["srf",33,"2025-08-19","2025-08-20","2025-08-21",true,1],["sofr",0,"2025-08-19","2025-08-20",null,false,7],["fed_assets",1,"2025-08-06","2025-08-13","2025-08-14",false,20],["fed_treasuries",1,"2025-08-06","2025-08-13","2025-08-14",false,21],["bank_reserves",1,"2025-08-06","2025-08-13","2025-08-14",false,21],["tga",1,"2025-08-06","2025-08-13","2025-08-14",false,21],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,24],["us2y",3,"2025-08-20","2025-08-21",null,false,30],["us10y",4,"2025-08-20","2025-08-21",null,false,30],["usdkrw",5,"2025-08-20","2025-08-21",null,false,29],["wti",6,"2025-08-20","2025-08-21",null,false,24],["btc",7,"2025-08-19","2025-08-20",null,false,19],["nasdaq100_futures",8,"2025-08-19","2025-08-20",null,true,24],["sp500",9,"2025-08-20","2025-08-21",null,false,30],["dow",10,"2025-08-20","2025-08-21",null,false,28],["nasdaq",11,"2025-08-20","2025-08-21",null,false,29],["nasdaq100",12,"2025-08-20","2025-08-21",null,false,30],["sox",13,"2025-08-20","2025-08-21",null,false,27],["hy_spread",14,"2025-08-20","2025-08-21",null,false,25],["vix",15,"2025-08-20","2025-08-21",null,false,30],["cnn_fear_greed",16,"2025-08-19","2025-08-20","2025-08-21",true,5],["fear_greed",17,"2025-08-19","2025-08-20",null,false,7],["margin_debt",18,"2025-05-31","2025-06-30",null,false,25],["institutional_buying",19,"2025-08-05","2025-08-12","2025-08-15",true,4],["btc_etf",20,"2025-08-19","2025-08-20",null,false,3],["sp500_forward_pe",21,"2025-05-31","2025-06-30","2025-08-01",true,19],["nasdaq100_forward_pe",22,"2025-05-31","2025-06-30","2025-08-01",true,23],["cpi_headline",23,"2025-06-01","2025-07-01","2025-08-12",false,14],["cpi_core",24,"2025-06-01","2025-07-01","2025-08-12",false,14],["ppi_headline",25,"2025-06-30","2025-07-31","2025-08-14",false,7],["ppi_core",26,"2025-06-30","2025-07-31","2025-08-14",false,7],["pce_headline",27,"2025-05-31","2025-06-30","2025-07-31",false,23],["pce_core",28,"2025-05-31","2025-06-30","2025-07-31",false,23],["dram_price",31,"2025-05-30","2025-06-25","2025-08-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":5,"valuation":7,"inflation":7},"groups":7,"min":3,"complete":22,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-08-21","through":"2025-09-19","pct":0.42,"actual":6.411,"hit":true,"error":5.6301,"hold":6.0247},
{"evidence":[["srf",33,"2025-09-17","2025-09-18","2025-09-19",true,1],["sofr",0,"2025-09-17","2025-09-18",null,false,8],["fed_assets",1,"2025-09-10","2025-09-17","2025-09-18",false,22],["fed_treasuries",1,"2025-09-10","2025-09-17","2025-09-18",false,23],["bank_reserves",1,"2025-09-10","2025-09-17","2025-09-18",false,23],["tga",1,"2025-09-10","2025-09-17","2025-09-18",false,23],["m2",2,"2025-06-30","2025-07-31","2025-08-26",false,27],["us2y",3,"2025-09-18","2025-09-19",null,false,29],["us10y",4,"2025-09-18","2025-09-19",null,false,30],["usdkrw",5,"2025-09-18","2025-09-19",null,false,29],["wti",6,"2025-09-18","2025-09-19",null,false,27],["btc",7,"2025-09-17","2025-09-18",null,false,21],["nasdaq100_futures",8,"2025-09-17","2025-09-18",null,true,24],["sp500",9,"2025-09-18","2025-09-19",null,false,30],["dow",10,"2025-09-18","2025-09-19",null,false,29],["nasdaq",11,"2025-09-18","2025-09-19",null,false,30],["nasdaq100",12,"2025-09-18","2025-09-19",null,false,30],["sox",13,"2025-09-18","2025-09-19",null,false,29],["hy_spread",14,"2025-09-18","2025-09-19",null,false,27],["vix",15,"2025-09-18","2025-09-19",null,false,30],["cnn_fear_greed",16,"2025-09-17","2025-09-18","2025-09-19",true,4],["fear_greed",17,"2025-09-17","2025-09-18",null,false,9],["margin_debt",18,"2025-06-30","2025-07-31",null,false,27],["institutional_buying",19,"2025-09-02","2025-09-09","2025-09-12",true,3],["btc_etf",20,"2025-09-17","2025-09-18",null,false,2],["sp500_forward_pe",21,"2025-06-30","2025-07-31","2025-09-01",true,23],["nasdaq100_forward_pe",22,"2025-06-30","2025-07-31","2025-09-01",true,26],["cpi_headline",23,"2025-07-01","2025-08-01","2025-09-11",false,18],["cpi_core",24,"2025-07-01","2025-08-01","2025-09-11",false,18],["ppi_headline",25,"2025-07-31","2025-08-31","2025-09-10",false,9],["ppi_core",26,"2025-07-31","2025-08-31","2025-09-10",false,9],["pce_headline",27,"2025-06-30","2025-07-31","2025-08-29",false,26],["pce_core",28,"2025-06-30","2025-07-31","2025-08-29",false,26],["dram_price",31,"2025-06-25","2025-07-25","2025-09-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":3,"flows":3,"valuation":4,"inflation":3},"groups":7,"min":3,"complete":26,"thin":0,"all":9},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-09-19","through":"2025-10-17","pct":-0.0727,"actual":0.7784,"hit":false,"error":0.8446,"hold":0.7724},
{"evidence":[["srf",33,"2025-10-15","2025-10-16","2025-10-17",true,0],["sofr",0,"2025-10-15","2025-10-16",null,false,3],["fed_assets",1,"2025-10-08","2025-10-15","2025-10-16",false,16],["fed_treasuries",1,"2025-10-08","2025-10-15","2025-10-16",false,17],["bank_reserves",1,"2025-10-08","2025-10-15","2025-10-16",false,17],["tga",1,"2025-10-08","2025-10-15","2025-10-16",false,17],["m2",2,"2025-07-31","2025-08-31","2025-09-23",false,21],["us2y",3,"2025-10-16","2025-10-17",null,false,30],["us10y",4,"2025-10-16","2025-10-17",null,false,30],["usdkrw",5,"2025-10-16","2025-10-17",null,false,30],["wti",6,"2025-10-16","2025-10-17",null,false,21],["btc",7,"2025-10-15","2025-10-16",null,false,15],["nasdaq100_futures",8,"2025-10-15","2025-10-16",null,true,21],["sp500",9,"2025-10-16","2025-10-17",null,false,30],["dow",10,"2025-10-16","2025-10-17",null,false,28],["nasdaq",11,"2025-10-16","2025-10-17",null,false,28],["nasdaq100",12,"2025-10-16","2025-10-17",null,false,30],["sox",13,"2025-10-16","2025-10-17",null,false,25],["hy_spread",14,"2025-10-16","2025-10-17",null,false,22],["vix",15,"2025-10-16","2025-10-17",null,false,30],["fear_greed",17,"2025-10-15","2025-10-16",null,false,3],["margin_debt",18,"2025-07-31","2025-08-31",null,false,22],["btc_etf",20,"2025-10-15","2025-10-16",null,false,1],["sp500_forward_pe",21,"2025-07-31","2025-08-31","2025-10-01",true,15],["nasdaq100_forward_pe",22,"2025-07-31","2025-08-31","2025-10-01",true,20],["ppi_headline",25,"2025-07-31","2025-08-31","2025-09-10",false,2],["ppi_core",26,"2025-07-31","2025-08-31","2025-09-10",false,2],["pce_headline",27,"2025-07-31","2025-08-31","2025-09-26",false,21],["pce_core",28,"2025-07-31","2025-08-31","2025-09-26",false,21],["dram_price",31,"2025-07-25","2025-08-28","2025-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":8,"valuation":10,"inflation":9},"groups":7,"min":3,"complete":20,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-10-17","through":"2025-11-14","pct":-0.0378,"actual":0.7667,"hit":false,"error":0.7984,"hold":0.7609},
{"evidence":[["srf",33,"2025-11-12","2025-11-13","2025-11-14",true,1],["sofr",0,"2025-11-12","2025-11-13",null,false,7],["fed_assets",1,"2025-11-05","2025-11-12","2025-11-13",false,21],["fed_treasuries",1,"2025-11-05","2025-11-12","2025-11-13",false,21],["bank_reserves",1,"2025-11-05","2025-11-12","2025-11-13",false,21],["tga",1,"2025-11-05","2025-11-12","2025-11-13",false,21],["fed_target_range",32,"2025-09-18","2025-10-30",null,false,5],["m2",2,"2025-08-31","2025-09-30","2025-10-28",false,24],["us2y",3,"2025-11-13","2025-11-14",null,false,30],["us10y",4,"2025-11-13","2025-11-14",null,false,30],["usdkrw",5,"2025-11-13","2025-11-14",null,false,30],["wti",6,"2025-11-13","2025-11-14",null,false,24],["btc",7,"2025-11-12","2025-11-13",null,false,19],["nasdaq100_futures",8,"2025-11-12","2025-11-13",null,true,23],["sp500",9,"2025-11-13","2025-11-14",null,false,30],["dow",10,"2025-11-13","2025-11-14",null,false,30],["nasdaq",11,"2025-11-13","2025-11-14",null,false,28],["nasdaq100",12,"2025-11-13","2025-11-14",null,false,30],["sox",13,"2025-11-13","2025-11-14",null,false,25],["hy_spread",14,"2025-11-13","2025-11-14",null,false,24],["vix",15,"2025-11-13","2025-11-14",null,false,30],["cnn_fear_greed",16,"2025-11-12","2025-11-13","2025-11-14",true,4],["fear_greed",17,"2025-11-12","2025-11-13",null,false,7],["margin_debt",18,"2025-08-31","2025-09-30",null,false,24],["btc_etf",20,"2025-11-12","2025-11-13",null,false,2],["sp500_forward_pe",21,"2025-08-31","2025-09-30","2025-11-01",true,20],["nasdaq100_forward_pe",22,"2025-08-31","2025-09-30","2025-11-01",true,23],["dram_price",31,"2025-08-28","2025-09-19","2025-11-01",true,1],["nand_price",29,"2025-11-03","2025-11-10","2025-11-14",true,2]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":7},"groups":6,"min":3,"complete":23,"thin":0,"all":18},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","btc_etf","dram_price","nand_price"],"n":30,"from":"2025-11-14","through":"2025-12-15","pct":0.5649,"actual":0.236,"hit":true,"error":0.3281,"hold":0.2355},
{"evidence":[["srf",33,"2025-12-11","2025-12-12","2025-12-15",true,2],["sofr",0,"2025-12-11","2025-12-12",null,false,7],["fed_assets",1,"2025-12-03","2025-12-10","2025-12-11",false,21],["fed_treasuries",1,"2025-12-03","2025-12-10","2025-12-11",false,21],["bank_reserves",1,"2025-12-03","2025-12-10","2025-12-11",false,21],["tga",1,"2025-12-03","2025-12-10","2025-12-11",false,21],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,3],["m2",2,"2025-09-30","2025-10-31","2025-11-25",false,25],["us2y",3,"2025-12-12","2025-12-15",null,false,30],["us10y",4,"2025-12-12","2025-12-15",null,false,30],["usdkrw",5,"2025-12-12","2025-12-15",null,false,30],["wti",6,"2025-12-12","2025-12-15",null,false,25],["btc",7,"2025-12-13","2025-12-14",null,false,19],["nasdaq100_futures",8,"2025-12-11","2025-12-12",null,true,25],["sp500",9,"2025-12-12","2025-12-15",null,false,30],["dow",10,"2025-12-12","2025-12-15",null,false,28],["nasdaq",11,"2025-12-12","2025-12-15",null,false,30],["nasdaq100",12,"2025-12-12","2025-12-15",null,false,30],["sox",13,"2025-12-12","2025-12-15",null,false,28],["hy_spread",14,"2025-12-12","2025-12-15",null,false,25],["vix",15,"2025-12-12","2025-12-15",null,false,30],["cnn_fear_greed",16,"2025-12-11","2025-12-12","2025-12-15",true,4],["fear_greed",17,"2025-12-13","2025-12-14",null,false,7],["margin_debt",18,"2025-09-30","2025-10-31",null,false,25],["btc_etf",20,"2025-12-11","2025-12-12",null,false,3],["sp500_forward_pe",21,"2025-09-30","2025-10-31","2025-12-01",true,21],["nasdaq100_forward_pe",22,"2025-09-30","2025-10-31","2025-12-01",true,24],["dram_price",31,"2025-09-19","2025-10-30","2025-12-01",true,3],["nand_price",29,"2025-12-01","2025-12-08","2025-12-15",true,5]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":5,"valuation":6},"groups":6,"min":3,"complete":24,"thin":0,"all":19},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","btc_etf","dram_price","nand_price"],"n":30,"from":"2025-12-15","through":"2026-01-14","pct":1.0708,"actual":1.5904,"hit":true,"error":0.5115,"hold":1.5655},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,1],["sofr",0,"2026-01-12","2026-01-13",null,false,9],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,24],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,25],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,25],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,25],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,6],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,28],["us2y",3,"2026-01-13","2026-01-14",null,false,30],["us10y",4,"2026-01-13","2026-01-14",null,false,30],["usdkrw",5,"2026-01-13","2026-01-14",null,false,29],["wti",6,"2026-01-13","2026-01-14",null,false,28],["btc",7,"2026-01-12","2026-01-13",null,false,22],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,28],["sp500",9,"2026-01-13","2026-01-14",null,false,30],["dow",10,"2026-01-13","2026-01-14",null,false,29],["nasdaq",11,"2026-01-13","2026-01-14",null,false,30],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,30],["sox",13,"2026-01-13","2026-01-14",null,false,29],["hy_spread",14,"2026-01-13","2026-01-14",null,false,28],["vix",15,"2026-01-13","2026-01-14",null,false,30],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,5],["fear_greed",17,"2026-01-12","2026-01-13",null,false,9],["margin_debt",18,"2025-10-31","2025-11-30",null,false,28],["institutional_buying",19,"2025-12-30","2026-01-06","2026-01-09",true,3],["btc_etf",20,"2026-01-12","2026-01-13",null,false,3],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,23],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,28],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,18],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,18],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":2,"flows":2,"valuation":2,"inflation":12},"groups":7,"min":3,"complete":17,"thin":0,"all":11},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","dram_price"],"n":30,"from":"2026-01-14","through":"2026-02-12","pct":0.5231,"actual":-3.0564,"hit":false,"error":3.6923,"hold":3.1527},
{"evidence":[["srf",33,"2026-02-10","2026-02-11","2026-02-12",true,0],["sofr",0,"2026-02-10","2026-02-11",null,false,3],["fed_assets",1,"2026-01-28","2026-02-04","2026-02-05",false,12],["fed_treasuries",1,"2026-01-28","2026-02-04","2026-02-05",false,12],["bank_reserves",1,"2026-01-28","2026-02-04","2026-02-05",false,12],["tga",1,"2026-01-28","2026-02-04","2026-02-05",false,12],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,4],["m2",2,"2025-11-30","2025-12-31","2026-01-27",false,21],["us2y",3,"2026-02-11","2026-02-12",null,false,30],["us10y",4,"2026-02-11","2026-02-12",null,false,30],["usdkrw",5,"2026-02-11","2026-02-12",null,false,30],["wti",6,"2026-02-11","2026-02-12",null,false,21],["btc",7,"2026-02-10","2026-02-11",null,false,12],["nasdaq100_futures",8,"2026-02-10","2026-02-11",null,true,21],["sp500",9,"2026-02-11","2026-02-12",null,false,30],["dow",10,"2026-02-11","2026-02-12",null,false,26],["nasdaq",11,"2026-02-11","2026-02-12",null,false,28],["nasdaq100",12,"2026-02-11","2026-02-12",null,false,30],["sox",13,"2026-02-11","2026-02-12",null,false,24],["hy_spread",14,"2026-02-11","2026-02-12",null,false,22],["vix",15,"2026-02-11","2026-02-12",null,false,30],["fear_greed",17,"2026-02-10","2026-02-11",null,false,3],["margin_debt",18,"2025-11-30","2025-12-31",null,false,22],["institutional_buying",19,"2026-01-27","2026-02-03","2026-02-06",true,1],["btc_etf",20,"2026-02-10","2026-02-11",null,false,0],["sp500_forward_pe",30,"2026-01-29","2026-02-05","2026-02-06",true,1],["nasdaq100_forward_pe",22,"2025-11-30","2025-12-31","2026-02-01",true,16],["ppi_headline",25,"2025-11-30","2025-12-31","2026-01-30",false,3],["ppi_core",26,"2025-11-30","2025-12-31","2026-01-30",false,3],["dram_price",31,"2025-11-28","2025-12-26","2026-02-01",true,0],["nand_price",29,"2026-02-02","2026-02-09","2026-02-12",true,0]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":8,"valuation":14},"groups":6,"min":3,"complete":16,"thin":0,"all":15},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-02-12","through":"2026-03-13","pct":0.9787,"actual":-1.243,"hit":false,"error":2.2497,"hold":1.2587},
{"evidence":[["srf",33,"2026-03-11","2026-03-12","2026-03-13",true,1],["sofr",0,"2026-03-11","2026-03-12",null,false,5],["fed_assets",1,"2026-03-04","2026-03-11","2026-03-12",false,19],["fed_treasuries",1,"2026-03-04","2026-03-11","2026-03-12",false,20],["bank_reserves",1,"2026-03-04","2026-03-11","2026-03-12",false,20],["tga",1,"2026-03-04","2026-03-11","2026-03-12",false,20],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,2],["m2",2,"2025-12-31","2026-01-31","2026-02-24",false,26],["us2y",3,"2026-03-12","2026-03-13",null,false,29],["us10y",4,"2026-03-12","2026-03-13",null,false,30],["usdkrw",5,"2026-03-12","2026-03-13",null,false,29],["wti",6,"2026-03-12","2026-03-13",null,false,26],["btc",7,"2026-03-11","2026-03-12",null,false,18],["nasdaq100_futures",8,"2026-03-11","2026-03-12",null,true,25],["sp500",9,"2026-03-12","2026-03-13",null,false,30],["dow",10,"2026-03-12","2026-03-13",null,false,28],["nasdaq",11,"2026-03-12","2026-03-13",null,false,29],["nasdaq100",12,"2026-03-12","2026-03-13",null,false,30],["sox",13,"2026-03-12","2026-03-13",null,false,28],["hy_spread",14,"2026-03-12","2026-03-13",null,false,26],["vix",15,"2026-03-12","2026-03-13",null,false,30],["fear_greed",17,"2026-03-11","2026-03-12",null,false,6],["margin_debt",18,"2025-12-31","2026-01-31",null,false,26],["institutional_buying",19,"2026-02-24","2026-03-03","2026-03-06",true,3],["btc_etf",20,"2026-03-11","2026-03-12",null,false,3],["sp500_forward_pe",21,"2025-12-31","2026-01-31","2026-03-01",true,19],["nasdaq100_forward_pe",22,"2025-12-31","2026-01-31","2026-03-01",true,25],["cpi_headline",23,"2026-01-01","2026-02-01","2026-03-11",false,13],["cpi_core",24,"2026-01-01","2026-02-01","2026-03-11",false,13],["ppi_headline",25,"2025-12-31","2026-01-31","2026-02-27",false,6],["ppi_core",26,"2025-12-31","2026-01-31","2026-02-27",false,6],["dram_price",31,"2025-12-26","2026-01-22","2026-03-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":4,"flows":4,"valuation":5},"groups":6,"min":3,"complete":25,"thin":0,"all":16},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe"],"reference":["srf","sofr","fed_target_range","fear_greed","institutional_buying","btc_etf","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2026-03-13","through":"2026-04-13","pct":0.7015,"actual":4.1139,"hit":true,"error":3.2776,"hold":3.9513},
{"evidence":[["srf",33,"2026-04-09","2026-04-10","2026-04-13",true,0],["sofr",0,"2026-04-09","2026-04-10",null,false,6],["fed_assets",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["fed_treasuries",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["bank_reserves",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["tga",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["m2",2,"2026-01-31","2026-02-28","2026-03-24",false,21],["us2y",3,"2026-04-10","2026-04-13",null,false,27],["us10y",4,"2026-04-10","2026-04-13",null,false,28],["usdkrw",5,"2026-04-10","2026-04-13",null,false,27],["wti",6,"2026-04-10","2026-04-13",null,false,21],["btc",7,"2026-04-11","2026-04-12",null,false,15],["nasdaq100_futures",8,"2026-04-09","2026-04-10",null,true,21],["sp500",9,"2026-04-10","2026-04-13",null,false,30],["dow",10,"2026-04-10","2026-04-13",null,false,28],["nasdaq",11,"2026-04-10","2026-04-13",null,false,29],["nasdaq100",12,"2026-04-10","2026-04-13",null,false,30],["sox",13,"2026-04-10","2026-04-13",null,false,25],["hy_spread",14,"2026-04-10","2026-04-13",null,false,22],["vix",15,"2026-04-10","2026-04-13",null,false,30],["cnn_fear_greed",16,"2026-04-09","2026-04-10","2026-04-13",true,3],["fear_greed",17,"2026-04-11","2026-04-12",null,false,6],["margin_debt",18,"2026-01-31","2026-02-28",null,false,22],["institutional_buying",19,"2026-03-31","2026-04-07","2026-04-10",true,3],["btc_etf",20,"2026-04-09","2026-04-10",null,false,1],["sp500_forward_pe",21,"2026-01-31","2026-02-28","2026-04-01",true,17],["nasdaq100_forward_pe",22,"2026-01-31","2026-02-28","2026-04-01",true,19],["cpi_headline",23,"2026-02-01","2026-03-01","2026-04-10",false,19],["cpi_core",24,"2026-02-01","2026-03-01","2026-04-10",false,19],["ppi_headline",25,"2026-01-31","2026-02-28","2026-03-18",false,6],["ppi_core",26,"2026-01-31","2026-02-28","2026-03-18",false,6],["pce_headline",27,"2026-01-31","2026-02-28","2026-04-09",false,21],["pce_core",28,"2026-01-31","2026-02-28","2026-04-09",false,21],["dram_price",31,"2026-01-22","2026-02-27","2026-04-01",true,1],["nand_price",29,"2026-03-30","2026-04-06","2026-04-13",true,3]],"joint":{"n":30,"gaps":{"liquidity":9,"rates":2,"flows":8,"valuation":11,"inflation":5},"groups":7,"min":2,"complete":19,"thin":0,"all":12},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-04-13","through":"2026-05-11","pct":0.4414,"actual":15.5097,"hit":true,"error":13.045,"hold":13.4272},
{"evidence":[["srf",33,"2026-05-07","2026-05-08","2026-05-11",true,0],["sofr",0,"2026-05-07","2026-05-08",null,false,5],["fed_assets",1,"2026-04-29","2026-05-06","2026-05-07",false,14],["fed_treasuries",1,"2026-04-29","2026-05-06","2026-05-07",false,14],["bank_reserves",1,"2026-04-29","2026-05-06","2026-05-07",false,14],["tga",1,"2026-04-29","2026-05-06","2026-05-07",false,14],["m2",2,"2026-02-28","2026-03-31","2026-04-28",false,21],["us2y",3,"2026-05-08","2026-05-11",null,false,30],["us10y",4,"2026-05-08","2026-05-11",null,false,30],["usdkrw",5,"2026-05-08","2026-05-11",null,false,30],["wti",6,"2026-05-08","2026-05-11",null,false,21],["btc",7,"2026-05-09","2026-05-10",null,false,12],["nasdaq100_futures",8,"2026-05-07","2026-05-08",null,true,19],["sp500",9,"2026-05-08","2026-05-11",null,false,30],["dow",10,"2026-05-08","2026-05-11",null,false,26],["nasdaq",11,"2026-05-08","2026-05-11",null,false,27],["nasdaq100",12,"2026-05-08","2026-05-11",null,false,30],["sox",13,"2026-05-08","2026-05-11",null,false,28],["hy_spread",14,"2026-05-08","2026-05-11",null,false,25],["vix",15,"2026-05-08","2026-05-11",null,false,30],["cnn_fear_greed",16,"2026-05-07","2026-05-08","2026-05-11",true,4],["fear_greed",17,"2026-05-09","2026-05-10",null,false,5],["margin_debt",18,"2026-02-28","2026-03-31",null,false,25],["institutional_buying",19,"2026-04-28","2026-05-05","2026-05-08",true,0],["btc_etf",20,"2026-05-07","2026-05-08",null,false,0],["sp500_forward_pe",30,"2026-04-30","2026-05-07","2026-05-08",true,2],["nasdaq100_forward_pe",22,"2026-02-28","2026-03-31","2026-05-01",true,16],["ppi_headline",25,"2026-02-28","2026-03-31","2026-04-14",false,6],["ppi_core",26,"2026-02-28","2026-03-31","2026-04-14",false,6],["pce_headline",27,"2026-02-28","2026-03-31","2026-04-30",false,20],["pce_core",28,"2026-02-28","2026-03-31","2026-04-30",false,20],["dram_price",31,"2026-02-27","2026-03-30","2026-05-01",true,0],["nand_price",29,"2026-04-27","2026-05-04","2026-05-11",true,3]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":5,"valuation":14,"inflation":10},"groups":7,"min":3,"complete":16,"thin":0,"all":15},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-05-11","through":"2026-06-09","pct":-0.0032,"actual":-0.8054,"hit":true,"error":0.8088,"hold":0.812},
{"evidence":[["srf",33,"2026-06-05","2026-06-08","2026-06-09",true,0],["sofr",0,"2026-06-05","2026-06-08",null,false,7],["fed_assets",1,"2026-05-27","2026-06-03","2026-06-04",false,18],["fed_treasuries",1,"2026-05-27","2026-06-03","2026-06-04",false,18],["bank_reserves",1,"2026-05-27","2026-06-03","2026-06-04",false,18],["tga",1,"2026-05-27","2026-06-03","2026-06-04",false,18],["m2",2,"2026-03-31","2026-04-30","2026-05-26",false,20],["us2y",3,"2026-06-08","2026-06-09",null,false,30],["us10y",4,"2026-06-08","2026-06-09",null,false,30],["usdkrw",5,"2026-06-08","2026-06-09",null,false,30],["wti",6,"2026-06-08","2026-06-09",null,false,20],["btc",7,"2026-06-07","2026-06-08",null,false,17],["nasdaq100_futures",8,"2026-06-05","2026-06-08",null,true,20],["sp500",9,"2026-06-08","2026-06-09",null,false,30],["dow",10,"2026-06-08","2026-06-09",null,false,27],["nasdaq",11,"2026-06-08","2026-06-09",null,false,30],["nasdaq100",12,"2026-06-08","2026-06-09",null,false,30],["sox",13,"2026-06-08","2026-06-09",null,false,26],["hy_spread",14,"2026-06-08","2026-06-09",null,false,22],["vix",15,"2026-06-08","2026-06-09",null,false,30],["fear_greed",17,"2026-06-07","2026-06-08",null,false,8],["margin_debt",18,"2026-03-31","2026-04-30",null,false,22],["institutional_buying",19,"2026-05-26","2026-06-02","2026-06-05",true,3],["btc_etf",20,"2026-06-05","2026-06-08",null,false,3],["sp500_forward_pe",30,"2026-05-28","2026-06-04","2026-06-05",true,4],["nasdaq100_forward_pe",22,"2026-03-31","2026-04-30","2026-06-01",true,19],["ppi_headline",25,"2026-03-31","2026-04-30","2026-05-13",false,8],["ppi_core",26,"2026-03-31","2026-04-30","2026-05-13",false,8],["pce_headline",27,"2026-03-31","2026-04-30","2026-05-28",false,20],["pce_core",28,"2026-03-31","2026-04-30","2026-05-28",false,20],["dram_price",31,"2026-03-30","2026-04-30","2026-06-01",true,3],["nand_price",29,"2026-05-25","2026-06-01","2026-06-09",true,2]],"joint":{"n":30,"gaps":{"liquidity":10,"flows":8,"valuation":11,"inflation":10},"groups":7,"min":3,"complete":19,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-06-09","through":"2026-07-09","pct":1.3497,"actual":2.2094,"hit":true,"error":0.8412,"hold":2.1617},
{"evidence":[["srf",33,"2026-07-07","2026-07-08","2026-07-09",true,1],["sofr",0,"2026-07-07","2026-07-08",null,false,10],["fed_assets",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["fed_treasuries",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["bank_reserves",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["tga",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["m2",2,"2026-04-30","2026-05-31","2026-06-23",false,22],["us2y",3,"2026-07-08","2026-07-09",null,false,29],["us10y",4,"2026-07-08","2026-07-09",null,false,30],["usdkrw",5,"2026-07-08","2026-07-09",null,false,29],["wti",6,"2026-07-08","2026-07-09",null,false,22],["btc",7,"2026-07-07","2026-07-08",null,false,17],["nasdaq100_futures",8,"2026-07-07","2026-07-08",null,true,22],["sp500",9,"2026-07-08","2026-07-09",null,false,30],["dow",10,"2026-07-08","2026-07-09",null,false,28],["nasdaq",11,"2026-07-08","2026-07-09",null,false,29],["nasdaq100",12,"2026-07-08","2026-07-09",null,false,30],["sox",13,"2026-07-08","2026-07-09",null,false,26],["hy_spread",14,"2026-07-08","2026-07-09",null,false,23],["vix",15,"2026-07-08","2026-07-09",null,false,30],["fear_greed",17,"2026-07-07","2026-07-08",null,false,10],["margin_debt",18,"2026-04-30","2026-05-31",null,false,23],["institutional_buying",19,"2026-06-23","2026-06-30","2026-07-06",true,3],["btc_etf",20,"2026-07-07","2026-07-08",null,false,3],["ppi_headline",25,"2026-04-30","2026-05-31","2026-06-11",false,9],["ppi_core",26,"2026-04-30","2026-05-31","2026-06-11",false,9],["pce_headline",27,"2026-04-30","2026-05-31","2026-06-25",false,20],["pce_core",28,"2026-04-30","2026-05-31","2026-06-25",false,20],["dram_price",31,"2026-04-30","2026-05-29","2026-07-01",true,3],["nand_price",29,"2026-06-29","2026-07-06","2026-07-09",true,6]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":7,"inflation":10},"groups":6,"min":3,"complete":20,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-07-09","through":"2026-08-06","pct":0.8136,"actual":-1.1901,"hit":false,"error":2.0278,"hold":1.2044},
{"evidence":[["srf",33,"2026-08-04","2026-08-05","2026-08-06",true,2],["sofr",0,"2026-08-04","2026-08-05",null,false,7],["fed_assets",1,"2026-07-22","2026-07-29","2026-07-30",false,15],["fed_treasuries",1,"2026-07-22","2026-07-29","2026-07-30",false,15],["bank_reserves",1,"2026-07-22","2026-07-29","2026-07-30",false,15],["tga",1,"2026-07-22","2026-07-29","2026-07-30",false,15],["m2",2,"2026-05-31","2026-06-30","2026-07-28",false,19],["us2y",3,"2026-08-05","2026-08-06",null,false,30],["us10y",4,"2026-08-05","2026-08-06",null,false,30],["usdkrw",5,"2026-08-05","2026-08-06",null,false,30],["wti",6,"2026-08-05","2026-08-06",null,false,19],["btc",7,"2026-08-04","2026-08-05",null,false,13],["nasdaq100_futures",8,"2026-08-04","2026-08-05",null,true,19],["sp500",9,"2026-08-05","2026-08-06",null,false,30],["dow",10,"2026-08-05","2026-08-06",null,false,25],["nasdaq",11,"2026-08-05","2026-08-06",null,false,27],["nasdaq100",12,"2026-08-05","2026-08-06",null,false,30],["sox",13,"2026-08-05","2026-08-06",null,false,25],["hy_spread",14,"2026-08-05","2026-08-06",null,false,21],["vix",15,"2026-08-05","2026-08-06",null,false,30],["fear_greed",17,"2026-08-04","2026-08-05",null,false,7],["margin_debt",18,"2026-05-31","2026-06-30",null,false,21],["institutional_buying",19,"2026-07-21","2026-07-28","2026-07-31",true,3],["btc_etf",20,"2026-08-04","2026-08-05",null,false,3],["ppi_headline",25,"2026-05-31","2026-06-30","2026-07-15",false,7],["ppi_core",26,"2026-05-31","2026-06-30","2026-07-15",false,7],["pce_headline",27,"2026-05-31","2026-06-30","2026-07-30",false,15],["pce_core",28,"2026-05-31","2026-06-30","2026-07-30",false,15],["dram_price",31,"2026-05-29","2026-06-30","2026-08-01",true,3],["nand_price",29,"2026-07-27","2026-08-03","2026-08-06",true,3]],"joint":{"n":30,"gaps":{"liquidity":11,"flows":9,"inflation":15},"groups":6,"min":3,"complete":15,"thin":0,"all":12},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","btc","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-08-06","through":"2026-09-03","pct":2.253,"actual":0.3711,"hit":true,"error":1.875,"hold":0.3697},
{"evidence":[["srf",33,"2026-09-01","2026-09-02","2026-09-03",true,2],["sofr",0,"2026-09-01","2026-09-02",null,false,4],["fed_assets",1,"2026-08-19","2026-08-26","2026-08-27",false,19],["fed_treasuries",1,"2026-08-19","2026-08-26","2026-08-27",false,19],["bank_reserves",1,"2026-08-19","2026-08-26","2026-08-27",false,19],["tga",1,"2026-08-19","2026-08-26","2026-08-27",false,19],["us2y",3,"2026-09-02","2026-09-03",null,false,30],["us10y",4,"2026-09-02","2026-09-03",null,false,30],["usdkrw",5,"2026-09-02","2026-09-03",null,false,30],["wti",6,"2026-09-02","2026-09-03",null,false,25],["btc",7,"2026-09-01","2026-09-02",null,false,19],["nasdaq100_futures",8,"2026-09-01","2026-09-02",null,true,24],["sp500",9,"2026-09-02","2026-09-03",null,false,30],["dow",10,"2026-09-02","2026-09-03",null,false,28],["nasdaq",11,"2026-09-02","2026-09-03",null,false,27],["nasdaq100",12,"2026-09-02","2026-09-03",null,false,30],["sox",13,"2026-09-02","2026-09-03",null,false,27],["hy_spread",14,"2026-09-02","2026-09-03",null,false,25],["vix",15,"2026-09-02","2026-09-03",null,false,30],["fear_greed",17,"2026-09-01","2026-09-02",null,false,4],["margin_debt",18,"2026-06-30","2026-07-31",null,false,25],["institutional_buying",19,"2026-08-18","2026-08-25","2026-08-28",true,2],["btc_etf",20,"2026-09-01","2026-09-02",null,false,3],["ppi_headline",25,"2026-06-30","2026-07-31","2026-08-13",false,3],["ppi_core",26,"2026-06-30","2026-07-31","2026-08-13",false,3],["pce_headline",27,"2026-06-30","2026-07-31","2026-08-26",false,23],["pce_core",28,"2026-06-30","2026-07-31","2026-08-26",false,23],["dram_price",34,"2026-09-01","2026-09-02","2026-09-03",true,0],["nand_price",29,"2026-08-24","2026-08-31","2026-09-03",true,1]],"joint":{"n":30,"gaps":{"liquidity":11,"flows":5,"inflation":7},"groups":6,"min":3,"complete":18,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-09-03","through":"2026-10-02","pct":1.4718,"actual":4.4963,"hit":true,"error":2.8944,"hold":4.3028},
{"evidence":[["srf",33,"2026-09-30","2026-10-01","2026-10-02",true,1],["sofr",0,"2026-09-30","2026-10-01",null,false,9],["fed_assets",1,"2026-09-23","2026-09-30","2026-10-01",false,19],["fed_treasuries",1,"2026-09-23","2026-09-30","2026-10-01",false,20],["bank_reserves",1,"2026-09-23","2026-09-30","2026-10-01",false,20],["tga",1,"2026-09-23","2026-09-30","2026-10-01",false,20],["us2y",3,"2026-10-01","2026-10-02",null,false,30],["us10y",4,"2026-10-01","2026-10-02",null,false,30],["usdkrw",5,"2026-10-01","2026-10-02",null,false,30],["wti",6,"2026-10-01","2026-10-02",null,false,23],["btc",7,"2026-09-30","2026-10-01",null,false,20],["nasdaq100_futures",8,"2026-09-30","2026-10-01",null,true,23],["sp500",9,"2026-10-01","2026-10-02",null,false,30],["dow",10,"2026-10-01","2026-10-02",null,false,28],["nasdaq",11,"2026-10-01","2026-10-02",null,false,29],["nasdaq100",12,"2026-10-01","2026-10-02",null,false,30],["sox",13,"2026-10-01","2026-10-02",null,false,27],["hy_spread",14,"2026-10-01","2026-10-02",null,false,23],["vix",15,"2026-10-01","2026-10-02",null,false,30],["fear_greed",17,"2026-09-30","2026-10-01",null,false,9],["margin_debt",18,"2026-07-31","2026-08-31",null,false,23],["institutional_buying",19,"2026-09-15","2026-09-22","2026-09-25",true,2],["btc_etf",20,"2026-09-30","2026-10-01",null,false,1],["cpi_headline",23,"2026-07-01","2026-08-01","2026-09-11",false,18],["cpi_core",24,"2026-07-01","2026-08-01","2026-09-11",false,18],["ppi_headline",25,"2026-07-31","2026-08-31","2026-09-10",false,10],["ppi_core",26,"2026-07-31","2026-08-31","2026-09-10",false,10],["pce_headline",27,"2026-07-31","2026-08-31","2026-09-30",false,21],["pce_core",28,"2026-07-31","2026-08-31","2026-09-30",false,21],["dram_price",34,"2026-09-30","2026-10-01","2026-10-02",true,0],["nand_price",29,"2026-09-21","2026-09-28","2026-10-02",true,3]],"joint":{"n":30,"gaps":{"liquidity":10,"flows":7,"inflation":2},"groups":6,"min":3,"complete":20,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-10-02","through":"2026-10-30","pct":0.6128,"actual":-7.8651,"hit":false,"error":9.2016,"hold":8.5365},
{"evidence":[["srf",33,"2026-10-28","2026-10-29","2026-10-30",true,1],["sofr",0,"2026-10-28","2026-10-29",null,false,7],["fed_assets",1,"2026-10-21","2026-10-28","2026-10-29",false,16],["fed_treasuries",1,"2026-10-21","2026-10-28","2026-10-29",false,16],["bank_reserves",1,"2026-10-21","2026-10-28","2026-10-29",false,16],["tga",1,"2026-10-21","2026-10-28","2026-10-29",false,16],["us2y",3,"2026-10-29","2026-10-30",null,false,28],["us10y",4,"2026-10-29","2026-10-30",null,false,29],["usdkrw",5,"2026-10-29","2026-10-30",null,false,27],["wti",6,"2026-10-29","2026-10-30",null,false,21],["btc",7,"2026-10-28","2026-10-29",null,false,12],["nasdaq100_futures",8,"2026-10-28","2026-10-29",null,true,21],["sp500",9,"2026-10-29","2026-10-30",null,false,30],["dow",10,"2026-10-29","2026-10-30",null,false,28],["nasdaq",11,"2026-10-29","2026-10-30",null,false,28],["nasdaq100",12,"2026-10-29","2026-10-30",null,false,30],["sox",13,"2026-10-29","2026-10-30",null,false,25],["hy_spread",14,"2026-10-29","2026-10-30",null,false,23],["vix",15,"2026-10-29","2026-10-30",null,false,30],["fear_greed",17,"2026-10-28","2026-10-29",null,false,8],["margin_debt",18,"2026-07-31","2026-08-31",null,false,23],["institutional_buying",19,"2026-10-13","2026-10-20","2026-10-23",true,3],["btc_etf",20,"2026-10-28","2026-10-29",null,false,2],["cpi_headline",23,"2026-08-01","2026-09-01","2026-10-14",false,14],["cpi_core",24,"2026-08-01","2026-09-01","2026-10-14",false,14],["ppi_headline",25,"2026-08-31","2026-09-30","2026-10-15",false,7],["ppi_core",26,"2026-08-31","2026-09-30","2026-10-15",false,7],["pce_headline",27,"2026-08-31","2026-09-30","2026-10-29",false,19],["pce_core",28,"2026-08-31","2026-09-30","2026-10-29",false,19],["dram_price",34,"2026-10-28","2026-10-29","2026-10-30",true,0],["nand_price",29,"2026-10-19","2026-10-26","2026-10-30",true,7]],"joint":{"n":30,"gaps":{"liquidity":14,"rates":1,"flows":7,"inflation":11},"groups":6,"min":2,"complete":14,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","btc","fear_greed","institutional_buying","btc_etf","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-10-30","through":"2026-11-30","pct":2.2825,"actual":-4.6483,"hit":false,"error":7.2687,"hold":4.8749},
{"evidence":[["srf",33,"2026-11-25","2026-11-27","2026-11-30",true,1],["sofr",0,"2026-11-25","2026-11-27",null,false,9],["fed_assets",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["fed_treasuries",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["bank_reserves",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["tga",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["us2y",3,"2026-11-27","2026-11-30",null,false,29],["us10y",4,"2026-11-27","2026-11-30",null,false,30],["usdkrw",5,"2026-11-27","2026-11-30",null,false,29],["wti",6,"2026-11-27","2026-11-30",null,false,22],["btc",7,"2026-11-28","2026-11-29",null,false,16],["nasdaq100_futures",8,"2026-11-25","2026-11-27",null,true,22],["sp500",9,"2026-11-27","2026-11-30",null,false,30],["dow",10,"2026-11-27","2026-11-30",null,false,29],["nasdaq",11,"2026-11-27","2026-11-30",null,false,28],["nasdaq100",12,"2026-11-27","2026-11-30",null,false,30],["sox",13,"2026-11-27","2026-11-30",null,false,25],["hy_spread",14,"2026-11-27","2026-11-30",null,false,22],["vix",15,"2026-11-27","2026-11-30",null,false,30],["fear_greed",17,"2026-11-28","2026-11-29",null,false,10],["margin_debt",18,"2026-08-31","2026-09-30",null,false,22],["btc_etf",20,"2026-11-25","2026-11-27",null,false,3],["ppi_headline",25,"2026-09-30","2026-10-31","2026-11-13",false,10],["ppi_core",26,"2026-09-30","2026-10-31","2026-11-13",false,10],["pce_headline",27,"2026-09-30","2026-10-31","2026-11-25",false,21],["pce_core",28,"2026-09-30","2026-10-31","2026-11-25",false,21],["dram_price",31,"2026-08-31","2026-09-30","2026-11-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":8,"inflation":9},"groups":6,"min":3,"complete":17,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2026-11-30","through":"2026-12-29","pct":1.9819,"actual":2.5506,"hit":true,"error":0.5546,"hold":2.4872}],
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,6],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,19],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,20],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,20],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,20],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,24],["us2y",3,"2024-02-13","2024-02-14",null,false,30],["us10y",4,"2024-02-13","2024-02-14",null,false,30],["usdkrw",5,"2024-02-13","2024-02-14",null,false,30],["wti",6,"2024-02-13","2024-02-14",null,false,24],["btc",7,"2024-02-12","2024-02-13",null,false,18],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,24],["sp500",9,"2024-02-13","2024-02-14",null,false,30],["dow",10,"2024-02-13","2024-02-14",null,false,29],["nasdaq",11,"2024-02-13","2024-02-14",null,false,29],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,30],["sox",13,"2024-02-13","2024-02-14",null,false,26],["hy_spread",14,"2024-02-13","2024-02-14",null,false,25],["vix",15,"2024-02-13","2024-02-14",null,false,30],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,2],["fear_greed",17,"2024-02-12","2024-02-13",null,false,7],["margin_debt",18,"2023-11-30","2023-12-31",null,false,25],["institutional_buying",19,"2024-01-30","2024-02-06","2024-02-09",true,0],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,19],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,23],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,17],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,17],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,7],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,7]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":5,"valuation":7,"inflation":13},"groups":7,"min":3,"complete":13,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core"],"n":30,"from":"2024-02-14","through":"2024-05-10","pct":0.2803,"actual":1.9854,"hit":true,"error":1.6719,"hold":1.9467},
{"evidence":[["sofr",0,"2024-05-08","2024-05-09",null,false,4],["fed_assets",1,"2024-05-01","2024-05-08","2024-05-09",false,18],["fed_treasuries",1,"2024-05-01","2024-05-08","2024-05-09",false,19],["bank_reserves",1,"2024-05-01","2024-05-08","2024-05-09",false,19],["tga",1,"2024-05-01","2024-05-08","2024-05-09",false,19],["m2",2,"2024-02-29","2024-03-31","2024-04-23",false,25],["us2y",3,"2024-05-09","2024-05-10",null,false,30],["us10y",4,"2024-05-09","2024-05-10",null,false,30],["usdkrw",5,"2024-05-09","2024-05-10",null,false,30],["wti",6,"2024-05-09","2024-05-10",null,false,25],["btc",7,"2024-05-08","2024-05-09",null,false,17],["nasdaq100_futures",8,"2024-05-08","2024-05-09",null,true,25],["sp500",9,"2024-05-09","2024-05-10",null,false,30],["dow",10,"2024-05-09","2024-05-10",null,false,30],["nasdaq",11,"2024-05-09","2024-05-10",null,false,28],["nasdaq100",12,"2024-05-09","2024-05-10",null,false,30],["sox",13,"2024-05-09","2024-05-10",null,false,25],["hy_spread",14,"2024-05-09","2024-05-10",null,false,25],["vix",15,"2024-05-09","2024-05-10",null,false,30],["fear_greed",17,"2024-05-08","2024-05-09",null,false,4],["margin_debt",18,"2024-02-29","2024-03-31",null,false,25],["institutional_buying",19,"2024-04-23","2024-04-30","2024-05-03",true,0],["btc_etf",20,"2024-05-08","2024-05-09",null,false,0],["sp500_forward_pe",21,"2024-02-29","2024-03-31","2024-05-01",true,18],["nasdaq100_forward_pe",22,"2024-02-29","2024-03-31","2024-05-01",true,22],["ppi_headline",25,"2024-02-29","2024-03-31","2024-04-11",false,5],["ppi_core",26,"2024-02-29","2024-03-31","2024-04-11",false,5],["pce_headline",27,"2024-02-29","2024-03-31","2024-04-26",false,24],["pce_core",28,"2024-02-29","2024-03-31","2024-04-26",false,24],["nand_price",29,"2024-04-29","2024-05-06","2024-05-10",true,1]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":5,"valuation":8,"inflation":6},"groups":7,"min":3,"complete":21,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","nand_price"],"n":30,"from":"2024-05-10","through":"2024-08-07","pct":0.7557,"actual":-1.6178,"hit":false,"error":2.4125,"hold":1.6444},
{"evidence":[["sofr",0,"2024-08-05","2024-08-06",null,false,6],["fed_assets",1,"2024-07-24","2024-07-31","2024-08-01",false,12],["fed_treasuries",1,"2024-07-24","2024-07-31","2024-08-01",false,12],["bank_reserves",1,"2024-07-24","2024-07-31","2024-08-01",false,12],["tga",1,"2024-07-24","2024-07-31","2024-08-01",false,12],["m2",2,"2024-05-31","2024-06-30","2024-07-23",false,19],["us2y",3,"2024-08-06","2024-08-07",null,false,30],["us10y",4,"2024-08-06","2024-08-07",null,false,30],["usdkrw",5,"2024-08-06","2024-08-07",null,false,30],["wti",6,"2024-08-06","2024-08-07",null,false,19],["btc",7,"2024-08-05","2024-08-06",null,false,9],["nasdaq100_futures",8,"2024-08-05","2024-08-06",null,true,19],["sp500",9,"2024-08-06","2024-08-07",null,false,30],["dow",10,"2024-08-06","2024-08-07",null,false,26],["nasdaq",11,"2024-08-06","2024-08-07",null,false,27],["nasdaq100",12,"2024-08-06","2024-08-07",null,false,30],["sox",13,"2024-08-06","2024-08-07",null,false,24],["hy_spread",14,"2024-08-06","2024-08-07",null,false,22],["vix",15,"2024-08-06","2024-08-07",null,false,30],["cnn_fear_greed",16,"2024-08-05","2024-08-06","2024-08-07",true,3],["fear_greed",17,"2024-08-05","2024-08-06",null,false,6],["margin_debt",18,"2024-05-31","2024-06-30",null,false,22],["institutional_buying",19,"2024-07-23","2024-07-30","2024-08-02",true,0],["btc_etf",20,"2024-08-05","2024-08-06",null,false,0],["sp500_forward_pe",21,"2024-05-31","2024-06-30","2024-08-01",true,10],["nasdaq100_forward_pe",22,"2024-05-31","2024-06-30","2024-08-01",true,13],["ppi_headline",25,"2024-05-31","2024-06-30","2024-07-12",false,6],["ppi_core",26,"2024-05-31","2024-06-30","2024-07-12",false,6],["pce_headline",27,"2024-05-31","2024-06-30","2024-07-26",false,19],["pce_core",28,"2024-05-31","2024-06-30","2024-07-26",false,19],["dram_price",31,"2024-05-30","2024-06-26","2024-08-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":11,"flows":8,"inflation":11},"groups":6,"min":3,"complete":19,"thin":0,"all":16},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-08-07","through":"2024-10-31","pct":2.103,"actual":11.3226,"hit":true,"error":8.2818,"hold":10.171},
{"evidence":[["sofr",0,"2024-10-29","2024-10-30",null,false,5],["fed_assets",1,"2024-10-16","2024-10-23","2024-10-24",false,20],["fed_treasuries",1,"2024-10-16","2024-10-23","2024-10-24",false,21],["bank_reserves",1,"2024-10-16","2024-10-23","2024-10-24",false,21],["tga",1,"2024-10-16","2024-10-23","2024-10-24",false,21],["m2",2,"2024-08-31","2024-09-30","2024-10-22",false,24],["us2y",3,"2024-10-30","2024-10-31",null,false,30],["us10y",4,"2024-10-30","2024-10-31",null,false,30],["usdkrw",5,"2024-10-30","2024-10-31",null,false,29],["wti",6,"2024-10-30","2024-10-31",null,false,24],["btc",7,"2024-10-29","2024-10-30",null,false,19],["nasdaq100_futures",8,"2024-10-29","2024-10-30",null,true,24],["sp500",9,"2024-10-30","2024-10-31",null,false,30],["dow",10,"2024-10-30","2024-10-31",null,false,29],["nasdaq",11,"2024-10-30","2024-10-31",null,false,30],["nasdaq100",12,"2024-10-30","2024-10-31",null,false,30],["sox",13,"2024-10-30","2024-10-31",null,false,26],["hy_spread",14,"2024-10-30","2024-10-31",null,false,24],["vix",15,"2024-10-30","2024-10-31",null,false,30],["cnn_fear_greed",16,"2024-10-29","2024-10-30","2024-10-31",true,2],["fear_greed",17,"2024-10-29","2024-10-30",null,false,5],["margin_debt",18,"2024-07-31","2024-08-31",null,false,24],["institutional_buying",19,"2024-10-15","2024-10-22","2024-10-25",true,1],["btc_etf",20,"2024-10-29","2024-10-30",null,false,1],["sp500_forward_pe",30,"2024-10-17","2024-10-24","2024-10-25",true,4],["nasdaq100_forward_pe",22,"2024-07-31","2024-08-31","2024-10-01",true,23],["cpi_headline",23,"2024-08-01","2024-09-01","2024-10-10",false,15],["cpi_core",24,"2024-08-01","2024-09-01","2024-10-10",false,15],["ppi_headline",25,"2024-08-31","2024-09-30","2024-10-11",false,6],["ppi_core",26,"2024-08-31","2024-09-30","2024-10-11",false,6],["pce_headline",27,"2024-07-31","2024-08-31","2024-09-27",false,24],["pce_core",28,"2024-07-31","2024-08-31","2024-09-27",false,24],["dram_price",31,"2024-07-26","2024-08-26","2024-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":7,"inflation":2},"groups":7,"min":3,"complete":23,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-10-31","through":"2025-01-30","pct":0.9738,"actual":8.1331,"hit":true,"error":6.6208,"hold":7.5213},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,7],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,19],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,19],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,19],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,3],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,23],["us2y",3,"2025-01-29","2025-01-30",null,false,30],["us10y",4,"2025-01-29","2025-01-30",null,false,30],["usdkrw",5,"2025-01-29","2025-01-30",null,false,28],["wti",6,"2025-01-29","2025-01-30",null,false,23],["btc",7,"2025-01-28","2025-01-29",null,false,17],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,23],["sp500",9,"2025-01-29","2025-01-30",null,false,30],["dow",10,"2025-01-29","2025-01-30",null,false,28],["nasdaq",11,"2025-01-29","2025-01-30",null,false,30],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,30],["sox",13,"2025-01-29","2025-01-30",null,false,25],["hy_spread",14,"2025-01-29","2025-01-30",null,false,24],["vix",15,"2025-01-29","2025-01-30",null,false,30],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,3],["fear_greed",17,"2025-01-28","2025-01-29",null,false,7],["margin_debt",18,"2024-10-31","2024-11-30",null,false,24],["institutional_buying",19,"2025-01-14","2025-01-21","2025-01-24",true,2],["btc_etf",20,"2025-01-28","2025-01-29",null,false,1],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,3],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,22],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,14],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,14],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,7],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,7],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,21],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,21],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,0],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,2]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":8,"inflation":9},"groups":7,"min":3,"complete":20,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-01-30","through":"2025-04-28","pct":1.4705,"actual":-9.6746,"hit":false,"error":12.3388,"hold":10.7109},
{"evidence":[["srf",33,"2025-04-24","2025-04-25","2025-04-28",true,0],["sofr",0,"2025-04-24","2025-04-25",null,false,6],["fed_assets",1,"2025-04-16","2025-04-23","2025-04-24",false,15],["fed_treasuries",1,"2025-04-16","2025-04-23","2025-04-24",false,15],["bank_reserves",1,"2025-04-16","2025-04-23","2025-04-24",false,15],["tga",1,"2025-04-16","2025-04-23","2025-04-24",false,15],["m2",2,"2025-02-28","2025-03-31","2025-04-22",false,19],["us2y",3,"2025-04-25","2025-04-28",null,false,30],["us10y",4,"2025-04-25","2025-04-28",null,false,30],["usdkrw",5,"2025-04-25","2025-04-28",null,false,29],["wti",6,"2025-04-25","2025-04-28",null,false,18],["btc",7,"2025-04-26","2025-04-27",null,false,11],["nasdaq100_futures",8,"2025-04-24","2025-04-25",null,true,18],["sp500",9,"2025-04-25","2025-04-28",null,false,30],["dow",10,"2025-04-25","2025-04-28",null,false,26],["nasdaq",11,"2025-04-25","2025-04-28",null,false,29],["nasdaq100",12,"2025-04-25","2025-04-28",null,false,30],["sox",13,"2025-04-25","2025-04-28",null,false,25],["hy_spread",14,"2025-04-25","2025-04-28",null,false,21],["vix",15,"2025-04-25","2025-04-28",null,false,30],["cnn_fear_greed",16,"2025-04-24","2025-04-25","2025-04-28",true,4],["fear_greed",17,"2025-04-26","2025-04-27",null,false,7],["margin_debt",18,"2025-01-31","2025-02-28",null,false,20],["institutional_buying",19,"2025-04-15","2025-04-22","2025-04-25",true,2],["btc_etf",20,"2025-04-24","2025-04-25",null,false,1],["sp500_forward_pe",21,"2025-01-31","2025-02-28","2025-04-01",true,12],["nasdaq100_forward_pe",22,"2025-01-31","2025-02-28","2025-04-01",true,16],["cpi_headline",23,"2025-02-01","2025-03-01","2025-04-10",false,14],["cpi_core",24,"2025-02-01","2025-03-01","2025-04-10",false,14],["ppi_headline",25,"2025-02-28","2025-03-31","2025-04-11",false,7],["ppi_core",26,"2025-02-28","2025-03-31","2025-04-11",false,7],["pce_headline",27,"2025-01-31","2025-02-28","2025-03-28",false,18],["pce_core",28,"2025-01-31","2025-02-28","2025-03-28",false,18],["dram_price",31,"2025-01-27","2025-02-17","2025-04-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":11,"flows":10,"valuation":14,"inflation":12},"groups":7,"min":3,"complete":16,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-04-28","through":"2025-07-24","pct":4.5637,"actual":19.5219,"hit":true,"error":12.515,"hold":16.3333},
{"evidence":[["srf",33,"2025-07-22","2025-07-23","2025-07-24",true,0],["sofr",0,"2025-07-22","2025-07-23",null,false,9],["fed_assets",1,"2025-07-09","2025-07-16","2025-07-17",false,24],["fed_treasuries",1,"2025-07-09","2025-07-16","2025-07-17",false,24],["bank_reserves",1,"2025-07-09","2025-07-16","2025-07-17",false,24],["tga",1,"2025-07-09","2025-07-16","2025-07-17",false,24],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,26],["us2y",3,"2025-07-23","2025-07-24",null,false,30],["us10y",4,"2025-07-23","2025-07-24",null,false,30],["usdkrw",5,"2025-07-23","2025-07-24",null,false,30],["wti",6,"2025-07-23","2025-07-24",null,false,26],["btc",7,"2025-07-22","2025-07-23",null,false,21],["nasdaq100_futures",8,"2025-07-22","2025-07-23",null,true,26],["sp500",9,"2025-07-23","2025-07-24",null,false,30],["dow",10,"2025-07-23","2025-07-24",null,false,30],["nasdaq",11,"2025-07-23","2025-07-24",null,false,30],["nasdaq100",12,"2025-07-23","2025-07-24",null,false,30],["sox",13,"2025-07-23","2025-07-24",null,false,27],["hy_spread",14,"2025-07-23","2025-07-24",null,false,26],["vix",15,"2025-07-23","2025-07-24",null,false,30],["cnn_fear_greed",16,"2025-07-22","2025-07-23","2025-07-24",true,3],["fear_greed",17,"2025-07-22","2025-07-23",null,false,9],["margin_debt",18,"2025-04-30","2025-05-31",null,false,26],["institutional_buying",19,"2025-07-08","2025-07-15","2025-07-18",true,2],["btc_etf",20,"2025-07-22","2025-07-23",null,false,2],["sp500_forward_pe",30,"2025-07-10","2025-07-17","2025-07-18",true,5],["nasdaq100_forward_pe",22,"2025-04-30","2025-05-31","2025-07-01",true,26],["cpi_headline",23,"2025-05-01","2025-06-01","2025-07-15",false,15],["cpi_core",24,"2025-05-01","2025-06-01","2025-07-15",false,15],["ppi_headline",25,"2025-05-31","2025-06-30","2025-07-16",false,9],["ppi_core",26,"2025-05-31","2025-06-30","2025-07-16",false,9],["pce_headline",27,"2025-04-30","2025-05-31","2025-06-27",false,24],["pce_core",28,"2025-04-30","2025-05-31","2025-06-27",false,24],["dram_price",31,"2025-04-23","2025-05-30","2025-07-01",true,2],["nand_price",29,"2025-07-14","2025-07-21","2025-07-24",true,3]],"joint":{"n":30,"gaps":{"liquidity":4,"flows":4,"valuation":4,"inflation":3},"groups":7,"min":3,"complete":25,"thin":0,"all":11},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-07-24","through":"2025-10-17","pct":1.8172,"actual":6.8824,"hit":true,"error":4.739,"hold":6.4392},
{"evidence":[["srf",33,"2025-10-15","2025-10-16","2025-10-17",true,0],["sofr",0,"2025-10-15","2025-10-16",null,false,4],["fed_assets",1,"2025-10-08","2025-10-15","2025-10-16",false,14],["fed_treasuries",1,"2025-10-08","2025-10-15","2025-10-16",false,15],["bank_reserves",1,"2025-10-08","2025-10-15","2025-10-16",false,15],["tga",1,"2025-10-08","2025-10-15","2025-10-16",false,15],["m2",2,"2025-07-31","2025-08-31","2025-09-23",false,20],["us2y",3,"2025-10-16","2025-10-17",null,false,30],["us10y",4,"2025-10-16","2025-10-17",null,false,30],["usdkrw",5,"2025-10-16","2025-10-17",null,false,30],["wti",6,"2025-10-16","2025-10-17",null,false,20],["btc",7,"2025-10-15","2025-10-16",null,false,13],["nasdaq100_futures",8,"2025-10-15","2025-10-16",null,true,20],["sp500",9,"2025-10-16","2025-10-17",null,false,30],["dow",10,"2025-10-16","2025-10-17",null,false,28],["nasdaq",11,"2025-10-16","2025-10-17",null,false,28],["nasdaq100",12,"2025-10-16","2025-10-17",null,false,30],["sox",13,"2025-10-16","2025-10-17",null,false,25],["hy_spread",14,"2025-10-16","2025-10-17",null,false,21],["vix",15,"2025-10-16","2025-10-17",null,false,30],["fear_greed",17,"2025-10-15","2025-10-16",null,false,4],["margin_debt",18,"2025-07-31","2025-08-31",null,false,21],["btc_etf",20,"2025-10-15","2025-10-16",null,false,2],["sp500_forward_pe",21,"2025-07-31","2025-08-31","2025-10-01",true,13],["nasdaq100_forward_pe",22,"2025-07-31","2025-08-31","2025-10-01",true,18],["ppi_headline",25,"2025-07-31","2025-08-31","2025-09-10",false,3],["ppi_core",26,"2025-07-31","2025-08-31","2025-09-10",false,3],["pce_headline",27,"2025-07-31","2025-08-31","2025-09-26",false,20],["pce_core",28,"2025-07-31","2025-08-31","2025-09-26",false,20],["dram_price",31,"2025-07-25","2025-08-28","2025-10-01",true,1]],"joint":{"n":30,"gaps":{"liquidity":10,"flows":9,"valuation":12,"inflation":10},"groups":7,"min":3,"complete":18,"thin":0,"all":15},"minimum":15,"direct":["fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","btc","fear_greed","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-10-17","through":"2026-01-14","pct":0.9649,"actual":2.611,"hit":true,"error":1.6042,"hold":2.5445},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,1],["sofr",0,"2026-01-12","2026-01-13",null,false,9],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,22],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,23],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,23],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,23],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,5],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,25],["us2y",3,"2026-01-13","2026-01-14",null,false,30],["us10y",4,"2026-01-13","2026-01-14",null,false,30],["usdkrw",5,"2026-01-13","2026-01-14",null,false,29],["wti",6,"2026-01-13","2026-01-14",null,false,25],["btc",7,"2026-01-12","2026-01-13",null,false,21],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,25],["sp500",9,"2026-01-13","2026-01-14",null,false,30],["dow",10,"2026-01-13","2026-01-14",null,false,28],["nasdaq",11,"2026-01-13","2026-01-14",null,false,30],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,30],["sox",13,"2026-01-13","2026-01-14",null,false,28],["hy_spread",14,"2026-01-13","2026-01-14",null,false,26],["vix",15,"2026-01-13","2026-01-14",null,false,30],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,5],["fear_greed",17,"2026-01-12","2026-01-13",null,false,9],["margin_debt",18,"2025-10-31","2025-11-30",null,false,26],["institutional_buying",19,"2025-12-30","2026-01-06","2026-01-09",true,3],["btc_etf",20,"2026-01-12","2026-01-13",null,false,3],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,22],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,25],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,19],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,19],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":4,"valuation":5,"inflation":11},"groups":7,"min":3,"complete":15,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","dram_price"],"n":30,"from":"2026-01-14","through":"2026-04-13","pct":2.0092,"actual":-0.3229,"hit":false,"error":2.3396,"hold":0.3239},
{"evidence":[["srf",33,"2026-04-09","2026-04-10","2026-04-13",true,1],["sofr",0,"2026-04-09","2026-04-10",null,false,8],["fed_assets",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["fed_treasuries",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["bank_reserves",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["tga",1,"2026-04-01","2026-04-08","2026-04-09",false,18],["m2",2,"2026-01-31","2026-02-28","2026-03-24",false,22],["us2y",3,"2026-04-10","2026-04-13",null,false,27],["us10y",4,"2026-04-10","2026-04-13",null,false,28],["usdkrw",5,"2026-04-10","2026-04-13",null,false,27],["wti",6,"2026-04-10","2026-04-13",null,false,22],["btc",7,"2026-04-11","2026-04-12",null,false,15],["nasdaq100_futures",8,"2026-04-09","2026-04-10",null,true,22],["sp500",9,"2026-04-10","2026-04-13",null,false,30],["dow",10,"2026-04-10","2026-04-13",null,false,28],["nasdaq",11,"2026-04-10","2026-04-13",null,false,29],["nasdaq100",12,"2026-04-10","2026-04-13",null,false,30],["sox",13,"2026-04-10","2026-04-13",null,false,26],["hy_spread",14,"2026-04-10","2026-04-13",null,false,23],["vix",15,"2026-04-10","2026-04-13",null,false,30],["cnn_fear_greed",16,"2026-04-09","2026-04-10","2026-04-13",true,4],["fear_greed",17,"2026-04-11","2026-04-12",null,false,8],["margin_debt",18,"2026-01-31","2026-02-28",null,false,23],["institutional_buying",19,"2026-03-31","2026-04-07","2026-04-10",true,3],["btc_etf",20,"2026-04-09","2026-04-10",null,false,3],["sp500_forward_pe",21,"2026-01-31","2026-02-28","2026-04-01",true,17],["nasdaq100_forward_pe",22,"2026-01-31","2026-02-28","2026-04-01",true,20],["cpi_headline",23,"2026-02-01","2026-03-01","2026-04-10",false,18],["cpi_core",24,"2026-02-01","2026-03-01","2026-04-10",false,18],["ppi_headline",25,"2026-01-31","2026-02-28","2026-03-18",false,7],["ppi_core",26,"2026-01-31","2026-02-28","2026-03-18",false,7],["pce_headline",27,"2026-01-31","2026-02-28","2026-04-09",false,21],["pce_core",28,"2026-01-31","2026-02-28","2026-04-09",false,21],["dram_price",31,"2026-01-22","2026-02-27","2026-04-01",true,3],["nand_price",29,"2026-03-30","2026-04-06","2026-04-13",true,5]],"joint":{"n":30,"gaps":{"liquidity":8,"rates":2,"flows":7,"valuation":10,"inflation":6},"groups":7,"min":2,"complete":19,"thin":0,"all":11},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-04-13","through":"2026-07-09","pct":0.2212,"actual":17.1109,"hit":true,"error":14.422,"hold":14.6108},
{"evidence":[["srf",33,"2026-07-07","2026-07-08","2026-07-09",true,1],["sofr",0,"2026-07-07","2026-07-08",null,false,9],["fed_assets",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["fed_treasuries",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["bank_reserves",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["tga",1,"2026-06-24","2026-07-01","2026-07-02",false,20],["m2",2,"2026-04-30","2026-05-31","2026-06-23",false,23],["us2y",3,"2026-07-08","2026-07-09",null,false,29],["us10y",4,"2026-07-08","2026-07-09",null,false,30],["usdkrw",5,"2026-07-08","2026-07-09",null,false,29],["wti",6,"2026-07-08","2026-07-09",null,false,23],["btc",7,"2026-07-07","2026-07-08",null,false,17],["nasdaq100_futures",8,"2026-07-07","2026-07-08",null,true,23],["sp500",9,"2026-07-08","2026-07-09",null,false,30],["dow",10,"2026-07-08","2026-07-09",null,false,28],["nasdaq",11,"2026-07-08","2026-07-09",null,false,28],["nasdaq100",12,"2026-07-08","2026-07-09",null,false,30],["sox",13,"2026-07-08","2026-07-09",null,false,27],["hy_spread",14,"2026-07-08","2026-07-09",null,false,24],["vix",15,"2026-07-08","2026-07-09",null,false,30],["fear_greed",17,"2026-07-07","2026-07-08",null,false,9],["margin_debt",18,"2026-04-30","2026-05-31",null,false,24],["institutional_buying",19,"2026-06-23","2026-06-30","2026-07-06",true,2],["btc_etf",20,"2026-07-07","2026-07-08",null,false,2],["ppi_headline",25,"2026-04-30","2026-05-31","2026-06-11",false,8],["ppi_core",26,"2026-04-30","2026-05-31","2026-06-11",false,8],["pce_headline",27,"2026-04-30","2026-05-31","2026-06-25",false,21],["pce_core",28,"2026-04-30","2026-05-31","2026-06-25",false,21],["dram_price",31,"2026-04-30","2026-05-29","2026-07-01",true,2],["nand_price",29,"2026-06-29","2026-07-06","2026-07-09",true,5]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"inflation":9},"groups":6,"min":3,"complete":21,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-07-09","through":"2026-10-02","pct":2.6594,"actual":3.6358,"hit":true,"error":0.9422,"hold":3.5083},
{"evidence":[["srf",33,"2026-09-30","2026-10-01","2026-10-02",true,2],["sofr",0,"2026-09-30","2026-10-01",null,false,9],["fed_assets",1,"2026-09-23","2026-09-30","2026-10-01",false,20],["fed_treasuries",1,"2026-09-23","2026-09-30","2026-10-01",false,21],["bank_reserves",1,"2026-09-23","2026-09-30","2026-10-01",false,21],["tga",1,"2026-09-23","2026-09-30","2026-10-01",false,21],["us2y",3,"2026-10-01","2026-10-02",null,false,30],["us10y",4,"2026-10-01","2026-10-02",null,false,30],["usdkrw",5,"2026-10-01","2026-10-02",null,false,30],["wti",6,"2026-10-01","2026-10-02",null,false,23],["btc",7,"2026-09-30","2026-10-01",null,false,18],["nasdaq100_futures",8,"2026-09-30","2026-10-01",null,true,23],["sp500",9,"2026-10-01","2026-10-02",null,false,30],["dow",10,"2026-10-01","2026-10-02",null,false,27],["nasdaq",11,"2026-10-01","2026-10-02",null,false,29],["nasdaq100",12,"2026-10-01","2026-10-02",null,false,30],["sox",13,"2026-10-01","2026-10-02",null,false,27],["hy_spread",14,"2026-10-01","2026-10-02",null,false,23],["vix",15,"2026-10-01","2026-10-02",null,false,30],["fear_greed",17,"2026-09-30","2026-10-01",null,false,9],["margin_debt",18,"2026-07-31","2026-08-31",null,false,23],["institutional_buying",19,"2026-09-15","2026-09-22","2026-09-25",true,2],["btc_etf",20,"2026-09-30","2026-10-01",null,false,2],["cpi_headline",23,"2026-07-01","2026-08-01","2026-09-11",false,17],["cpi_core",24,"2026-07-01","2026-08-01","2026-09-11",false,17],["ppi_headline",25,"2026-07-31","2026-08-31","2026-09-10",false,8],["ppi_core",26,"2026-07-31","2026-08-31","2026-09-10",false,8],["pce_headline",27,"2026-07-31","2026-08-31","2026-09-30",false,21],["pce_core",28,"2026-07-31","2026-08-31","2026-09-30",false,21],["dram_price",34,"2026-09-30","2026-10-01","2026-10-02",true,0],["nand_price",29,"2026-09-21","2026-09-28","2026-10-02",true,4]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":7,"inflation":3},"groups":6,"min":3,"complete":20,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-10-02","through":"2026-12-29","pct":1.8933,"actual":-9.9071,"hit":false,"error":13.0979,"hold":10.9965}],
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,6],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,17],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,18],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,18],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,18],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,21],["us2y",3,"2024-02-13","2024-02-14",null,false,29],["us10y",4,"2024-02-13","2024-02-14",null,false,29],["usdkrw",5,"2024-02-13","2024-02-14",null,false,29],["wti",6,"2024-02-13","2024-02-14",null,false,21],["btc",7,"2024-02-12","2024-02-13",null,false,15],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,21],["sp500",9,"2024-02-13","2024-02-14",null,false,30],["dow",10,"2024-02-13","2024-02-14",null,false,28],["nasdaq",11,"2024-02-13","2024-02-14",null,false,29],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,30],["sox",13,"2024-02-13","2024-02-14",null,false,25],["hy_spread",14,"2024-02-13","2024-02-14",null,false,22],["vix",15,"2024-02-13","2024-02-14",null,false,30],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,2],["fear_greed",17,"2024-02-12","2024-02-13",null,false,6],["margin_debt",18,"2023-11-30","2023-12-31",null,false,22],["institutional_buying",19,"2024-01-30","2024-02-06","2024-02-09",true,0],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,16],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,20],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,18],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,18],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,5],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,5]],"joint":{"n":30,"gaps":{"liquidity":9,"rates":1,"flows":8,"valuation":10,"inflation":12},"groups":7,"min":2,"complete":13,"thin":0,"all":9},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core"],"n":30,"from":"2024-02-14","through":"2024-08-07","pct":2.9106,"actual":0.3355,"hit":true,"error":2.5666,"hold":0.3343},
{"evidence":[["sofr",0,"2024-08-05","2024-08-06",null,false,6],["fed_assets",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["fed_treasuries",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["bank_reserves",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["tga",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["m2",2,"2024-05-31","2024-06-30","2024-07-23",false,18],["us2y",3,"2024-08-06","2024-08-07",null,false,30],["us10y",4,"2024-08-06","2024-08-07",null,false,30],["usdkrw",5,"2024-08-06","2024-08-07",null,false,30],["wti",6,"2024-08-06","2024-08-07",null,false,18],["btc",7,"2024-08-05","2024-08-06",null,false,10],["nasdaq100_futures",8,"2024-08-05","2024-08-06",null,true,18],["sp500",9,"2024-08-06","2024-08-07",null,false,30],["dow",10,"2024-08-06","2024-08-07",null,false,26],["nasdaq",11,"2024-08-06","2024-08-07",null,false,28],["nasdaq100",12,"2024-08-06","2024-08-07",null,false,30],["sox",13,"2024-08-06","2024-08-07",null,false,24],["hy_spread",14,"2024-08-06","2024-08-07",null,false,22],["vix",15,"2024-08-06","2024-08-07",null,false,30],["cnn_fear_greed",16,"2024-08-05","2024-08-06","2024-08-07",true,3],["fear_greed",17,"2024-08-05","2024-08-06",null,false,6],["margin_debt",18,"2024-05-31","2024-06-30",null,false,22],["institutional_buying",19,"2024-07-23","2024-07-30","2024-08-02",true,0],["btc_etf",20,"2024-08-05","2024-08-06",null,false,0],["sp500_forward_pe",21,"2024-05-31","2024-06-30","2024-08-01",true,11],["nasdaq100_forward_pe",22,"2024-05-31","2024-06-30","2024-08-01",true,14],["ppi_headline",25,"2024-05-31","2024-06-30","2024-07-12",false,6],["ppi_core",26,"2024-05-31","2024-06-30","2024-07-12",false,6],["pce_headline",27,"2024-05-31","2024-06-30","2024-07-26",false,18],["pce_core",28,"2024-05-31","2024-06-30","2024-07-26",false,18],["dram_price",31,"2024-05-30","2024-06-26","2024-08-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":8,"inflation":12},"groups":6,"min":3,"complete":18,"thin":0,"all":16},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-08-07","through":"2025-01-30","pct":8.9374,"actual":20.3765,"hit":true,"error":9.5028,"hold":16.9273},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,7],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,17],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,4],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,22],["us2y",3,"2025-01-29","2025-01-30",null,false,30],["us10y",4,"2025-01-29","2025-01-30",null,false,30],["usdkrw",5,"2025-01-29","2025-01-30",null,false,28],["wti",6,"2025-01-29","2025-01-30",null,false,22],["btc",7,"2025-01-28","2025-01-29",null,false,16],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,22],["sp500",9,"2025-01-29","2025-01-30",null,false,30],["dow",10,"2025-01-29","2025-01-30",null,false,28],["nasdaq",11,"2025-01-29","2025-01-30",null,false,30],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,30],["sox",13,"2025-01-29","2025-01-30",null,false,25],["hy_spread",14,"2025-01-29","2025-01-30",null,false,23],["vix",15,"2025-01-29","2025-01-30",null,false,30],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,2],["fear_greed",17,"2025-01-28","2025-01-29",null,false,7],["margin_debt",18,"2024-10-31","2024-11-30",null,false,23],["institutional_buying",19,"2025-01-14","2025-01-21","2025-01-24",true,1],["btc_etf",20,"2025-01-28","2025-01-29",null,false,1],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,3],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,21],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,15],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,15],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,7],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,7],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,19],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,19],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,0],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,2]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":7,"valuation":9,"inflation":4},"groups":7,"min":3,"complete":20,"thin":0,"all":5},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-01-30","through":"2025-07-24","pct":4.1357,"actual":7.9586,"hit":true,"error":3.5411,"hold":7.3719},
{"evidence":[["srf",33,"2025-07-22","2025-07-23","2025-07-24",true,0],["sofr",0,"2025-07-22","2025-07-23",null,false,8],["fed_assets",1,"2025-07-09","2025-07-16","2025-07-17",false,19],["fed_treasuries",1,"2025-07-09","2025-07-16","2025-07-17",false,20],["bank_reserves",1,"2025-07-09","2025-07-16","2025-07-17",false,20],["tga",1,"2025-07-09","2025-07-16","2025-07-17",false,20],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,23],["us2y",3,"2025-07-23","2025-07-24",null,false,30],["us10y",4,"2025-07-23","2025-07-24",null,false,29],["usdkrw",5,"2025-07-23","2025-07-24",null,false,30],["wti",6,"2025-07-23","2025-07-24",null,false,23],["btc",7,"2025-07-22","2025-07-23",null,false,17],["nasdaq100_futures",8,"2025-07-22","2025-07-23",null,true,23],["sp500",9,"2025-07-23","2025-07-24",null,false,30],["dow",10,"2025-07-23","2025-07-24",null,false,29],["nasdaq",11,"2025-07-23","2025-07-24",null,false,30],["nasdaq100",12,"2025-07-23","2025-07-24",null,false,30],["sox",13,"2025-07-23","2025-07-24",null,false,25],["hy_spread",14,"2025-07-23","2025-07-24",null,false,24],["vix",15,"2025-07-23","2025-07-24",null,false,30],["cnn_fear_greed",16,"2025-07-22","2025-07-23","2025-07-24",true,4],["fear_greed",17,"2025-07-22","2025-07-23",null,false,8],["margin_debt",18,"2025-04-30","2025-05-31",null,false,24],["institutional_buying",19,"2025-07-08","2025-07-15","2025-07-18",true,2],["btc_etf",20,"2025-07-22","2025-07-23",null,false,2],["sp500_forward_pe",30,"2025-07-10","2025-07-17","2025-07-18",true,3],["nasdaq100_forward_pe",22,"2025-04-30","2025-05-31","2025-07-01",true,22],["cpi_headline",23,"2025-05-01","2025-06-01","2025-07-15",false,16],["cpi_core",24,"2025-05-01","2025-06-01","2025-07-15",false,16],["ppi_headline",25,"2025-05-31","2025-06-30","2025-07-16",false,7],["ppi_core",26,"2025-05-31","2025-06-30","2025-07-16",false,7],["pce_headline",27,"2025-04-30","2025-05-31","2025-06-27",false,22],["pce_core",28,"2025-04-30","2025-05-31","2025-06-27",false,22],["dram_price",31,"2025-04-23","2025-05-30","2025-07-01",true,1],["nand_price",29,"2025-07-14","2025-07-21","2025-07-24",true,3]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":8,"inflation":5},"groups":7,"min":3,"complete":21,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-07-24","through":"2026-01-14","pct":2.3524,"actual":9.6731,"hit":true,"error":6.675,"hold":8.8199},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,0],["sofr",0,"2026-01-12","2026-01-13",null,false,8],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,19],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,19],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,19],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,5],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,23],["us2y",3,"2026-01-13","2026-01-14",null,false,30],["us10y",4,"2026-01-13","2026-01-14",null,false,30],["usdkrw",5,"2026-01-13","2026-01-14",null,false,29],["wti",6,"2026-01-13","2026-01-14",null,false,23],["btc",7,"2026-01-12","2026-01-13",null,false,17],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,22],["sp500",9,"2026-01-13","2026-01-14",null,false,30],["dow",10,"2026-01-13","2026-01-14",null,false,28],["nasdaq",11,"2026-01-13","2026-01-14",null,false,30],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,30],["sox",13,"2026-01-13","2026-01-14",null,false,26],["hy_spread",14,"2026-01-13","2026-01-14",null,false,24],["vix",15,"2026-01-13","2026-01-14",null,false,30],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,4],["fear_greed",17,"2026-01-12","2026-01-13",null,false,8],["margin_debt",18,"2025-10-31","2025-11-30",null,false,24],["institutional_buying",19,"2025-12-30","2026-01-06","2026-01-09",true,2],["btc_etf",20,"2026-01-12","2026-01-13",null,false,2],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,18],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,22],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,20],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,20],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,1]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":8,"inflation":10},"groups":7,"min":3,"complete":15,"thin":0,"all":9},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","dram_price"],"n":30,"from":"2026-01-14","through":"2026-07-09","pct":3.2447,"actual":16.7328,"hit":true,"error":11.5547,"hold":14.3343},
{"evidence":[["srf",33,"2026-07-07","2026-07-08","2026-07-09",true,0],["sofr",0,"2026-07-07","2026-07-08",null,false,7],["fed_assets",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["fed_treasuries",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["bank_reserves",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["tga",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["m2",2,"2026-04-30","2026-05-31","2026-06-23",false,21],["us2y",3,"2026-07-08","2026-07-09",null,false,29],["us10y",4,"2026-07-08","2026-07-09",null,false,30],["usdkrw",5,"2026-07-08","2026-07-09",null,false,29],["wti",6,"2026-07-08","2026-07-09",null,false,21],["btc",7,"2026-07-07","2026-07-08",null,false,14],["nasdaq100_futures",8,"2026-07-07","2026-07-08",null,true,21],["sp500",9,"2026-07-08","2026-07-09",null,false,30],["dow",10,"2026-07-08","2026-07-09",null,false,27],["nasdaq",11,"2026-07-08","2026-07-09",null,false,29],["nasdaq100",12,"2026-07-08","2026-07-09",null,false,30],["sox",13,"2026-07-08","2026-07-09",null,false,26],["hy_spread",14,"2026-07-08","2026-07-09",null,false,23],["vix",15,"2026-07-08","2026-07-09",null,false,30],["fear_greed",17,"2026-07-07","2026-07-08",null,false,7],["margin_debt",18,"2026-04-30","2026-05-31",null,false,23],["institutional_buying",19,"2026-06-23","2026-06-30","2026-07-06",true,1],["btc_etf",20,"2026-07-07","2026-07-08",null,false,1],["ppi_headline",25,"2026-04-30","2026-05-31","2026-06-11",false,7],["ppi_core",26,"2026-04-30","2026-05-31","2026-06-11",false,7],["pce_headline",27,"2026-04-30","2026-05-31","2026-06-25",false,21],["pce_core",28,"2026-04-30","2026-05-31","2026-06-25",false,21],["dram_price",31,"2026-04-30","2026-05-29","2026-07-01",true,1],["nand_price",29,"2026-06-29","2026-07-06","2026-07-09",true,3]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":7,"inflation":9},"groups":6,"min":3,"complete":21,"thin":0,"all":16},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","btc","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-07-09","through":"2026-12-29","pct":4.8762,"actual":-6.6314,"hit":false,"error":12.325,"hold":7.1024}],
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,3],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,10],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,11],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,11],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,11],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,16],["us2y",3,"2024-02-13","2024-02-14",null,false,24],["us10y",4,"2024-02-13","2024-02-14",null,false,24],["usdkrw",5,"2024-02-13","2024-02-14",null,false,24],["wti",6,"2024-02-13","2024-02-14",null,false,16],["btc",7,"2024-02-12","2024-02-13",null,false,8],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,15],["sp500",9,"2024-02-13","2024-02-14",null,false,24],["dow",10,"2024-02-13","2024-02-14",null,false,22],["nasdaq",11,"2024-02-13","2024-02-14",null,false,23],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,24],["sox",13,"2024-02-13","2024-02-14",null,false,20],["hy_spread",14,"2024-02-13","2024-02-14",null,false,18],["vix",15,"2024-02-13","2024-02-14",null,false,24],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,2],["fear_greed",17,"2024-02-12","2024-02-13",null,false,4],["margin_debt",18,"2023-11-30","2023-12-31",null,false,18],["institutional_buying",19,"2024-01-30","2024-02-06","2024-02-09",true,0],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,9],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,12],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,12],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,12],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,4],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,4]],"joint":{"n":24,"gaps":{"liquidity":8,"flows":6,"valuation":12,"inflation":12},"groups":7,"min":3,"complete":7,"thin":0,"all":7},"minimum":12,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core"],"n":24,"from":"2024-02-14","through":"2025-01-30","pct":5.7634,"actual":20.7804,"hit":true,"error":12.4333,"hold":17.2051},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,5],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,12],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,13],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,13],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,13],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,2],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,18],["us2y",3,"2025-01-29","2025-01-30",null,false,26],["us10y",4,"2025-01-29","2025-01-30",null,false,26],["usdkrw",5,"2025-01-29","2025-01-30",null,false,26],["wti",6,"2025-01-29","2025-01-30",null,false,18],["btc",7,"2025-01-28","2025-01-29",null,false,10],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,18],["sp500",9,"2025-01-29","2025-01-30",null,false,26],["dow",10,"2025-01-29","2025-01-30",null,false,23],["nasdaq",11,"2025-01-29","2025-01-30",null,false,25],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,26],["sox",13,"2025-01-29","2025-01-30",null,false,22],["hy_spread",14,"2025-01-29","2025-01-30",null,false,20],["vix",15,"2025-01-29","2025-01-30",null,false,26],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,2],["fear_greed",17,"2025-01-28","2025-01-29",null,false,6],["margin_debt",18,"2024-10-31","2024-11-30",null,false,20],["institutional_buying",19,"2025-01-14","2025-01-21","2025-01-24",true,1],["btc_etf",20,"2025-01-28","2025-01-29",null,false,0],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,4],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,14],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,14],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,14],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,6],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,6],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,17],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,17],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,0],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,2]],"joint":{"n":26,"gaps":{"liquidity":8,"flows":6,"valuation":12,"inflation":4},"groups":7,"min":3,"complete":14,"thin":0,"all":8},"minimum":13,"direct":["fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":26,"from":"2025-01-30","through":"2026-01-14","pct":9.64,"actual":18.4015,"hit":true,"error":7.3999,"hold":15.5416},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,0],["sofr",0,"2026-01-12","2026-01-13",null,false,5],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,14],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,15],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,15],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,15],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,3],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,20],["us2y",3,"2026-01-13","2026-01-14",null,false,28],["us10y",4,"2026-01-13","2026-01-14",null,false,28],["usdkrw",5,"2026-01-13","2026-01-14",null,false,27],["wti",6,"2026-01-13","2026-01-14",null,false,19],["btc",7,"2026-01-12","2026-01-13",null,false,12],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,19],["sp500",9,"2026-01-13","2026-01-14",null,false,28],["dow",10,"2026-01-13","2026-01-14",null,false,25],["nasdaq",11,"2026-01-13","2026-01-14",null,false,27],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,28],["sox",13,"2026-01-13","2026-01-14",null,false,24],["hy_spread",14,"2026-01-13","2026-01-14",null,false,22],["vix",15,"2026-01-13","2026-01-14",null,false,28],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,3],["fear_greed",17,"2026-01-12","2026-01-13",null,false,5],["margin_debt",18,"2025-10-31","2025-11-30",null,false,22],["institutional_buying",19,"2025-12-30","2026-01-06","2026-01-09",true,1],["btc_etf",20,"2026-01-12","2026-01-13",null,false,1],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,13],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,16],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,18],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,18],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,1]],"joint":{"n":28,"gaps":{"liquidity":8,"flows":6,"valuation":12,"inflation":10},"groups":7,"min":3,"complete":11,"thin":0,"all":8},"minimum":14,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","dram_price"],"n":28,"from":"2026-01-14","through":"2026-12-29","pct":10.4063,"actual":8.9917,"hit":true,"error":1.2979,"hold":8.2499}],
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,5],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,19],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,19],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,19],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,19],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,24],["us2y",3,"2024-02-13","2024-02-14",null,false,30],["us10y",4,"2024-02-13","2024-02-14",null,false,30],["usdkrw",5,"2024-02-13","2024-02-14",null,false,30],["wti",6,"2024-02-13","2024-02-14",null,false,24],["btc",7,"2024-02-12","2024-02-13",null,false,16],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,23],["sp500",9,"2024-02-13","2024-02-14",null,false,30],["dow",10,"2024-02-13","2024-02-14",null,false,29],["nasdaq",11,"2024-02-13","2024-02-14",null,false,28],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,30],["sox",13,"2024-02-13","2024-02-14",null,false,29],["hy_spread",14,"2024-02-13","2024-02-14",null,false,25],["vix",15,"2024-02-13","2024-02-14",null,false,30],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,2],["fear_greed",17,"2024-02-12","2024-02-13",null,false,5],["margin_debt",18,"2023-11-30","2023-12-31",null,false,25],["institutional_buying",35,"2024-01-30","2024-02-06","2024-02-09",true,1],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,18],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,20],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,18],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,18],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,6],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,6]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":5,"valuation":10,"inflation":12},"groups":7,"min":3,"complete":13,"thin":0,"all":11},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core"],"n":30,"from":"2024-02-14","through":"2024-03-14","pct":0.0072,"actual":2.9968,"hit":true,"error":2.9027,"hold":2.9096},
{"evidence":[["sofr",0,"2024-03-12","2024-03-13",null,false,5],["fed_assets",1,"2024-02-28","2024-03-06","2024-03-07",false,17],["fed_treasuries",1,"2024-02-28","2024-03-06","2024-03-07",false,17],["bank_reserves",1,"2024-02-28","2024-03-06","2024-03-07",false,17],["tga",1,"2024-02-28","2024-03-06","2024-03-07",false,17],["m2",2,"2023-12-31","2024-01-31","2024-02-27",false,22],["us2y",3,"2024-03-13","2024-03-14",null,false,30],["us10y",4,"2024-03-13","2024-03-14",null,false,30],["usdkrw",5,"2024-03-13","2024-03-14",null,false,30],["wti",6,"2024-03-13","2024-03-14",null,false,22],["btc",7,"2024-03-12","2024-03-13",null,false,16],["nasdaq100_futures",8,"2024-03-12","2024-03-13",null,true,21],["sp500",9,"2024-03-13","2024-03-14",null,false,30],["dow",10,"2024-03-13","2024-03-14",null,false,29],["nasdaq",11,"2024-03-13","2024-03-14",null,false,30],["nasdaq100",12,"2024-03-13","2024-03-14",null,false,30],["sox",13,"2024-03-13","2024-03-14",null,false,29],["hy_spread",14,"2024-03-13","2024-03-14",null,false,23],["vix",15,"2024-03-13","2024-03-14",null,false,30],["cnn_fear_greed",16,"2024-03-12","2024-03-13","2024-03-14",true,2],["fear_greed",17,"2024-03-12","2024-03-13",null,false,5],["margin_debt",18,"2023-12-31","2024-01-31",null,false,23],["institutional_buying",35,"2024-02-27","2024-03-05","2024-03-08",true,1],["btc_etf",20,"2024-03-12","2024-03-13",null,false,0],["sp500_forward_pe",21,"2023-12-31","2024-01-31","2024-03-01",true,16],["nasdaq100_forward_pe",22,"2023-12-31","2024-01-31","2024-03-01",true,20],["cpi_headline",23,"2024-01-01","2024-02-01","2024-03-12",false,21],["cpi_core",24,"2024-01-01","2024-02-01","2024-03-12",false,21]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":7,"valuation":10,"inflation":9},"groups":7,"min":3,"complete":16,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf"],"n":30,"from":"2024-03-14","through":"2024-04-12","pct":0.4506,"actual":-0.5256,"hit":false,"error":0.9813,"hold":0.5284},
{"evidence":[["sofr",0,"2024-04-10","2024-04-11",null,false,7],["fed_assets",1,"2024-04-03","2024-04-10","2024-04-11",false,17],["fed_treasuries",1,"2024-04-03","2024-04-10","2024-04-11",false,17],["bank_reserves",1,"2024-04-03","2024-04-10","2024-04-11",false,17],["tga",1,"2024-04-03","2024-04-10","2024-04-11",false,17],["m2",2,"2024-01-31","2024-02-29","2024-03-26",false,22],["us2y",3,"2024-04-11","2024-04-12",null,false,30],["us10y",4,"2024-04-11","2024-04-12",null,false,30],["usdkrw",5,"2024-04-11","2024-04-12",null,false,30],["wti",6,"2024-04-11","2024-04-12",null,false,22],["btc",7,"2024-04-10","2024-04-11",null,false,17],["nasdaq100_futures",8,"2024-04-10","2024-04-11",null,true,21],["sp500",9,"2024-04-11","2024-04-12",null,false,30],["dow",10,"2024-04-11","2024-04-12",null,false,26],["nasdaq",11,"2024-04-11","2024-04-12",null,false,29],["nasdaq100",12,"2024-04-11","2024-04-12",null,false,30],["sox",13,"2024-04-11","2024-04-12",null,false,27],["hy_spread",14,"2024-04-11","2024-04-12",null,false,22],["vix",15,"2024-04-11","2024-04-12",null,false,30],["cnn_fear_greed",16,"2024-04-10","2024-04-11","2024-04-12",true,4],["fear_greed",17,"2024-04-10","2024-04-11",null,false,7],["margin_debt",18,"2024-01-31","2024-02-29",null,false,22],["institutional_buying",35,"2024-03-26","2024-04-02","2024-04-05",true,1],["btc_etf",20,"2024-04-10","2024-04-11",null,false,0],["sp500_forward_pe",21,"2024-01-31","2024-02-29","2024-04-01",true,17],["nasdaq100_forward_pe",22,"2024-01-31","2024-02-29","2024-04-01",true,19],["cpi_headline",23,"2024-02-01","2024-03-01","2024-04-10",false,16],["cpi_core",24,"2024-02-01","2024-03-01","2024-04-10",false,16],["ppi_headline",25,"2024-02-29","2024-03-31","2024-04-11",false,7],["ppi_core",26,"2024-02-29","2024-03-31","2024-04-11",false,7],["pce_headline",27,"2024-01-31","2024-02-29","2024-03-29",false,21],["pce_core",28,"2024-01-31","2024-02-29","2024-03-29",false,21],["nand_price",29,"2024-04-01","2024-04-08","2024-04-12",true,3]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":8,"valuation":11,"inflation":4},"groups":7,"min":3,"complete":18,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","nand_price"],"n":30,"from":"2024-04-12","through":"2024-05-10","pct":0.2742,"actual":1.9376,"hit":true,"error":1.6318,"hold":1.9007},
{"evidence":[["sofr",0,"2024-05-08","2024-05-09",null,false,7],["fed_assets",1,"2024-05-01","2024-05-08","2024-05-09",false,16],["fed_treasuries",1,"2024-05-01","2024-05-08","2024-05-09",false,16],["bank_reserves",1,"2024-05-01","2024-05-08","2024-05-09",false,16],["tga",1,"2024-05-01","2024-05-08","2024-05-09",false,16],["m2",2,"2024-02-29","2024-03-31","2024-04-23",false,21],["us2y",3,"2024-05-09","2024-05-10",null,false,30],["us10y",4,"2024-05-09","2024-05-10",null,false,30],["usdkrw",5,"2024-05-09","2024-05-10",null,false,29],["wti",6,"2024-05-09","2024-05-10",null,false,21],["btc",7,"2024-05-08","2024-05-09",null,false,13],["nasdaq100_futures",8,"2024-05-08","2024-05-09",null,true,19],["sp500",9,"2024-05-09","2024-05-10",null,false,30],["dow",10,"2024-05-09","2024-05-10",null,false,27],["nasdaq",11,"2024-05-09","2024-05-10",null,false,29],["nasdaq100",12,"2024-05-09","2024-05-10",null,false,30],["sox",13,"2024-05-09","2024-05-10",null,false,27],["hy_spread",14,"2024-05-09","2024-05-10",null,false,23],["vix",15,"2024-05-09","2024-05-10",null,false,30],["fear_greed",17,"2024-05-08","2024-05-09",null,false,7],["margin_debt",18,"2024-02-29","2024-03-31",null,false,22],["institutional_buying",35,"2024-04-23","2024-04-30","2024-05-03",true,1],["btc_etf",20,"2024-05-08","2024-05-09",null,false,1],["sp500_forward_pe",21,"2024-02-29","2024-03-31","2024-05-01",true,14],["nasdaq100_forward_pe",22,"2024-02-29","2024-03-31","2024-05-01",true,19],["ppi_headline",25,"2024-02-29","2024-03-31","2024-04-11",false,7],["ppi_core",26,"2024-02-29","2024-03-31","2024-04-11",false,7],["pce_headline",27,"2024-02-29","2024-03-31","2024-04-26",false,19],["pce_core",28,"2024-02-29","2024-03-31","2024-04-26",false,19],["nand_price",29,"2024-04-29","2024-05-06","2024-05-10",true,4]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":8,"valuation":11,"inflation":11},"groups":7,"min":3,"complete":17,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","btc","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","nand_price"],"n":30,"from":"2024-05-10","through":"2024-06-10","pct":0.1561,"actual":2.6444,"hit":true,"error":2.4242,"hold":2.5763},
{"evidence":[["sofr",0,"2024-06-06","2024-06-07",null,false,5],["fed_assets",1,"2024-05-29","2024-06-05","2024-06-06",false,13],["fed_treasuries",1,"2024-05-29","2024-06-05","2024-06-06",false,13],["bank_reserves",1,"2024-05-29","2024-06-05","2024-06-06",false,13],["tga",1,"2024-05-29","2024-06-05","2024-06-06",false,13],["m2",2,"2024-03-31","2024-04-30","2024-05-28",false,18],["us2y",3,"2024-06-07","2024-06-10",null,false,30],["us10y",4,"2024-06-07","2024-06-10",null,false,30],["usdkrw",5,"2024-06-07","2024-06-10",null,false,30],["wti",6,"2024-06-07","2024-06-10",null,false,18],["btc",7,"2024-06-08","2024-06-09",null,false,13],["nasdaq100_futures",8,"2024-06-06","2024-06-07",null,true,18],["sp500",9,"2024-06-07","2024-06-10",null,false,30],["dow",10,"2024-06-07","2024-06-10",null,false,30],["nasdaq",11,"2024-06-07","2024-06-10",null,false,29],["nasdaq100",12,"2024-06-07","2024-06-10",null,false,30],["sox",13,"2024-06-07","2024-06-10",null,false,24],["hy_spread",14,"2024-06-07","2024-06-10",null,false,18],["vix",15,"2024-06-07","2024-06-10",null,false,30],["cnn_fear_greed",16,"2024-06-06","2024-06-07","2024-06-10",true,1],["fear_greed",17,"2024-06-08","2024-06-09",null,false,5],["margin_debt",18,"2024-03-31","2024-04-30",null,false,18],["institutional_buying",35,"2024-05-28","2024-06-04","2024-06-07",true,1],["btc_etf",20,"2024-06-06","2024-06-07",null,false,1],["sp500_forward_pe",30,"2024-05-30","2024-06-06","2024-06-07",true,4],["nasdaq100_forward_pe",22,"2024-03-31","2024-04-30","2024-06-01",true,17],["ppi_headline",25,"2024-03-31","2024-04-30","2024-05-14",false,5],["ppi_core",26,"2024-03-31","2024-04-30","2024-05-14",false,5],["pce_headline",27,"2024-03-31","2024-04-30","2024-05-31",false,17],["pce_core",28,"2024-03-31","2024-04-30","2024-05-31",false,17],["dram_price",31,"2024-03-25","2024-04-30","2024-06-01",true,0],["nand_price",29,"2024-05-27","2024-06-03","2024-06-10",true,0]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":12,"valuation":13,"inflation":13},"groups":7,"min":3,"complete":16,"thin":0,"all":16},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2024-06-10","through":"2024-07-10","pct":0.5194,"actual":5.0948,"hit":true,"error":4.3535,"hold":4.8478},
{"evidence":[["sofr",0,"2024-07-08","2024-07-09",null,false,8],["fed_assets",1,"2024-06-26","2024-07-03","2024-07-05",false,18],["fed_treasuries",1,"2024-06-26","2024-07-03","2024-07-05",false,18],["bank_reserves",1,"2024-06-26","2024-07-03","2024-07-05",false,18],["tga",1,"2024-06-26","2024-07-03","2024-07-05",false,18],["m2",2,"2024-04-30","2024-05-31","2024-06-25",false,22],["us2y",3,"2024-07-09","2024-07-10",null,false,30],["us10y",4,"2024-07-09","2024-07-10",null,false,30],["usdkrw",5,"2024-07-09","2024-07-10",null,false,30],["wti",6,"2024-07-09","2024-07-10",null,false,22],["btc",7,"2024-07-08","2024-07-09",null,false,17],["nasdaq100_futures",8,"2024-07-08","2024-07-09",null,true,22],["sp500",9,"2024-07-09","2024-07-10",null,false,30],["dow",10,"2024-07-09","2024-07-10",null,false,28],["nasdaq",11,"2024-07-09","2024-07-10",null,false,29],["nasdaq100",12,"2024-07-09","2024-07-10",null,false,30],["sox",13,"2024-07-09","2024-07-10",null,false,27],["hy_spread",14,"2024-07-09","2024-07-10",null,false,22],["vix",15,"2024-07-09","2024-07-10",null,false,30],["cnn_fear_greed",16,"2024-07-08","2024-07-09","2024-07-10",true,3],["fear_greed",17,"2024-07-08","2024-07-09",null,false,8],["margin_debt",18,"2024-04-30","2024-05-31",null,false,22],["institutional_buying",35,"2024-06-25","2024-07-02","2024-07-08",true,2],["btc_etf",20,"2024-07-08","2024-07-09",null,false,1],["sp500_forward_pe",21,"2024-04-30","2024-05-31","2024-07-01",true,18],["nasdaq100_forward_pe",22,"2024-04-30","2024-05-31","2024-07-01",true,20],["ppi_headline",25,"2024-04-30","2024-05-31","2024-06-13",false,9],["ppi_core",26,"2024-04-30","2024-05-31","2024-06-13",false,9],["pce_headline",27,"2024-04-30","2024-05-31","2024-06-28",false,20],["pce_core",28,"2024-04-30","2024-05-31","2024-06-28",false,20],["dram_price",31,"2024-04-30","2024-05-30","2024-07-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":8,"valuation":10,"inflation":10},"groups":7,"min":3,"complete":18,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-07-10","through":"2024-08-07","pct":0.185,"actual":-7.7106,"hit":false,"error":8.5553,"hold":8.3548},
{"evidence":[["sofr",0,"2024-08-05","2024-08-06",null,false,5],["fed_assets",1,"2024-07-24","2024-07-31","2024-08-01",false,14],["fed_treasuries",1,"2024-07-24","2024-07-31","2024-08-01",false,14],["bank_reserves",1,"2024-07-24","2024-07-31","2024-08-01",false,14],["tga",1,"2024-07-24","2024-07-31","2024-08-01",false,14],["m2",2,"2024-05-31","2024-06-30","2024-07-23",false,23],["us2y",3,"2024-08-06","2024-08-07",null,false,30],["us10y",4,"2024-08-06","2024-08-07",null,false,30],["usdkrw",5,"2024-08-06","2024-08-07",null,false,30],["wti",6,"2024-08-06","2024-08-07",null,false,23],["btc",7,"2024-08-05","2024-08-06",null,false,11],["nasdaq100_futures",8,"2024-08-05","2024-08-06",null,true,22],["sp500",9,"2024-08-06","2024-08-07",null,false,30],["dow",10,"2024-08-06","2024-08-07",null,false,27],["nasdaq",11,"2024-08-06","2024-08-07",null,false,28],["nasdaq100",12,"2024-08-06","2024-08-07",null,false,30],["sox",13,"2024-08-06","2024-08-07",null,false,27],["hy_spread",14,"2024-08-06","2024-08-07",null,false,26],["vix",15,"2024-08-06","2024-08-07",null,false,30],["cnn_fear_greed",16,"2024-08-05","2024-08-06","2024-08-07",true,2],["fear_greed",17,"2024-08-05","2024-08-06",null,false,5],["margin_debt",18,"2024-05-31","2024-06-30",null,false,26],["institutional_buying",35,"2024-07-23","2024-07-30","2024-08-02",true,1],["btc_etf",20,"2024-08-05","2024-08-06",null,false,0],["sp500_forward_pe",21,"2024-05-31","2024-06-30","2024-08-01",true,11],["nasdaq100_forward_pe",22,"2024-05-31","2024-06-30","2024-08-01",true,14],["ppi_headline",25,"2024-05-31","2024-06-30","2024-07-12",false,4],["ppi_core",26,"2024-05-31","2024-06-30","2024-07-12",false,4],["pce_headline",27,"2024-05-31","2024-06-30","2024-07-26",false,22],["pce_core",28,"2024-05-31","2024-06-30","2024-07-26",false,22],["dram_price",31,"2024-05-30","2024-06-26","2024-08-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":4,"inflation":8},"groups":6,"min":3,"complete":22,"thin":0,"all":19},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-08-07","through":"2024-09-05","pct":0.6162,"actual":5.845,"hit":true,"error":4.94,"hold":5.5222},
{"evidence":[["sofr",0,"2024-09-03","2024-09-04",null,false,5],["fed_assets",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["fed_treasuries",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["bank_reserves",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["tga",1,"2024-08-21","2024-08-28","2024-08-29",false,17],["m2",2,"2024-06-30","2024-07-31","2024-08-27",false,22],["us2y",3,"2024-09-04","2024-09-05",null,false,30],["us10y",4,"2024-09-04","2024-09-05",null,false,29],["usdkrw",5,"2024-09-04","2024-09-05",null,false,30],["wti",6,"2024-09-04","2024-09-05",null,false,22],["btc",7,"2024-09-03","2024-09-04",null,false,15],["nasdaq100_futures",8,"2024-09-03","2024-09-04",null,true,21],["sp500",9,"2024-09-04","2024-09-05",null,false,30],["dow",10,"2024-09-04","2024-09-05",null,false,25],["nasdaq",11,"2024-09-04","2024-09-05",null,false,28],["nasdaq100",12,"2024-09-04","2024-09-05",null,false,30],["sox",13,"2024-09-04","2024-09-05",null,false,28],["hy_spread",14,"2024-09-04","2024-09-05",null,false,25],["vix",15,"2024-09-04","2024-09-05",null,false,30],["cnn_fear_greed",16,"2024-09-03","2024-09-04","2024-09-05",true,3],["fear_greed",17,"2024-09-03","2024-09-04",null,false,5],["margin_debt",18,"2024-06-30","2024-07-31",null,false,24],["institutional_buying",35,"2024-08-20","2024-08-27","2024-08-30",true,2],["btc_etf",20,"2024-09-03","2024-09-04",null,false,1],["sp500_forward_pe",21,"2024-06-30","2024-07-31","2024-09-01",true,16],["nasdaq100_forward_pe",22,"2024-06-30","2024-07-31","2024-09-01",true,17],["ppi_headline",25,"2024-06-30","2024-07-31","2024-08-13",false,5],["ppi_core",26,"2024-06-30","2024-07-31","2024-08-13",false,5],["pce_headline",27,"2024-06-30","2024-07-31","2024-08-30",false,22],["pce_core",28,"2024-06-30","2024-07-31","2024-08-30",false,22],["dram_price",31,"2024-06-26","2024-07-26","2024-09-01",true,0],["nand_price",29,"2024-08-26","2024-09-02","2024-09-05",true,3]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":6,"valuation":13,"inflation":8},"groups":7,"min":3,"complete":17,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2024-09-05","through":"2024-10-03","pct":0.0332,"actual":3.5711,"hit":true,"error":3.4159,"hold":3.4479},
{"evidence":[["sofr",0,"2024-10-01","2024-10-02",null,false,7],["fed_assets",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["fed_treasuries",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["bank_reserves",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["tga",1,"2024-09-18","2024-09-25","2024-09-26",false,21],["m2",2,"2024-07-31","2024-08-31","2024-09-24",false,22],["us2y",3,"2024-10-02","2024-10-03",null,false,30],["us10y",4,"2024-10-02","2024-10-03",null,false,29],["usdkrw",5,"2024-10-02","2024-10-03",null,false,30],["wti",6,"2024-10-02","2024-10-03",null,false,22],["btc",7,"2024-10-01","2024-10-02",null,false,17],["nasdaq100_futures",8,"2024-10-01","2024-10-02",null,true,22],["sp500",9,"2024-10-02","2024-10-03",null,false,30],["dow",10,"2024-10-02","2024-10-03",null,false,25],["nasdaq",11,"2024-10-02","2024-10-03",null,false,30],["nasdaq100",12,"2024-10-02","2024-10-03",null,false,30],["sox",13,"2024-10-02","2024-10-03",null,false,28],["hy_spread",14,"2024-10-02","2024-10-03",null,false,24],["vix",15,"2024-10-02","2024-10-03",null,false,30],["cnn_fear_greed",16,"2024-10-01","2024-10-02","2024-10-03",true,3],["fear_greed",17,"2024-10-01","2024-10-02",null,false,7],["margin_debt",18,"2024-07-31","2024-08-31",null,false,24],["institutional_buying",35,"2024-09-17","2024-09-24","2024-09-27",true,2],["btc_etf",20,"2024-10-01","2024-10-02",null,false,1],["sp500_forward_pe",30,"2024-09-19","2024-09-26","2024-09-27",true,5],["nasdaq100_forward_pe",22,"2024-07-31","2024-08-31","2024-10-01",true,21],["ppi_headline",25,"2024-07-31","2024-08-31","2024-09-12",false,7],["ppi_core",26,"2024-07-31","2024-08-31","2024-09-12",false,7],["pce_headline",27,"2024-07-31","2024-08-31","2024-09-27",false,21],["pce_core",28,"2024-07-31","2024-08-31","2024-09-27",false,21],["dram_price",31,"2024-07-26","2024-08-26","2024-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":6,"valuation":9,"inflation":9},"groups":7,"min":3,"complete":20,"thin":0,"all":16},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-10-03","through":"2024-10-31","pct":0.6457,"actual":0.0967,"hit":true,"error":0.5485,"hold":0.0966},
{"evidence":[["sofr",0,"2024-10-29","2024-10-30",null,false,7],["fed_assets",1,"2024-10-16","2024-10-23","2024-10-24",false,17],["fed_treasuries",1,"2024-10-16","2024-10-23","2024-10-24",false,18],["bank_reserves",1,"2024-10-16","2024-10-23","2024-10-24",false,18],["tga",1,"2024-10-16","2024-10-23","2024-10-24",false,18],["m2",2,"2024-08-31","2024-09-30","2024-10-22",false,23],["us2y",3,"2024-10-30","2024-10-31",null,false,29],["us10y",4,"2024-10-30","2024-10-31",null,false,29],["usdkrw",5,"2024-10-30","2024-10-31",null,false,29],["wti",6,"2024-10-30","2024-10-31",null,false,23],["btc",7,"2024-10-29","2024-10-30",null,false,18],["nasdaq100_futures",8,"2024-10-29","2024-10-30",null,true,22],["sp500",9,"2024-10-30","2024-10-31",null,false,30],["dow",10,"2024-10-30","2024-10-31",null,false,28],["nasdaq",11,"2024-10-30","2024-10-31",null,false,30],["nasdaq100",12,"2024-10-30","2024-10-31",null,false,30],["sox",13,"2024-10-30","2024-10-31",null,false,27],["hy_spread",14,"2024-10-30","2024-10-31",null,false,23],["vix",15,"2024-10-30","2024-10-31",null,false,30],["cnn_fear_greed",16,"2024-10-29","2024-10-30","2024-10-31",true,3],["fear_greed",17,"2024-10-29","2024-10-30",null,false,7],["margin_debt",18,"2024-07-31","2024-08-31",null,false,23],["institutional_buying",35,"2024-10-15","2024-10-22","2024-10-25",true,1],["btc_etf",20,"2024-10-29","2024-10-30",null,false,1],["sp500_forward_pe",30,"2024-10-17","2024-10-24","2024-10-25",true,3],["nasdaq100_forward_pe",22,"2024-07-31","2024-08-31","2024-10-01",true,20],["cpi_headline",23,"2024-08-01","2024-09-01","2024-10-10",false,11],["cpi_core",24,"2024-08-01","2024-09-01","2024-10-10",false,11],["ppi_headline",25,"2024-08-31","2024-09-30","2024-10-11",false,6],["ppi_core",26,"2024-08-31","2024-09-30","2024-10-11",false,6],["pce_headline",27,"2024-07-31","2024-08-31","2024-09-27",false,22],["pce_core",28,"2024-07-31","2024-08-31","2024-09-27",false,22],["dram_price",31,"2024-07-26","2024-08-26","2024-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":7,"rates":1,"flows":7,"valuation":10,"inflation":8},"groups":7,"min":2,"complete":20,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-10-31","through":"2024-11-29","pct":0.002,"actual":5.7301,"hit":true,"error":5.4177,"hold":5.4196},
{"evidence":[["sofr",0,"2024-11-26","2024-11-27",null,false,7],["fed_assets",1,"2024-11-13","2024-11-20","2024-11-21",false,17],["fed_treasuries",1,"2024-11-13","2024-11-20","2024-11-21",false,17],["bank_reserves",1,"2024-11-13","2024-11-20","2024-11-21",false,17],["tga",1,"2024-11-13","2024-11-20","2024-11-21",false,17],["fed_target_range",32,"2024-09-19","2024-11-08",null,false,3],["m2",2,"2024-09-30","2024-10-31","2024-11-26",false,21],["us2y",3,"2024-11-27","2024-11-29",null,false,30],["us10y",4,"2024-11-27","2024-11-29",null,false,30],["usdkrw",5,"2024-11-27","2024-11-29",null,false,30],["wti",6,"2024-11-27","2024-11-29",null,false,21],["btc",7,"2024-11-27","2024-11-28",null,false,15],["nasdaq100_futures",8,"2024-11-26","2024-11-27",null,true,21],["sp500",9,"2024-11-27","2024-11-29",null,false,30],["dow",10,"2024-11-27","2024-11-29",null,false,26],["nasdaq",11,"2024-11-27","2024-11-29",null,false,29],["nasdaq100",12,"2024-11-27","2024-11-29",null,false,30],["sox",13,"2024-11-27","2024-11-29",null,false,26],["hy_spread",14,"2024-11-28","2024-11-29",null,false,24],["vix",15,"2024-11-27","2024-11-29",null,false,30],["cnn_fear_greed",16,"2024-11-26","2024-11-27","2024-11-29",true,4],["fear_greed",17,"2024-11-27","2024-11-28",null,false,7],["margin_debt",18,"2024-08-31","2024-09-30",null,false,23],["institutional_buying",35,"2024-11-12","2024-11-19","2024-11-22",true,1],["btc_etf",20,"2024-11-26","2024-11-27",null,false,0],["sp500_forward_pe",21,"2024-08-31","2024-09-30","2024-11-01",true,16],["nasdaq100_forward_pe",22,"2024-08-31","2024-09-30","2024-11-01",true,18],["cpi_headline",23,"2024-09-01","2024-10-01","2024-11-13",false,17],["cpi_core",24,"2024-09-01","2024-10-01","2024-11-13",false,17],["ppi_headline",25,"2024-09-30","2024-10-31","2024-11-14",false,7],["ppi_core",26,"2024-09-30","2024-10-31","2024-11-14",false,7],["pce_headline",27,"2024-09-30","2024-10-31","2024-11-27",false,19],["pce_core",28,"2024-09-30","2024-10-31","2024-11-27",false,19],["dram_price",31,"2024-08-26","2024-09-25","2024-11-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":7,"valuation":12,"inflation":5},"groups":7,"min":3,"complete":18,"thin":0,"all":9},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-11-29","through":"2024-12-30","pct":0.4401,"actual":-2.0794,"hit":false,"error":2.5731,"hold":2.1236},
{"evidence":[["sofr",0,"2024-12-26","2024-12-27",null,false,3],["fed_assets",1,"2024-12-18","2024-12-25","2024-12-26",false,12],["fed_treasuries",1,"2024-12-18","2024-12-25","2024-12-26",false,13],["bank_reserves",1,"2024-12-18","2024-12-25","2024-12-26",false,13],["tga",1,"2024-12-18","2024-12-25","2024-12-26",false,13],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,3],["m2",2,"2024-10-31","2024-11-30","2024-12-26",false,18],["us2y",3,"2024-12-27","2024-12-30",null,false,30],["us10y",4,"2024-12-27","2024-12-30",null,false,30],["usdkrw",5,"2024-12-27","2024-12-30",null,false,30],["wti",6,"2024-12-27","2024-12-30",null,false,18],["btc",7,"2024-12-28","2024-12-29",null,false,12],["nasdaq100_futures",8,"2024-12-26","2024-12-27",null,true,18],["sp500",9,"2024-12-27","2024-12-30",null,false,30],["dow",10,"2024-12-27","2024-12-30",null,false,28],["nasdaq",11,"2024-12-27","2024-12-30",null,false,28],["nasdaq100",12,"2024-12-27","2024-12-30",null,false,30],["sox",13,"2024-12-27","2024-12-30",null,false,22],["hy_spread",14,"2024-12-27","2024-12-30",null,false,18],["vix",15,"2024-12-27","2024-12-30",null,false,30],["cnn_fear_greed",16,"2024-12-26","2024-12-27","2024-12-30",true,2],["fear_greed",17,"2024-12-28","2024-12-29",null,false,3],["margin_debt",18,"2024-09-30","2024-10-31",null,false,18],["btc_etf",20,"2024-12-26","2024-12-27",null,false,1],["sp500_forward_pe",21,"2024-09-30","2024-10-31","2024-12-01",true,12],["nasdaq100_forward_pe",22,"2024-09-30","2024-10-31","2024-12-01",true,14],["cpi_headline",23,"2024-10-01","2024-11-01","2024-12-11",false,20],["cpi_core",24,"2024-10-01","2024-11-01","2024-12-11",false,20],["ppi_headline",25,"2024-10-31","2024-11-30","2024-12-12",false,3],["ppi_core",26,"2024-10-31","2024-11-30","2024-12-12",false,3],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,18],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,18],["dram_price",31,"2024-09-25","2024-10-22","2024-12-01",true,1]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":12,"inflation":3},"groups":6,"min":3,"complete":18,"thin":0,"all":11},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","cnn_fear_greed","fear_greed","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-12-30","through":"2025-01-30","pct":0.2637,"actual":2.7803,"hit":true,"error":2.4485,"hold":2.7051},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,9],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,4],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,23],["us2y",3,"2025-01-29","2025-01-30",null,false,30],["us10y",4,"2025-01-29","2025-01-30",null,false,28],["usdkrw",5,"2025-01-29","2025-01-30",null,false,30],["wti",6,"2025-01-29","2025-01-30",null,false,23],["btc",7,"2025-01-28","2025-01-29",null,false,15],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,23],["sp500",9,"2025-01-29","2025-01-30",null,false,30],["dow",10,"2025-01-29","2025-01-30",null,false,27],["nasdaq",11,"2025-01-29","2025-01-30",null,false,28],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,30],["sox",13,"2025-01-29","2025-01-30",null,false,29],["hy_spread",14,"2025-01-29","2025-01-30",null,false,24],["vix",15,"2025-01-29","2025-01-30",null,false,30],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,3],["fear_greed",17,"2025-01-28","2025-01-29",null,false,9],["margin_debt",18,"2024-10-31","2024-11-30",null,false,24],["institutional_buying",35,"2025-01-14","2025-01-21","2025-01-24",true,2],["btc_etf",20,"2025-01-28","2025-01-29",null,false,2],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,3],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,21],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,16],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,16],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,9],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,9],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,21],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,21],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,1],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,4]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":9,"inflation":5},"groups":7,"min":3,"complete":20,"thin":0,"all":7},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-01-30","through":"2025-02-28","pct":0.2584,"actual":-1.9217,"hit":false,"error":2.2228,"hold":1.9594},
{"evidence":[["sofr",0,"2025-02-26","2025-02-27",null,false,4],["fed_assets",1,"2025-02-19","2025-02-26","2025-02-27",false,13],["fed_treasuries",1,"2025-02-19","2025-02-26","2025-02-27",false,14],["bank_reserves",1,"2025-02-19","2025-02-26","2025-02-27",false,14],["tga",1,"2025-02-19","2025-02-26","2025-02-27",false,14],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,2],["m2",2,"2024-12-31","2025-01-31","2025-02-25",false,21],["us2y",3,"2025-02-27","2025-02-28",null,false,30],["us10y",4,"2025-02-27","2025-02-28",null,false,30],["usdkrw",5,"2025-02-27","2025-02-28",null,false,30],["wti",6,"2025-02-27","2025-02-28",null,false,21],["btc",7,"2025-02-26","2025-02-27",null,false,13],["nasdaq100_futures",8,"2025-02-26","2025-02-27",null,true,21],["sp500",9,"2025-02-27","2025-02-28",null,false,30],["dow",10,"2025-02-27","2025-02-28",null,false,29],["nasdaq",11,"2025-02-27","2025-02-28",null,false,28],["nasdaq100",12,"2025-02-27","2025-02-28",null,false,30],["sox",13,"2025-02-27","2025-02-28",null,false,23],["hy_spread",14,"2025-02-27","2025-02-28",null,false,21],["vix",15,"2025-02-27","2025-02-28",null,false,30],["cnn_fear_greed",16,"2025-02-26","2025-02-27","2025-02-28",true,1],["fear_greed",17,"2025-02-26","2025-02-27",null,false,4],["margin_debt",18,"2024-11-30","2024-12-31",null,false,21],["institutional_buying",35,"2025-02-11","2025-02-18","2025-02-21",true,1],["btc_etf",20,"2025-02-26","2025-02-27",null,false,0],["sp500_forward_pe",21,"2024-11-30","2024-12-31","2025-02-01",true,13],["nasdaq100_forward_pe",22,"2024-11-30","2024-12-31","2025-02-01",true,16],["cpi_headline",23,"2024-12-01","2025-01-01","2025-02-12",false,13],["cpi_core",24,"2024-12-01","2025-01-01","2025-02-12",false,13],["ppi_headline",25,"2024-12-31","2025-01-31","2025-02-13",false,4],["ppi_core",26,"2024-12-31","2025-01-31","2025-02-13",false,4],["pce_headline",27,"2024-11-30","2024-12-31","2025-01-31",false,20],["pce_core",28,"2024-11-30","2024-12-31","2025-01-31",false,20],["dram_price",31,"2024-11-22","2024-12-31","2025-02-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":9,"valuation":14,"inflation":10},"groups":7,"min":3,"complete":15,"thin":0,"all":15},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-02-28","through":"2025-03-28","pct":0.9729,"actual":-6.2736,"hit":false,"error":7.7315,"hold":6.6935},
{"evidence":[["sofr",0,"2025-03-26","2025-03-27",null,false,4],["fed_assets",1,"2025-03-19","2025-03-26","2025-03-27",false,9],["fed_treasuries",1,"2025-03-19","2025-03-26","2025-03-27",false,10],["bank_reserves",1,"2025-03-19","2025-03-26","2025-03-27",false,10],["tga",1,"2025-03-19","2025-03-26","2025-03-27",false,10],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,2],["m2",2,"2025-01-31","2025-02-28","2025-03-25",false,18],["us2y",3,"2025-03-27","2025-03-28",null,false,30],["us10y",4,"2025-03-27","2025-03-28",null,false,30],["usdkrw",5,"2025-03-27","2025-03-28",null,false,30],["wti",6,"2025-03-27","2025-03-28",null,false,16],["btc",7,"2025-03-26","2025-03-27",null,false,8],["nasdaq100_futures",8,"2025-03-26","2025-03-27",null,true,16],["sp500",9,"2025-03-27","2025-03-28",null,false,30],["dow",10,"2025-03-27","2025-03-28",null,false,23],["nasdaq",11,"2025-03-27","2025-03-28",null,false,29],["nasdaq100",12,"2025-03-27","2025-03-28",null,false,30],["sox",13,"2025-03-27","2025-03-28",null,false,25],["hy_spread",14,"2025-03-27","2025-03-28",null,false,23],["vix",15,"2025-03-27","2025-03-28",null,false,30],["cnn_fear_greed",16,"2025-03-26","2025-03-27","2025-03-28",true,1],["fear_greed",17,"2025-03-26","2025-03-27",null,false,4],["margin_debt",18,"2024-12-31","2025-01-31",null,false,23],["institutional_buying",35,"2025-03-11","2025-03-18","2025-03-21",true,3],["btc_etf",20,"2025-03-26","2025-03-27",null,false,2],["sp500_forward_pe",21,"2024-12-31","2025-01-31","2025-03-01",true,8],["nasdaq100_forward_pe",22,"2024-12-31","2025-01-31","2025-03-01",true,13],["cpi_headline",23,"2025-01-01","2025-02-01","2025-03-12",false,13],["cpi_core",24,"2025-01-01","2025-02-01","2025-03-12",false,13],["ppi_headline",25,"2025-01-31","2025-02-28","2025-03-13",false,4],["ppi_core",26,"2025-01-31","2025-02-28","2025-03-13",false,4],["pce_headline",27,"2024-12-31","2025-01-31","2025-02-28",false,16],["pce_core",28,"2024-12-31","2025-01-31","2025-02-28",false,16],["dram_price",31,"2024-12-31","2025-01-27","2025-03-01",true,1],["nand_price",29,"2025-03-17","2025-03-24","2025-03-28",true,3]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":7,"inflation":14},"groups":6,"min":3,"complete":16,"thin":0,"all":15},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-03-28","through":"2025-04-28","pct":0.7737,"actual":-0.9351,"hit":false,"error":1.725,"hold":0.944},
{"evidence":[["srf",33,"2025-04-24","2025-04-25","2025-04-28",true,0],["sofr",0,"2025-04-24","2025-04-25",null,false,8],["fed_assets",1,"2025-04-16","2025-04-23","2025-04-24",false,18],["fed_treasuries",1,"2025-04-16","2025-04-23","2025-04-24",false,18],["bank_reserves",1,"2025-04-16","2025-04-23","2025-04-24",false,18],["tga",1,"2025-04-16","2025-04-23","2025-04-24",false,18],["m2",2,"2025-02-28","2025-03-31","2025-04-22",false,25],["us2y",3,"2025-04-25","2025-04-28",null,false,30],["us10y",4,"2025-04-25","2025-04-28",null,false,30],["usdkrw",5,"2025-04-25","2025-04-28",null,false,28],["wti",6,"2025-04-25","2025-04-28",null,false,24],["btc",7,"2025-04-26","2025-04-27",null,false,13],["nasdaq100_futures",8,"2025-04-24","2025-04-25",null,true,24],["sp500",9,"2025-04-25","2025-04-28",null,false,30],["dow",10,"2025-04-25","2025-04-28",null,false,27],["nasdaq",11,"2025-04-25","2025-04-28",null,false,29],["nasdaq100",12,"2025-04-25","2025-04-28",null,false,30],["sox",13,"2025-04-25","2025-04-28",null,false,27],["hy_spread",14,"2025-04-25","2025-04-28",null,false,27],["vix",15,"2025-04-25","2025-04-28",null,false,30],["cnn_fear_greed",16,"2025-04-24","2025-04-25","2025-04-28",true,2],["fear_greed",17,"2025-04-26","2025-04-27",null,false,9],["margin_debt",18,"2025-01-31","2025-02-28",null,false,27],["institutional_buying",35,"2025-04-15","2025-04-22","2025-04-25",true,1],["btc_etf",20,"2025-04-24","2025-04-25",null,false,0],["sp500_forward_pe",21,"2025-01-31","2025-02-28","2025-04-01",true,14],["nasdaq100_forward_pe",22,"2025-01-31","2025-02-28","2025-04-01",true,18],["cpi_headline",23,"2025-02-01","2025-03-01","2025-04-10",false,12],["cpi_core",24,"2025-02-01","2025-03-01","2025-04-10",false,12],["ppi_headline",25,"2025-02-28","2025-03-31","2025-04-11",false,9],["ppi_core",26,"2025-02-28","2025-03-31","2025-04-11",false,9],["pce_headline",27,"2025-01-31","2025-02-28","2025-03-28",false,24],["pce_core",28,"2025-01-31","2025-02-28","2025-03-28",false,24],["dram_price",31,"2025-01-27","2025-02-17","2025-04-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":3,"valuation":12,"inflation":6},"groups":7,"min":3,"complete":18,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-04-28","through":"2025-05-27","pct":0.557,"actual":7.1045,"hit":true,"error":6.1132,"hold":6.6332},
{"evidence":[["srf",33,"2025-05-22","2025-05-23","2025-05-27",true,0],["sofr",0,"2025-05-22","2025-05-23",null,false,8],["fed_assets",1,"2025-05-14","2025-05-21","2025-05-22",false,16],["fed_treasuries",1,"2025-05-14","2025-05-21","2025-05-22",false,17],["bank_reserves",1,"2025-05-14","2025-05-21","2025-05-22",false,17],["tga",1,"2025-05-14","2025-05-21","2025-05-22",false,17],["m2",2,"2025-02-28","2025-03-31","2025-04-22",false,21],["us2y",3,"2025-05-23","2025-05-27",null,false,30],["us10y",4,"2025-05-23","2025-05-27",null,false,30],["usdkrw",5,"2025-05-23","2025-05-27",null,false,30],["wti",6,"2025-05-23","2025-05-27",null,false,21],["btc",7,"2025-05-25","2025-05-26",null,false,14],["nasdaq100_futures",8,"2025-05-22","2025-05-23",null,true,20],["sp500",9,"2025-05-23","2025-05-27",null,false,30],["dow",10,"2025-05-23","2025-05-27",null,false,24],["nasdaq",11,"2025-05-23","2025-05-27",null,false,29],["nasdaq100",12,"2025-05-23","2025-05-27",null,false,30],["sox",13,"2025-05-23","2025-05-27",null,false,29],["hy_spread",14,"2025-05-26","2025-05-27",null,false,26],["vix",15,"2025-05-23","2025-05-27",null,false,30],["cnn_fear_greed",16,"2025-05-22","2025-05-23","2025-05-27",true,4],["fear_greed",17,"2025-05-25","2025-05-26",null,false,8],["margin_debt",18,"2025-02-28","2025-03-31",null,false,25],["institutional_buying",35,"2025-05-13","2025-05-20","2025-05-23",true,2],["btc_etf",20,"2025-05-22","2025-05-23",null,false,1],["sp500_forward_pe",30,"2025-05-15","2025-05-22","2025-05-23",true,4],["nasdaq100_forward_pe",22,"2025-02-28","2025-03-31","2025-05-01",true,17],["cpi_headline",23,"2025-03-01","2025-04-01","2025-05-13",false,21],["cpi_core",24,"2025-03-01","2025-04-01","2025-05-13",false,21],["ppi_headline",25,"2025-03-31","2025-04-30","2025-05-15",false,8],["ppi_core",26,"2025-03-31","2025-04-30","2025-05-15",false,8],["pce_headline",27,"2025-02-28","2025-03-31","2025-04-30",false,20],["pce_core",28,"2025-02-28","2025-03-31","2025-04-30",false,20],["dram_price",31,"2025-02-17","2025-03-26","2025-05-01",true,0],["nand_price",29,"2025-05-12","2025-05-19","2025-05-27",true,6]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":5,"valuation":13,"inflation":2},"groups":7,"min":3,"complete":17,"thin":0,"all":12},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-05-27","through":"2025-06-25","pct":0.0781,"actual":2.8813,"hit":true,"error":2.7248,"hold":2.8007},
{"evidence":[["srf",33,"2025-06-23","2025-06-24","2025-06-25",true,0],["sofr",0,"2025-06-23","2025-06-24",null,false,7],["fed_assets",1,"2025-06-11","2025-06-18","2025-06-20",false,19],["fed_treasuries",1,"2025-06-11","2025-06-18","2025-06-20",false,20],["bank_reserves",1,"2025-06-11","2025-06-18","2025-06-20",false,20],["tga",1,"2025-06-11","2025-06-18","2025-06-20",false,20],["m2",2,"2025-04-30","2025-05-31","2025-06-24",false,24],["us2y",3,"2025-06-24","2025-06-25",null,false,30],["us10y",4,"2025-06-24","2025-06-25",null,false,30],["usdkrw",5,"2025-06-24","2025-06-25",null,false,30],["wti",6,"2025-06-24","2025-06-25",null,false,24],["btc",7,"2025-06-23","2025-06-24",null,false,19],["nasdaq100_futures",8,"2025-06-23","2025-06-24",null,true,24],["sp500",9,"2025-06-24","2025-06-25",null,false,30],["dow",10,"2025-06-24","2025-06-25",null,false,28],["nasdaq",11,"2025-06-24","2025-06-25",null,false,28],["nasdaq100",12,"2025-06-24","2025-06-25",null,false,30],["sox",13,"2025-06-24","2025-06-25",null,false,27],["hy_spread",14,"2025-06-24","2025-06-25",null,false,24],["vix",15,"2025-06-24","2025-06-25",null,false,30],["cnn_fear_greed",16,"2025-06-23","2025-06-24","2025-06-25",true,3],["fear_greed",17,"2025-06-23","2025-06-24",null,false,7],["margin_debt",18,"2025-03-31","2025-04-30",null,false,24],["institutional_buying",35,"2025-06-10","2025-06-17","2025-06-23",true,2],["btc_etf",20,"2025-06-23","2025-06-24",null,false,2],["sp500_forward_pe",21,"2025-03-31","2025-04-30","2025-06-01",true,20],["nasdaq100_forward_pe",22,"2025-03-31","2025-04-30","2025-06-01",true,23],["cpi_headline",23,"2025-04-01","2025-05-01","2025-06-11",false,13],["cpi_core",24,"2025-04-01","2025-05-01","2025-06-11",false,13],["ppi_headline",25,"2025-04-30","2025-05-31","2025-06-12",false,7],["ppi_core",26,"2025-04-30","2025-05-31","2025-06-12",false,7],["pce_headline",27,"2025-03-31","2025-04-30","2025-05-30",false,24],["pce_core",28,"2025-03-31","2025-04-30","2025-05-30",false,24],["dram_price",31,"2025-03-26","2025-04-23","2025-06-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":7,"inflation":6},"groups":7,"min":3,"complete":23,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-06-25","through":"2025-07-24","pct":0.2729,"actual":4.4515,"hit":true,"error":4.0005,"hold":4.2617},
{"evidence":[["srf",33,"2025-07-22","2025-07-23","2025-07-24",true,0],["sofr",0,"2025-07-22","2025-07-23",null,false,8],["fed_assets",1,"2025-07-09","2025-07-16","2025-07-17",false,21],["fed_treasuries",1,"2025-07-09","2025-07-16","2025-07-17",false,21],["bank_reserves",1,"2025-07-09","2025-07-16","2025-07-17",false,21],["tga",1,"2025-07-09","2025-07-16","2025-07-17",false,21],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,24],["us2y",3,"2025-07-23","2025-07-24",null,false,29],["us10y",4,"2025-07-23","2025-07-24",null,false,30],["usdkrw",5,"2025-07-23","2025-07-24",null,false,29],["wti",6,"2025-07-23","2025-07-24",null,false,24],["btc",7,"2025-07-22","2025-07-23",null,false,21],["nasdaq100_futures",8,"2025-07-22","2025-07-23",null,true,24],["sp500",9,"2025-07-23","2025-07-24",null,false,30],["dow",10,"2025-07-23","2025-07-24",null,false,29],["nasdaq",11,"2025-07-23","2025-07-24",null,false,29],["nasdaq100",12,"2025-07-23","2025-07-24",null,false,30],["sox",13,"2025-07-23","2025-07-24",null,false,27],["hy_spread",14,"2025-07-23","2025-07-24",null,false,24],["vix",15,"2025-07-23","2025-07-24",null,false,30],["cnn_fear_greed",16,"2025-07-22","2025-07-23","2025-07-24",true,3],["fear_greed",17,"2025-07-22","2025-07-23",null,false,9],["margin_debt",18,"2025-04-30","2025-05-31",null,false,24],["institutional_buying",35,"2025-07-08","2025-07-15","2025-07-18",true,2],["btc_etf",20,"2025-07-22","2025-07-23",null,false,2],["sp500_forward_pe",30,"2025-07-10","2025-07-17","2025-07-18",true,8],["nasdaq100_forward_pe",22,"2025-04-30","2025-05-31","2025-07-01",true,24],["cpi_headline",23,"2025-05-01","2025-06-01","2025-07-15",false,18],["cpi_core",24,"2025-05-01","2025-06-01","2025-07-15",false,18],["ppi_headline",25,"2025-05-31","2025-06-30","2025-07-16",false,10],["ppi_core",26,"2025-05-31","2025-06-30","2025-07-16",false,10],["pce_headline",27,"2025-04-30","2025-05-31","2025-06-27",false,23],["pce_core",28,"2025-04-30","2025-05-31","2025-06-27",false,23],["dram_price",31,"2025-04-23","2025-05-30","2025-07-01",true,2],["nand_price",29,"2025-07-14","2025-07-21","2025-07-24",true,3]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":6,"inflation":2},"groups":7,"min":3,"complete":24,"thin":0,"all":12},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-07-24","through":"2025-08-21","pct":0.4395,"actual":0.1072,"hit":true,"error":0.332,"hold":0.1071},
{"evidence":[["srf",33,"2025-08-19","2025-08-20","2025-08-21",true,1],["sofr",0,"2025-08-19","2025-08-20",null,false,5],["fed_assets",1,"2025-08-06","2025-08-13","2025-08-14",false,11],["fed_treasuries",1,"2025-08-06","2025-08-13","2025-08-14",false,11],["bank_reserves",1,"2025-08-06","2025-08-13","2025-08-14",false,11],["tga",1,"2025-08-06","2025-08-13","2025-08-14",false,11],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,20],["us2y",3,"2025-08-20","2025-08-21",null,false,28],["us10y",4,"2025-08-20","2025-08-21",null,false,28],["usdkrw",5,"2025-08-20","2025-08-21",null,false,28],["wti",6,"2025-08-20","2025-08-21",null,false,20],["btc",7,"2025-08-19","2025-08-20",null,false,10],["nasdaq100_futures",8,"2025-08-19","2025-08-20",null,true,20],["sp500",9,"2025-08-20","2025-08-21",null,false,30],["dow",10,"2025-08-20","2025-08-21",null,false,27],["nasdaq",11,"2025-08-20","2025-08-21",null,false,27],["nasdaq100",12,"2025-08-20","2025-08-21",null,false,30],["sox",13,"2025-08-20","2025-08-21",null,false,25],["hy_spread",14,"2025-08-20","2025-08-21",null,false,20],["vix",15,"2025-08-20","2025-08-21",null,false,30],["cnn_fear_greed",16,"2025-08-19","2025-08-20","2025-08-21",true,2],["fear_greed",17,"2025-08-19","2025-08-20",null,false,5],["margin_debt",18,"2025-05-31","2025-06-30",null,false,20],["institutional_buying",35,"2025-08-05","2025-08-12","2025-08-15",true,3],["btc_etf",20,"2025-08-19","2025-08-20",null,false,2],["sp500_forward_pe",21,"2025-05-31","2025-06-30","2025-08-01",true,10],["nasdaq100_forward_pe",22,"2025-05-31","2025-06-30","2025-08-01",true,14],["cpi_headline",23,"2025-06-01","2025-07-01","2025-08-12",false,16],["cpi_core",24,"2025-06-01","2025-07-01","2025-08-12",false,16],["ppi_headline",25,"2025-06-30","2025-07-31","2025-08-14",false,5],["ppi_core",26,"2025-06-30","2025-07-31","2025-08-14",false,5],["pce_headline",27,"2025-05-31","2025-06-30","2025-07-31",false,20],["pce_core",28,"2025-05-31","2025-06-30","2025-07-31",false,20],["dram_price",31,"2025-05-30","2025-06-25","2025-08-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":10,"rates":1,"flows":10,"inflation":5},"groups":6,"min":2,"complete":20,"thin":0,"all":10},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-08-21","through":"2025-09-19","pct":0.1427,"actual":4.6182,"hit":true,"error":4.278,"hold":4.4144},
{"evidence":[["srf",33,"2025-09-17","2025-09-18","2025-09-19",true,0],["sofr",0,"2025-09-17","2025-09-18",null,false,9],["fed_assets",1,"2025-09-10","2025-09-17","2025-09-18",false,18],["fed_treasuries",1,"2025-09-10","2025-09-17","2025-09-18",false,18],["bank_reserves",1,"2025-09-10","2025-09-17","2025-09-18",false,18],["tga",1,"2025-09-10","2025-09-17","2025-09-18",false,18],["m2",2,"2025-06-30","2025-07-31","2025-08-26",false,21],["us2y",3,"2025-09-18","2025-09-19",null,false,29],["us10y",4,"2025-09-18","2025-09-19",null,false,29],["usdkrw",5,"2025-09-18","2025-09-19",null,false,29],["wti",6,"2025-09-18","2025-09-19",null,false,21],["btc",7,"2025-09-17","2025-09-18",null,false,17],["nasdaq100_futures",8,"2025-09-17","2025-09-18",null,true,20],["sp500",9,"2025-09-18","2025-09-19",null,false,30],["dow",10,"2025-09-18","2025-09-19",null,false,27],["nasdaq",11,"2025-09-18","2025-09-19",null,false,30],["nasdaq100",12,"2025-09-18","2025-09-19",null,false,30],["sox",13,"2025-09-18","2025-09-19",null,false,28],["hy_spread",14,"2025-09-18","2025-09-19",null,false,22],["vix",15,"2025-09-18","2025-09-19",null,false,30],["cnn_fear_greed",16,"2025-09-17","2025-09-18","2025-09-19",true,4],["fear_greed",17,"2025-09-17","2025-09-18",null,false,9],["margin_debt",18,"2025-06-30","2025-07-31",null,false,21],["institutional_buying",35,"2025-09-02","2025-09-09","2025-09-12",true,3],["btc_etf",20,"2025-09-17","2025-09-18",null,false,3],["sp500_forward_pe",21,"2025-06-30","2025-07-31","2025-09-01",true,18],["nasdaq100_forward_pe",22,"2025-06-30","2025-07-31","2025-09-01",true,20],["cpi_headline",23,"2025-07-01","2025-08-01","2025-09-11",false,19],["cpi_core",24,"2025-07-01","2025-08-01","2025-09-11",false,19],["ppi_headline",25,"2025-07-31","2025-08-31","2025-09-10",false,7],["ppi_core",26,"2025-07-31","2025-08-31","2025-09-10",false,7],["pce_headline",27,"2025-06-30","2025-07-31","2025-08-29",false,19],["pce_core",28,"2025-06-30","2025-07-31","2025-08-29",false,19],["dram_price",31,"2025-06-25","2025-07-25","2025-09-01",true,2]],"joint":{"n":30,"gaps":{"liquidity":9,"rates":1,"flows":9,"valuation":10,"inflation":4},"groups":7,"min":3,"complete":20,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-09-19","through":"2025-10-17","pct":0.1587,"actual":-0.0053,"hit":false,"error":0.164,"hold":0.0053},
{"evidence":[["srf",33,"2025-10-15","2025-10-16","2025-10-17",true,0],["sofr",0,"2025-10-15","2025-10-16",null,false,1],["fed_assets",1,"2025-10-08","2025-10-15","2025-10-16",false,9],["fed_treasuries",1,"2025-10-08","2025-10-15","2025-10-16",false,9],["bank_reserves",1,"2025-10-08","2025-10-15","2025-10-16",false,9],["tga",1,"2025-10-08","2025-10-15","2025-10-16",false,9],["m2",2,"2025-07-31","2025-08-31","2025-09-23",false,16],["us2y",3,"2025-10-16","2025-10-17",null,false,30],["us10y",4,"2025-10-16","2025-10-17",null,false,30],["usdkrw",5,"2025-10-16","2025-10-17",null,false,30],["wti",6,"2025-10-16","2025-10-17",null,false,15],["btc",7,"2025-10-15","2025-10-16",null,false,8],["nasdaq100_futures",8,"2025-10-15","2025-10-16",null,true,15],["sp500",9,"2025-10-16","2025-10-17",null,false,30],["dow",10,"2025-10-16","2025-10-17",null,false,26],["nasdaq",11,"2025-10-16","2025-10-17",null,false,30],["nasdaq100",12,"2025-10-16","2025-10-17",null,false,30],["sox",13,"2025-10-16","2025-10-17",null,false,21],["hy_spread",14,"2025-10-16","2025-10-17",null,false,16],["vix",15,"2025-10-16","2025-10-17",null,false,30],["fear_greed",17,"2025-10-15","2025-10-16",null,false,1],["margin_debt",18,"2025-07-31","2025-08-31",null,false,16],["btc_etf",20,"2025-10-15","2025-10-16",null,false,0],["sp500_forward_pe",21,"2025-07-31","2025-08-31","2025-10-01",true,8],["nasdaq100_forward_pe",22,"2025-07-31","2025-08-31","2025-10-01",true,12],["ppi_headline",25,"2025-07-31","2025-08-31","2025-09-10",false,1],["ppi_core",26,"2025-07-31","2025-08-31","2025-09-10",false,1],["pce_headline",27,"2025-07-31","2025-08-31","2025-09-26",false,15],["pce_core",28,"2025-07-31","2025-08-31","2025-09-26",false,15],["dram_price",31,"2025-07-25","2025-08-28","2025-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":14,"flows":14,"inflation":15},"groups":6,"min":3,"complete":15,"thin":0,"all":15},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","fear_greed","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-10-17","through":"2025-11-14","pct":1.2676,"actual":1.0519,"hit":true,"error":0.2134,"hold":1.041},
{"evidence":[["srf",33,"2025-11-12","2025-11-13","2025-11-14",true,0],["sofr",0,"2025-11-12","2025-11-13",null,false,5],["fed_assets",1,"2025-11-05","2025-11-12","2025-11-13",false,17],["fed_treasuries",1,"2025-11-05","2025-11-12","2025-11-13",false,17],["bank_reserves",1,"2025-11-05","2025-11-12","2025-11-13",false,17],["tga",1,"2025-11-05","2025-11-12","2025-11-13",false,17],["fed_target_range",32,"2025-09-18","2025-10-30",null,false,5],["m2",2,"2025-08-31","2025-09-30","2025-10-28",false,21],["us2y",3,"2025-11-13","2025-11-14",null,false,30],["us10y",4,"2025-11-13","2025-11-14",null,false,30],["usdkrw",5,"2025-11-13","2025-11-14",null,false,30],["wti",6,"2025-11-13","2025-11-14",null,false,21],["btc",7,"2025-11-12","2025-11-13",null,false,16],["nasdaq100_futures",8,"2025-11-12","2025-11-13",null,true,20],["sp500",9,"2025-11-13","2025-11-14",null,false,30],["dow",10,"2025-11-13","2025-11-14",null,false,27],["nasdaq",11,"2025-11-13","2025-11-14",null,false,29],["nasdaq100",12,"2025-11-13","2025-11-14",null,false,30],["sox",13,"2025-11-13","2025-11-14",null,false,26],["hy_spread",14,"2025-11-13","2025-11-14",null,false,22],["vix",15,"2025-11-13","2025-11-14",null,false,30],["cnn_fear_greed",16,"2025-11-12","2025-11-13","2025-11-14",true,4],["fear_greed",17,"2025-11-12","2025-11-13",null,false,5],["margin_debt",18,"2025-08-31","2025-09-30",null,false,22],["btc_etf",20,"2025-11-12","2025-11-13",null,false,2],["sp500_forward_pe",21,"2025-08-31","2025-09-30","2025-11-01",true,17],["nasdaq100_forward_pe",22,"2025-08-31","2025-09-30","2025-11-01",true,18],["dram_price",31,"2025-08-28","2025-09-19","2025-11-01",true,1],["nand_price",29,"2025-11-03","2025-11-10","2025-11-14",true,1]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":8,"valuation":12},"groups":6,"min":3,"complete":18,"thin":0,"all":15},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","btc_etf","dram_price","nand_price"],"n":30,"from":"2025-11-14","through":"2025-12-15","pct":0.0227,"actual":1.2236,"hit":true,"error":1.1864,"hold":1.2088},
{"evidence":[["srf",33,"2025-12-11","2025-12-12","2025-12-15",true,1],["sofr",0,"2025-12-11","2025-12-12",null,false,5],["fed_assets",1,"2025-12-03","2025-12-10","2025-12-11",false,17],["fed_treasuries",1,"2025-12-03","2025-12-10","2025-12-11",false,18],["bank_reserves",1,"2025-12-03","2025-12-10","2025-12-11",false,18],["tga",1,"2025-12-03","2025-12-10","2025-12-11",false,18],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,5],["m2",2,"2025-09-30","2025-10-31","2025-11-25",false,23],["us2y",3,"2025-12-12","2025-12-15",null,false,30],["us10y",4,"2025-12-12","2025-12-15",null,false,30],["usdkrw",5,"2025-12-12","2025-12-15",null,false,30],["wti",6,"2025-12-12","2025-12-15",null,false,23],["btc",7,"2025-12-13","2025-12-14",null,false,18],["nasdaq100_futures",8,"2025-12-11","2025-12-12",null,true,23],["sp500",9,"2025-12-12","2025-12-15",null,false,30],["dow",10,"2025-12-12","2025-12-15",null,false,29],["nasdaq",11,"2025-12-12","2025-12-15",null,false,29],["nasdaq100",12,"2025-12-12","2025-12-15",null,false,30],["sox",13,"2025-12-12","2025-12-15",null,false,26],["hy_spread",14,"2025-12-12","2025-12-15",null,false,23],["vix",15,"2025-12-12","2025-12-15",null,false,30],["cnn_fear_greed",16,"2025-12-11","2025-12-12","2025-12-15",true,2],["fear_greed",17,"2025-12-13","2025-12-14",null,false,5],["margin_debt",18,"2025-09-30","2025-10-31",null,false,23],["btc_etf",20,"2025-12-11","2025-12-12",null,false,1],["sp500_forward_pe",21,"2025-09-30","2025-10-31","2025-12-01",true,18],["nasdaq100_forward_pe",22,"2025-09-30","2025-10-31","2025-12-01",true,21],["dram_price",31,"2025-09-19","2025-10-30","2025-12-01",true,1],["nand_price",29,"2025-12-01","2025-12-08","2025-12-15",true,1]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":7,"valuation":9},"groups":6,"min":3,"complete":21,"thin":0,"all":17},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","btc_etf","dram_price","nand_price"],"n":30,"from":"2025-12-15","through":"2026-01-14","pct":0.0211,"actual":1.6151,"hit":true,"error":1.5686,"hold":1.5894},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,1],["sofr",0,"2026-01-12","2026-01-13",null,false,7],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,4],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,23],["us2y",3,"2026-01-13","2026-01-14",null,false,30],["us10y",4,"2026-01-13","2026-01-14",null,false,30],["usdkrw",5,"2026-01-13","2026-01-14",null,false,29],["wti",6,"2026-01-13","2026-01-14",null,false,23],["btc",7,"2026-01-12","2026-01-13",null,false,16],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,23],["sp500",9,"2026-01-13","2026-01-14",null,false,30],["dow",10,"2026-01-13","2026-01-14",null,false,29],["nasdaq",11,"2026-01-13","2026-01-14",null,false,30],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,30],["sox",13,"2026-01-13","2026-01-14",null,false,27],["hy_spread",14,"2026-01-13","2026-01-14",null,false,24],["vix",15,"2026-01-13","2026-01-14",null,false,30],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,2],["fear_greed",17,"2026-01-12","2026-01-13",null,false,7],["margin_debt",18,"2025-10-31","2025-11-30",null,false,24],["institutional_buying",35,"2025-12-30","2026-01-06","2026-01-09",true,0],["btc_etf",20,"2026-01-12","2026-01-13",null,false,1],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,16],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,22],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,17],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,17],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,1]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":8,"inflation":13},"groups":7,"min":3,"complete":13,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","dram_price"],"n":30,"from":"2026-01-14","through":"2026-02-12","pct":0.5027,"actual":-1.3548,"hit":false,"error":1.883,"hold":1.3734},
{"evidence":[["srf",33,"2026-02-10","2026-02-11","2026-02-12",true,1],["sofr",0,"2026-02-10","2026-02-11",null,false,2],["fed_assets",1,"2026-01-28","2026-02-04","2026-02-05",false,13],["fed_treasuries",1,"2026-01-28","2026-02-04","2026-02-05",false,13],["bank_reserves",1,"2026-01-28","2026-02-04","2026-02-05",false,13],["tga",1,"2026-01-28","2026-02-04","2026-02-05",false,13],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,3],["m2",2,"2025-11-30","2025-12-31","2026-01-27",false,19],["us2y",3,"2026-02-11","2026-02-12",null,false,30],["us10y",4,"2026-02-11","2026-02-12",null,false,30],["usdkrw",5,"2026-02-11","2026-02-12",null,false,29],["wti",6,"2026-02-11","2026-02-12",null,false,19],["btc",7,"2026-02-10","2026-02-11",null,false,12],["nasdaq100_futures",8,"2026-02-10","2026-02-11",null,true,19],["sp500",9,"2026-02-11","2026-02-12",null,false,30],["dow",10,"2026-02-11","2026-02-12",null,false,28],["nasdaq",11,"2026-02-11","2026-02-12",null,false,28],["nasdaq100",12,"2026-02-11","2026-02-12",null,false,30],["sox",13,"2026-02-11","2026-02-12",null,false,23],["hy_spread",14,"2026-02-11","2026-02-12",null,false,19],["vix",15,"2026-02-11","2026-02-12",null,false,30],["fear_greed",17,"2026-02-10","2026-02-11",null,false,2],["margin_debt",18,"2025-11-30","2025-12-31",null,false,19],["institutional_buying",35,"2026-01-27","2026-02-03","2026-02-06",true,0],["btc_etf",20,"2026-02-10","2026-02-11",null,false,1],["sp500_forward_pe",30,"2026-01-29","2026-02-05","2026-02-06",true,0],["nasdaq100_forward_pe",22,"2025-11-30","2025-12-31","2026-02-01",true,17],["ppi_headline",25,"2025-11-30","2025-12-31","2026-01-30",false,2],["ppi_core",26,"2025-11-30","2025-12-31","2026-01-30",false,2],["dram_price",31,"2025-11-28","2025-12-26","2026-02-01",true,1],["nand_price",29,"2026-02-02","2026-02-09","2026-02-12",true,0]],"joint":{"n":30,"gaps":{"liquidity":11,"flows":11,"valuation":13},"groups":6,"min":3,"complete":17,"thin":0,"all":16},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-02-12","through":"2026-03-13","pct":0.4574,"actual":-2.9354,"hit":false,"error":3.4954,"hold":3.0242},
{"evidence":[["srf",33,"2026-03-11","2026-03-12","2026-03-13",true,0],["sofr",0,"2026-03-11","2026-03-12",null,false,8],["fed_assets",1,"2026-03-04","2026-03-11","2026-03-12",false,13],["fed_treasuries",1,"2026-03-04","2026-03-11","2026-03-12",false,13],["bank_reserves",1,"2026-03-04","2026-03-11","2026-03-12",false,13],["tga",1,"2026-03-04","2026-03-11","2026-03-12",false,13],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,4],["m2",2,"2025-12-31","2026-01-31","2026-02-24",false,20],["us2y",3,"2026-03-12","2026-03-13",null,false,30],["us10y",4,"2026-03-12","2026-03-13",null,false,30],["usdkrw",5,"2026-03-12","2026-03-13",null,false,30],["wti",6,"2026-03-12","2026-03-13",null,false,20],["btc",7,"2026-03-11","2026-03-12",null,false,13],["nasdaq100_futures",8,"2026-03-11","2026-03-12",null,true,18],["sp500",9,"2026-03-12","2026-03-13",null,false,30],["dow",10,"2026-03-12","2026-03-13",null,false,28],["nasdaq",11,"2026-03-12","2026-03-13",null,false,28],["nasdaq100",12,"2026-03-12","2026-03-13",null,false,30],["sox",13,"2026-03-12","2026-03-13",null,false,23],["hy_spread",14,"2026-03-12","2026-03-13",null,false,21],["vix",15,"2026-03-12","2026-03-13",null,false,30],["fear_greed",17,"2026-03-11","2026-03-12",null,false,8],["margin_debt",18,"2025-12-31","2026-01-31",null,false,21],["institutional_buying",35,"2026-02-24","2026-03-03","2026-03-06",true,2],["btc_etf",20,"2026-03-11","2026-03-12",null,false,1],["sp500_forward_pe",21,"2025-12-31","2026-01-31","2026-03-01",true,13],["nasdaq100_forward_pe",22,"2025-12-31","2026-01-31","2026-03-01",true,13],["cpi_headline",23,"2026-01-01","2026-02-01","2026-03-11",false,16],["cpi_core",24,"2026-01-01","2026-02-01","2026-03-11",false,16],["ppi_headline",25,"2025-12-31","2026-01-31","2026-02-27",false,8],["ppi_core",26,"2025-12-31","2026-01-31","2026-02-27",false,8],["dram_price",31,"2025-12-26","2026-01-22","2026-03-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":10,"flows":9,"inflation":14},"groups":6,"min":3,"complete":10,"thin":0,"all":9},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2026-03-13","through":"2026-04-13","pct":1.7643,"actual":3.8306,"hit":true,"error":1.99,"hold":3.6892},
{"evidence":[["srf",33,"2026-04-09","2026-04-10","2026-04-13",true,0],["sofr",0,"2026-04-09","2026-04-10",null,false,9],["fed_assets",1,"2026-04-01","2026-04-08","2026-04-09",false,20],["fed_treasuries",1,"2026-04-01","2026-04-08","2026-04-09",false,20],["bank_reserves",1,"2026-04-01","2026-04-08","2026-04-09",false,20],["tga",1,"2026-04-01","2026-04-08","2026-04-09",false,20],["m2",2,"2026-01-31","2026-02-28","2026-03-24",false,25],["us2y",3,"2026-04-10","2026-04-13",null,false,29],["us10y",4,"2026-04-10","2026-04-13",null,false,30],["usdkrw",5,"2026-04-10","2026-04-13",null,false,29],["wti",6,"2026-04-10","2026-04-13",null,false,25],["btc",7,"2026-04-11","2026-04-12",null,false,18],["nasdaq100_futures",8,"2026-04-09","2026-04-10",null,true,25],["sp500",9,"2026-04-10","2026-04-13",null,false,30],["dow",10,"2026-04-10","2026-04-13",null,false,27],["nasdaq",11,"2026-04-10","2026-04-13",null,false,28],["nasdaq100",12,"2026-04-10","2026-04-13",null,false,30],["sox",13,"2026-04-10","2026-04-13",null,false,28],["hy_spread",14,"2026-04-10","2026-04-13",null,false,26],["vix",15,"2026-04-10","2026-04-13",null,false,30],["cnn_fear_greed",16,"2026-04-09","2026-04-10","2026-04-13",true,4],["fear_greed",17,"2026-04-11","2026-04-12",null,false,9],["margin_debt",18,"2026-01-31","2026-02-28",null,false,26],["institutional_buying",35,"2026-03-31","2026-04-07","2026-04-10",true,4],["btc_etf",20,"2026-04-09","2026-04-10",null,false,2],["sp500_forward_pe",21,"2026-01-31","2026-02-28","2026-04-01",true,20],["nasdaq100_forward_pe",22,"2026-01-31","2026-02-28","2026-04-01",true,21],["cpi_headline",23,"2026-02-01","2026-03-01","2026-04-10",false,22],["cpi_core",24,"2026-02-01","2026-03-01","2026-04-10",false,22],["ppi_headline",25,"2026-01-31","2026-02-28","2026-03-18",false,9],["ppi_core",26,"2026-01-31","2026-02-28","2026-03-18",false,9],["pce_headline",27,"2026-01-31","2026-02-28","2026-04-09",false,25],["pce_core",28,"2026-01-31","2026-02-28","2026-04-09",false,25],["dram_price",31,"2026-01-22","2026-02-27","2026-04-01",true,2],["nand_price",29,"2026-03-30","2026-04-06","2026-04-13",true,3]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":4,"valuation":9,"inflation":2},"groups":7,"min":3,"complete":21,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-04-13","through":"2026-05-11","pct":0.6951,"actual":7.6471,"hit":true,"error":6.4582,"hold":7.1039},
{"evidence":[["srf",33,"2026-05-07","2026-05-08","2026-05-11",true,0],["sofr",0,"2026-05-07","2026-05-08",null,false,7],["fed_assets",1,"2026-04-29","2026-05-06","2026-05-07",false,17],["fed_treasuries",1,"2026-04-29","2026-05-06","2026-05-07",false,18],["bank_reserves",1,"2026-04-29","2026-05-06","2026-05-07",false,18],["tga",1,"2026-04-29","2026-05-06","2026-05-07",false,18],["m2",2,"2026-02-28","2026-03-31","2026-04-28",false,25],["us2y",3,"2026-05-08","2026-05-11",null,false,30],["us10y",4,"2026-05-08","2026-05-11",null,false,30],["usdkrw",5,"2026-05-08","2026-05-11",null,false,30],["wti",6,"2026-05-08","2026-05-11",null,false,24],["btc",7,"2026-05-09","2026-05-10",null,false,16],["nasdaq100_futures",8,"2026-05-07","2026-05-08",null,true,24],["sp500",9,"2026-05-08","2026-05-11",null,false,30],["dow",10,"2026-05-08","2026-05-11",null,false,28],["nasdaq",11,"2026-05-08","2026-05-11",null,false,27],["nasdaq100",12,"2026-05-08","2026-05-11",null,false,30],["sox",13,"2026-05-08","2026-05-11",null,false,30],["hy_spread",14,"2026-05-08","2026-05-11",null,false,26],["vix",15,"2026-05-08","2026-05-11",null,false,30],["cnn_fear_greed",16,"2026-05-07","2026-05-08","2026-05-11",true,3],["fear_greed",17,"2026-05-09","2026-05-10",null,false,7],["margin_debt",18,"2026-02-28","2026-03-31",null,false,26],["institutional_buying",35,"2026-04-28","2026-05-05","2026-05-08",true,2],["btc_etf",20,"2026-05-07","2026-05-08",null,false,1],["sp500_forward_pe",30,"2026-04-30","2026-05-07","2026-05-08",true,5],["nasdaq100_forward_pe",22,"2026-02-28","2026-03-31","2026-05-01",true,20],["ppi_headline",25,"2026-02-28","2026-03-31","2026-04-14",false,7],["ppi_core",26,"2026-02-28","2026-03-31","2026-04-14",false,7],["pce_headline",27,"2026-02-28","2026-03-31","2026-04-30",false,20],["pce_core",28,"2026-02-28","2026-03-31","2026-04-30",false,20],["dram_price",31,"2026-02-27","2026-03-30","2026-05-01",true,0],["nand_price",29,"2026-04-27","2026-05-04","2026-05-11",true,2]],"joint":{"n":30,"gaps":{"liquidity":5,"flows":4,"valuation":10,"inflation":10},"groups":7,"min":3,"complete":16,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-05-11","through":"2026-06-09","pct":0.109,"actual":-0.3533,"hit":false,"error":0.464,"hold":0.3546},
{"evidence":[["srf",33,"2026-06-05","2026-06-08","2026-06-09",true,1],["sofr",0,"2026-06-05","2026-06-08",null,false,7],["fed_assets",1,"2026-05-27","2026-06-03","2026-06-04",false,17],["fed_treasuries",1,"2026-05-27","2026-06-03","2026-06-04",false,17],["bank_reserves",1,"2026-05-27","2026-06-03","2026-06-04",false,17],["tga",1,"2026-05-27","2026-06-03","2026-06-04",false,17],["m2",2,"2026-03-31","2026-04-30","2026-05-26",false,24],["us2y",3,"2026-06-08","2026-06-09",null,false,30],["us10y",4,"2026-06-08","2026-06-09",null,false,30],["usdkrw",5,"2026-06-08","2026-06-09",null,false,30],["wti",6,"2026-06-08","2026-06-09",null,false,24],["btc",7,"2026-06-07","2026-06-08",null,false,16],["nasdaq100_futures",8,"2026-06-05","2026-06-08",null,true,23],["sp500",9,"2026-06-08","2026-06-09",null,false,30],["dow",10,"2026-06-08","2026-06-09",null,false,28],["nasdaq",11,"2026-06-08","2026-06-09",null,false,29],["nasdaq100",12,"2026-06-08","2026-06-09",null,false,30],["sox",13,"2026-06-08","2026-06-09",null,false,26],["hy_spread",14,"2026-06-08","2026-06-09",null,false,24],["vix",15,"2026-06-08","2026-06-09",null,false,30],["fear_greed",17,"2026-06-07","2026-06-08",null,false,8],["margin_debt",18,"2026-03-31","2026-04-30",null,false,24],["institutional_buying",35,"2026-05-26","2026-06-02","2026-06-05",true,3],["btc_etf",20,"2026-06-05","2026-06-08",null,false,3],["sp500_forward_pe",30,"2026-05-28","2026-06-04","2026-06-05",true,7],["nasdaq100_forward_pe",22,"2026-03-31","2026-04-30","2026-06-01",true,19],["ppi_headline",25,"2026-03-31","2026-04-30","2026-05-13",false,7],["ppi_core",26,"2026-03-31","2026-04-30","2026-05-13",false,7],["pce_headline",27,"2026-03-31","2026-04-30","2026-05-28",false,23],["pce_core",28,"2026-03-31","2026-04-30","2026-05-28",false,23],["dram_price",31,"2026-03-30","2026-04-30","2026-06-01",true,2],["nand_price",29,"2026-05-25","2026-06-01","2026-06-09",true,3]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":6,"valuation":11,"inflation":7},"groups":7,"min":3,"complete":19,"thin":0,"all":16},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-06-09","through":"2026-07-09","pct":0.2914,"actual":2.1253,"hit":true,"error":1.7958,"hold":2.0811},
{"evidence":[["srf",33,"2026-07-07","2026-07-08","2026-07-09",true,2],["sofr",0,"2026-07-07","2026-07-08",null,false,8],["fed_assets",1,"2026-06-24","2026-07-01","2026-07-02",false,16],["fed_treasuries",1,"2026-06-24","2026-07-01","2026-07-02",false,16],["bank_reserves",1,"2026-06-24","2026-07-01","2026-07-02",false,16],["tga",1,"2026-06-24","2026-07-01","2026-07-02",false,16],["m2",2,"2026-04-30","2026-05-31","2026-06-23",false,21],["us2y",3,"2026-07-08","2026-07-09",null,false,30],["us10y",4,"2026-07-08","2026-07-09",null,false,30],["usdkrw",5,"2026-07-08","2026-07-09",null,false,30],["wti",6,"2026-07-08","2026-07-09",null,false,21],["btc",7,"2026-07-07","2026-07-08",null,false,15],["nasdaq100_futures",8,"2026-07-07","2026-07-08",null,true,21],["sp500",9,"2026-07-08","2026-07-09",null,false,30],["dow",10,"2026-07-08","2026-07-09",null,false,28],["nasdaq",11,"2026-07-08","2026-07-09",null,false,30],["nasdaq100",12,"2026-07-08","2026-07-09",null,false,30],["sox",13,"2026-07-08","2026-07-09",null,false,26],["hy_spread",14,"2026-07-08","2026-07-09",null,false,22],["vix",15,"2026-07-08","2026-07-09",null,false,30],["fear_greed",17,"2026-07-07","2026-07-08",null,false,8],["margin_debt",18,"2026-04-30","2026-05-31",null,false,21],["institutional_buying",35,"2026-06-23","2026-06-30","2026-07-06",true,4],["btc_etf",20,"2026-07-07","2026-07-08",null,false,4],["ppi_headline",25,"2026-04-30","2026-05-31","2026-06-11",false,7],["ppi_core",26,"2026-04-30","2026-05-31","2026-06-11",false,7],["pce_headline",27,"2026-04-30","2026-05-31","2026-06-25",false,17],["pce_core",28,"2026-04-30","2026-05-31","2026-06-25",false,17],["dram_price",31,"2026-04-30","2026-05-29","2026-07-01",true,4],["nand_price",29,"2026-06-29","2026-07-06","2026-07-09",true,3]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":9,"inflation":13},"groups":6,"min":3,"complete":17,"thin":0,"all":12},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-07-09","through":"2026-08-06","pct":-0.0002,"actual":2.2048,"hit":false,"error":2.1574,"hold":2.1572},
{"evidence":[["srf",33,"2026-08-04","2026-08-05","2026-08-06",true,0],["sofr",0,"2026-08-04","2026-08-05",null,false,6],["fed_assets",1,"2026-07-22","2026-07-29","2026-07-30",false,17],["fed_treasuries",1,"2026-07-22","2026-07-29","2026-07-30",false,17],["bank_reserves",1,"2026-07-22","2026-07-29","2026-07-30",false,17],["tga",1,"2026-07-22","2026-07-29","2026-07-30",false,17],["m2",2,"2026-05-31","2026-06-30","2026-07-28",false,23],["us2y",3,"2026-08-05","2026-08-06",null,false,30],["us10y",4,"2026-08-05","2026-08-06",null,false,30],["usdkrw",5,"2026-08-05","2026-08-06",null,false,30],["wti",6,"2026-08-05","2026-08-06",null,false,21],["btc",7,"2026-08-04","2026-08-05",null,false,16],["nasdaq100_futures",8,"2026-08-04","2026-08-05",null,true,21],["sp500",9,"2026-08-05","2026-08-06",null,false,30],["dow",10,"2026-08-05","2026-08-06",null,false,25],["nasdaq",11,"2026-08-05","2026-08-06",null,false,28],["nasdaq100",12,"2026-08-05","2026-08-06",null,false,30],["sox",13,"2026-08-05","2026-08-06",null,false,26],["hy_spread",14,"2026-08-05","2026-08-06",null,false,23],["vix",15,"2026-08-05","2026-08-06",null,false,30],["fear_greed",17,"2026-08-04","2026-08-05",null,false,6],["margin_debt",18,"2026-05-31","2026-06-30",null,false,23],["institutional_buying",35,"2026-07-21","2026-07-28","2026-07-31",true,3],["btc_etf",20,"2026-08-04","2026-08-05",null,false,3],["ppi_headline",25,"2026-05-31","2026-06-30","2026-07-15",false,6],["ppi_core",26,"2026-05-31","2026-06-30","2026-07-15",false,6],["pce_headline",27,"2026-05-31","2026-06-30","2026-07-30",false,22],["pce_core",28,"2026-05-31","2026-06-30","2026-07-30",false,22],["dram_price",31,"2026-05-29","2026-06-30","2026-08-01",true,2],["nand_price",29,"2026-07-27","2026-08-03","2026-08-06",true,3]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":7,"inflation":8},"groups":6,"min":3,"complete":22,"thin":0,"all":15},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-08-06","through":"2026-09-03","pct":0.297,"actual":0.4896,"hit":true,"error":0.1917,"hold":0.4872},
{"evidence":[["srf",33,"2026-09-01","2026-09-02","2026-09-03",true,0],["sofr",0,"2026-09-01","2026-09-02",null,false,1],["fed_assets",1,"2026-08-19","2026-08-26","2026-08-27",false,12],["fed_treasuries",1,"2026-08-19","2026-08-26","2026-08-27",false,12],["bank_reserves",1,"2026-08-19","2026-08-26","2026-08-27",false,12],["tga",1,"2026-08-19","2026-08-26","2026-08-27",false,12],["us2y",3,"2026-09-02","2026-09-03",null,false,30],["us10y",4,"2026-09-02","2026-09-03",null,false,30],["usdkrw",5,"2026-09-02","2026-09-03",null,false,29],["wti",6,"2026-09-02","2026-09-03",null,false,17],["btc",7,"2026-09-01","2026-09-02",null,false,11],["nasdaq100_futures",8,"2026-09-01","2026-09-02",null,true,17],["sp500",9,"2026-09-02","2026-09-03",null,false,30],["dow",10,"2026-09-02","2026-09-03",null,false,29],["nasdaq",11,"2026-09-02","2026-09-03",null,false,28],["nasdaq100",12,"2026-09-02","2026-09-03",null,false,30],["sox",13,"2026-09-02","2026-09-03",null,false,20],["hy_spread",14,"2026-09-02","2026-09-03",null,false,17],["vix",15,"2026-09-02","2026-09-03",null,false,30],["fear_greed",17,"2026-09-01","2026-09-02",null,false,1],["margin_debt",18,"2026-06-30","2026-07-31",null,false,17],["institutional_buying",35,"2026-08-18","2026-08-25","2026-08-28",true,1],["btc_etf",20,"2026-09-01","2026-09-02",null,false,1],["ppi_headline",25,"2026-06-30","2026-07-31","2026-08-13",false,1],["ppi_core",26,"2026-06-30","2026-07-31","2026-08-13",false,1],["pce_headline",27,"2026-06-30","2026-07-31","2026-08-26",false,16],["pce_core",28,"2026-06-30","2026-07-31","2026-08-26",false,16],["dram_price",34,"2026-09-01","2026-09-02","2026-09-03",true,0],["nand_price",29,"2026-08-24","2026-08-31","2026-09-03",true,0]],"joint":{"n":30,"gaps":{"flows":13,"inflation":14},"groups":5,"min":3,"complete":16,"thin":0,"all":15},"minimum":15,"direct":["us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-09-03","through":"2026-10-02","pct":0.071,"actual":-0.3225,"hit":false,"error":0.3948,"hold":0.3236},
{"evidence":[["srf",33,"2026-09-30","2026-10-01","2026-10-02",true,1],["sofr",0,"2026-09-30","2026-10-01",null,false,3],["fed_assets",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["fed_treasuries",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["bank_reserves",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["tga",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["us2y",3,"2026-10-01","2026-10-02",null,false,30],["us10y",4,"2026-10-01","2026-10-02",null,false,29],["usdkrw",5,"2026-10-01","2026-10-02",null,false,30],["wti",6,"2026-10-01","2026-10-02",null,false,17],["btc",7,"2026-09-30","2026-10-01",null,false,9],["nasdaq100_futures",8,"2026-09-30","2026-10-01",null,true,17],["sp500",9,"2026-10-01","2026-10-02",null,false,30],["dow",10,"2026-10-01","2026-10-02",null,false,28],["nasdaq",11,"2026-10-01","2026-10-02",null,false,27],["nasdaq100",12,"2026-10-01","2026-10-02",null,false,30],["sox",13,"2026-10-01","2026-10-02",null,false,22],["hy_spread",14,"2026-10-01","2026-10-02",null,false,18],["vix",15,"2026-10-01","2026-10-02",null,false,30],["fear_greed",17,"2026-09-30","2026-10-01",null,false,3],["margin_debt",18,"2026-07-31","2026-08-31",null,false,18],["institutional_buying",35,"2026-09-15","2026-09-22","2026-09-25",true,1],["btc_etf",20,"2026-09-30","2026-10-01",null,false,1],["cpi_headline",23,"2026-07-01","2026-08-01","2026-09-11",false,15],["cpi_core",24,"2026-07-01","2026-08-01","2026-09-11",false,15],["ppi_headline",25,"2026-07-31","2026-08-31","2026-09-10",false,3],["ppi_core",26,"2026-07-31","2026-08-31","2026-09-10",false,3],["pce_headline",27,"2026-07-31","2026-08-31","2026-09-30",false,16],["pce_core",28,"2026-07-31","2026-08-31","2026-09-30",false,16],["dram_price",34,"2026-09-30","2026-10-01","2026-10-02",true,0],["nand_price",29,"2026-09-21","2026-09-28","2026-10-02",true,2]],"joint":{"n":30,"gaps":{"flows":12,"inflation":9},"groups":5,"min":3,"complete":17,"thin":0,"all":8},"minimum":15,"direct":["us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-10-02","through":"2026-10-30","pct":0.3932,"actual":-1.8472,"hit":false,"error":2.2825,"hold":1.8819},
{"evidence":[["srf",33,"2026-10-28","2026-10-29","2026-10-30",true,2],["sofr",0,"2026-10-28","2026-10-29",null,false,4],["fed_assets",1,"2026-10-21","2026-10-28","2026-10-29",false,14],["fed_treasuries",1,"2026-10-21","2026-10-28","2026-10-29",false,14],["bank_reserves",1,"2026-10-21","2026-10-28","2026-10-29",false,14],["tga",1,"2026-10-21","2026-10-28","2026-10-29",false,14],["us2y",3,"2026-10-29","2026-10-30",null,false,30],["us10y",4,"2026-10-29","2026-10-30",null,false,30],["usdkrw",5,"2026-10-29","2026-10-30",null,false,30],["wti",6,"2026-10-29","2026-10-30",null,false,19],["btc",7,"2026-10-28","2026-10-29",null,false,14],["nasdaq100_futures",8,"2026-10-28","2026-10-29",null,true,19],["sp500",9,"2026-10-29","2026-10-30",null,false,30],["dow",10,"2026-10-29","2026-10-30",null,false,28],["nasdaq",11,"2026-10-29","2026-10-30",null,false,28],["nasdaq100",12,"2026-10-29","2026-10-30",null,false,30],["sox",13,"2026-10-29","2026-10-30",null,false,22],["hy_spread",14,"2026-10-29","2026-10-30",null,false,20],["vix",15,"2026-10-29","2026-10-30",null,false,30],["fear_greed",17,"2026-10-28","2026-10-29",null,false,4],["margin_debt",18,"2026-07-31","2026-08-31",null,false,20],["institutional_buying",35,"2026-10-13","2026-10-20","2026-10-23",true,3],["btc_etf",20,"2026-10-28","2026-10-29",null,false,2],["cpi_headline",23,"2026-08-01","2026-09-01","2026-10-14",false,12],["cpi_core",24,"2026-08-01","2026-09-01","2026-10-14",false,12],["ppi_headline",25,"2026-08-31","2026-09-30","2026-10-15",false,4],["ppi_core",26,"2026-08-31","2026-09-30","2026-10-15",false,4],["pce_headline",27,"2026-08-31","2026-09-30","2026-10-29",false,18],["pce_core",28,"2026-08-31","2026-09-30","2026-10-29",false,18],["dram_price",34,"2026-10-28","2026-10-29","2026-10-30",true,0],["nand_price",29,"2026-10-19","2026-10-26","2026-10-30",true,1]],"joint":{"n":30,"gaps":{"flows":10,"inflation":12},"groups":5,"min":3,"complete":18,"thin":0,"all":16},"minimum":15,"direct":["us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","fear_greed","institutional_buying","btc_etf","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-10-30","through":"2026-11-30","pct":0.424,"actual":-3.1047,"hit":false,"error":3.6418,"hold":3.2042},
{"evidence":[["srf",33,"2026-11-25","2026-11-27","2026-11-30",true,0],["sofr",0,"2026-11-25","2026-11-27",null,false,8],["fed_assets",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["fed_treasuries",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["bank_reserves",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["tga",1,"2026-11-18","2026-11-25","2026-11-27",false,18],["us2y",3,"2026-11-27","2026-11-30",null,false,30],["us10y",4,"2026-11-27","2026-11-30",null,false,30],["usdkrw",5,"2026-11-27","2026-11-30",null,false,30],["wti",6,"2026-11-27","2026-11-30",null,false,22],["btc",7,"2026-11-28","2026-11-29",null,false,15],["nasdaq100_futures",8,"2026-11-25","2026-11-27",null,true,22],["sp500",9,"2026-11-27","2026-11-30",null,false,30],["dow",10,"2026-11-27","2026-11-30",null,false,28],["nasdaq",11,"2026-11-27","2026-11-30",null,false,30],["nasdaq100",12,"2026-11-27","2026-11-30",null,false,30],["sox",13,"2026-11-27","2026-11-30",null,false,24],["hy_spread",14,"2026-11-27","2026-11-30",null,false,24],["vix",15,"2026-11-27","2026-11-30",null,false,30],["fear_greed",17,"2026-11-28","2026-11-29",null,false,9],["margin_debt",18,"2026-08-31","2026-09-30",null,false,24],["btc_etf",20,"2026-11-25","2026-11-27",null,false,2],["ppi_headline",25,"2026-09-30","2026-10-31","2026-11-13",false,9],["ppi_core",26,"2026-09-30","2026-10-31","2026-11-13",false,9],["pce_headline",27,"2026-09-30","2026-10-31","2026-11-25",false,22],["pce_core",28,"2026-09-30","2026-10-31","2026-11-25",false,22],["dram_price",31,"2026-08-31","2026-09-30","2026-11-01",true,1]],"joint":{"n":30,"gaps":{"liquidity":12,"flows":6,"inflation":8},"groups":6,"min":3,"complete":18,"thin":0,"all":15},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","btc_etf","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2026-11-30","through":"2026-12-29","pct":1.2891,"actual":0.6627,"hit":true,"error":0.6224,"hold":0.6583}],
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,5],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,18],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,18],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,18],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,18],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,23],["us2y",3,"2024-02-13","2024-02-14",null,false,30],["us10y",4,"2024-02-13","2024-02-14",null,false,30],["usdkrw",5,"2024-02-13","2024-02-14",null,false,30],["wti",6,"2024-02-13","2024-02-14",null,false,23],["btc",7,"2024-02-12","2024-02-13",null,false,16],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,22],["sp500",9,"2024-02-13","2024-02-14",null,false,30],["dow",10,"2024-02-13","2024-02-14",null,false,29],["nasdaq",11,"2024-02-13","2024-02-14",null,false,28],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,30],["sox",13,"2024-02-13","2024-02-14",null,false,28],["hy_spread",14,"2024-02-13","2024-02-14",null,false,24],["vix",15,"2024-02-13","2024-02-14",null,false,30],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,2],["fear_greed",17,"2024-02-12","2024-02-13",null,false,5],["margin_debt",18,"2023-11-30","2023-12-31",null,false,24],["institutional_buying",35,"2024-01-30","2024-02-06","2024-02-09",true,1],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,17],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,20],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,18],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,18],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,6],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,6]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":10,"inflation":12},"groups":7,"min":3,"complete":12,"thin":0,"all":10},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core"],"n":30,"from":"2024-02-14","through":"2024-05-10","pct":0.3692,"actual":4.4407,"hit":true,"error":3.8984,"hold":4.2518},
{"evidence":[["sofr",0,"2024-05-08","2024-05-09",null,false,6],["fed_assets",1,"2024-05-01","2024-05-08","2024-05-09",false,15],["fed_treasuries",1,"2024-05-01","2024-05-08","2024-05-09",false,16],["bank_reserves",1,"2024-05-01","2024-05-08","2024-05-09",false,16],["tga",1,"2024-05-01","2024-05-08","2024-05-09",false,16],["m2",2,"2024-02-29","2024-03-31","2024-04-23",false,21],["us2y",3,"2024-05-09","2024-05-10",null,false,30],["us10y",4,"2024-05-09","2024-05-10",null,false,30],["usdkrw",5,"2024-05-09","2024-05-10",null,false,29],["wti",6,"2024-05-09","2024-05-10",null,false,21],["btc",7,"2024-05-08","2024-05-09",null,false,14],["nasdaq100_futures",8,"2024-05-08","2024-05-09",null,true,20],["sp500",9,"2024-05-09","2024-05-10",null,false,30],["dow",10,"2024-05-09","2024-05-10",null,false,28],["nasdaq",11,"2024-05-09","2024-05-10",null,false,29],["nasdaq100",12,"2024-05-09","2024-05-10",null,false,30],["sox",13,"2024-05-09","2024-05-10",null,false,26],["hy_spread",14,"2024-05-09","2024-05-10",null,false,23],["vix",15,"2024-05-09","2024-05-10",null,false,30],["fear_greed",17,"2024-05-08","2024-05-09",null,false,6],["margin_debt",18,"2024-02-29","2024-03-31",null,false,22],["institutional_buying",35,"2024-04-23","2024-04-30","2024-05-03",true,0],["btc_etf",20,"2024-05-08","2024-05-09",null,false,0],["sp500_forward_pe",21,"2024-02-29","2024-03-31","2024-05-01",true,15],["nasdaq100_forward_pe",22,"2024-02-29","2024-03-31","2024-05-01",true,18],["ppi_headline",25,"2024-02-29","2024-03-31","2024-04-11",false,6],["ppi_core",26,"2024-02-29","2024-03-31","2024-04-11",false,6],["pce_headline",27,"2024-02-29","2024-03-31","2024-04-26",false,20],["pce_core",28,"2024-02-29","2024-03-31","2024-04-26",false,20],["nand_price",29,"2024-04-29","2024-05-06","2024-05-10",true,4]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":8,"valuation":12,"inflation":10},"groups":7,"min":3,"complete":17,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","btc","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","nand_price"],"n":30,"from":"2024-05-10","through":"2024-08-07","pct":0.4456,"actual":-0.4438,"hit":false,"error":0.8934,"hold":0.4458},
{"evidence":[["sofr",0,"2024-08-05","2024-08-06",null,false,4],["fed_assets",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["fed_treasuries",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["bank_reserves",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["tga",1,"2024-07-24","2024-07-31","2024-08-01",false,13],["m2",2,"2024-05-31","2024-06-30","2024-07-23",false,22],["us2y",3,"2024-08-06","2024-08-07",null,false,30],["us10y",4,"2024-08-06","2024-08-07",null,false,30],["usdkrw",5,"2024-08-06","2024-08-07",null,false,30],["wti",6,"2024-08-06","2024-08-07",null,false,22],["btc",7,"2024-08-05","2024-08-06",null,false,10],["nasdaq100_futures",8,"2024-08-05","2024-08-06",null,true,20],["sp500",9,"2024-08-06","2024-08-07",null,false,30],["dow",10,"2024-08-06","2024-08-07",null,false,26],["nasdaq",11,"2024-08-06","2024-08-07",null,false,28],["nasdaq100",12,"2024-08-06","2024-08-07",null,false,30],["sox",13,"2024-08-06","2024-08-07",null,false,27],["hy_spread",14,"2024-08-06","2024-08-07",null,false,26],["vix",15,"2024-08-06","2024-08-07",null,false,30],["cnn_fear_greed",16,"2024-08-05","2024-08-06","2024-08-07",true,2],["fear_greed",17,"2024-08-05","2024-08-06",null,false,4],["margin_debt",18,"2024-05-31","2024-06-30",null,false,26],["institutional_buying",35,"2024-07-23","2024-07-30","2024-08-02",true,1],["btc_etf",20,"2024-08-05","2024-08-06",null,false,0],["sp500_forward_pe",21,"2024-05-31","2024-06-30","2024-08-01",true,10],["nasdaq100_forward_pe",22,"2024-05-31","2024-06-30","2024-08-01",true,13],["ppi_headline",25,"2024-05-31","2024-06-30","2024-07-12",false,3],["ppi_core",26,"2024-05-31","2024-06-30","2024-07-12",false,3],["pce_headline",27,"2024-05-31","2024-06-30","2024-07-26",false,21],["pce_core",28,"2024-05-31","2024-06-30","2024-07-26",false,21],["dram_price",31,"2024-05-30","2024-06-26","2024-08-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":4,"inflation":9},"groups":6,"min":3,"complete":21,"thin":0,"all":17},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","nasdaq100_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-08-07","through":"2024-10-31","pct":1.1375,"actual":9.7307,"hit":true,"error":7.8312,"hold":8.8678},
{"evidence":[["sofr",0,"2024-10-29","2024-10-30",null,false,6],["fed_assets",1,"2024-10-16","2024-10-23","2024-10-24",false,13],["fed_treasuries",1,"2024-10-16","2024-10-23","2024-10-24",false,14],["bank_reserves",1,"2024-10-16","2024-10-23","2024-10-24",false,14],["tga",1,"2024-10-16","2024-10-23","2024-10-24",false,14],["m2",2,"2024-08-31","2024-09-30","2024-10-22",false,20],["us2y",3,"2024-10-30","2024-10-31",null,false,29],["us10y",4,"2024-10-30","2024-10-31",null,false,29],["usdkrw",5,"2024-10-30","2024-10-31",null,false,29],["wti",6,"2024-10-30","2024-10-31",null,false,20],["btc",7,"2024-10-29","2024-10-30",null,false,14],["nasdaq100_futures",8,"2024-10-29","2024-10-30",null,true,19],["sp500",9,"2024-10-30","2024-10-31",null,false,30],["dow",10,"2024-10-30","2024-10-31",null,false,27],["nasdaq",11,"2024-10-30","2024-10-31",null,false,30],["nasdaq100",12,"2024-10-30","2024-10-31",null,false,30],["sox",13,"2024-10-30","2024-10-31",null,false,25],["hy_spread",14,"2024-10-30","2024-10-31",null,false,20],["vix",15,"2024-10-30","2024-10-31",null,false,30],["cnn_fear_greed",16,"2024-10-29","2024-10-30","2024-10-31",true,2],["fear_greed",17,"2024-10-29","2024-10-30",null,false,6],["margin_debt",18,"2024-07-31","2024-08-31",null,false,20],["institutional_buying",35,"2024-10-15","2024-10-22","2024-10-25",true,1],["btc_etf",20,"2024-10-29","2024-10-30",null,false,1],["sp500_forward_pe",30,"2024-10-17","2024-10-24","2024-10-25",true,3],["nasdaq100_forward_pe",22,"2024-07-31","2024-08-31","2024-10-01",true,17],["cpi_headline",23,"2024-08-01","2024-09-01","2024-10-10",false,10],["cpi_core",24,"2024-08-01","2024-09-01","2024-10-10",false,10],["ppi_headline",25,"2024-08-31","2024-09-30","2024-10-11",false,5],["ppi_core",26,"2024-08-31","2024-09-30","2024-10-11",false,5],["pce_headline",27,"2024-07-31","2024-08-31","2024-09-27",false,19],["pce_core",28,"2024-07-31","2024-08-31","2024-09-27",false,19],["dram_price",31,"2024-07-26","2024-08-26","2024-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":10,"rates":1,"flows":10,"valuation":13,"inflation":11},"groups":7,"min":2,"complete":17,"thin":0,"all":17},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-10-31","through":"2025-01-30","pct":1.117,"actual":6.41,"hit":true,"error":4.9742,"hold":6.0239},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,9],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,4],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,24],["us2y",3,"2025-01-29","2025-01-30",null,false,30],["us10y",4,"2025-01-29","2025-01-30",null,false,28],["usdkrw",5,"2025-01-29","2025-01-30",null,false,30],["wti",6,"2025-01-29","2025-01-30",null,false,24],["btc",7,"2025-01-28","2025-01-29",null,false,15],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,24],["sp500",9,"2025-01-29","2025-01-30",null,false,30],["dow",10,"2025-01-29","2025-01-30",null,false,28],["nasdaq",11,"2025-01-29","2025-01-30",null,false,28],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,30],["sox",13,"2025-01-29","2025-01-30",null,false,28],["hy_spread",14,"2025-01-29","2025-01-30",null,false,25],["vix",15,"2025-01-29","2025-01-30",null,false,30],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,3],["fear_greed",17,"2025-01-28","2025-01-29",null,false,9],["margin_debt",18,"2024-10-31","2024-11-30",null,false,25],["institutional_buying",35,"2025-01-14","2025-01-21","2025-01-24",true,2],["btc_etf",20,"2025-01-28","2025-01-29",null,false,2],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,3],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,21],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,16],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,16],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,9],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,9],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,22],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,22],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,1],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,4]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":5,"valuation":9,"inflation":5},"groups":7,"min":3,"complete":20,"thin":0,"all":7},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-01-30","through":"2025-04-28","pct":0.6093,"actual":-8.9344,"hit":false,"error":10.48,"hold":9.8109},
{"evidence":[["srf",33,"2025-04-24","2025-04-25","2025-04-28",true,0],["sofr",0,"2025-04-24","2025-04-25",null,false,7],["fed_assets",1,"2025-04-16","2025-04-23","2025-04-24",false,19],["fed_treasuries",1,"2025-04-16","2025-04-23","2025-04-24",false,19],["bank_reserves",1,"2025-04-16","2025-04-23","2025-04-24",false,19],["tga",1,"2025-04-16","2025-04-23","2025-04-24",false,19],["m2",2,"2025-02-28","2025-03-31","2025-04-22",false,24],["us2y",3,"2025-04-25","2025-04-28",null,false,30],["us10y",4,"2025-04-25","2025-04-28",null,false,30],["usdkrw",5,"2025-04-25","2025-04-28",null,false,28],["wti",6,"2025-04-25","2025-04-28",null,false,23],["btc",7,"2025-04-26","2025-04-27",null,false,12],["nasdaq100_futures",8,"2025-04-24","2025-04-25",null,true,23],["sp500",9,"2025-04-25","2025-04-28",null,false,30],["dow",10,"2025-04-25","2025-04-28",null,false,26],["nasdaq",11,"2025-04-25","2025-04-28",null,false,29],["nasdaq100",12,"2025-04-25","2025-04-28",null,false,30],["sox",13,"2025-04-25","2025-04-28",null,false,27],["hy_spread",14,"2025-04-25","2025-04-28",null,false,27],["vix",15,"2025-04-25","2025-04-28",null,false,30],["cnn_fear_greed",16,"2025-04-24","2025-04-25","2025-04-28",true,2],["fear_greed",17,"2025-04-26","2025-04-27",null,false,8],["margin_debt",18,"2025-01-31","2025-02-28",null,false,27],["institutional_buying",35,"2025-04-15","2025-04-22","2025-04-25",true,1],["btc_etf",20,"2025-04-24","2025-04-25",null,false,0],["sp500_forward_pe",21,"2025-01-31","2025-02-28","2025-04-01",true,14],["nasdaq100_forward_pe",22,"2025-01-31","2025-02-28","2025-04-01",true,19],["cpi_headline",23,"2025-02-01","2025-03-01","2025-04-10",false,10],["cpi_core",24,"2025-02-01","2025-03-01","2025-04-10",false,10],["ppi_headline",25,"2025-02-28","2025-03-31","2025-04-11",false,8],["ppi_core",26,"2025-02-28","2025-03-31","2025-04-11",false,8],["pce_headline",27,"2025-01-31","2025-02-28","2025-03-28",false,23],["pce_core",28,"2025-01-31","2025-02-28","2025-03-28",false,23],["dram_price",31,"2025-01-27","2025-02-17","2025-04-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":3,"valuation":11,"inflation":7},"groups":7,"min":3,"complete":19,"thin":0,"all":18},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-04-28","through":"2025-07-24","pct":2.4966,"actual":15.0956,"hit":true,"error":10.9466,"hold":13.1157},
{"evidence":[["srf",33,"2025-07-22","2025-07-23","2025-07-24",true,0],["sofr",0,"2025-07-22","2025-07-23",null,false,8],["fed_assets",1,"2025-07-09","2025-07-16","2025-07-17",false,20],["fed_treasuries",1,"2025-07-09","2025-07-16","2025-07-17",false,20],["bank_reserves",1,"2025-07-09","2025-07-16","2025-07-17",false,20],["tga",1,"2025-07-09","2025-07-16","2025-07-17",false,20],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,23],["us2y",3,"2025-07-23","2025-07-24",null,false,30],["us10y",4,"2025-07-23","2025-07-24",null,false,30],["usdkrw",5,"2025-07-23","2025-07-24",null,false,30],["wti",6,"2025-07-23","2025-07-24",null,false,23],["btc",7,"2025-07-22","2025-07-23",null,false,18],["nasdaq100_futures",8,"2025-07-22","2025-07-23",null,true,23],["sp500",9,"2025-07-23","2025-07-24",null,false,30],["dow",10,"2025-07-23","2025-07-24",null,false,29],["nasdaq",11,"2025-07-23","2025-07-24",null,false,29],["nasdaq100",12,"2025-07-23","2025-07-24",null,false,30],["sox",13,"2025-07-23","2025-07-24",null,false,27],["hy_spread",14,"2025-07-23","2025-07-24",null,false,23],["vix",15,"2025-07-23","2025-07-24",null,false,30],["cnn_fear_greed",16,"2025-07-22","2025-07-23","2025-07-24",true,4],["fear_greed",17,"2025-07-22","2025-07-23",null,false,8],["margin_debt",18,"2025-04-30","2025-05-31",null,false,23],["institutional_buying",35,"2025-07-08","2025-07-15","2025-07-18",true,3],["btc_etf",20,"2025-07-22","2025-07-23",null,false,2],["sp500_forward_pe",30,"2025-07-10","2025-07-17","2025-07-18",true,4],["nasdaq100_forward_pe",22,"2025-04-30","2025-05-31","2025-07-01",true,23],["cpi_headline",23,"2025-05-01","2025-06-01","2025-07-15",false,19],["cpi_core",24,"2025-05-01","2025-06-01","2025-07-15",false,19],["ppi_headline",25,"2025-05-31","2025-06-30","2025-07-16",false,8],["ppi_core",26,"2025-05-31","2025-06-30","2025-07-16",false,8],["pce_headline",27,"2025-04-30","2025-05-31","2025-06-27",false,22],["pce_core",28,"2025-04-30","2025-05-31","2025-06-27",false,22],["dram_price",31,"2025-04-23","2025-05-30","2025-07-01",true,2],["nand_price",29,"2025-07-14","2025-07-21","2025-07-24",true,3]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":7,"valuation":7,"inflation":1},"groups":7,"min":3,"complete":23,"thin":0,"all":11},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-07-24","through":"2025-10-17","pct":0.8631,"actual":4.7249,"hit":true,"error":3.6875,"hold":4.5117},
{"evidence":[["srf",33,"2025-10-15","2025-10-16","2025-10-17",true,0],["sofr",0,"2025-10-15","2025-10-16",null,false,1],["fed_assets",1,"2025-10-08","2025-10-15","2025-10-16",false,13],["fed_treasuries",1,"2025-10-08","2025-10-15","2025-10-16",false,13],["bank_reserves",1,"2025-10-08","2025-10-15","2025-10-16",false,13],["tga",1,"2025-10-08","2025-10-15","2025-10-16",false,13],["m2",2,"2025-07-31","2025-08-31","2025-09-23",false,19],["us2y",3,"2025-10-16","2025-10-17",null,false,30],["us10y",4,"2025-10-16","2025-10-17",null,false,30],["usdkrw",5,"2025-10-16","2025-10-17",null,false,29],["wti",6,"2025-10-16","2025-10-17",null,false,18],["btc",7,"2025-10-15","2025-10-16",null,false,10],["nasdaq100_futures",8,"2025-10-15","2025-10-16",null,true,18],["sp500",9,"2025-10-16","2025-10-17",null,false,30],["dow",10,"2025-10-16","2025-10-17",null,false,27],["nasdaq",11,"2025-10-16","2025-10-17",null,false,28],["nasdaq100",12,"2025-10-16","2025-10-17",null,false,30],["sox",13,"2025-10-16","2025-10-17",null,false,23],["hy_spread",14,"2025-10-16","2025-10-17",null,false,19],["vix",15,"2025-10-16","2025-10-17",null,false,30],["fear_greed",17,"2025-10-15","2025-10-16",null,false,1],["margin_debt",18,"2025-07-31","2025-08-31",null,false,19],["btc_etf",20,"2025-10-15","2025-10-16",null,false,0],["sp500_forward_pe",21,"2025-07-31","2025-08-31","2025-10-01",true,11],["nasdaq100_forward_pe",22,"2025-07-31","2025-08-31","2025-10-01",true,15],["ppi_headline",25,"2025-07-31","2025-08-31","2025-09-10",false,1],["ppi_core",26,"2025-07-31","2025-08-31","2025-09-10",false,1],["pce_headline",27,"2025-07-31","2025-08-31","2025-09-26",false,18],["pce_core",28,"2025-07-31","2025-08-31","2025-09-26",false,18],["dram_price",31,"2025-07-25","2025-08-28","2025-10-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":11,"flows":11,"valuation":15,"inflation":12},"groups":7,"min":3,"complete":15,"thin":0,"all":15},"minimum":15,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","fear_greed","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2025-10-17","through":"2026-01-14","pct":1.8473,"actual":3.9404,"hit":true,"error":2.0137,"hold":3.791},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,1],["sofr",0,"2026-01-12","2026-01-13",null,false,7],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,17],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,3],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,22],["us2y",3,"2026-01-13","2026-01-14",null,false,30],["us10y",4,"2026-01-13","2026-01-14",null,false,30],["usdkrw",5,"2026-01-13","2026-01-14",null,false,29],["wti",6,"2026-01-13","2026-01-14",null,false,22],["btc",7,"2026-01-12","2026-01-13",null,false,15],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,22],["sp500",9,"2026-01-13","2026-01-14",null,false,30],["dow",10,"2026-01-13","2026-01-14",null,false,27],["nasdaq",11,"2026-01-13","2026-01-14",null,false,30],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,30],["sox",13,"2026-01-13","2026-01-14",null,false,27],["hy_spread",14,"2026-01-13","2026-01-14",null,false,23],["vix",15,"2026-01-13","2026-01-14",null,false,30],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,2],["fear_greed",17,"2026-01-12","2026-01-13",null,false,7],["margin_debt",18,"2025-10-31","2025-11-30",null,false,23],["institutional_buying",35,"2025-12-30","2026-01-06","2026-01-09",true,2],["btc_etf",20,"2026-01-12","2026-01-13",null,false,1],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,16],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,21],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,16],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,16],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,1]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":7,"valuation":9,"inflation":14},"groups":7,"min":3,"complete":11,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","dram_price"],"n":30,"from":"2026-01-14","through":"2026-04-13","pct":3.1148,"actual":-0.5827,"hit":false,"error":3.7192,"hold":0.5861},
{"evidence":[["srf",33,"2026-04-09","2026-04-10","2026-04-13",true,0],["sofr",0,"2026-04-09","2026-04-10",null,false,7],["fed_assets",1,"2026-04-01","2026-04-08","2026-04-09",false,16],["fed_treasuries",1,"2026-04-01","2026-04-08","2026-04-09",false,16],["bank_reserves",1,"2026-04-01","2026-04-08","2026-04-09",false,16],["tga",1,"2026-04-01","2026-04-08","2026-04-09",false,16],["m2",2,"2026-01-31","2026-02-28","2026-03-24",false,23],["us2y",3,"2026-04-10","2026-04-13",null,false,29],["us10y",4,"2026-04-10","2026-04-13",null,false,30],["usdkrw",5,"2026-04-10","2026-04-13",null,false,29],["wti",6,"2026-04-10","2026-04-13",null,false,22],["btc",7,"2026-04-11","2026-04-12",null,false,14],["nasdaq100_futures",8,"2026-04-09","2026-04-10",null,true,22],["sp500",9,"2026-04-10","2026-04-13",null,false,30],["dow",10,"2026-04-10","2026-04-13",null,false,27],["nasdaq",11,"2026-04-10","2026-04-13",null,false,28],["nasdaq100",12,"2026-04-10","2026-04-13",null,false,30],["sox",13,"2026-04-10","2026-04-13",null,false,27],["hy_spread",14,"2026-04-10","2026-04-13",null,false,24],["vix",15,"2026-04-10","2026-04-13",null,false,30],["cnn_fear_greed",16,"2026-04-09","2026-04-10","2026-04-13",true,3],["fear_greed",17,"2026-04-11","2026-04-12",null,false,7],["margin_debt",18,"2026-01-31","2026-02-28",null,false,24],["institutional_buying",35,"2026-03-31","2026-04-07","2026-04-10",true,3],["btc_etf",20,"2026-04-09","2026-04-10",null,false,2],["sp500_forward_pe",21,"2026-01-31","2026-02-28","2026-04-01",true,16],["nasdaq100_forward_pe",22,"2026-01-31","2026-02-28","2026-04-01",true,17],["cpi_headline",23,"2026-02-01","2026-03-01","2026-04-10",false,18],["cpi_core",24,"2026-02-01","2026-03-01","2026-04-10",false,18],["ppi_headline",25,"2026-01-31","2026-02-28","2026-03-18",false,7],["ppi_core",26,"2026-01-31","2026-02-28","2026-03-18",false,7],["pce_headline",27,"2026-01-31","2026-02-28","2026-04-09",false,22],["pce_core",28,"2026-01-31","2026-02-28","2026-04-09",false,22],["dram_price",31,"2026-01-22","2026-02-27","2026-04-01",true,2],["nand_price",29,"2026-03-30","2026-04-06","2026-04-13",true,3]],"joint":{"n":30,"gaps":{"liquidity":7,"flows":6,"valuation":13,"inflation":5},"groups":7,"min":3,"complete":17,"thin":0,"all":11},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-04-13","through":"2026-07-09","pct":0.3834,"actual":9.5466,"hit":true,"error":8.3647,"hold":8.7146},
{"evidence":[["srf",33,"2026-07-07","2026-07-08","2026-07-09",true,2],["sofr",0,"2026-07-07","2026-07-08",null,false,6],["fed_assets",1,"2026-06-24","2026-07-01","2026-07-02",false,15],["fed_treasuries",1,"2026-06-24","2026-07-01","2026-07-02",false,15],["bank_reserves",1,"2026-06-24","2026-07-01","2026-07-02",false,15],["tga",1,"2026-06-24","2026-07-01","2026-07-02",false,15],["m2",2,"2026-04-30","2026-05-31","2026-06-23",false,20],["us2y",3,"2026-07-08","2026-07-09",null,false,30],["us10y",4,"2026-07-08","2026-07-09",null,false,30],["usdkrw",5,"2026-07-08","2026-07-09",null,false,30],["wti",6,"2026-07-08","2026-07-09",null,false,20],["btc",7,"2026-07-07","2026-07-08",null,false,14],["nasdaq100_futures",8,"2026-07-07","2026-07-08",null,true,20],["sp500",9,"2026-07-08","2026-07-09",null,false,30],["dow",10,"2026-07-08","2026-07-09",null,false,27],["nasdaq",11,"2026-07-08","2026-07-09",null,false,30],["nasdaq100",12,"2026-07-08","2026-07-09",null,false,30],["sox",13,"2026-07-08","2026-07-09",null,false,27],["hy_spread",14,"2026-07-08","2026-07-09",null,false,22],["vix",15,"2026-07-08","2026-07-09",null,false,30],["fear_greed",17,"2026-07-07","2026-07-08",null,false,6],["margin_debt",18,"2026-04-30","2026-05-31",null,false,21],["institutional_buying",35,"2026-06-23","2026-06-30","2026-07-06",true,3],["btc_etf",20,"2026-07-07","2026-07-08",null,false,3],["ppi_headline",25,"2026-04-30","2026-05-31","2026-06-11",false,5],["ppi_core",26,"2026-04-30","2026-05-31","2026-06-11",false,5],["pce_headline",27,"2026-04-30","2026-05-31","2026-06-25",false,17],["pce_core",28,"2026-04-30","2026-05-31","2026-06-25",false,17],["dram_price",31,"2026-04-30","2026-05-29","2026-07-01",true,3],["nand_price",29,"2026-06-29","2026-07-06","2026-07-09",true,2]],"joint":{"n":30,"gaps":{"liquidity":10,"flows":9,"inflation":13},"groups":6,"min":3,"complete":17,"thin":0,"all":12},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","btc","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-07-09","through":"2026-10-02","pct":2.6038,"actual":2.3739,"hit":true,"error":0.2245,"hold":2.3189},
{"evidence":[["srf",33,"2026-09-30","2026-10-01","2026-10-02",true,1],["sofr",0,"2026-09-30","2026-10-01",null,false,4],["fed_assets",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["fed_treasuries",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["bank_reserves",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["tga",1,"2026-09-23","2026-09-30","2026-10-01",false,10],["us2y",3,"2026-10-01","2026-10-02",null,false,30],["us10y",4,"2026-10-01","2026-10-02",null,false,29],["usdkrw",5,"2026-10-01","2026-10-02",null,false,29],["wti",6,"2026-10-01","2026-10-02",null,false,17],["btc",7,"2026-09-30","2026-10-01",null,false,9],["nasdaq100_futures",8,"2026-09-30","2026-10-01",null,true,17],["sp500",9,"2026-10-01","2026-10-02",null,false,30],["dow",10,"2026-10-01","2026-10-02",null,false,28],["nasdaq",11,"2026-10-01","2026-10-02",null,false,28],["nasdaq100",12,"2026-10-01","2026-10-02",null,false,30],["sox",13,"2026-10-01","2026-10-02",null,false,22],["hy_spread",14,"2026-10-01","2026-10-02",null,false,18],["vix",15,"2026-10-01","2026-10-02",null,false,30],["fear_greed",17,"2026-09-30","2026-10-01",null,false,4],["margin_debt",18,"2026-07-31","2026-08-31",null,false,18],["institutional_buying",35,"2026-09-15","2026-09-22","2026-09-25",true,1],["btc_etf",20,"2026-09-30","2026-10-01",null,false,1],["cpi_headline",23,"2026-07-01","2026-08-01","2026-09-11",false,14],["cpi_core",24,"2026-07-01","2026-08-01","2026-09-11",false,14],["ppi_headline",25,"2026-07-31","2026-08-31","2026-09-10",false,4],["ppi_core",26,"2026-07-31","2026-08-31","2026-09-10",false,4],["pce_headline",27,"2026-07-31","2026-08-31","2026-09-30",false,16],["pce_core",28,"2026-07-31","2026-08-31","2026-09-30",false,16],["dram_price",34,"2026-09-30","2026-10-01","2026-10-02",true,0],["nand_price",29,"2026-09-21","2026-09-28","2026-10-02",true,3]],"joint":{"n":30,"gaps":{"flows":12,"inflation":14},"groups":5,"min":3,"complete":16,"thin":0,"all":13},"minimum":15,"direct":["us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fed_assets","fed_treasuries","bank_reserves","tga","btc","fear_greed","institutional_buying","btc_etf","cpi_headline","cpi_core","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-10-02","through":"2026-12-29","pct":1.6948,"actual":-4.2643,"hit":false,"error":6.2246,"hold":4.4542}],
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,6],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,16],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,16],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,16],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,16],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,21],["us2y",3,"2024-02-13","2024-02-14",null,false,30],["us10y",4,"2024-02-13","2024-02-14",null,false,30],["usdkrw",5,"2024-02-13","2024-02-14",null,false,30],["wti",6,"2024-02-13","2024-02-14",null,false,21],["btc",7,"2024-02-12","2024-02-13",null,false,14],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,20],["sp500",9,"2024-02-13","2024-02-14",null,false,30],["dow",10,"2024-02-13","2024-02-14",null,false,28],["nasdaq",11,"2024-02-13","2024-02-14",null,false,29],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,30],["sox",13,"2024-02-13","2024-02-14",null,false,27],["hy_spread",14,"2024-02-13","2024-02-14",null,false,23],["vix",15,"2024-02-13","2024-02-14",null,false,30],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,2],["fear_greed",17,"2024-02-12","2024-02-13",null,false,6],["margin_debt",18,"2023-11-30","2023-12-31",null,false,23],["institutional_buying",35,"2024-01-30","2024-02-06","2024-02-09",true,1],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,15],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,18],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,15],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,15],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,7],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,7]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":7,"valuation":12,"inflation":15},"groups":7,"min":3,"complete":9,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core"],"n":30,"from":"2024-02-14","through":"2024-08-07","pct":1.1666,"actual":3.9771,"hit":true,"error":2.703,"hold":3.825},
{"evidence":[["sofr",0,"2024-08-05","2024-08-06",null,false,6],["fed_assets",1,"2024-07-24","2024-07-31","2024-08-01",false,15],["fed_treasuries",1,"2024-07-24","2024-07-31","2024-08-01",false,15],["bank_reserves",1,"2024-07-24","2024-07-31","2024-08-01",false,15],["tga",1,"2024-07-24","2024-07-31","2024-08-01",false,15],["m2",2,"2024-05-31","2024-06-30","2024-07-23",false,22],["us2y",3,"2024-08-06","2024-08-07",null,false,29],["us10y",4,"2024-08-06","2024-08-07",null,false,29],["usdkrw",5,"2024-08-06","2024-08-07",null,false,29],["wti",6,"2024-08-06","2024-08-07",null,false,21],["btc",7,"2024-08-05","2024-08-06",null,false,11],["nasdaq100_futures",8,"2024-08-05","2024-08-06",null,true,20],["sp500",9,"2024-08-06","2024-08-07",null,false,30],["dow",10,"2024-08-06","2024-08-07",null,false,25],["nasdaq",11,"2024-08-06","2024-08-07",null,false,29],["nasdaq100",12,"2024-08-06","2024-08-07",null,false,30],["sox",13,"2024-08-06","2024-08-07",null,false,27],["hy_spread",14,"2024-08-06","2024-08-07",null,false,25],["vix",15,"2024-08-06","2024-08-07",null,false,30],["cnn_fear_greed",16,"2024-08-05","2024-08-06","2024-08-07",true,2],["fear_greed",17,"2024-08-05","2024-08-06",null,false,6],["margin_debt",18,"2024-05-31","2024-06-30",null,false,25],["institutional_buying",35,"2024-07-23","2024-07-30","2024-08-02",true,1],["btc_etf",20,"2024-08-05","2024-08-06",null,false,0],["sp500_forward_pe",21,"2024-05-31","2024-06-30","2024-08-01",true,12],["nasdaq100_forward_pe",22,"2024-05-31","2024-06-30","2024-08-01",true,17],["ppi_headline",25,"2024-05-31","2024-06-30","2024-07-12",false,5],["ppi_core",26,"2024-05-31","2024-06-30","2024-07-12",false,5],["pce_headline",27,"2024-05-31","2024-06-30","2024-07-26",false,21],["pce_core",28,"2024-05-31","2024-06-30","2024-07-26",false,21],["dram_price",31,"2024-05-30","2024-06-26","2024-08-01",true,0]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":5,"valuation":13,"inflation":9},"groups":7,"min":3,"complete":17,"thin":0,"all":14},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","pce_headline","pce_core"],"reference":["sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price"],"n":30,"from":"2024-08-07","through":"2025-01-30","pct":3.1986,"actual":16.7645,"hit":true,"error":11.6182,"hold":14.3575},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,7],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,18],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,5],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,24],["us2y",3,"2025-01-29","2025-01-30",null,false,30],["us10y",4,"2025-01-29","2025-01-30",null,false,28],["usdkrw",5,"2025-01-29","2025-01-30",null,false,30],["wti",6,"2025-01-29","2025-01-30",null,false,24],["btc",7,"2025-01-28","2025-01-29",null,false,16],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,24],["sp500",9,"2025-01-29","2025-01-30",null,false,30],["dow",10,"2025-01-29","2025-01-30",null,false,27],["nasdaq",11,"2025-01-29","2025-01-30",null,false,28],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,30],["sox",13,"2025-01-29","2025-01-30",null,false,27],["hy_spread",14,"2025-01-29","2025-01-30",null,false,25],["vix",15,"2025-01-29","2025-01-30",null,false,30],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,2],["fear_greed",17,"2025-01-28","2025-01-29",null,false,7],["margin_debt",18,"2024-10-31","2024-11-30",null,false,25],["institutional_buying",35,"2025-01-14","2025-01-21","2025-01-24",true,1],["btc_etf",20,"2025-01-28","2025-01-29",null,false,1],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,4],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,21],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,17],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,17],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,7],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,7],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,22],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,22],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,0],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,5]],"joint":{"n":30,"gaps":{"liquidity":6,"flows":5,"valuation":9,"inflation":4},"groups":7,"min":3,"complete":20,"thin":0,"all":9},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_target_range","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-01-30","through":"2025-07-24","pct":2.5851,"actual":4.8126,"hit":true,"error":2.1252,"hold":4.5916},
{"evidence":[["srf",33,"2025-07-22","2025-07-23","2025-07-24",true,0],["sofr",0,"2025-07-22","2025-07-23",null,false,6],["fed_assets",1,"2025-07-09","2025-07-16","2025-07-17",false,18],["fed_treasuries",1,"2025-07-09","2025-07-16","2025-07-17",false,18],["bank_reserves",1,"2025-07-09","2025-07-16","2025-07-17",false,18],["tga",1,"2025-07-09","2025-07-16","2025-07-17",false,18],["m2",2,"2025-05-31","2025-06-30","2025-07-22",false,22],["us2y",3,"2025-07-23","2025-07-24",null,false,30],["us10y",4,"2025-07-23","2025-07-24",null,false,30],["usdkrw",5,"2025-07-23","2025-07-24",null,false,30],["wti",6,"2025-07-23","2025-07-24",null,false,22],["btc",7,"2025-07-22","2025-07-23",null,false,15],["nasdaq100_futures",8,"2025-07-22","2025-07-23",null,true,22],["sp500",9,"2025-07-23","2025-07-24",null,false,30],["dow",10,"2025-07-23","2025-07-24",null,false,28],["nasdaq",11,"2025-07-23","2025-07-24",null,false,29],["nasdaq100",12,"2025-07-23","2025-07-24",null,false,30],["sox",13,"2025-07-23","2025-07-24",null,false,27],["hy_spread",14,"2025-07-23","2025-07-24",null,false,23],["vix",15,"2025-07-23","2025-07-24",null,false,30],["cnn_fear_greed",16,"2025-07-22","2025-07-23","2025-07-24",true,2],["fear_greed",17,"2025-07-22","2025-07-23",null,false,6],["margin_debt",18,"2025-04-30","2025-05-31",null,false,23],["institutional_buying",35,"2025-07-08","2025-07-15","2025-07-18",true,2],["btc_etf",20,"2025-07-22","2025-07-23",null,false,1],["sp500_forward_pe",30,"2025-07-10","2025-07-17","2025-07-18",true,4],["nasdaq100_forward_pe",22,"2025-04-30","2025-05-31","2025-07-01",true,20],["cpi_headline",23,"2025-05-01","2025-06-01","2025-07-15",false,18],["cpi_core",24,"2025-05-01","2025-06-01","2025-07-15",false,18],["ppi_headline",25,"2025-05-31","2025-06-30","2025-07-16",false,6],["ppi_core",26,"2025-05-31","2025-06-30","2025-07-16",false,6],["pce_headline",27,"2025-04-30","2025-05-31","2025-06-27",false,21],["pce_core",28,"2025-04-30","2025-05-31","2025-06-27",false,21],["dram_price",31,"2025-04-23","2025-05-30","2025-07-01",true,1],["nand_price",29,"2025-07-14","2025-07-21","2025-07-24",true,1]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":7,"valuation":10,"inflation":1},"groups":7,"min":3,"complete":20,"thin":0,"all":7},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["srf","sofr","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2025-07-24","through":"2026-01-14","pct":1.885,"actual":8.8515,"hit":true,"error":6.4,"hold":8.1317},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,0],["sofr",0,"2026-01-12","2026-01-13",null,false,7],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,16],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,16],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,16],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,16],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,3],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,21],["us2y",3,"2026-01-13","2026-01-14",null,false,30],["us10y",4,"2026-01-13","2026-01-14",null,false,30],["usdkrw",5,"2026-01-13","2026-01-14",null,false,29],["wti",6,"2026-01-13","2026-01-14",null,false,21],["btc",7,"2026-01-12","2026-01-13",null,false,14],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,19],["sp500",9,"2026-01-13","2026-01-14",null,false,30],["dow",10,"2026-01-13","2026-01-14",null,false,28],["nasdaq",11,"2026-01-13","2026-01-14",null,false,29],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,30],["sox",13,"2026-01-13","2026-01-14",null,false,26],["hy_spread",14,"2026-01-13","2026-01-14",null,false,23],["vix",15,"2026-01-13","2026-01-14",null,false,30],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,3],["fear_greed",17,"2026-01-12","2026-01-13",null,false,7],["margin_debt",18,"2025-10-31","2025-11-30",null,false,23],["institutional_buying",35,"2025-12-30","2026-01-06","2026-01-09",true,2],["btc_etf",20,"2026-01-12","2026-01-13",null,false,1],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,15],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,18],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,17],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,17],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,1]],"joint":{"n":30,"gaps":{"liquidity":9,"flows":7,"valuation":12,"inflation":13},"groups":7,"min":3,"complete":11,"thin":0,"all":8},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","sp500_forward_pe","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","dram_price"],"n":30,"from":"2026-01-14","through":"2026-07-09","pct":1.4147,"actual":8.9083,"hit":true,"error":6.8807,"hold":8.1796},
{"evidence":[["srf",33,"2026-07-07","2026-07-08","2026-07-09",true,1],["sofr",0,"2026-07-07","2026-07-08",null,false,7],["fed_assets",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["fed_treasuries",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["bank_reserves",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["tga",1,"2026-06-24","2026-07-01","2026-07-02",false,17],["m2",2,"2026-04-30","2026-05-31","2026-06-23",false,22],["us2y",3,"2026-07-08","2026-07-09",null,false,30],["us10y",4,"2026-07-08","2026-07-09",null,false,30],["usdkrw",5,"2026-07-08","2026-07-09",null,false,30],["wti",6,"2026-07-08","2026-07-09",null,false,22],["btc",7,"2026-07-07","2026-07-08",null,false,15],["nasdaq100_futures",8,"2026-07-07","2026-07-08",null,true,22],["sp500",9,"2026-07-08","2026-07-09",null,false,30],["dow",10,"2026-07-08","2026-07-09",null,false,29],["nasdaq",11,"2026-07-08","2026-07-09",null,false,30],["nasdaq100",12,"2026-07-08","2026-07-09",null,false,30],["sox",13,"2026-07-08","2026-07-09",null,false,27],["hy_spread",14,"2026-07-08","2026-07-09",null,false,25],["vix",15,"2026-07-08","2026-07-09",null,false,30],["fear_greed",17,"2026-07-07","2026-07-08",null,false,7],["margin_debt",18,"2026-04-30","2026-05-31",null,false,24],["institutional_buying",35,"2026-06-23","2026-06-30","2026-07-06",true,2],["btc_etf",20,"2026-07-07","2026-07-08",null,false,2],["ppi_headline",25,"2026-04-30","2026-05-31","2026-06-11",false,7],["ppi_core",26,"2026-04-30","2026-05-31","2026-06-11",false,7],["pce_headline",27,"2026-04-30","2026-05-31","2026-06-25",false,20],["pce_core",28,"2026-04-30","2026-05-31","2026-06-25",false,20],["dram_price",31,"2026-04-30","2026-05-29","2026-07-01",true,2],["nand_price",29,"2026-06-29","2026-07-06","2026-07-09",true,1]],"joint":{"n":30,"gaps":{"liquidity":8,"flows":6,"inflation":10},"groups":6,"min":3,"complete":20,"thin":0,"all":13},"minimum":15,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","btc","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","pce_headline","pce_core"],"reference":["srf","sofr","fear_greed","institutional_buying","btc_etf","ppi_headline","ppi_core","dram_price","nand_price"],"n":30,"from":"2026-07-09","through":"2026-12-29","pct":2.8719,"actual":-1.9916,"hit":false,"error":4.9624,"hold":2.0321}],
[{"evidence":[["sofr",0,"2024-02-12","2024-02-13",null,false,4],["fed_assets",1,"2024-01-31","2024-02-07","2024-02-08",false,13],["fed_treasuries",1,"2024-01-31","2024-02-07","2024-02-08",false,13],["bank_reserves",1,"2024-01-31","2024-02-07","2024-02-08",false,13],["tga",1,"2024-01-31","2024-02-07","2024-02-08",false,13],["m2",2,"2023-11-30","2023-12-31","2024-01-23",false,17],["us2y",3,"2024-02-13","2024-02-14",null,false,24],["us10y",4,"2024-02-13","2024-02-14",null,false,24],["usdkrw",5,"2024-02-13","2024-02-14",null,false,24],["wti",6,"2024-02-13","2024-02-14",null,false,17],["btc",7,"2024-02-12","2024-02-13",null,false,10],["nasdaq100_futures",8,"2024-02-12","2024-02-13",null,true,16],["sp500",9,"2024-02-13","2024-02-14",null,false,24],["dow",10,"2024-02-13","2024-02-14",null,false,22],["nasdaq",11,"2024-02-13","2024-02-14",null,false,23],["nasdaq100",12,"2024-02-13","2024-02-14",null,false,24],["sox",13,"2024-02-13","2024-02-14",null,false,21],["hy_spread",14,"2024-02-13","2024-02-14",null,false,19],["vix",15,"2024-02-13","2024-02-14",null,false,24],["cnn_fear_greed",16,"2024-02-12","2024-02-13","2024-02-14",true,2],["fear_greed",17,"2024-02-12","2024-02-13",null,false,4],["margin_debt",18,"2023-11-30","2023-12-31",null,false,19],["institutional_buying",35,"2024-01-30","2024-02-06","2024-02-09",true,0],["btc_etf",20,"2024-02-12","2024-02-13",null,false,0],["sp500_forward_pe",21,"2023-11-30","2023-12-31","2024-02-01",true,11],["nasdaq100_forward_pe",22,"2023-11-30","2023-12-31","2024-02-01",true,14],["cpi_headline",23,"2023-12-01","2024-01-01","2024-02-13",false,12],["cpi_core",24,"2023-12-01","2024-01-01","2024-02-13",false,12],["ppi_headline",25,"2023-11-30","2023-12-31","2024-01-12",false,4],["ppi_core",26,"2023-11-30","2023-12-31","2024-01-12",false,4]],"joint":{"n":24,"gaps":{"liquidity":7,"flows":5,"valuation":10,"inflation":12},"groups":7,"min":3,"complete":7,"thin":0,"all":6},"minimum":12,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["sofr","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core"],"n":24,"from":"2024-02-14","through":"2025-01-30","pct":4.1089,"actual":21.4083,"hit":true,"error":14.249,"hold":17.6333},
{"evidence":[["sofr",0,"2025-01-28","2025-01-29",null,false,5],["fed_assets",1,"2025-01-15","2025-01-22","2025-01-23",false,12],["fed_treasuries",1,"2025-01-15","2025-01-22","2025-01-23",false,12],["bank_reserves",1,"2025-01-15","2025-01-22","2025-01-23",false,12],["tga",1,"2025-01-15","2025-01-22","2025-01-23",false,12],["fed_target_range",32,"2024-11-08","2024-12-19",null,false,2],["m2",2,"2024-11-30","2024-12-31","2025-01-28",false,17],["us2y",3,"2025-01-29","2025-01-30",null,false,25],["us10y",4,"2025-01-29","2025-01-30",null,false,23],["usdkrw",5,"2025-01-29","2025-01-30",null,false,25],["wti",6,"2025-01-29","2025-01-30",null,false,16],["btc",7,"2025-01-28","2025-01-29",null,false,9],["nasdaq100_futures",8,"2025-01-28","2025-01-29",null,true,16],["sp500",9,"2025-01-29","2025-01-30",null,false,25],["dow",10,"2025-01-29","2025-01-30",null,false,22],["nasdaq",11,"2025-01-29","2025-01-30",null,false,24],["nasdaq100",12,"2025-01-29","2025-01-30",null,false,25],["sox",13,"2025-01-29","2025-01-30",null,false,21],["hy_spread",14,"2025-01-29","2025-01-30",null,false,19],["vix",15,"2025-01-29","2025-01-30",null,false,25],["cnn_fear_greed",16,"2025-01-28","2025-01-29","2025-01-30",true,1],["fear_greed",17,"2025-01-28","2025-01-29",null,false,5],["margin_debt",18,"2024-10-31","2024-11-30",null,false,19],["institutional_buying",35,"2025-01-14","2025-01-21","2025-01-24",true,0],["btc_etf",20,"2025-01-28","2025-01-29",null,false,0],["sp500_forward_pe",30,"2025-01-16","2025-01-23","2025-01-24",true,1],["nasdaq100_forward_pe",22,"2024-10-31","2024-11-30","2025-01-01",true,13],["cpi_headline",23,"2024-11-01","2024-12-01","2025-01-15",false,13],["cpi_core",24,"2024-11-01","2024-12-01","2025-01-15",false,13],["ppi_headline",25,"2024-11-30","2024-12-31","2025-01-14",false,5],["ppi_core",26,"2024-11-30","2024-12-31","2025-01-14",false,5],["pce_headline",27,"2024-10-31","2024-11-30","2024-12-20",false,16],["pce_core",28,"2024-10-31","2024-11-30","2024-12-20",false,16],["dram_price",31,"2024-10-22","2024-11-22","2025-01-01",true,0],["nand_price",29,"2025-01-20","2025-01-27","2025-01-30",true,3]],"joint":{"n":25,"gaps":{"liquidity":8,"flows":6,"valuation":12,"inflation":4},"groups":7,"min":3,"complete":13,"thin":0,"all":7},"minimum":13,"direct":["m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core","pce_headline","pce_core"],"reference":["sofr","fed_assets","fed_treasuries","bank_reserves","tga","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","ppi_headline","ppi_core","dram_price","nand_price"],"n":25,"from":"2025-01-30","through":"2026-01-14","pct":4.0662,"actual":14.09,"hit":true,"error":8.7859,"hold":12.3499},
{"evidence":[["srf",33,"2026-01-12","2026-01-13","2026-01-14",true,0],["sofr",0,"2026-01-12","2026-01-13",null,false,6],["fed_assets",1,"2025-12-31","2026-01-07","2026-01-08",false,14],["fed_treasuries",1,"2025-12-31","2026-01-07","2026-01-08",false,15],["bank_reserves",1,"2025-12-31","2026-01-07","2026-01-08",false,15],["tga",1,"2025-12-31","2026-01-07","2026-01-08",false,15],["fed_target_range",32,"2025-10-30","2025-12-11",null,false,5],["m2",2,"2025-10-31","2025-11-30","2025-12-23",false,19],["us2y",3,"2026-01-13","2026-01-14",null,false,27],["us10y",4,"2026-01-13","2026-01-14",null,false,27],["usdkrw",5,"2026-01-13","2026-01-14",null,false,27],["wti",6,"2026-01-13","2026-01-14",null,false,19],["btc",7,"2026-01-12","2026-01-13",null,false,12],["nasdaq100_futures",8,"2026-01-12","2026-01-13",null,true,17],["sp500",9,"2026-01-13","2026-01-14",null,false,27],["dow",10,"2026-01-13","2026-01-14",null,false,25],["nasdaq",11,"2026-01-13","2026-01-14",null,false,26],["nasdaq100",12,"2026-01-13","2026-01-14",null,false,27],["sox",13,"2026-01-13","2026-01-14",null,false,23],["hy_spread",14,"2026-01-13","2026-01-14",null,false,21],["vix",15,"2026-01-13","2026-01-14",null,false,27],["cnn_fear_greed",16,"2026-01-12","2026-01-13","2026-01-14",true,3],["fear_greed",17,"2026-01-12","2026-01-13",null,false,6],["margin_debt",18,"2025-10-31","2025-11-30",null,false,21],["institutional_buying",35,"2025-12-30","2026-01-06","2026-01-09",true,2],["btc_etf",20,"2026-01-12","2026-01-13",null,false,1],["sp500_forward_pe",21,"2025-10-31","2025-11-30","2026-01-01",true,13],["nasdaq100_forward_pe",22,"2025-10-31","2025-11-30","2026-01-01",true,16],["cpi_headline",23,"2025-11-01","2025-12-01","2026-01-13",false,18],["cpi_core",24,"2025-11-01","2025-12-01","2026-01-13",false,18],["dram_price",31,"2025-10-30","2025-11-28","2026-01-01",true,1]],"joint":{"n":27,"gaps":{"liquidity":8,"flows":6,"valuation":11,"inflation":9},"groups":7,"min":3,"complete":11,"thin":0,"all":10},"minimum":14,"direct":["fed_assets","fed_treasuries","bank_reserves","tga","m2","us2y","us10y","usdkrw","wti","nasdaq100_futures","sp500","dow","nasdaq","nasdaq100","sox","hy_spread","vix","margin_debt","nasdaq100_forward_pe","cpi_headline","cpi_core"],"reference":["srf","sofr","fed_target_range","btc","cnn_fear_greed","fear_greed","institutional_buying","btc_etf","sp500_forward_pe","dram_price"],"n":27,"from":"2026-01-14","through":"2026-12-29","pct":3.2897,"actual":6.7392,"hit":true,"error":3.2317,"hold":6.3137}]
];
for(const [i,p] of [...outlookStudy.NDX,...outlookStudy.SPX].entries()){
 p.prior=terms[i].at(-1);
 p.trail=terms[i].slice(0,-1);
}
