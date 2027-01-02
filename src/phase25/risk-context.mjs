// Offline reference counts only. Never use to weight forecasts.
export const riskContext={
 "NDX": {
  "asOf": "2026-12-29",
  "root": "NQ",
  "positions": [
   {
    "from": "2026-01-06",
    "to": "2026-01-13",
    "change": 1,
    "index": 1
   },
   {
    "from": "2026-01-13",
    "to": "2026-01-20",
    "change": -1,
    "index": -1
   },
   {
    "from": "2026-01-20",
    "to": "2026-01-27",
    "change": -1,
    "index": 1
   },
   {
    "from": "2026-01-27",
    "to": "2026-02-03",
    "change": -1,
    "index": -1
   },
   {
    "from": "2026-02-03",
    "to": "2026-02-10",
    "change": -1,
    "index": -1
   },
   {
    "from": "2026-02-10",
    "to": "2026-02-17",
    "change": 1,
    "index": -1
   },
   {
    "from": "2026-02-17",
    "to": "2026-02-24",
    "change": -1,
    "index": 1
   }
  ],
  "june": {
   "date": "2026-06-23",
   "firstSession": "2026-06-29",
   "netPct": 23.73
  },
  "annual": {
   "through": "2026-11-24",
   "archive": "https://github.com/nigelcc-bit/useless-data/blob/ff191dbb937cf500a7ca33fda2e5fb316cf1f628/studies/11-2026-retail-vs-funds-ai-selloff/data/raw/cftc_tff_futures_es_nq_2014_now.csv",
   "extra": "https://github.com/closeofbusiness/market-plumbing/blob/2f314da0f76df97af7bb7517f186411afc14ceb1/data/selloff_positioning/raw_tff.csv",
   "checked": "2026-12-03",
   "n": 46,
   "same": 22,
   "last": {
    "from": "2026-11-17",
    "to": "2026-11-24",
    "change": 1,
    "index": -1
   },
   "netPct": 27.29
  },
  "periods": {
   "20": {
    "cases": 24,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 10,
      "matched": 9
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 19,
      "matched": 10
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 19,
      "matched": 6
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 23,
      "matched": 11
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 23,
      "matched": 11
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 24,
      "matched": 11
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 24,
      "matched": 8
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 14,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 14,
      "matched": 2
     }
    }
   },
   "60": {
    "cases": 11,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 5,
      "matched": 4
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 9,
      "matched": 4
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 9,
      "matched": 3
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 10,
      "matched": 7
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 10,
      "matched": 2
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 11,
      "matched": 5
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 11,
      "matched": 6
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 6,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 6,
      "matched": 1
     }
    }
   },
   "120": {
    "cases": 6,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 2,
      "matched": 2
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 5,
      "matched": 3
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 5,
      "matched": 2
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 5,
      "matched": 4
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 5,
      "matched": 1
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 6,
      "matched": 4
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 6,
      "matched": 3
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 3,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 3,
      "matched": 1
     }
    }
   },
   "240": {
    "cases": 3,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 0,
      "matched": 0
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 3,
      "matched": 3
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 3,
      "matched": 1
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 3,
      "matched": 3
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 3,
      "matched": 0
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 3,
      "matched": 1
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 3,
      "matched": 2
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 2,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 2,
      "matched": 1
     }
    }
   }
  }
 },
 "SPX": {
  "asOf": "2026-12-29",
  "root": "ES",
  "positions": [
   {
    "from": "2026-01-06",
    "to": "2026-01-13",
    "change": -1,
    "index": 1
   },
   {
    "from": "2026-01-13",
    "to": "2026-01-20",
    "change": -1,
    "index": -1
   },
   {
    "from": "2026-01-20",
    "to": "2026-01-27",
    "change": 1,
    "index": 1
   },
   {
    "from": "2026-01-27",
    "to": "2026-02-03",
    "change": 1,
    "index": -1
   },
   {
    "from": "2026-02-03",
    "to": "2026-02-10",
    "change": -1,
    "index": 1
   },
   {
    "from": "2026-02-10",
    "to": "2026-02-17",
    "change": 1,
    "index": -1
   },
   {
    "from": "2026-02-17",
    "to": "2026-02-24",
    "change": 1,
    "index": 1
   }
  ],
  "june": {
   "date": "2026-06-23",
   "firstSession": "2026-06-29",
   "netPct": 50.13
  },
  "annual": {
   "through": "2026-11-24",
   "archive": "https://github.com/nigelcc-bit/useless-data/blob/ff191dbb937cf500a7ca33fda2e5fb316cf1f628/studies/11-2026-retail-vs-funds-ai-selloff/data/raw/cftc_tff_futures_es_nq_2014_now.csv",
   "extra": "https://github.com/closeofbusiness/market-plumbing/blob/2f314da0f76df97af7bb7517f186411afc14ceb1/data/selloff_positioning/raw_tff.csv",
   "checked": "2026-12-03",
   "n": 46,
   "same": 24,
   "last": {
    "from": "2026-11-17",
    "to": "2026-11-24",
    "change": 1,
    "index": -1
   },
   "netPct": 42.09
  },
  "periods": {
   "20": {
    "cases": 23,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 10,
      "matched": 9
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 19,
      "matched": 10
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 19,
      "matched": 7
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 20,
      "matched": 9
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 20,
      "matched": 8
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 23,
      "matched": 8
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 23,
      "matched": 9
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 14,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 14,
      "matched": 4
     }
    }
   },
   "60": {
    "cases": 12,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 5,
      "matched": 5
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 11,
      "matched": 7
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 11,
      "matched": 4
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 11,
      "matched": 8
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 11,
      "matched": 4
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 12,
      "matched": 6
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 12,
      "matched": 6
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 7,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 7,
      "matched": 2
     }
    }
   },
   "120": {
    "cases": 6,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 2,
      "matched": 2
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 6,
      "matched": 4
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 6,
      "matched": 2
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 6,
      "matched": 4
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 6,
      "matched": 2
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 6,
      "matched": 5
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 6,
      "matched": 3
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 3,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 3,
      "matched": 0
     }
    }
   },
   "240": {
    "cases": 3,
    "from": "2026-12-01",
    "signals": {
     "m2": {
      "source": "연준 H.6 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 1,
      "matched": 1
     },
     "pce_headline": {
      "source": "BEA PCEPI 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 3,
      "matched": 2
     },
     "pce_core": {
      "source": "BEA PCEPILFE 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 3,
      "matched": 1
     },
     "ppi_headline": {
      "source": "BLS WPUFD4 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 2,
      "matched": 1
     },
     "ppi_core": {
      "source": "BLS WPUFD49104 대안 보고 지수 · 수정 가능",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": 1,
      "linked": 2,
      "matched": 1
     },
     "margin_debt": {
      "source": "FINRA 보고 잔고 · 공개 시차 추정",
      "previous": "2026-10-31",
      "date": "2026-11-30",
      "sign": -1,
      "linked": 3,
      "matched": 1
     },
     "nasdaq100_futures": {
      "source": "Yahoo Finance NQ=F · 두 재게시본",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": -1,
      "linked": 3,
      "matched": 1
     },
     "on_rrp": {
      "source": "Federal Reserve Bank of New York via FRED · RRPONTSYD · 국채 담보 역레포 낙찰액 · 잔액 대안 · 보고 · 대안",
      "url": "https://fred.stlouisfed.org/series/RRPONTSYD",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 1,
      "matched": 0
     },
     "srf": {
      "source": "Federal Reserve Bank of New York · Overnight Repo · 모든 담보 overnight repo 낙찰 합계 · 시험 포함 · 보고 · 대안",
      "url": "https://www.newyorkfed.org/markets/desk-operations/repo",
      "notice": "© 2026 Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.",
      "previous": "2026-12-24",
      "date": "2026-12-28",
      "sign": 0,
      "linked": 1,
      "matched": 0
     }
    }
   }
  }
 }
};
