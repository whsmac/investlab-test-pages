// Independent long-window diagnostic, excluded from ranking.
export const longHistory={
 "NDX": {
  "from": "2015-07-16",
  "asOf": "2026-12-29",
  "periods": {
   "20": {
    "h": 20,
    "n": 142,
    "hold": 4.0995,
    "scores": [
     {
      "id": "risk",
      "hits": 92,
      "error": 4.1754
     },
     {
      "id": "path",
      "hits": 87,
      "error": 4.0866
     },
     {
      "id": "trend",
      "hits": 91,
      "error": 4.283
     }
    ],
    "up": 92,
    "slots": 144,
    "recentStudy": {
     "cases": 30,
     "minimum": 15,
     "ready": true,
     "inputs": [
      {
       "id": "sofr",
       "comparable": 16,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "fed_assets",
       "comparable": 29,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 26,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 29,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 30,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "fear_greed",
       "comparable": 16,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "margin_debt",
       "comparable": 30,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "pce_headline",
       "comparable": 28,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 28,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 5,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_headline",
       "comparable": 14,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_core",
       "comparable": 14,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 7,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 20,
      "n": 142,
      "hold": 4.0995,
      "scores": [
       {
        "id": "risk",
        "hits": 92,
        "error": 4.1754
       },
       {
        "id": "path",
        "hits": 87,
        "error": 4.0866
       },
       {
        "id": "trend",
        "hits": 91,
        "error": 4.283
       },
       {
        "id": "consensus",
        "hits": 87,
        "error": 4.1155
       }
      ]
     },
     "counts": {
      "margin_debt": 142,
      "us2y": 141,
      "sofr": 6,
      "us10y": 142,
      "wti": 142,
      "usdkrw": 140,
      "hy_spread": 142,
      "nasdaq100": 142,
      "sp500": 142,
      "btc_etf": 0,
      "nasdaq100_futures": 141,
      "vix": 142,
      "sox": 142,
      "nasdaq": 142,
      "dow": 142,
      "pce_headline": 125,
      "pce_core": 125,
      "m2": 106,
      "ppi_headline": 5,
      "ppi_core": 5,
      "cpi_headline": 62,
      "cpi_core": 62,
      "fed_target_range": 0,
      "fear_greed": 6,
      "btc": 142,
      "fed_assets": 141,
      "bank_reserves": 141,
      "tga": 141,
      "fed_treasuries": 141
     },
     "up": 92
    },
    "consensus": {
     "from": "2005-12-30",
     "slots": 264,
     "counts": {
      "margin_debt": 220,
      "us2y": 261,
      "sofr": 0,
      "us10y": 198,
      "wti": 194,
      "usdkrw": 260,
      "hy_spread": 221,
      "nasdaq100": 262,
      "sp500": 262,
      "btc_etf": 0,
      "nasdaq100_futures": 188,
      "vix": 262,
      "sox": 262,
      "nasdaq": 113,
      "dow": 113,
      "pce_headline": 178,
      "pce_core": 178,
      "m2": 162,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 100,
      "cpi_core": 100,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 73,
      "fed_assets": 83,
      "bank_reserves": 100,
      "tga": 100,
      "fed_treasuries": 100
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 8,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 3,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 3,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 8,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 30,
      "minimum": 15,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_assets",
        "comparable": 18,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "fed_treasuries",
        "comparable": 19,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 19,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 19,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 20,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 22,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 22,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "btc",
        "comparable": 17,
        "date": "2026-12-28",
        "previousDate": "2026-12-27"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 22,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 19,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 19,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 22,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 22,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 20,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 20,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 20,
      "n": 262,
      "hold": 4.009,
      "scores": [
       {
        "id": "risk",
        "hits": 155,
        "error": 3.9822,
        "worst": {
         "asOf": "2009-02-06",
         "date": "2009-03-09",
         "error": 22.89549843666816,
         "hold": 22.38018106842894
        },
        "better": 135,
        "tied": 0,
        "upHits": 140,
        "predictedDown": 47
       },
       {
        "id": "path",
        "hits": 155,
        "error": 4.054,
        "worst": {
         "asOf": "2009-02-06",
         "date": "2009-03-09",
         "error": 24.557631579153938,
         "hold": 22.38018106842894
        },
        "better": 135,
        "tied": 0,
        "upHits": 147,
        "predictedDown": 33
       },
       {
        "id": "trend",
        "hits": 163,
        "error": 4.0045,
        "worst": {
         "asOf": "2009-02-06",
         "date": "2009-03-09",
         "error": 21.928257108823978,
         "hold": 22.38018106842894
        },
        "better": 143,
        "tied": 0,
        "upHits": 151,
        "predictedDown": 33
       },
       {
        "id": "consensus",
        "hits": 155,
        "error": 3.9824,
        "worst": {
         "asOf": "2009-02-06",
         "date": "2009-03-09",
         "error": 23.074023987097057,
         "hold": 22.38018106842894
        },
        "better": 146,
        "tied": 0,
        "upHits": 147,
        "predictedDown": 33
       }
      ]
     },
     "up": 172,
     "declines": {
      "h": 20,
      "n": 90,
      "hold": 4.4833,
      "scores": [
       {
        "id": "risk",
        "hits": 15,
        "error": 5.8881
       },
       {
        "id": "path",
        "hits": 8,
        "error": 6.0857
       },
       {
        "id": "trend",
        "hits": 12,
        "error": 6.0988
       },
       {
        "id": "consensus",
        "hits": 8,
        "error": 5.007
       }
      ]
     },
     "range": {
      "below": 107,
      "inside": 36,
      "above": 119,
      "down": 90,
      "downBelow": 85
     },
     "warning": {
      "threshold": 3,
      "total": 262,
      "down": 90,
      "floor": {
       "hits": 68,
       "falseAlarms": 30,
       "median": 14
      },
      "base": {
       "hits": 67,
       "falseAlarms": 29,
       "median": 14
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 262,
      "down": 90,
      "floor": {
       "hits": 57,
       "falseAlarms": 24,
       "median": 12
      },
      "base": {
       "hits": 57,
       "falseAlarms": 24,
       "median": 13
      },
      "cost": {
       "prevented": 6,
       "missed": 11,
       "both": 57,
       "median": 1,
       "max": 10
      }
     }
    }
   },
   "60": {
    "h": 60,
    "n": 48,
    "hold": 6.9437,
    "scores": [
     {
      "id": "risk",
      "hits": 35,
      "error": 6.5405
     },
     {
      "id": "path",
      "hits": 36,
      "error": 6.3729
     },
     {
      "id": "trend",
      "hits": 36,
      "error": 6.8094
     }
    ],
    "up": 36,
    "slots": 48,
    "recentStudy": {
     "cases": 30,
     "minimum": 15,
     "ready": true,
     "inputs": [
      {
       "id": "sofr",
       "comparable": 15,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "fed_assets",
       "comparable": 27,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 25,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 29,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 30,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "fear_greed",
       "comparable": 16,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "margin_debt",
       "comparable": 30,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "ppi_headline",
       "comparable": 15,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-15"
      },
      {
       "id": "ppi_core",
       "comparable": 15,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-15"
      },
      {
       "id": "pce_headline",
       "comparable": 28,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 28,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 6,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 6,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 60,
      "n": 48,
      "hold": 6.9437,
      "scores": [
       {
        "id": "risk",
        "hits": 35,
        "error": 6.5405
       },
       {
        "id": "path",
        "hits": 36,
        "error": 6.3729
       },
       {
        "id": "trend",
        "hits": 36,
        "error": 6.8094
       },
       {
        "id": "consensus",
        "hits": 36,
        "error": 6.5154
       }
      ]
     },
     "counts": {
      "margin_debt": 48,
      "us2y": 47,
      "sofr": 1,
      "us10y": 48,
      "wti": 48,
      "usdkrw": 47,
      "hy_spread": 48,
      "nasdaq100": 48,
      "sp500": 48,
      "btc_etf": 0,
      "nasdaq100_futures": 47,
      "vix": 48,
      "sox": 48,
      "nasdaq": 48,
      "dow": 48,
      "pce_headline": 43,
      "pce_core": 43,
      "m2": 36,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 21,
      "cpi_core": 21,
      "fed_target_range": 0,
      "fear_greed": 1,
      "btc": 48,
      "fed_assets": 46,
      "bank_reserves": 48,
      "tga": 48,
      "fed_treasuries": 48
     },
     "up": 36
    },
    "consensus": {
     "from": "2005-12-30",
     "slots": 88,
     "counts": {
      "margin_debt": 79,
      "us2y": 87,
      "sofr": 0,
      "us10y": 66,
      "wti": 64,
      "usdkrw": 87,
      "hy_spread": 81,
      "nasdaq100": 88,
      "sp500": 88,
      "btc_etf": 0,
      "nasdaq100_futures": 62,
      "vix": 88,
      "sox": 88,
      "nasdaq": 33,
      "dow": 33,
      "pce_headline": 58,
      "pce_core": 58,
      "m2": 54,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 40,
      "cpi_core": 40,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 16,
      "fed_assets": 18,
      "bank_reserves": 31,
      "tga": 31,
      "fed_treasuries": 31
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 8,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 4,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 3,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 8,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 30,
      "minimum": 15,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_assets",
        "comparable": 17,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "fed_treasuries",
        "comparable": 18,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 18,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 18,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 21,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 21,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "btc",
        "comparable": 16,
        "date": "2026-12-28",
        "previousDate": "2026-12-27"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 21,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 18,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 18,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 25,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 21,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 21,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 60,
      "n": 88,
      "hold": 7.2687,
      "scores": [
       {
        "id": "risk",
        "hits": 65,
        "error": 6.5322,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 58.63038770610929,
         "hold": 56.47962102318145
        },
        "better": 55,
        "tied": 0,
        "upHits": 65,
        "predictedDown": 1
       },
       {
        "id": "path",
        "hits": 63,
        "error": 6.6045,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 58.32673098710082,
         "hold": 56.47962102318145
        },
        "better": 53,
        "tied": 0,
        "upHits": 63,
        "predictedDown": 3
       },
       {
        "id": "trend",
        "hits": 66,
        "error": 6.5939,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 57.360961280289956,
         "hold": 56.47962102318145
        },
        "better": 57,
        "tied": 0,
        "upHits": 65,
        "predictedDown": 2
       },
       {
        "id": "consensus",
        "hits": 63,
        "error": 6.5623,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 56.68634276099176,
         "hold": 56.47962102318145
        },
        "better": 62,
        "tied": 0,
        "upHits": 63,
        "predictedDown": 3
       }
      ]
     },
     "up": 66,
     "declines": {
      "h": 60,
      "n": 22,
      "hold": 9.0566,
      "scores": [
       {
        "id": "risk",
        "hits": 0,
        "error": 13.8639
       },
       {
        "id": "path",
        "hits": 0,
        "error": 13.3657
       },
       {
        "id": "trend",
        "hits": 1,
        "error": 13.8931
       },
       {
        "id": "consensus",
        "hits": 0,
        "error": 10.8174
       }
      ]
     },
     "range": {
      "below": 38,
      "inside": 10,
      "above": 40,
      "down": 22,
      "downBelow": 22
     },
     "warning": {
      "threshold": 3,
      "total": 88,
      "down": 22,
      "floor": {
       "hits": 21,
       "falseAlarms": 32,
       "median": 41
      },
      "base": {
       "hits": 21,
       "falseAlarms": 27,
       "median": 40
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 88,
      "down": 22,
      "floor": {
       "hits": 21,
       "falseAlarms": 26,
       "median": 40
      },
      "base": {
       "hits": 21,
       "falseAlarms": 22,
       "median": 37
      },
      "cost": {
       "prevented": 6,
       "missed": 0,
       "both": 21,
       "median": 1,
       "max": 11
      }
     }
    }
   },
   "120": {
    "h": 120,
    "n": 24,
    "hold": 10.1396,
    "scores": [
     {
      "id": "risk",
      "hits": 17,
      "error": 8.7829
     },
     {
      "id": "path",
      "hits": 17,
      "error": 9.3571
     },
     {
      "id": "trend",
      "hits": 17,
      "error": 8.6987
     }
    ],
    "up": 17,
    "slots": 24,
    "recentStudy": {
     "cases": 23,
     "minimum": 12,
     "ready": true,
     "inputs": [
      {
       "id": "fed_assets",
       "comparable": 21,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 23,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 23,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 23,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 19,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 22,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 23,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 23,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "margin_debt",
       "comparable": 23,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "pce_headline",
       "comparable": 21,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 21,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "sofr",
       "comparable": 11,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 3,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_headline",
       "comparable": 10,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_core",
       "comparable": 10,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 4,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      },
      {
       "id": "fear_greed",
       "comparable": 11,
       "previousDate": "2026-12-27",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 120,
      "n": 19,
      "hold": 10.4973,
      "scores": [
       {
        "id": "risk",
        "hits": 14,
        "error": 8.8326
       },
       {
        "id": "path",
        "hits": 14,
        "error": 9.5914
       },
       {
        "id": "trend",
        "hits": 14,
        "error": 8.3976
       },
       {
        "id": "consensus",
        "hits": 14,
        "error": 9.8829
       }
      ]
     },
     "counts": {
      "margin_debt": 19,
      "us2y": 18,
      "sofr": 2,
      "us10y": 19,
      "wti": 19,
      "usdkrw": 18,
      "hy_spread": 19,
      "nasdaq100": 19,
      "sp500": 19,
      "btc_etf": 0,
      "nasdaq100_futures": 19,
      "vix": 19,
      "sox": 19,
      "nasdaq": 19,
      "dow": 19,
      "pce_headline": 15,
      "pce_core": 15,
      "m2": 13,
      "ppi_headline": 1,
      "ppi_core": 1,
      "cpi_headline": 6,
      "cpi_core": 6,
      "fed_target_range": 0,
      "fear_greed": 2,
      "btc": 19,
      "fed_assets": 16,
      "bank_reserves": 19,
      "tga": 19,
      "fed_treasuries": 19
     },
     "up": 14
    },
    "consensus": {
     "from": "2005-12-30",
     "slots": 44,
     "counts": {
      "margin_debt": 44,
      "us2y": 43,
      "sofr": 0,
      "us10y": 33,
      "wti": 29,
      "usdkrw": 43,
      "hy_spread": 44,
      "nasdaq100": 44,
      "sp500": 44,
      "btc_etf": 0,
      "nasdaq100_futures": 29,
      "vix": 44,
      "sox": 44,
      "nasdaq": 13,
      "dow": 13,
      "pce_headline": 26,
      "pce_core": 26,
      "m2": 27,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 16,
      "cpi_core": 16,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 4,
      "fed_assets": 6,
      "bank_reserves": 11,
      "tga": 11,
      "fed_treasuries": 11
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 8,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 2,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 4,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 8,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 30,
      "minimum": 15,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_assets",
        "comparable": 17,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "fed_treasuries",
        "comparable": 18,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 18,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 18,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 18,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 21,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 21,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "btc",
        "comparable": 15,
        "date": "2026-12-28",
        "previousDate": "2026-12-27"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 21,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 18,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 18,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 22,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 22,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 120,
      "n": 44,
      "hold": 10.6509,
      "scores": [
       {
        "id": "risk",
        "hits": 31,
        "error": 9.6954,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 74.17148883483833,
         "hold": 56.41886882494005
        },
        "better": 29,
        "tied": 0,
        "upHits": 31,
        "predictedDown": 0
       },
       {
        "id": "path",
        "hits": 30,
        "error": 9.5161,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 65.87996161643288,
         "hold": 56.41886882494005
        },
        "better": 29,
        "tied": 0,
        "upHits": 30,
        "predictedDown": 1
       },
       {
        "id": "trend",
        "hits": 31,
        "error": 9.5217,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 70.25624987552384,
         "hold": 56.41886882494005
        },
        "better": 30,
        "tied": 0,
        "upHits": 31,
        "predictedDown": 0
       },
       {
        "id": "consensus",
        "hits": 30,
        "error": 9.8194,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 59.483168959366736,
         "hold": 56.41886882494005
        },
        "better": 29,
        "tied": 0,
        "upHits": 30,
        "predictedDown": 1
       }
      ]
     },
     "up": 31,
     "declines": {
      "h": 120,
      "n": 13,
      "hold": 8.757,
      "scores": [
       {
        "id": "risk",
        "hits": 0,
        "error": 20.1771
       },
       {
        "id": "path",
        "hits": 0,
        "error": 19.1403
       },
       {
        "id": "trend",
        "hits": 0,
        "error": 19.0133
       },
       {
        "id": "consensus",
        "hits": 0,
        "error": 13.9388
       }
      ]
     },
     "range": {
      "below": 17,
      "inside": 6,
      "above": 21,
      "down": 13,
      "downBelow": 13
     },
     "warning": {
      "threshold": 3,
      "total": 44,
      "down": 13,
      "floor": {
       "hits": 13,
       "falseAlarms": 21,
       "median": 96
      },
      "base": {
       "hits": 13,
       "falseAlarms": 19,
       "median": 95
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 44,
      "down": 13,
      "floor": {
       "hits": 13,
       "falseAlarms": 19,
       "median": 95
      },
      "base": {
       "hits": 12,
       "falseAlarms": 17,
       "median": 100
      },
      "cost": {
       "prevented": 2,
       "missed": 0,
       "both": 13,
       "median": 1,
       "max": 7
      }
     },
     "shifted": [
      {
       "from": "2006-02-14",
       "shift": 30,
       "h": 120,
       "n": 43,
       "hold": 12.4087,
       "scores": [
        {
         "id": "risk",
         "hits": 32,
         "error": 10.5858
        },
        {
         "id": "path",
         "hits": 32,
         "error": 10.8099
        },
        {
         "id": "trend",
         "hits": 32,
         "error": 10.299
        },
        {
         "id": "consensus",
         "hits": 32,
         "error": 11.434
        }
       ],
       "up": 32
      },
      {
       "from": "2006-03-29",
       "shift": 60,
       "h": 120,
       "n": 43,
       "hold": 11.2919,
       "scores": [
        {
         "id": "risk",
         "hits": 35,
         "error": 9.055
        },
        {
         "id": "path",
         "hits": 35,
         "error": 9.4991
        },
        {
         "id": "trend",
         "hits": 35,
         "error": 9.2161
        },
        {
         "id": "consensus",
         "hits": 35,
         "error": 9.8619
        }
       ],
       "up": 35
      },
      {
       "from": "2006-05-11",
       "shift": 90,
       "h": 120,
       "n": 43,
       "hold": 11.5716,
       "scores": [
        {
         "id": "risk",
         "hits": 33,
         "error": 10.126
        },
        {
         "id": "path",
         "hits": 33,
         "error": 10.1227
        },
        {
         "id": "trend",
         "hits": 33,
         "error": 9.3597
        },
        {
         "id": "consensus",
         "hits": 33,
         "error": 10.584
        }
       ],
       "up": 33
      }
     ]
    }
   },
   "240": {
    "h": 240,
    "n": 12,
    "hold": 16.7683,
    "scores": [
     {
      "id": "risk",
      "hits": 10,
      "error": 13.791
     },
     {
      "id": "path",
      "hits": 10,
      "error": 14.5552
     },
     {
      "id": "trend",
      "hits": 10,
      "error": 13.8154
     }
    ],
    "up": 10,
    "slots": 12,
    "recentStudy": {
     "cases": 12,
     "minimum": 10,
     "ready": true,
     "inputs": [
      {
       "id": "fed_assets",
       "comparable": 11,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 12,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 12,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 12,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 11,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 11,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 12,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "margin_debt",
       "comparable": 12,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "pce_headline",
       "comparable": 10,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 10,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "sofr",
       "comparable": 6,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 1,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_headline",
       "comparable": 5,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_core",
       "comparable": 5,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 2,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      },
      {
       "id": "fear_greed",
       "comparable": 6,
       "previousDate": "2026-12-27",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 240,
      "n": 2,
      "hold": 11.8958,
      "scores": [
       {
        "id": "risk",
        "hits": 2,
        "error": 8.3704
       },
       {
        "id": "path",
        "hits": 2,
        "error": 6.1957
       },
       {
        "id": "trend",
        "hits": 2,
        "error": 4.0946
       },
       {
        "id": "consensus",
        "hits": 2,
        "error": 4.6391
       }
      ]
     },
     "counts": {
      "margin_debt": 2,
      "us2y": 2,
      "sofr": 0,
      "us10y": 2,
      "wti": 2,
      "usdkrw": 2,
      "hy_spread": 2,
      "nasdaq100": 2,
      "sp500": 2,
      "btc_etf": 0,
      "nasdaq100_futures": 2,
      "vix": 2,
      "sox": 2,
      "nasdaq": 2,
      "dow": 2,
      "pce_headline": 1,
      "pce_core": 1,
      "m2": 1,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 0,
      "cpi_core": 0,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 2,
      "fed_assets": 2,
      "bank_reserves": 2,
      "tga": 2,
      "fed_treasuries": 2
     },
     "up": 2
    },
    "consensus": {
     "from": "2001-03-22",
     "slots": 27,
     "counts": {
      "margin_debt": 16,
      "us2y": 25,
      "sofr": 0,
      "us10y": 14,
      "wti": 13,
      "usdkrw": 25,
      "hy_spread": 16,
      "nasdaq100": 25,
      "sp500": 25,
      "btc_etf": 0,
      "nasdaq100_futures": 13,
      "vix": 25,
      "sox": 19,
      "nasdaq": 3,
      "dow": 3,
      "pce_headline": 12,
      "pce_core": 12,
      "m2": 11,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 11,
      "cpi_core": 11,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 0,
      "fed_assets": 0,
      "bank_reserves": 3,
      "tga": 3,
      "fed_treasuries": 3
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 6,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 1,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 5,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 5,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 2,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 6,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "btc",
        "comparable": 11,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 26,
      "minimum": 13,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_assets",
        "comparable": 13,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "fed_treasuries",
        "comparable": 14,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 14,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 14,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 17,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 18,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 17,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 18,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 14,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 14,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 23,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 20,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 20,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 16,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 16,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 240,
      "n": 25,
      "hold": 18.0765,
      "scores": [
       {
        "id": "risk",
        "hits": 22,
        "error": 14.324,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 116.0604230396329,
         "hold": 67.49719368505195
        },
        "better": 20,
        "tied": 0,
        "upHits": 22,
        "predictedDown": 0
       },
       {
        "id": "path",
        "hits": 22,
        "error": 16.1369,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 106.63123266618615,
         "hold": 67.49719368505195
        },
        "better": 19,
        "tied": 0,
        "upHits": 22,
        "predictedDown": 0
       },
       {
        "id": "trend",
        "hits": 22,
        "error": 15.6548,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 95.99068904995303,
         "hold": 67.49719368505195
        },
        "better": 18,
        "tied": 0,
        "upHits": 22,
        "predictedDown": 0
       },
       {
        "id": "consensus",
        "hits": 22,
        "error": 15.5987,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 89.52146678606239,
         "hold": 67.49719368505195
        },
        "better": 21,
        "tied": 0,
        "upHits": 22,
        "predictedDown": 0
       }
      ]
     },
     "up": 22,
     "declines": {
      "h": 240,
      "n": 3,
      "hold": 30.6031,
      "scores": [
       {
        "id": "risk",
        "hits": 0,
        "error": 62.0872
       },
       {
        "id": "path",
        "hits": 0,
        "error": 61.3586
       },
       {
        "id": "trend",
        "hits": 0,
        "error": 53.5177
       },
       {
        "id": "consensus",
        "hits": 0,
        "error": 49.2234
       }
      ]
     },
     "range": {
      "below": 9,
      "inside": 2,
      "above": 14,
      "down": 3,
      "downBelow": 3
     },
     "warning": {
      "threshold": 3,
      "total": 25,
      "down": 3,
      "floor": {
       "hits": 3,
       "falseAlarms": 15,
       "median": 216
      },
      "base": {
       "hits": 3,
       "falseAlarms": 15,
       "median": 215
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 25,
      "down": 3,
      "floor": {
       "hits": 3,
       "falseAlarms": 14,
       "median": 215
      },
      "base": {
       "hits": 3,
       "falseAlarms": 15,
       "median": 214
      },
      "cost": {
       "prevented": 1,
       "missed": 0,
       "both": 3,
       "median": 1,
       "max": 11
      }
     },
     "indexOnly": {
      "h": 240,
      "n": 26,
      "hold": 19.4145,
      "scores": [
       {
        "id": "risk",
        "hits": 22,
        "error": 17.858
       },
       {
        "id": "path",
        "hits": 22,
        "error": 18.7755
       },
       {
        "id": "trend",
        "hits": 22,
        "error": 18.0936
       }
      ],
      "up": 22
     },
     "shifted": [
      {
       "from": "2001-06-18",
       "shift": 60,
       "h": 240,
       "n": 24,
       "hold": 16.7589,
       "scores": [
        {
         "id": "risk",
         "hits": 20,
         "error": 14.7571
        },
        {
         "id": "path",
         "hits": 20,
         "error": 14.0731
        },
        {
         "id": "trend",
         "hits": 20,
         "error": 14.6233
        },
        {
         "id": "consensus",
         "hits": 20,
         "error": 14.7037
        }
       ],
       "up": 20
      },
      {
       "from": "2001-09-18",
       "shift": 120,
       "h": 240,
       "n": 23,
       "hold": 16.6398,
       "scores": [
        {
         "id": "risk",
         "hits": 20,
         "error": 13.2921
        },
        {
         "id": "path",
         "hits": 20,
         "error": 13.9395
        },
        {
         "id": "trend",
         "hits": 20,
         "error": 14.815
        },
        {
         "id": "consensus",
         "hits": 20,
         "error": 13.3128
        }
       ],
       "up": 20
      },
      {
       "from": "2001-12-12",
       "shift": 180,
       "h": 240,
       "n": 23,
       "hold": 16.2913,
       "scores": [
        {
         "id": "risk",
         "hits": 20,
         "error": 12.8871
        },
        {
         "id": "path",
         "hits": 20,
         "error": 13.032
        },
        {
         "id": "trend",
         "hits": 20,
         "error": 13.1991
        },
        {
         "id": "consensus",
         "hits": 20,
         "error": 13.7824
        }
       ],
       "up": 20
      }
     ]
    }
   }
  }
 },
 "SPX": {
  "from": "2015-07-16",
  "asOf": "2026-12-29",
  "periods": {
   "20": {
    "h": 20,
    "n": 143,
    "hold": 3.0308,
    "scores": [
     {
      "id": "risk",
      "hits": 87,
      "error": 3.0049
     },
     {
      "id": "path",
      "hits": 82,
      "error": 3.0726
     },
     {
      "id": "trend",
      "hits": 92,
      "error": 3.0954
     }
    ],
    "up": 93,
    "slots": 144,
    "recentStudy": {
     "cases": 30,
     "minimum": 15,
     "ready": true,
     "inputs": [
      {
       "id": "fed_assets",
       "comparable": 28,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 24,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 29,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 30,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 30,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "fear_greed",
       "comparable": 15,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "margin_debt",
       "comparable": 30,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "ppi_headline",
       "comparable": 15,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-15"
      },
      {
       "id": "ppi_core",
       "comparable": 15,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-15"
      },
      {
       "id": "pce_headline",
       "comparable": 29,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 29,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "sofr",
       "comparable": 14,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 5,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 6,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 20,
      "n": 143,
      "hold": 3.0308,
      "scores": [
       {
        "id": "risk",
        "hits": 87,
        "error": 3.0049
       },
       {
        "id": "path",
        "hits": 82,
        "error": 3.0726
       },
       {
        "id": "trend",
        "hits": 92,
        "error": 3.0954
       },
       {
        "id": "consensus",
        "hits": 81,
        "error": 3.0379
       }
      ]
     },
     "counts": {
      "margin_debt": 143,
      "us2y": 142,
      "sofr": 4,
      "us10y": 143,
      "wti": 143,
      "usdkrw": 141,
      "hy_spread": 143,
      "nasdaq100": 143,
      "sp500": 143,
      "btc_etf": 0,
      "nasdaq100_futures": 142,
      "vix": 143,
      "sox": 143,
      "nasdaq": 143,
      "dow": 143,
      "pce_headline": 126,
      "pce_core": 126,
      "m2": 107,
      "ppi_headline": 5,
      "ppi_core": 5,
      "cpi_headline": 55,
      "cpi_core": 55,
      "fed_target_range": 0,
      "fear_greed": 7,
      "btc": 143,
      "fed_assets": 142,
      "bank_reserves": 142,
      "tga": 142,
      "fed_treasuries": 142
     },
     "up": 93
    },
    "consensus": {
     "from": "2005-12-30",
     "slots": 264,
     "counts": {
      "margin_debt": 210,
      "us2y": 258,
      "sofr": 0,
      "us10y": 187,
      "wti": 169,
      "usdkrw": 257,
      "hy_spread": 217,
      "nasdaq100": 259,
      "sp500": 259,
      "btc_etf": 0,
      "nasdaq100_futures": 169,
      "vix": 259,
      "sox": 259,
      "nasdaq": 70,
      "dow": 70,
      "pce_headline": 151,
      "pce_core": 151,
      "m2": 148,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 96,
      "cpi_core": 96,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 37,
      "fed_assets": 36,
      "bank_reserves": 58,
      "tga": 58,
      "fed_treasuries": 58
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 5,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 2,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 5,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 5,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 1,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 5,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "btc",
        "comparable": 14,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fed_assets",
        "comparable": 14,
        "published": "2026-12-28",
        "previousDate": "2026-12-16",
        "date": "2026-12-23",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 30,
      "minimum": 15,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_treasuries",
        "comparable": 16,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 16,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 16,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 22,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 20,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 20,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 16,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 16,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 24,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 24,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 20,
      "n": 259,
      "hold": 3.1076,
      "scores": [
       {
        "id": "risk",
        "hits": 160,
        "error": 3.0089,
        "worst": {
         "asOf": "2009-02-06",
         "date": "2009-03-09",
         "error": 31.209058447746884,
         "hold": 28.39045392984003
        },
        "better": 150,
        "tied": 0,
        "upHits": 153,
        "predictedDown": 22
       },
       {
        "id": "path",
        "hits": 155,
        "error": 3.0113,
        "worst": {
         "asOf": "2009-02-06",
         "date": "2009-03-09",
         "error": 30.48291072792435,
         "hold": 28.39045392984003
        },
        "better": 146,
        "tied": 0,
        "upHits": 151,
        "predictedDown": 21
       },
       {
        "id": "trend",
        "hits": 160,
        "error": 2.9856,
        "worst": {
         "asOf": "2020-02-25",
         "date": "2020-03-24",
         "error": 31.569589488017826,
         "hold": 27.821334314419488
        },
        "better": 149,
        "tied": 0,
        "upHits": 145,
        "predictedDown": 38
       },
       {
        "id": "consensus",
        "hits": 156,
        "error": 3.0448,
        "worst": {
         "asOf": "2009-02-06",
         "date": "2009-03-09",
         "error": 29.06854634596947,
         "hold": 28.39045392984003
        },
        "better": 153,
        "tied": 0,
        "upHits": 151,
        "predictedDown": 22
       }
      ]
     },
     "up": 168,
     "declines": {
      "h": 20,
      "n": 91,
      "hold": 3.7181,
      "scores": [
       {
        "id": "risk",
        "hits": 7,
        "error": 4.8734
       },
       {
        "id": "path",
        "hits": 4,
        "error": 4.7342
       },
       {
        "id": "trend",
        "hits": 15,
        "error": 4.8072
       },
       {
        "id": "consensus",
        "hits": 5,
        "error": 4.0497
       }
      ]
     },
     "range": {
      "below": 102,
      "inside": 34,
      "above": 123,
      "down": 91,
      "downBelow": 91
     },
     "warning": {
      "threshold": 3,
      "total": 259,
      "down": 91,
      "floor": {
       "hits": 61,
       "falseAlarms": 24,
       "median": 13
      },
      "base": {
       "hits": 57,
       "falseAlarms": 23,
       "median": 13
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 259,
      "down": 91,
      "floor": {
       "hits": 50,
       "falseAlarms": 18,
       "median": 12.5
      },
      "base": {
       "hits": 49,
       "falseAlarms": 18,
       "median": 12
      },
      "cost": {
       "prevented": 6,
       "missed": 11,
       "both": 50,
       "median": 1,
       "max": 9
      }
     }
    }
   },
   "60": {
    "h": 60,
    "n": 48,
    "hold": 5.2444,
    "scores": [
     {
      "id": "risk",
      "hits": 34,
      "error": 4.6112
     },
     {
      "id": "path",
      "hits": 35,
      "error": 4.7791
     },
     {
      "id": "trend",
      "hits": 35,
      "error": 4.6661
     }
    ],
    "up": 35,
    "slots": 48,
    "recentStudy": {
     "cases": 30,
     "minimum": 15,
     "ready": true,
     "inputs": [
      {
       "id": "sofr",
       "comparable": 15,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "fed_assets",
       "comparable": 27,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 30,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 26,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 29,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 29,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 30,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 30,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "fear_greed",
       "comparable": 16,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "margin_debt",
       "comparable": 30,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "pce_headline",
       "comparable": 28,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 28,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 5,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_headline",
       "comparable": 14,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_core",
       "comparable": 14,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 7,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 60,
      "n": 48,
      "hold": 5.2444,
      "scores": [
       {
        "id": "risk",
        "hits": 34,
        "error": 4.6112
       },
       {
        "id": "path",
        "hits": 35,
        "error": 4.7791
       },
       {
        "id": "trend",
        "hits": 35,
        "error": 4.6661
       },
       {
        "id": "consensus",
        "hits": 34,
        "error": 4.8675
       }
      ]
     },
     "counts": {
      "margin_debt": 48,
      "us2y": 47,
      "sofr": 2,
      "us10y": 48,
      "wti": 48,
      "usdkrw": 47,
      "hy_spread": 48,
      "nasdaq100": 48,
      "sp500": 48,
      "btc_etf": 0,
      "nasdaq100_futures": 47,
      "vix": 48,
      "sox": 48,
      "nasdaq": 48,
      "dow": 48,
      "pce_headline": 43,
      "pce_core": 43,
      "m2": 36,
      "ppi_headline": 1,
      "ppi_core": 1,
      "cpi_headline": 16,
      "cpi_core": 16,
      "fed_target_range": 0,
      "fear_greed": 2,
      "btc": 48,
      "fed_assets": 44,
      "bank_reserves": 48,
      "tga": 48,
      "fed_treasuries": 48
     },
     "up": 35
    },
    "consensus": {
     "from": "2005-12-30",
     "slots": 88,
     "counts": {
      "margin_debt": 83,
      "us2y": 86,
      "sofr": 0,
      "us10y": 66,
      "wti": 52,
      "usdkrw": 86,
      "hy_spread": 85,
      "nasdaq100": 87,
      "sp500": 87,
      "btc_etf": 0,
      "nasdaq100_futures": 56,
      "vix": 87,
      "sox": 87,
      "nasdaq": 21,
      "dow": 21,
      "pce_headline": 51,
      "pce_core": 51,
      "m2": 51,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 35,
      "cpi_core": 35,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 7,
      "fed_assets": 7,
      "bank_reserves": 16,
      "tga": 16,
      "fed_treasuries": 16
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 6,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 3,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 6,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 6,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 1,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 6,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "btc",
        "comparable": 13,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fed_assets",
        "comparable": 13,
        "published": "2026-12-28",
        "previousDate": "2026-12-16",
        "date": "2026-12-23",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 30,
      "minimum": 15,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_treasuries",
        "comparable": 15,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 15,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 15,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 18,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 22,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 19,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 20,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 16,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 16,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 24,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 24,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 60,
      "n": 87,
      "hold": 5.4861,
      "scores": [
       {
        "id": "risk",
        "hits": 60,
        "error": 5.0734,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 43.56558008824643,
         "hold": 41.229960524787735
        },
        "better": 54,
        "tied": 0,
        "upHits": 60,
        "predictedDown": 2
       },
       {
        "id": "path",
        "hits": 60,
        "error": 4.9253,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 42.8143091603068,
         "hold": 41.229960524787735
        },
        "better": 55,
        "tied": 0,
        "upHits": 59,
        "predictedDown": 4
       },
       {
        "id": "trend",
        "hits": 61,
        "error": 4.7916,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 43.602640059278386,
         "hold": 41.229960524787735
        },
        "better": 53,
        "tied": 0,
        "upHits": 61,
        "predictedDown": 1
       },
       {
        "id": "consensus",
        "hits": 59,
        "error": 5.1678,
        "worst": {
         "asOf": "2008-08-15",
         "date": "2008-11-10",
         "error": 41.36543802368304,
         "hold": 41.229960524787735
        },
        "better": 58,
        "tied": 0,
        "upHits": 59,
        "predictedDown": 3
       }
      ]
     },
     "up": 62,
     "declines": {
      "h": 60,
      "n": 25,
      "hold": 6.3419,
      "scores": [
       {
        "id": "risk",
        "hits": 0,
        "error": 9.4821
       },
       {
        "id": "path",
        "hits": 1,
        "error": 8.5858
       },
       {
        "id": "trend",
        "hits": 0,
        "error": 8.8878
       },
       {
        "id": "consensus",
        "hits": 0,
        "error": 7.2302
       }
      ]
     },
     "range": {
      "below": 36,
      "inside": 10,
      "above": 41,
      "down": 25,
      "downBelow": 25
     },
     "warning": {
      "threshold": 3,
      "total": 87,
      "down": 25,
      "floor": {
       "hits": 23,
       "falseAlarms": 20,
       "median": 36
      },
      "base": {
       "hits": 22,
       "falseAlarms": 18,
       "median": 35
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 87,
      "down": 25,
      "floor": {
       "hits": 21,
       "falseAlarms": 17,
       "median": 35
      },
      "base": {
       "hits": 21,
       "falseAlarms": 16,
       "median": 34
      },
      "cost": {
       "prevented": 3,
       "missed": 2,
       "both": 21,
       "median": 1,
       "max": 8
      }
     }
    }
   },
   "120": {
    "h": 120,
    "n": 24,
    "hold": 7.2245,
    "scores": [
     {
      "id": "risk",
      "hits": 17,
      "error": 6.1348
     },
     {
      "id": "path",
      "hits": 17,
      "error": 6.3807
     },
     {
      "id": "trend",
      "hits": 17,
      "error": 6.2691
     }
    ],
    "up": 17,
    "slots": 24,
    "recentStudy": {
     "cases": 22,
     "minimum": 11,
     "ready": true,
     "inputs": [
      {
       "id": "sofr",
       "comparable": 12,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "fed_assets",
       "comparable": 20,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 22,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 22,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 22,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 18,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 21,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 22,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 22,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "fear_greed",
       "comparable": 12,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "margin_debt",
       "comparable": 22,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "ppi_headline",
       "comparable": 11,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-15"
      },
      {
       "id": "ppi_core",
       "comparable": 11,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-15"
      },
      {
       "id": "pce_headline",
       "comparable": 21,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 21,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 4,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 5,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 120,
      "n": 19,
      "hold": 7.3305,
      "scores": [
       {
        "id": "risk",
        "hits": 13,
        "error": 6.4973
       },
       {
        "id": "path",
        "hits": 13,
        "error": 6.4468
       },
       {
        "id": "trend",
        "hits": 13,
        "error": 6.0432
       },
       {
        "id": "consensus",
        "hits": 13,
        "error": 6.7774
       }
      ]
     },
     "counts": {
      "margin_debt": 19,
      "us2y": 18,
      "sofr": 0,
      "us10y": 19,
      "wti": 19,
      "usdkrw": 18,
      "hy_spread": 19,
      "nasdaq100": 19,
      "sp500": 19,
      "btc_etf": 0,
      "nasdaq100_futures": 19,
      "vix": 19,
      "sox": 19,
      "nasdaq": 19,
      "dow": 19,
      "pce_headline": 15,
      "pce_core": 15,
      "m2": 13,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 8,
      "cpi_core": 8,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 18,
      "fed_assets": 16,
      "bank_reserves": 19,
      "tga": 19,
      "fed_treasuries": 19
     },
     "up": 13
    },
    "consensus": {
     "from": "2005-12-30",
     "slots": 44,
     "counts": {
      "margin_debt": 43,
      "us2y": 42,
      "sofr": 0,
      "us10y": 34,
      "wti": 30,
      "usdkrw": 42,
      "hy_spread": 43,
      "nasdaq100": 43,
      "sp500": 43,
      "btc_etf": 0,
      "nasdaq100_futures": 30,
      "vix": 43,
      "sox": 43,
      "nasdaq": 11,
      "dow": 11,
      "pce_headline": 26,
      "pce_core": 26,
      "m2": 29,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 20,
      "cpi_core": 20,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 3,
      "fed_assets": 3,
      "bank_reserves": 9,
      "tga": 9,
      "fed_treasuries": 9
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 7,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 2,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 7,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 2,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 7,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "btc",
        "comparable": 14,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fed_assets",
        "comparable": 14,
        "published": "2026-12-28",
        "previousDate": "2026-12-16",
        "date": "2026-12-23",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 30,
      "minimum": 15,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_treasuries",
        "comparable": 16,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 16,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 16,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 21,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 20,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 20,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 17,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 17,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 23,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 30,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 23,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 19,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 120,
      "n": 43,
      "hold": 8.3419,
      "scores": [
       {
        "id": "risk",
        "hits": 30,
        "error": 7.5972,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 55.270742712777945,
         "hold": 51.29403810817779
        },
        "better": 28,
        "tied": 0,
        "upHits": 30,
        "predictedDown": 0
       },
       {
        "id": "path",
        "hits": 30,
        "error": 7.7379,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 55.288524926685525,
         "hold": 51.29403810817779
        },
        "better": 30,
        "tied": 0,
        "upHits": 30,
        "predictedDown": 0
       },
       {
        "id": "trend",
        "hits": 29,
        "error": 7.5764,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 55.92296491194766,
         "hold": 51.29403810817779
        },
        "better": 27,
        "tied": 0,
        "upHits": 29,
        "predictedDown": 1
       },
       {
        "id": "consensus",
        "hits": 29,
        "error": 8.0912,
        "worst": {
         "asOf": "2008-05-21",
         "date": "2008-11-10",
         "error": 52.77716891403512,
         "hold": 51.29403810817779
        },
        "better": 29,
        "tied": 0,
        "upHits": 29,
        "predictedDown": 1
       }
      ]
     },
     "up": 30,
     "declines": {
      "h": 120,
      "n": 13,
      "hold": 7.92,
      "scores": [
       {
        "id": "risk",
        "hits": 0,
        "error": 14.1005
       },
       {
        "id": "path",
        "hits": 0,
        "error": 13.5008
       },
       {
        "id": "trend",
        "hits": 0,
        "error": 13.1348
       },
       {
        "id": "consensus",
        "hits": 0,
        "error": 10.8552
       }
      ]
     },
     "range": {
      "below": 17,
      "inside": 5,
      "above": 21,
      "down": 13,
      "downBelow": 13
     },
     "warning": {
      "threshold": 3,
      "total": 43,
      "down": 13,
      "floor": {
       "hits": 13,
       "falseAlarms": 15,
       "median": 97
      },
      "base": {
       "hits": 12,
       "falseAlarms": 13,
       "median": 95
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 43,
      "down": 13,
      "floor": {
       "hits": 13,
       "falseAlarms": 14,
       "median": 94
      },
      "base": {
       "hits": 11,
       "falseAlarms": 13,
       "median": 92
      },
      "cost": {
       "prevented": 1,
       "missed": 0,
       "both": 13,
       "median": 1,
       "max": 71
      }
     },
     "shifted": [
      {
       "from": "2006-02-14",
       "shift": 30,
       "h": 120,
       "n": 43,
       "hold": 9.5196,
       "scores": [
        {
         "id": "risk",
         "hits": 30,
         "error": 8.8563
        },
        {
         "id": "path",
         "hits": 31,
         "error": 9.087
        },
        {
         "id": "trend",
         "hits": 31,
         "error": 8.9105
        },
        {
         "id": "consensus",
         "hits": 30,
         "error": 9.4713
        }
       ],
       "up": 31
      },
      {
       "from": "2006-03-29",
       "shift": 60,
       "h": 120,
       "n": 43,
       "hold": 8.3835,
       "scores": [
        {
         "id": "risk",
         "hits": 32,
         "error": 7.3066
        },
        {
         "id": "path",
         "hits": 32,
         "error": 6.7462
        },
        {
         "id": "trend",
         "hits": 31,
         "error": 6.6755
        },
        {
         "id": "consensus",
         "hits": 31,
         "error": 7.4237
        }
       ],
       "up": 32
      },
      {
       "from": "2006-05-11",
       "shift": 90,
       "h": 120,
       "n": 43,
       "hold": 9.2068,
       "scores": [
        {
         "id": "risk",
         "hits": 30,
         "error": 7.8765
        },
        {
         "id": "path",
         "hits": 31,
         "error": 7.988
        },
        {
         "id": "trend",
         "hits": 31,
         "error": 8.0694
        },
        {
         "id": "consensus",
         "hits": 31,
         "error": 8.5605
        }
       ],
       "up": 31
      }
     ]
    }
   },
   "240": {
    "h": 240,
    "n": 12,
    "hold": 12.1184,
    "scores": [
     {
      "id": "risk",
      "hits": 9,
      "error": 10.9997
     },
     {
      "id": "path",
      "hits": 9,
      "error": 10.1089
     },
     {
      "id": "trend",
      "hits": 9,
      "error": 10.1855
     }
    ],
    "up": 9,
    "slots": 12,
    "recentStudy": {
     "cases": 12,
     "minimum": 10,
     "ready": true,
     "inputs": [
      {
       "id": "fed_assets",
       "comparable": 11,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "fed_treasuries",
       "comparable": 12,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "bank_reserves",
       "comparable": 12,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "tga",
       "comparable": 12,
       "date": "2026-12-23",
       "previousDate": "2026-12-16",
       "published": "2026-12-28"
      },
      {
       "id": "m2",
       "comparable": 10,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-22"
      },
      {
       "id": "us2y",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "us10y",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "wti",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "btc",
       "comparable": 11,
       "date": "2026-12-28",
       "previousDate": "2026-12-27"
      },
      {
       "id": "nasdaq100_futures",
       "comparable": 12,
       "date": "2026-12-28",
       "previousDate": "2026-12-24"
      },
      {
       "id": "sp500",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "dow",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "nasdaq100",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "sox",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "hy_spread",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "vix",
       "comparable": 12,
       "date": "2026-12-29",
       "previousDate": "2026-12-28"
      },
      {
       "id": "margin_debt",
       "comparable": 12,
       "date": "2026-11-30",
       "previousDate": "2026-10-31"
      },
      {
       "id": "pce_headline",
       "comparable": 11,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      },
      {
       "id": "pce_core",
       "comparable": 11,
       "date": "2026-11-30",
       "previousDate": "2026-10-31",
       "published": "2026-12-23"
      }
     ],
     "held": [
      {
       "id": "sofr",
       "comparable": 6,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "usdkrw",
       "comparable": 0,
       "reason": "기준일 관측 쌍 없음"
      },
      {
       "id": "btc_etf",
       "comparable": 1,
       "previousDate": "2026-12-24",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_headline",
       "comparable": 6,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "ppi_core",
       "comparable": 6,
       "published": "2026-12-15",
       "previousDate": "2026-10-31",
       "date": "2026-11-30",
       "reason": "비교 이력 부족"
      },
      {
       "id": "cpi_headline",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "cpi_core",
       "comparable": 0,
       "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
      },
      {
       "id": "fed_target_range",
       "comparable": 2,
       "previousDate": "2026-09-17",
       "date": "2026-12-10",
       "reason": "비교 이력 부족"
      },
      {
       "id": "fear_greed",
       "comparable": 6,
       "previousDate": "2026-12-27",
       "date": "2026-12-28",
       "reason": "비교 이력 부족"
      }
     ],
     "validation": {
      "h": 240,
      "n": 3,
      "hold": 12.099,
      "scores": [
       {
        "id": "risk",
        "hits": 3,
        "error": 5.1186
       },
       {
        "id": "path",
        "hits": 3,
        "error": 6.0747
       },
       {
        "id": "trend",
        "hits": 3,
        "error": 6.1387
       },
       {
        "id": "consensus",
        "hits": 3,
        "error": 5.9882
       }
      ]
     },
     "counts": {
      "margin_debt": 3,
      "us2y": 3,
      "sofr": 0,
      "us10y": 3,
      "wti": 3,
      "usdkrw": 3,
      "hy_spread": 3,
      "nasdaq100": 3,
      "sp500": 3,
      "btc_etf": 0,
      "nasdaq100_futures": 3,
      "vix": 3,
      "sox": 3,
      "nasdaq": 3,
      "dow": 3,
      "pce_headline": 1,
      "pce_core": 1,
      "m2": 0,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 0,
      "cpi_core": 0,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 2,
      "fed_assets": 1,
      "bank_reserves": 3,
      "tga": 3,
      "fed_treasuries": 3
     },
     "up": 3
    },
    "consensus": {
     "from": "2001-03-22",
     "slots": 27,
     "counts": {
      "margin_debt": 17,
      "us2y": 23,
      "sofr": 0,
      "us10y": 14,
      "wti": 11,
      "usdkrw": 23,
      "hy_spread": 17,
      "nasdaq100": 23,
      "sp500": 23,
      "btc_etf": 0,
      "nasdaq100_futures": 12,
      "vix": 23,
      "sox": 18,
      "nasdaq": 2,
      "dow": 2,
      "pce_headline": 11,
      "pce_core": 11,
      "m2": 11,
      "ppi_headline": 0,
      "ppi_core": 0,
      "cpi_headline": 9,
      "cpi_core": 9,
      "fed_target_range": 0,
      "fear_greed": 0,
      "btc": 0,
      "fed_assets": 1,
      "bank_reserves": 2,
      "tga": 2,
      "fed_treasuries": 2
     },
     "current": {
      "held": [
       {
        "id": "sofr",
        "comparable": 6,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "usdkrw",
        "comparable": 0,
        "reason": "기준일 관측 쌍 없음"
       },
       {
        "id": "btc_etf",
        "comparable": 1,
        "previousDate": "2026-12-24",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_headline",
        "comparable": 6,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "ppi_core",
        "comparable": 6,
        "published": "2026-12-15",
        "previousDate": "2026-10-31",
        "date": "2026-11-30",
        "reason": "비교 이력 부족"
       },
       {
        "id": "cpi_headline",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "cpi_core",
        "comparable": 0,
        "reason": "2025년 10월 지수 누락 · 직전 달 전년동월비 산출 불가"
       },
       {
        "id": "fed_target_range",
        "comparable": 2,
        "previousDate": "2026-09-17",
        "date": "2026-12-10",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fear_greed",
        "comparable": 6,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "btc",
        "comparable": 11,
        "previousDate": "2026-12-27",
        "date": "2026-12-28",
        "reason": "비교 이력 부족"
       },
       {
        "id": "fed_assets",
        "comparable": 12,
        "published": "2026-12-28",
        "previousDate": "2026-12-16",
        "date": "2026-12-23",
        "reason": "비교 이력 부족"
       }
      ],
      "cases": 26,
      "minimum": 13,
      "groups": 6,
      "inputs": [
       {
        "id": "fed_treasuries",
        "comparable": 13,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "bank_reserves",
        "comparable": 13,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "tga",
        "comparable": 13,
        "date": "2026-12-23",
        "previousDate": "2026-12-16",
        "published": "2026-12-28"
       },
       {
        "id": "m2",
        "comparable": 16,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-22"
       },
       {
        "id": "us2y",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "us10y",
        "comparable": 18,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "wti",
        "comparable": 17,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100_futures",
        "comparable": 18,
        "date": "2026-12-28",
        "previousDate": "2026-12-24"
       },
       {
        "id": "sp500",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "dow",
        "comparable": 14,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq",
        "comparable": 14,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "nasdaq100",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "sox",
        "comparable": 23,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "hy_spread",
        "comparable": 20,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "vix",
        "comparable": 26,
        "date": "2026-12-29",
        "previousDate": "2026-12-28"
       },
       {
        "id": "margin_debt",
        "comparable": 20,
        "date": "2026-11-30",
        "previousDate": "2026-10-31"
       },
       {
        "id": "pce_headline",
        "comparable": 17,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       },
       {
        "id": "pce_core",
        "comparable": 17,
        "date": "2026-11-30",
        "previousDate": "2026-10-31",
        "published": "2026-12-23"
       }
      ],
      "ready": true
     },
     "validation": {
      "h": 240,
      "n": 23,
      "hold": 12.7796,
      "scores": [
       {
        "id": "risk",
        "hits": 19,
        "error": 10.7668,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 81.64974358580214,
         "hold": 59.81331626244486
        },
        "better": 18,
        "tied": 0,
        "upHits": 19,
        "predictedDown": 0
       },
       {
        "id": "path",
        "hits": 19,
        "error": 10.3186,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 80.52514748285131,
         "hold": 59.81331626244486
        },
        "better": 17,
        "tied": 0,
        "upHits": 19,
        "predictedDown": 0
       },
       {
        "id": "trend",
        "hits": 19,
        "error": 10.3344,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 75.50562398564725,
         "hold": 59.81331626244486
        },
        "better": 17,
        "tied": 0,
        "upHits": 19,
        "predictedDown": 0
       },
       {
        "id": "consensus",
        "hits": 19,
        "error": 10.7592,
        "worst": {
         "asOf": "2007-11-28",
         "date": "2008-11-10",
         "error": 70.67708954813428,
         "hold": 59.81331626244486
        },
        "better": 19,
        "tied": 0,
        "upHits": 19,
        "predictedDown": 0
       }
      ]
     },
     "up": 19,
     "declines": {
      "h": 240,
      "n": 4,
      "hold": 19.3761,
      "scores": [
       {
        "id": "risk",
        "hits": 0,
        "error": 33.9142
       },
       {
        "id": "path",
        "hits": 0,
        "error": 31.7643
       },
       {
        "id": "trend",
        "hits": 0,
        "error": 32.1891
       },
       {
        "id": "consensus",
        "hits": 0,
        "error": 27.1601
       }
      ]
     },
     "range": {
      "below": 10,
      "inside": 2,
      "above": 11,
      "down": 4,
      "downBelow": 4
     },
     "warning": {
      "threshold": 3,
      "total": 23,
      "down": 4,
      "floor": {
       "hits": 4,
       "falseAlarms": 13,
       "median": 218.5
      },
      "base": {
       "hits": 4,
       "falseAlarms": 11,
       "median": 215
      }
     },
     "confirmedWarning": {
      "threshold": 3,
      "total": 23,
      "down": 4,
      "floor": {
       "hits": 4,
       "falseAlarms": 12,
       "median": 217.5
      },
      "base": {
       "hits": 4,
       "falseAlarms": 10,
       "median": 214
      },
      "cost": {
       "prevented": 1,
       "missed": 0,
       "both": 4,
       "median": 1,
       "max": 1
      }
     },
     "indexOnly": {
      "h": 240,
      "n": 26,
      "hold": 14.0105,
      "scores": [
       {
        "id": "risk",
        "hits": 21,
        "error": 12.7965
       },
       {
        "id": "path",
        "hits": 21,
        "error": 12.5177
       },
       {
        "id": "trend",
        "hits": 21,
        "error": 12.5671
       }
      ],
      "up": 21
     },
     "shifted": [
      {
       "from": "2001-06-18",
       "shift": 60,
       "h": 240,
       "n": 24,
       "hold": 13.5063,
       "scores": [
        {
         "id": "risk",
         "hits": 19,
         "error": 10.8781
        },
        {
         "id": "path",
         "hits": 19,
         "error": 10.41
        },
        {
         "id": "trend",
         "hits": 19,
         "error": 10.7192
        },
        {
         "id": "consensus",
         "hits": 19,
         "error": 11.4083
        }
       ],
       "up": 19
      },
      {
       "from": "2001-09-18",
       "shift": 120,
       "h": 240,
       "n": 24,
       "hold": 13.4881,
       "scores": [
        {
         "id": "risk",
         "hits": 20,
         "error": 9.5133
        },
        {
         "id": "path",
         "hits": 20,
         "error": 10.0043
        },
        {
         "id": "trend",
         "hits": 20,
         "error": 10.0798
        },
        {
         "id": "consensus",
         "hits": 20,
         "error": 11.4904
        }
       ],
       "up": 20
      },
      {
       "from": "2001-12-12",
       "shift": 180,
       "h": 240,
       "n": 23,
       "hold": 12.6673,
       "scores": [
        {
         "id": "risk",
         "hits": 19,
         "error": 9.8381
        },
        {
         "id": "path",
         "hits": 19,
         "error": 9.3247
        },
        {
         "id": "trend",
         "hits": 19,
         "error": 9.3979
        },
        {
         "id": "consensus",
         "hits": 19,
         "error": 11.0244
        }
       ],
       "up": 19
      }
     ]
    }
   }
  }
 }
};
