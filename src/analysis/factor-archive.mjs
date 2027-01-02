export const factorArchive={
  "boundary": "2023-11-16",
  "from": "2000-08-30",
  "through": "2023-11-15",
  "accepted": 5824,
  "excluded": 0,
  "NDX": {
    "from": "2015-07-16",
    "asOf": "2026-12-29",
    "periods": [
      {
        "h": 20,
        "n": 138,
        "hold": 4.0063,
        "scores": [
          {
            "id": "indicator",
            "hits": 87,
            "error": 4.0056,
            "fallHits": 2
          },
          {
            "id": "macro",
            "hits": 83,
            "error": 4.0758,
            "fallHits": 3
          },
          {
            "id": "combined",
            "hits": 87,
            "error": 4.1196,
            "fallHits": 6
          },
          {
            "id": "brother",
            "hits": 87,
            "error": 4.1453,
            "fallHits": 3
          }
        ],
        "comparison": {
          "h": 20,
          "n": 138,
          "hold": 4.0063,
          "scores": [
            {
              "id": "consensus",
              "hits": 84,
              "error": 3.9811,
              "fallHits": 5,
              "better": 78
            },
            {
              "id": "wave",
              "hits": 89,
              "error": 3.9931,
              "fallHits": 5,
              "better": 74
            },
            {
              "id": "indicator",
              "hits": 87,
              "error": 4.0056,
              "fallHits": 2,
              "better": 74
            },
            {
              "id": "risk",
              "hits": 79,
              "error": 4.0566,
              "fallHits": 5,
              "better": 68
            },
            {
              "id": "path",
              "hits": 82,
              "error": 4.0663,
              "fallHits": 4,
              "better": 71
            },
            {
              "id": "trend",
              "hits": 87,
              "error": 4.0664,
              "fallHits": 4,
              "better": 73
            },
            {
              "id": "macro",
              "hits": 83,
              "error": 4.0758,
              "fallHits": 3,
              "better": 74
            },
            {
              "id": "combined",
              "hits": 87,
              "error": 4.1196,
              "fallHits": 6,
              "better": 76
            },
            {
              "id": "brother",
              "hits": 87,
              "error": 4.1453,
              "fallHits": 3,
              "better": 73
            }
          ],
          "falls": 49,
          "usage": {
            "nasdaq100": 138,
            "m2": 133,
            "us2y": 137,
            "us10y": 137,
            "usdkrw": 136,
            "wti": 137,
            "nasdaq100_futures": 134,
            "sp500": 138,
            "sox": 138,
            "hy_spread": 138,
            "vix": 138,
            "margin_debt": 138,
            "nasdaq100_forward_pe": 112,
            "pce_headline": 120,
            "pce_core": 120,
            "dow": 102,
            "nasdaq": 102,
            "fed_assets": 94,
            "fed_treasuries": 96,
            "bank_reserves": 96,
            "tga": 96,
            "sp500_forward_pe": 48,
            "cpi_headline": 55,
            "cpi_core": 55,
            "btc": 72
          }
        },
        "falls": 49,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "nasdaq100"
            ],
            "primary": 1,
            "extended": 35,
            "total": 139
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "nasdaq100"
            ],
            "primary": 2,
            "extended": 35,
            "total": 138
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 5,
            "extended": 36,
            "total": 141
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 36,
            "total": 144
          }
        ]
      },
      {
        "h": 60,
        "n": 47,
        "hold": 6.6956,
        "scores": [
          {
            "id": "macro",
            "hits": 35,
            "error": 5.9786,
            "fallHits": 0
          },
          {
            "id": "indicator",
            "hits": 33,
            "error": 6.1266,
            "fallHits": 0
          },
          {
            "id": "combined",
            "hits": 34,
            "error": 6.253,
            "fallHits": 0
          },
          {
            "id": "brother",
            "hits": 35,
            "error": 6.3856,
            "fallHits": 0
          }
        ],
        "comparison": {
          "h": 60,
          "n": 47,
          "hold": 6.6956,
          "scores": [
            {
              "id": "risk",
              "hits": 34,
              "error": 5.9404,
              "fallHits": 0,
              "better": 28
            },
            {
              "id": "macro",
              "hits": 35,
              "error": 5.9786,
              "fallHits": 0,
              "better": 32
            },
            {
              "id": "indicator",
              "hits": 33,
              "error": 6.1266,
              "fallHits": 0,
              "better": 31
            },
            {
              "id": "consensus",
              "hits": 33,
              "error": 6.1537,
              "fallHits": 0,
              "better": 33
            },
            {
              "id": "wave",
              "hits": 35,
              "error": 6.2103,
              "fallHits": 0,
              "better": 28
            },
            {
              "id": "path",
              "hits": 33,
              "error": 6.2509,
              "fallHits": 0,
              "better": 28
            },
            {
              "id": "combined",
              "hits": 34,
              "error": 6.253,
              "fallHits": 0,
              "better": 30
            },
            {
              "id": "trend",
              "hits": 35,
              "error": 6.3363,
              "fallHits": 0,
              "better": 29
            },
            {
              "id": "brother",
              "hits": 35,
              "error": 6.3856,
              "fallHits": 0,
              "better": 31
            }
          ],
          "falls": 12,
          "usage": {
            "nasdaq100": 47,
            "m2": 46,
            "us2y": 46,
            "us10y": 47,
            "usdkrw": 46,
            "wti": 47,
            "nasdaq100_futures": 46,
            "sp500": 47,
            "sox": 47,
            "hy_spread": 47,
            "vix": 47,
            "margin_debt": 47,
            "pce_headline": 42,
            "pce_core": 42,
            "nasdaq100_forward_pe": 40,
            "fed_treasuries": 31,
            "bank_reserves": 31,
            "tga": 31,
            "dow": 33,
            "nasdaq": 33,
            "cpi_headline": 20,
            "cpi_core": 20,
            "fed_assets": 27,
            "sp500_forward_pe": 10,
            "btc": 16
          }
        },
        "falls": 12,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "nasdaq100"
            ],
            "primary": 1,
            "extended": 12,
            "total": 47
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "nasdaq100"
            ],
            "primary": 1,
            "extended": 12,
            "total": 47
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 2,
            "extended": 12,
            "total": 47
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 1,
            "extended": 12,
            "total": 48
          }
        ]
      },
      {
        "h": 120,
        "n": 23,
        "hold": 9.3492,
        "scores": [
          {
            "id": "indicator",
            "hits": 16,
            "error": 7.7416,
            "fallHits": 0
          },
          {
            "id": "brother",
            "hits": 16,
            "error": 7.7639,
            "fallHits": 0
          },
          {
            "id": "combined",
            "hits": 16,
            "error": 7.8008,
            "fallHits": 0
          },
          {
            "id": "macro",
            "hits": 16,
            "error": 8.0165,
            "fallHits": 0
          }
        ],
        "comparison": {
          "h": 120,
          "n": 23,
          "hold": 9.3492,
          "scores": [
            {
              "id": "indicator",
              "hits": 16,
              "error": 7.7416,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "brother",
              "hits": 16,
              "error": 7.7639,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "combined",
              "hits": 16,
              "error": 7.8008,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "macro",
              "hits": 16,
              "error": 8.0165,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "risk",
              "hits": 16,
              "error": 8.1885,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "path",
              "hits": 16,
              "error": 8.2405,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "wave",
              "hits": 16,
              "error": 8.3922,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "trend",
              "hits": 16,
              "error": 8.4276,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "consensus",
              "hits": 16,
              "error": 8.7553,
              "fallHits": 0,
              "better": 15
            }
          ],
          "falls": 7,
          "usage": {
            "nasdaq100": 23,
            "m2": 23,
            "us2y": 22,
            "us10y": 23,
            "usdkrw": 22,
            "wti": 23,
            "nasdaq100_futures": 23,
            "sp500": 23,
            "sox": 23,
            "hy_spread": 23,
            "vix": 23,
            "margin_debt": 23,
            "pce_headline": 19,
            "pce_core": 19,
            "nasdaq100_forward_pe": 16,
            "cpi_headline": 8,
            "cpi_core": 8,
            "dow": 13,
            "nasdaq": 13,
            "fed_assets": 10,
            "fed_treasuries": 11,
            "bank_reserves": 11,
            "tga": 11,
            "btc": 4,
            "sp500_forward_pe": 2
          }
        },
        "falls": 7,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 6,
            "total": 23
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 6,
            "total": 23
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 6,
            "total": 23
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 6,
            "total": 24
          }
        ]
      },
      {
        "h": 240,
        "n": 11,
        "hold": 15.0029,
        "scores": [
          {
            "id": "combined",
            "hits": 9,
            "error": 9.296,
            "fallHits": 0
          },
          {
            "id": "brother",
            "hits": 9,
            "error": 11.4293,
            "fallHits": 0
          },
          {
            "id": "macro",
            "hits": 9,
            "error": 11.7248,
            "fallHits": 0
          },
          {
            "id": "indicator",
            "hits": 9,
            "error": 12.1926,
            "fallHits": 0
          }
        ],
        "comparison": {
          "h": 240,
          "n": 11,
          "hold": 15.0029,
          "scores": [
            {
              "id": "combined",
              "hits": 9,
              "error": 9.296,
              "fallHits": 0,
              "better": 9
            },
            {
              "id": "wave",
              "hits": 9,
              "error": 10.5665,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "brother",
              "hits": 9,
              "error": 11.4293,
              "fallHits": 0,
              "better": 9
            },
            {
              "id": "macro",
              "hits": 9,
              "error": 11.7248,
              "fallHits": 0,
              "better": 9
            },
            {
              "id": "trend",
              "hits": 9,
              "error": 11.7314,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "indicator",
              "hits": 9,
              "error": 12.1926,
              "fallHits": 0,
              "better": 7
            },
            {
              "id": "consensus",
              "hits": 9,
              "error": 12.6797,
              "fallHits": 0,
              "better": 9
            },
            {
              "id": "path",
              "hits": 9,
              "error": 12.7912,
              "fallHits": 0,
              "better": 9
            },
            {
              "id": "risk",
              "hits": 9,
              "error": 13.5611,
              "fallHits": 0,
              "better": 8
            }
          ],
          "falls": 2,
          "usage": {
            "nasdaq100": 11,
            "m2": 11,
            "us2y": 11,
            "us10y": 11,
            "usdkrw": 11,
            "wti": 11,
            "nasdaq100_futures": 11,
            "sp500": 11,
            "sox": 11,
            "hy_spread": 11,
            "vix": 11,
            "margin_debt": 11,
            "pce_headline": 9,
            "pce_core": 9,
            "cpi_headline": 6,
            "cpi_core": 6,
            "nasdaq100_forward_pe": 3,
            "fed_treasuries": 2,
            "bank_reserves": 2,
            "tga": 2,
            "dow": 2,
            "nasdaq": 2,
            "fed_assets": 1
          }
        },
        "falls": 2,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 3,
            "total": 11
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 3,
            "total": 11
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 3,
            "total": 11
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 3,
            "total": 12
          }
        ]
      }
    ]
  },
  "SPX": {
    "from": "2015-07-16",
    "asOf": "2026-12-29",
    "periods": [
      {
        "h": 20,
        "n": 139,
        "hold": 3.0073,
        "scores": [
          {
            "id": "indicator",
            "hits": 88,
            "error": 2.896,
            "fallHits": 5
          },
          {
            "id": "macro",
            "hits": 79,
            "error": 2.9843,
            "fallHits": 2
          },
          {
            "id": "combined",
            "hits": 82,
            "error": 2.9984,
            "fallHits": 3
          },
          {
            "id": "brother",
            "hits": 83,
            "error": 3.0166,
            "fallHits": 0
          }
        ],
        "comparison": {
          "h": 20,
          "n": 139,
          "hold": 3.0073,
          "scores": [
            {
              "id": "trend",
              "hits": 89,
              "error": 2.8903,
              "fallHits": 8,
              "better": 82
            },
            {
              "id": "indicator",
              "hits": 88,
              "error": 2.896,
              "fallHits": 5,
              "better": 77
            },
            {
              "id": "risk",
              "hits": 85,
              "error": 2.9053,
              "fallHits": 3,
              "better": 80
            },
            {
              "id": "path",
              "hits": 87,
              "error": 2.9394,
              "fallHits": 1,
              "better": 80
            },
            {
              "id": "consensus",
              "hits": 87,
              "error": 2.9719,
              "fallHits": 1,
              "better": 84
            },
            {
              "id": "macro",
              "hits": 79,
              "error": 2.9843,
              "fallHits": 2,
              "better": 74
            },
            {
              "id": "combined",
              "hits": 82,
              "error": 2.9984,
              "fallHits": 3,
              "better": 73
            },
            {
              "id": "brother",
              "hits": 83,
              "error": 3.0166,
              "fallHits": 0,
              "better": 77
            },
            {
              "id": "wave",
              "hits": 81,
              "error": 3.0811,
              "fallHits": 3,
              "better": 74
            }
          ],
          "falls": 49,
          "usage": {
            "sp500": 139,
            "m2": 131,
            "us2y": 138,
            "us10y": 135,
            "usdkrw": 137,
            "wti": 135,
            "nasdaq100_futures": 134,
            "nasdaq100": 139,
            "sox": 139,
            "hy_spread": 137,
            "vix": 139,
            "margin_debt": 137,
            "pce_headline": 117,
            "pce_core": 117,
            "nasdaq100_forward_pe": 87,
            "cpi_headline": 56,
            "cpi_core": 56,
            "fed_assets": 48,
            "fed_treasuries": 58,
            "bank_reserves": 58,
            "tga": 58,
            "dow": 70,
            "nasdaq": 70,
            "btc": 37,
            "sp500_forward_pe": 25
          }
        },
        "falls": 49,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "sp500"
            ],
            "primary": 1,
            "extended": 35,
            "total": 139
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500"
            ],
            "primary": 3,
            "extended": 35,
            "total": 140
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 8,
            "extended": 36,
            "total": 142
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 36,
            "total": 144
          }
        ]
      },
      {
        "h": 60,
        "n": 47,
        "hold": 5.0753,
        "scores": [
          {
            "id": "macro",
            "hits": 33,
            "error": 4.559,
            "fallHits": 0
          },
          {
            "id": "combined",
            "hits": 32,
            "error": 4.619,
            "fallHits": 0
          },
          {
            "id": "indicator",
            "hits": 31,
            "error": 4.7584,
            "fallHits": 0
          },
          {
            "id": "brother",
            "hits": 30,
            "error": 4.7939,
            "fallHits": 0
          }
        ],
        "comparison": {
          "h": 60,
          "n": 47,
          "hold": 5.0753,
          "scores": [
            {
              "id": "trend",
              "hits": 34,
              "error": 4.1487,
              "fallHits": 0,
              "better": 30
            },
            {
              "id": "path",
              "hits": 34,
              "error": 4.3034,
              "fallHits": 0,
              "better": 32
            },
            {
              "id": "wave",
              "hits": 34,
              "error": 4.3938,
              "fallHits": 0,
              "better": 31
            },
            {
              "id": "risk",
              "hits": 33,
              "error": 4.5493,
              "fallHits": 0,
              "better": 30
            },
            {
              "id": "macro",
              "hits": 33,
              "error": 4.559,
              "fallHits": 0,
              "better": 31
            },
            {
              "id": "combined",
              "hits": 32,
              "error": 4.619,
              "fallHits": 0,
              "better": 29
            },
            {
              "id": "consensus",
              "hits": 34,
              "error": 4.6985,
              "fallHits": 0,
              "better": 33
            },
            {
              "id": "indicator",
              "hits": 31,
              "error": 4.7584,
              "fallHits": 0,
              "better": 31
            },
            {
              "id": "brother",
              "hits": 30,
              "error": 4.7939,
              "fallHits": 0,
              "better": 25
            }
          ],
          "falls": 13,
          "usage": {
            "sp500": 47,
            "m2": 46,
            "us2y": 46,
            "us10y": 47,
            "usdkrw": 46,
            "nasdaq100_futures": 46,
            "nasdaq100": 47,
            "sox": 47,
            "hy_spread": 47,
            "vix": 47,
            "margin_debt": 47,
            "pce_headline": 42,
            "pce_core": 42,
            "wti": 45,
            "cpi_headline": 19,
            "cpi_core": 19,
            "nasdaq100_forward_pe": 31,
            "dow": 21,
            "nasdaq": 21,
            "fed_assets": 14,
            "fed_treasuries": 16,
            "bank_reserves": 16,
            "tga": 16,
            "btc": 7,
            "sp500_forward_pe": 7
          }
        },
        "falls": 13,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "sp500"
            ],
            "primary": 1,
            "extended": 12,
            "total": 47
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500"
            ],
            "primary": 1,
            "extended": 12,
            "total": 47
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 2,
            "extended": 12,
            "total": 47
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 1,
            "extended": 12,
            "total": 48
          }
        ]
      },
      {
        "h": 120,
        "n": 23,
        "hold": 6.6345,
        "scores": [
          {
            "id": "macro",
            "hits": 16,
            "error": 5.3597,
            "fallHits": 0
          },
          {
            "id": "combined",
            "hits": 16,
            "error": 5.4266,
            "fallHits": 0
          },
          {
            "id": "brother",
            "hits": 16,
            "error": 5.5268,
            "fallHits": 0
          },
          {
            "id": "indicator",
            "hits": 16,
            "error": 5.809,
            "fallHits": 0
          }
        ],
        "comparison": {
          "h": 120,
          "n": 23,
          "hold": 6.6345,
          "scores": [
            {
              "id": "macro",
              "hits": 16,
              "error": 5.3597,
              "fallHits": 0,
              "better": 16
            },
            {
              "id": "combined",
              "hits": 16,
              "error": 5.4266,
              "fallHits": 0,
              "better": 16
            },
            {
              "id": "brother",
              "hits": 16,
              "error": 5.5268,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "trend",
              "hits": 16,
              "error": 5.6403,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "wave",
              "hits": 16,
              "error": 5.7391,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "indicator",
              "hits": 16,
              "error": 5.809,
              "fallHits": 0,
              "better": 16
            },
            {
              "id": "risk",
              "hits": 16,
              "error": 5.8241,
              "fallHits": 0,
              "better": 15
            },
            {
              "id": "path",
              "hits": 16,
              "error": 5.898,
              "fallHits": 0,
              "better": 16
            },
            {
              "id": "consensus",
              "hits": 16,
              "error": 6.2594,
              "fallHits": 0,
              "better": 16
            }
          ],
          "falls": 7,
          "usage": {
            "sp500": 23,
            "m2": 23,
            "us2y": 22,
            "us10y": 23,
            "usdkrw": 22,
            "wti": 23,
            "nasdaq100_futures": 23,
            "nasdaq100": 23,
            "sox": 23,
            "hy_spread": 23,
            "vix": 23,
            "margin_debt": 23,
            "pce_headline": 19,
            "pce_core": 19,
            "cpi_headline": 11,
            "cpi_core": 11,
            "nasdaq100_forward_pe": 13,
            "dow": 10,
            "nasdaq": 10,
            "fed_assets": 8,
            "fed_treasuries": 8,
            "bank_reserves": 8,
            "tga": 8,
            "sp500_forward_pe": 3,
            "btc": 3
          }
        },
        "falls": 7,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "sp500"
            ],
            "primary": 0,
            "extended": 6,
            "total": 23
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500"
            ],
            "primary": 0,
            "extended": 6,
            "total": 23
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 6,
            "total": 23
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 6,
            "total": 24
          }
        ]
      },
      {
        "h": 240,
        "n": 11,
        "hold": 10.3758,
        "scores": [
          {
            "id": "combined",
            "hits": 8,
            "error": 7.7245,
            "fallHits": 0
          },
          {
            "id": "macro",
            "hits": 8,
            "error": 7.9835,
            "fallHits": 0
          },
          {
            "id": "indicator",
            "hits": 8,
            "error": 9.0204,
            "fallHits": 0
          },
          {
            "id": "brother",
            "hits": 8,
            "error": 9.1515,
            "fallHits": 0
          }
        ],
        "comparison": {
          "h": 240,
          "n": 11,
          "hold": 10.3758,
          "scores": [
            {
              "id": "combined",
              "hits": 8,
              "error": 7.7245,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "macro",
              "hits": 8,
              "error": 7.9835,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "wave",
              "hits": 8,
              "error": 8.0866,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "path",
              "hits": 8,
              "error": 8.103,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "trend",
              "hits": 8,
              "error": 8.6973,
              "fallHits": 0,
              "better": 7
            },
            {
              "id": "indicator",
              "hits": 8,
              "error": 9.0204,
              "fallHits": 0,
              "better": 7
            },
            {
              "id": "risk",
              "hits": 8,
              "error": 9.0703,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "brother",
              "hits": 8,
              "error": 9.1515,
              "fallHits": 0,
              "better": 8
            },
            {
              "id": "consensus",
              "hits": 8,
              "error": 9.2552,
              "fallHits": 0,
              "better": 8
            }
          ],
          "falls": 3,
          "usage": {
            "sp500": 11,
            "m2": 11,
            "us2y": 11,
            "us10y": 11,
            "usdkrw": 11,
            "nasdaq100_futures": 10,
            "nasdaq100": 11,
            "sox": 11,
            "hy_spread": 11,
            "vix": 11,
            "margin_debt": 11,
            "pce_headline": 9,
            "pce_core": 9,
            "wti": 9,
            "cpi_headline": 6,
            "cpi_core": 6,
            "nasdaq100_forward_pe": 7,
            "fed_assets": 2,
            "fed_treasuries": 2,
            "bank_reserves": 2,
            "tga": 2,
            "dow": 2,
            "nasdaq": 2
          }
        },
        "falls": 3,
        "usage": [
          {
            "id": "indicator",
            "inputs": [
              "us10y",
              "wti",
              "sp500"
            ],
            "primary": 0,
            "extended": 3,
            "total": 11
          },
          {
            "id": "macro",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500"
            ],
            "primary": 0,
            "extended": 3,
            "total": 11
          },
          {
            "id": "combined",
            "inputs": [
              "us10y",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 3,
            "total": 11
          },
          {
            "id": "brother",
            "inputs": [
              "us10y",
              "usdkrw",
              "wti",
              "sp500",
              "nasdaq100"
            ],
            "primary": 0,
            "extended": 3,
            "total": 12
          }
        ]
      }
    ]
  }
};
