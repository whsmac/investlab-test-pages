export const archiveWindow={
 "asOf": "2026-12-29",
 "from": "2024-02-14",
 "chipStats": {
  "dram_price": {
   "n": 113,
   "from": "2026-05-11",
   "through": "2026-12-29",
   "pairs": 79,
   "monthly": {
    "reused": 88,
    "overlap": 110,
    "confirmed": 13,
    "conflicts": [
     "2026-04-24",
     "2026-07-02",
     "2026-08-03",
     "2026-08-20",
     "2026-09-15",
     "2026-11-04",
     "2026-12-01",
     "2026-12-08"
    ],
    "pairs": 31,
    "from": "2024-03-11",
    "through": "2026-12-29"
   }
  },
  "nand_price": {
   "n": 334,
   "from": "2019-01-14",
   "through": "2026-12-21",
   "pairs": 276,
   "overlap": 33,
   "conflicts": 0
  }
 },
 "creditStats": {
  "cdx_ig": {
   "from": "2011-09-09",
   "through": "2016-04-08",
   "n": 1115
  },
  "cdx_hy": {
   "from": "2018-09-27",
   "through": "2020-08-07",
   "n": 446
  }
 },
 "srfStats": {
  "separateTerm": 1,
  "zeroBound": 1,
  "restored": 25,
  "accepted": 447,
  "incomplete": 0,
  "conflict": 1,
  "verified": 280,
  "exercise": 3,
  "from": "2025-03-06",
  "through": "2026-12-29",
  "earlier": 44,
  "reused": 143,
  "single": 72,
  "pairs": 438
 },
 "NDX": {
  "20": {
   "nearest": {
    "asOf": "2026-06-09",
    "comparable": 9,
    "minimum": 11
   },
   "srfNearest": {
    "asOf": "2026-10-02",
    "comparable": 7,
    "minimum": 10
   },
   "monthlyUses": 5,
   "coverage": {
    "dram_price": 32,
    "nand_price": 19,
    "srf": 21
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 360,
      "count": 164,
      "longest": 7,
      "current": 0,
      "start": null,
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-11-30",
       "excess": -1.9547020810588147
      },
      "previous": {
       "date": "2026-11-30",
       "asOf": "2026-10-30",
       "excess": 2.383189576927081
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 53,
       "used": 0
      },
      "cdx_hy": {
       "available": 22,
       "used": 0
      }
     },
     "recovered": {
      "hits": 192,
      "dipped": 139,
      "worst": {
       "asOf": "2001-03-22",
       "date": "2001-04-20",
       "day": "2001-04-04",
       "loss": 19.457666098487582,
       "gain": 13.61242838786164
      }
     },
     "spxMonthly": 50,
     "spxWeekly": 0,
     "ndxPE": 140,
     "none": 0,
     "minority": 120,
     "max": 0.6681614349775786
    },
    "risk": {
     "predictedDown": 48,
     "flatMiss": 0,
     "riseMiss": 120,
     "hit": 15,
     "worst": {
      "asOf": "2001-01-24",
      "date": "2001-02-22",
      "drop": 25.455442772585855,
      "forecast": 1.3626522040172806
     }
    },
    "h": 20,
    "n": 360,
    "hold": 5.0384,
    "scores": [
     {
      "id": "extended",
      "hits": 207,
      "error": 5.0581
     }
    ],
    "slots": 360,
    "up": 225,
    "declines": {
     "h": 20,
     "n": 135,
     "hold": 5.8978,
     "scores": [
      {
       "id": "extended",
       "hits": 15,
       "error": 6.5723
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 20,
     "n": 48,
     "hold": 8.609,
     "scores": [
      {
       "id": "extended",
       "hits": 26,
       "error": 8.8296
      }
     ],
     "rebound": {
      "n": 47,
      "hits": 25,
      "better": 24,
      "error": 8.94247773385811,
      "hold": 8.713832427506023
     },
     "down": 23,
     "captured": 1
    },
    "breadth": {
     "n": 108,
     "inputs": [
      5,
      6,
      10
     ],
     "groups": [
      3,
      3,
      5
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 108,
    "h": 20,
    "n": 108,
    "hold": 7.1859,
    "scores": [
     {
      "id": "extended",
      "hits": 57,
      "error": 7.3264
     }
    ],
    "declines": {
     "h": 20,
     "n": 49,
     "hold": 8.0552,
     "scores": [
      {
       "id": "extended",
       "hits": 7,
       "error": 9.0224
      }
     ]
    }
   },
   "older": {
    "regime": {
     "h": 20,
     "n": 37,
     "hold": 4.4443,
     "scores": [
      {
       "id": "extended",
       "hits": 24,
       "error": 4.3302
      }
     ],
     "rebound": {
      "n": 37,
      "hits": 24,
      "better": 23,
      "error": 4.330154138686488,
      "hold": 4.444333959534093
     },
     "down": 13,
     "captured": 0
    },
    "breadth": {
     "n": 108,
     "inputs": [
      6,
      13,
      22
     ],
     "groups": [
      3,
      6,
      7
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 108,
    "h": 20,
    "n": 108,
    "hold": 4.0901,
    "scores": [
     {
      "id": "extended",
      "hits": 61,
      "error": 4.0677
     }
    ],
    "declines": {
     "h": 20,
     "n": 36,
     "hold": 5.0817,
     "scores": [
      {
       "id": "extended",
       "hits": 3,
       "error": 5.5424
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 20,
     "n": 39,
     "hold": 5.4271,
     "scores": [
      {
       "id": "extended",
       "hits": 20,
       "error": 5.4594
      }
     ],
     "rebound": {
      "n": 39,
      "hits": 20,
      "better": 20,
      "error": 5.459438598378051,
      "hold": 5.42713473508746
     },
     "down": 19,
     "captured": 0
    },
    "breadth": {
     "n": 108,
     "inputs": [
      8,
      21.5,
      25
     ],
     "groups": [
      4,
      7,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 108,
    "h": 20,
    "n": 108,
    "hold": 4.2783,
    "scores": [
     {
      "id": "extended",
      "hits": 66,
      "error": 4.2547
     }
    ],
    "declines": {
     "h": 20,
     "n": 39,
     "hold": 4.3923,
     "scores": [
      {
       "id": "extended",
       "hits": 4,
       "error": 4.9075
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 30,
     "frequency": {
      "usdkrw": 30,
      "sp500": 30,
      "nasdaq100": 30,
      "us10y": 12,
      "wti": 12
     },
     "breadth": {
      "n": 30,
      "inputs": [
       3,
       3,
       5
      ],
      "groups": [
       2,
       2,
       2
      ]
     }
    },
    {
     "id": "archive",
     "n": 30,
     "frequency": {
      "sofr": 30,
      "fed_assets": 30,
      "fed_treasuries": 30,
      "bank_reserves": 30,
      "tga": 30,
      "m2": 26,
      "us2y": 30,
      "us10y": 30,
      "usdkrw": 30,
      "wti": 30,
      "btc": 30,
      "nasdaq100_futures": 30,
      "sp500": 30,
      "dow": 30,
      "nasdaq": 30,
      "nasdaq100": 30,
      "sox": 30,
      "hy_spread": 30,
      "vix": 30,
      "cnn_fear_greed": 19,
      "fear_greed": 30,
      "margin_debt": 30,
      "sp500_forward_pe": 17,
      "nasdaq100_forward_pe": 24,
      "ppi_headline": 27,
      "ppi_core": 27,
      "pce_headline": 23,
      "pce_core": 23,
      "cpi_headline": 12,
      "cpi_core": 12,
      "nand_price": 6,
      "institutional_buying": 12,
      "fed_target_range": 1,
      "btc_etf": 9,
      "dram_price": 5
     },
     "breadth": {
      "n": 30,
      "inputs": [
       24,
       28,
       33
      ],
      "groups": [
       6,
       7,
       8
      ]
     }
    },
    {
     "id": "extended",
     "n": 36,
     "frequency": {
      "fed_assets": 32,
      "fed_treasuries": 32,
      "bank_reserves": 32,
      "tga": 32,
      "m2": 32,
      "us2y": 36,
      "us10y": 36,
      "usdkrw": 36,
      "wti": 36,
      "btc": 27,
      "nasdaq100_futures": 36,
      "sp500": 36,
      "dow": 32,
      "nasdaq": 32,
      "nasdaq100": 36,
      "sox": 36,
      "hy_spread": 36,
      "vix": 36,
      "margin_debt": 36,
      "sp500_forward_pe": 18,
      "nasdaq100_forward_pe": 29,
      "cpi_headline": 13,
      "cpi_core": 13,
      "pce_headline": 29,
      "pce_core": 29
     },
     "breadth": {
      "n": 36,
      "inputs": [
       13,
       22,
       25
      ],
      "groups": [
       6,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 20,
    "n": 30,
    "hold": 3.4544,
    "scores": [
     {
      "id": "snapshot",
      "hits": 21,
      "error": 3.3929
     },
     {
      "id": "archive",
      "hits": 21,
      "error": 3.359
     }
    ],
    "up": 21,
    "declines": {
     "h": 20,
     "n": 9,
     "hold": 3.497,
     "scores": [
      {
       "id": "snapshot",
       "hits": 2,
       "error": 4.5161
      },
      {
       "id": "archive",
       "hits": 2,
       "error": 4.4546
      }
     ]
    }
   },
   "depth": {
    "h": 20,
    "n": 30,
    "hold": 3.4544,
    "scores": [
     {
      "id": "archive",
      "hits": 21,
      "error": 3.359
     },
     {
      "id": "extended",
      "hits": 19,
      "error": 3.3791
     }
    ],
    "up": 21,
    "declines": {
     "h": 20,
     "n": 9,
     "hold": 3.497,
     "scores": [
      {
       "id": "archive",
       "hits": 2,
       "error": 4.4546
      },
      {
       "id": "extended",
       "hits": 1,
       "error": 4.2185
      }
     ]
    }
   },
   "long": {
    "h": 20,
    "n": 36,
    "hold": 3.7211,
    "scores": [
     {
      "id": "extended",
      "hits": 23,
      "error": 3.6347
     }
    ],
    "up": 25,
    "declines": {
     "h": 20,
     "n": 11,
     "hold": 4.2957,
     "scores": [
      {
       "id": "extended",
       "hits": 1,
       "error": 4.9307
      }
     ]
    },
    "regime": {
     "h": 20,
     "n": 11,
     "hold": 3.3342,
     "scores": [
      {
       "id": "extended",
       "hits": 8,
       "error": 3.4124
      }
     ],
     "rebound": {
      "n": 11,
      "hits": 8,
      "better": 6,
      "error": 3.412372470130146,
      "hold": 3.3342116848640178
     },
     "down": 3,
     "captured": 0
    }
   }
  },
  "60": {
   "nearest": {
    "asOf": "2026-07-09",
    "comparable": 4,
    "minimum": 10
   },
   "srfNearest": {
    "asOf": "2026-10-02",
    "comparable": 3,
    "minimum": 10
   },
   "monthlyUses": 0,
   "coverage": {
    "dram_price": 10,
    "nand_price": 6,
    "srf": 7
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 120,
      "count": 39,
      "longest": 4,
      "current": 1,
      "start": "2026-10-02",
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-10-02",
       "excess": 2.106722059726598
      },
      "previous": {
       "date": "2026-10-02",
       "asOf": "2026-07-09",
       "excess": -2.569686694181799
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 19,
       "used": 0
      },
      "cdx_hy": {
       "available": 8,
       "used": 0
      }
     },
     "recovered": {
      "hits": 82,
      "dipped": 66,
      "worst": {
       "asOf": "2009-02-06",
       "date": "2009-05-05",
       "day": "2009-03-09",
       "loss": 18.287422745285074,
       "gain": 11.453715500346103
      }
     },
     "spxMonthly": 10,
     "spxWeekly": 0,
     "ndxPE": 42,
     "none": 0,
     "minority": 34,
     "max": 0.48415374241402576
    },
    "risk": {
     "predictedDown": 4,
     "flatMiss": 0,
     "riseMiss": 34,
     "hit": 0,
     "worst": {
      "asOf": "2008-08-15",
      "date": "2008-11-10",
      "drop": 36.09391475635946,
      "forecast": 0.13210776998219956
     }
    },
    "h": 60,
    "n": 120,
    "hold": 9.1222,
    "scores": [
     {
      "id": "extended",
      "hits": 82,
      "error": 8.9286
     }
    ],
    "slots": 120,
    "up": 86,
    "declines": {
     "h": 60,
     "n": 34,
     "hold": 13.025,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 16.1978
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 60,
     "n": 19,
     "hold": 15.7147,
     "scores": [
      {
       "id": "extended",
       "hits": 10,
       "error": 17.9872
      }
     ],
     "rebound": {
      "n": 19,
      "hits": 10,
      "better": 10,
      "error": 17.98722398627164,
      "hold": 15.714717844106307
     },
     "down": 9,
     "captured": 0
    },
    "breadth": {
     "n": 36,
     "inputs": [
      5,
      6,
      9
     ],
     "groups": [
      3,
      3,
      4
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 36,
    "h": 60,
    "n": 36,
    "hold": 13.3815,
    "scores": [
     {
      "id": "extended",
      "hits": 22,
      "error": 14.3492
     }
    ],
    "declines": {
     "h": 60,
     "n": 13,
     "hold": 19.4968,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 25.0181
      }
     ]
    }
   },
   "older": {
    "regime": {
     "h": 60,
     "n": 14,
     "hold": 7.1678,
     "scores": [
      {
       "id": "extended",
       "hits": 12,
       "error": 5.3854
      }
     ],
     "rebound": {
      "n": 14,
      "hits": 12,
      "better": 12,
      "error": 5.385360297490629,
      "hold": 7.167818901699162
     },
     "down": 2,
     "captured": 0
    },
    "breadth": {
     "n": 36,
     "inputs": [
      6,
      10,
      16
     ],
     "groups": [
      3,
      5,
      7
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 36,
    "h": 60,
    "n": 36,
    "hold": 7.7675,
    "scores": [
     {
      "id": "extended",
      "hits": 26,
      "error": 6.912
     }
    ],
    "declines": {
     "h": 60,
     "n": 9,
     "hold": 11.4938,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 12.8143
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 60,
     "n": 13,
     "hold": 7.9039,
     "scores": [
      {
       "id": "extended",
       "hits": 8,
       "error": 7.2964
      }
     ],
     "rebound": {
      "n": 13,
      "hits": 8,
      "better": 8,
      "error": 7.296371289886187,
      "hold": 7.903855855676061
     },
     "down": 5,
     "captured": 0
    },
    "breadth": {
     "n": 36,
     "inputs": [
      14,
      19.5,
      25
     ],
     "groups": [
      6,
      7,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 36,
    "h": 60,
    "n": 36,
    "hold": 6.8485,
    "scores": [
     {
      "id": "extended",
      "hits": 26,
      "error": 6.2512
     }
    ],
    "declines": {
     "h": 60,
     "n": 8,
     "hold": 7.7842,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 9.9959
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 3,
     "frequency": {
      "usdkrw": 3,
      "sp500": 3,
      "nasdaq100": 3
     },
     "breadth": {
      "n": 3,
      "inputs": [
       3,
       3,
       3
      ],
      "groups": [
       2,
       2,
       2
      ]
     }
    },
    {
     "id": "archive",
     "n": 3,
     "frequency": {
      "sofr": 3,
      "fed_assets": 3,
      "fed_treasuries": 3,
      "bank_reserves": 3,
      "tga": 3,
      "m2": 2,
      "us2y": 3,
      "us10y": 3,
      "usdkrw": 3,
      "wti": 3,
      "btc": 3,
      "sp500": 3,
      "dow": 3,
      "nasdaq": 3,
      "nasdaq100": 3,
      "sox": 3,
      "hy_spread": 3,
      "vix": 3,
      "fear_greed": 3,
      "margin_debt": 3,
      "sp500_forward_pe": 2,
      "nasdaq100_forward_pe": 2,
      "nasdaq100_futures": 2,
      "ppi_headline": 1,
      "ppi_core": 1,
      "pce_headline": 1,
      "pce_core": 1
     },
     "breadth": {
      "n": 3,
      "inputs": [
       22,
       23,
       24
      ],
      "groups": [
       6,
       6,
       6
      ]
     }
    },
    {
     "id": "extended",
     "n": 12,
     "frequency": {
      "fed_assets": 10,
      "fed_treasuries": 11,
      "bank_reserves": 11,
      "tga": 11,
      "m2": 11,
      "us2y": 12,
      "us10y": 12,
      "usdkrw": 12,
      "wti": 12,
      "btc": 9,
      "nasdaq100_futures": 12,
      "sp500": 12,
      "dow": 11,
      "nasdaq": 11,
      "nasdaq100": 12,
      "sox": 12,
      "hy_spread": 12,
      "vix": 12,
      "margin_debt": 12,
      "sp500_forward_pe": 4,
      "nasdaq100_forward_pe": 9,
      "cpi_headline": 6,
      "cpi_core": 6,
      "pce_headline": 10,
      "pce_core": 10
     },
     "breadth": {
      "n": 12,
      "inputs": [
       14,
       22.5,
       25
      ],
      "groups": [
       6,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 60,
    "n": 3,
    "hold": 8.6437,
    "scores": [
     {
      "id": "snapshot",
      "hits": 2,
      "error": 8.6301
     },
     {
      "id": "archive",
      "hits": 1,
      "error": 8.8175
     }
    ],
    "up": 1,
    "declines": {
     "h": 60,
     "n": 2,
     "hold": 5.6602,
     "scores": [
      {
       "id": "snapshot",
       "hits": 1,
       "error": 5.7453
      },
      {
       "id": "archive",
       "hits": 0,
       "error": 6.0635
      }
     ]
    }
   },
   "depth": {
    "h": 60,
    "n": 3,
    "hold": 8.6437,
    "scores": [
     {
      "id": "archive",
      "hits": 1,
      "error": 8.8175
     },
     {
      "id": "extended",
      "hits": 1,
      "error": 9.9512
     }
    ],
    "up": 1,
    "declines": {
     "h": 60,
     "n": 2,
     "hold": 5.6602,
     "scores": [
      {
       "id": "archive",
       "hits": 0,
       "error": 6.0635
      },
      {
       "id": "extended",
       "hits": 0,
       "error": 7.7179
      }
     ]
    }
   },
   "long": {
    "h": 60,
    "n": 12,
    "hold": 7.2292,
    "scores": [
     {
      "id": "extended",
      "hits": 8,
      "error": 6.749
     }
    ],
    "up": 8,
    "declines": {
     "h": 60,
     "n": 4,
     "hold": 5.9189,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 7.5484
      }
     ]
    },
    "regime": {
     "h": 60,
     "n": 1,
     "hold": 10.171,
     "scores": [
      {
       "id": "extended",
       "hits": 1,
       "error": 8.2721
      }
     ],
     "rebound": {
      "n": 1,
      "hits": 1,
      "better": 1,
      "error": 8.272140830518405,
      "hold": 10.170980749506942
     },
     "down": 0,
     "captured": 0
    }
   }
  },
  "120": {
   "nearest": {
    "asOf": "2026-07-09",
    "comparable": 2,
    "minimum": 10
   },
   "srfNearest": {
    "asOf": "2026-07-09",
    "comparable": 1,
    "minimum": 10
   },
   "monthlyUses": 0,
   "coverage": {
    "dram_price": 5,
    "nand_price": 3,
    "srf": 3
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 60,
      "count": 21,
      "longest": 3,
      "current": 1,
      "start": "2026-07-09",
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-07-09",
       "excess": 5.217946875336262
      },
      "previous": {
       "date": "2026-07-09",
       "asOf": "2026-01-14",
       "excess": -2.734441227814209
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 10,
       "used": 0
      },
      "cdx_hy": {
       "available": 4,
       "used": 0
      }
     },
     "recovered": {
      "hits": 41,
      "dipped": 35,
      "worst": {
       "asOf": "2025-01-30",
       "date": "2025-07-24",
       "day": "2025-04-08",
       "loss": 20.53977254410739,
       "gain": 7.958622456980953
      }
     },
     "spxMonthly": 2,
     "spxWeekly": 0,
     "ndxPE": 16,
     "none": 0,
     "minority": 18,
     "max": 0.3476340694006309
    },
    "risk": {
     "predictedDown": 1,
     "flatMiss": 0,
     "riseMiss": 18,
     "hit": 0,
     "worst": {
      "asOf": "2000-09-28",
      "date": "2001-03-22",
      "drop": 54.313247284726316,
      "forecast": 13.129541646015351
     }
    },
    "h": 120,
    "n": 60,
    "hold": 14.6938,
    "scores": [
     {
      "id": "extended",
      "hits": 41,
      "error": 14.6096
     }
    ],
    "slots": 60,
    "up": 42,
    "declines": {
     "h": 120,
     "n": 18,
     "hold": 19.6113,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 27.4512
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 120,
     "n": 12,
     "hold": 25.5483,
     "scores": [
      {
       "id": "extended",
       "hits": 7,
       "error": 29.3675
      }
     ],
     "rebound": {
      "n": 12,
      "hits": 7,
      "better": 6,
      "error": 29.367488741888792,
      "hold": 25.548323764128835
     },
     "down": 5,
     "captured": 0
    },
    "breadth": {
     "n": 18,
     "inputs": [
      5,
      6,
      9
     ],
     "groups": [
      3,
      3,
      4
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 18,
    "h": 120,
    "n": 18,
    "hold": 24.0048,
    "scores": [
     {
      "id": "extended",
      "hits": 12,
      "error": 25.7288
     }
    ],
    "declines": {
     "h": 120,
     "n": 6,
     "hold": 40.872,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 54.3683
      }
     ]
    }
   },
   "older": {
    "regime": {
     "h": 120,
     "n": 6,
     "hold": 8.7619,
     "scores": [
      {
       "id": "extended",
       "hits": 5,
       "error": 6.5944
      }
     ],
     "rebound": {
      "n": 6,
      "hits": 5,
      "better": 5,
      "error": 6.594369450719385,
      "hold": 8.761933814036079
     },
     "down": 1,
     "captured": 0
    },
    "breadth": {
     "n": 18,
     "inputs": [
      8,
      10,
      16
     ],
     "groups": [
      4,
      5,
      6
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 18,
    "h": 120,
    "n": 18,
    "hold": 11.4549,
    "scores": [
     {
      "id": "extended",
      "hits": 12,
      "error": 10.3142
     }
    ],
    "declines": {
     "h": 120,
     "n": 5,
     "hold": 13.2991,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 17.5848
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 120,
     "n": 8,
     "hold": 10.5344,
     "scores": [
      {
       "id": "extended",
       "hits": 5,
       "error": 10.4799
      }
     ],
     "rebound": {
      "n": 8,
      "hits": 5,
      "better": 5,
      "error": 10.47993012492659,
      "hold": 10.534423708731648
     },
     "down": 3,
     "captured": 0
    },
    "breadth": {
     "n": 18,
     "inputs": [
      14,
      17,
      23
     ],
     "groups": [
      6,
      7,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 18,
    "h": 120,
    "n": 18,
    "hold": 10.4701,
    "scores": [
     {
      "id": "extended",
      "hits": 12,
      "error": 10.0898
     }
    ],
    "declines": {
     "h": 120,
     "n": 6,
     "hold": 5.6955,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 11.2779
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "archive",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "extended",
     "n": 6,
     "frequency": {
      "fed_assets": 5,
      "fed_treasuries": 5,
      "bank_reserves": 5,
      "tga": 5,
      "m2": 6,
      "us2y": 6,
      "us10y": 6,
      "usdkrw": 6,
      "wti": 6,
      "btc": 4,
      "nasdaq100_futures": 6,
      "sp500": 6,
      "dow": 5,
      "nasdaq": 5,
      "nasdaq100": 6,
      "sox": 6,
      "hy_spread": 6,
      "vix": 6,
      "margin_debt": 6,
      "sp500_forward_pe": 2,
      "nasdaq100_forward_pe": 4,
      "cpi_headline": 4,
      "cpi_core": 4,
      "pce_headline": 4,
      "pce_core": 4
     },
     "breadth": {
      "n": 6,
      "inputs": [
       14,
       23,
       24
      ],
      "groups": [
       6,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 120,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 120,
     "n": 0
    }
   },
   "depth": {
    "h": 120,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 120,
     "n": 0
    }
   },
   "long": {
    "h": 120,
    "n": 6,
    "hold": 9.1484,
    "scores": [
     {
      "id": "extended",
      "hits": 5,
      "error": 7.697
     }
    ],
    "up": 5,
    "declines": {
     "h": 120,
     "n": 1,
     "hold": 7.1024,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 12.3204
      }
     ]
    },
    "regime": {
     "h": 120,
     "n": 1,
     "hold": 16.9273,
     "scores": [
      {
       "id": "extended",
       "hits": 1,
       "error": 9.4803
      }
     ],
     "rebound": {
      "n": 1,
      "hits": 1,
      "better": 1,
      "error": 9.480316326875226,
      "hold": 16.927328587850678
     },
     "down": 0,
     "captured": 0
    }
   }
  },
  "240": {
   "nearest": {
    "asOf": "2026-01-14",
    "comparable": 1,
    "minimum": 10
   },
   "srfNearest": {
    "asOf": "2026-01-14",
    "comparable": 0,
    "minimum": 10
   },
   "monthlyUses": 0,
   "coverage": {
    "dram_price": 2,
    "nand_price": 1,
    "srf": 1
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 25,
      "count": 4,
      "longest": 1,
      "current": 0,
      "start": null,
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-01-14",
       "excess": -6.901833766221212
      },
      "previous": {
       "date": "2026-01-14",
       "asOf": "2025-01-30",
       "excess": -8.141764879945654
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 5,
       "used": 0
      },
      "cdx_hy": {
       "available": 2,
       "used": 0
      }
     },
     "recovered": {
      "hits": 22,
      "dipped": 20,
      "worst": {
       "asOf": "2025-01-30",
       "date": "2026-01-14",
       "day": "2025-04-08",
       "loss": 20.53977254410739,
       "gain": 18.401517522861326
      }
     },
     "spxMonthly": 0,
     "spxWeekly": 0,
     "ndxPE": 4,
     "none": 0,
     "minority": 3,
     "max": 0.2950626959247649
    },
    "risk": {
     "predictedDown": 0,
     "flatMiss": 0,
     "riseMiss": 3,
     "hit": 0,
     "worst": {
      "asOf": "2007-11-28",
      "date": "2008-11-10",
      "drop": 40.29750720001206,
      "forecast": 13.149040062380427
     }
    },
    "h": 240,
    "n": 25,
    "hold": 18.0765,
    "scores": [
     {
      "id": "extended",
      "hits": 22,
      "error": 15.4615
     }
    ],
    "slots": 30,
    "up": 22,
    "declines": {
     "h": 240,
     "n": 3,
     "hold": 30.6031,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 49.2582
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 240,
     "n": 4,
     "hold": 12.7807,
     "scores": [
      {
       "id": "extended",
       "hits": 4,
       "error": 12.4531
      }
     ],
     "rebound": {
      "n": 4,
      "hits": 4,
      "better": 3,
      "error": 12.453080412807175,
      "hold": 12.780658741909235
     },
     "down": 0,
     "captured": 0
    },
    "breadth": {
     "n": 4,
     "inputs": [
      5,
      5,
      5
     ],
     "groups": [
      3,
      3,
      3
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 9,
    "h": 240,
    "n": 4,
    "hold": 12.7807,
    "scores": [
     {
      "id": "extended",
      "hits": 4,
      "error": 12.4531
     }
    ],
    "declines": {
     "h": 240,
     "n": 0
    }
   },
   "older": {
    "regime": {
     "h": 240,
     "n": 4,
     "hold": 31.6532,
     "scores": [
      {
       "id": "extended",
       "hits": 3,
       "error": 31.856
      }
     ],
     "rebound": {
      "n": 4,
      "hits": 3,
      "better": 3,
      "error": 31.85599605250371,
      "hold": 31.653158033741832
     },
     "down": 1,
     "captured": 0
    },
    "breadth": {
     "n": 9,
     "inputs": [
      5,
      7,
      16
     ],
     "groups": [
      3,
      4,
      6
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 9,
    "h": 240,
    "n": 9,
    "hold": 22.1744,
    "scores": [
     {
      "id": "extended",
      "hits": 8,
      "error": 18.5304
     }
    ],
    "declines": {
     "h": 240,
     "n": 1,
     "hold": 67.4972,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 89.5215
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 240,
     "n": 4,
     "hold": 21.7252,
     "scores": [
      {
       "id": "extended",
       "hits": 3,
       "error": 21.0504
      }
     ],
     "rebound": {
      "n": 4,
      "hits": 3,
      "better": 3,
      "error": 21.050403596621045,
      "hold": 21.725153424274815
     },
     "down": 1,
     "captured": 0
    },
    "breadth": {
     "n": 9,
     "inputs": [
      14,
      14,
      23
     ],
     "groups": [
      6,
      6,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 9,
    "h": 240,
    "n": 9,
    "hold": 17.8026,
    "scores": [
     {
      "id": "extended",
      "hits": 7,
      "error": 16.5275
     }
    ],
    "declines": {
     "h": 240,
     "n": 2,
     "hold": 12.1561,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 29.1265
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "archive",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "extended",
     "n": 3,
     "frequency": {
      "m2": 3,
      "us2y": 3,
      "us10y": 3,
      "usdkrw": 3,
      "wti": 3,
      "nasdaq100_futures": 3,
      "sp500": 3,
      "nasdaq100": 3,
      "sox": 3,
      "hy_spread": 3,
      "vix": 3,
      "margin_debt": 3,
      "nasdaq100_forward_pe": 3,
      "cpi_headline": 3,
      "cpi_core": 3,
      "fed_treasuries": 2,
      "bank_reserves": 2,
      "tga": 2,
      "dow": 2,
      "nasdaq": 2,
      "pce_headline": 1,
      "pce_core": 1,
      "fed_assets": 1
     },
     "breadth": {
      "n": 3,
      "inputs": [
       15,
       21,
       22
      ],
      "groups": [
       7,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 240,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 240,
     "n": 0
    }
   },
   "depth": {
    "h": 240,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 240,
     "n": 0
    }
   },
   "long": {
    "h": 240,
    "n": 3,
    "hold": 13.6655,
    "scores": [
     {
      "id": "extended",
      "hits": 3,
      "error": 7.0681
     }
    ],
    "up": 3,
    "declines": {
     "h": 240,
     "n": 0
    },
    "regime": {
     "h": 240,
     "n": 0,
     "rebound": {
      "n": 0
     },
     "down": 0,
     "captured": 0
    }
   }
  }
 },
 "SPX": {
  "20": {
   "nearest": {
    "asOf": "2026-11-30",
    "comparable": 11,
    "minimum": 12
   },
   "srfNearest": {
    "asOf": "2026-10-30",
    "comparable": 7,
    "minimum": 11
   },
   "monthlyUses": 1,
   "coverage": {
    "dram_price": 32,
    "nand_price": 19,
    "srf": 21
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 359,
      "count": 151,
      "longest": 8,
      "current": 0,
      "start": null,
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-11-30",
       "excess": -0.03513615282598544
      },
      "previous": {
       "date": "2026-11-30",
       "asOf": "2026-10-30",
       "excess": 0.436909431108465
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 53,
       "used": 0
      },
      "cdx_hy": {
       "available": 22,
       "used": 0
      }
     },
     "recovered": {
      "hits": 195,
      "dipped": 147,
      "worst": {
       "asOf": "2020-10-12",
       "date": "2020-11-09",
       "day": "2020-10-30",
       "loss": 7.4771805930645305,
       "gain": 0.4606399554025531
      }
     },
     "spxMonthly": 25,
     "spxWeekly": 0,
     "ndxPE": 89,
     "none": 0,
     "minority": 120,
     "max": 0.6117581808097616
    },
    "risk": {
     "predictedDown": 43,
     "flatMiss": 0,
     "riseMiss": 120,
     "hit": 17,
     "worst": {
      "asOf": "2009-02-06",
      "date": "2009-03-09",
      "drop": 22.1125894183334,
      "forecast": 0.5347972300869331
     }
    },
    "h": 20,
    "n": 359,
    "hold": 3.3682,
    "scores": [
     {
      "id": "extended",
      "hits": 212,
      "error": 3.3306
     }
    ],
    "slots": 360,
    "up": 222,
    "declines": {
     "h": 20,
     "n": 137,
     "hold": 3.9164,
     "scores": [
      {
       "id": "extended",
       "hits": 17,
       "error": 4.2928
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 20,
     "n": 46,
     "hold": 4.5466,
     "scores": [
      {
       "id": "extended",
       "hits": 26,
       "error": 4.6188
      }
     ],
     "rebound": {
      "n": 46,
      "hits": 26,
      "better": 24,
      "error": 4.618780664078958,
      "hold": 4.546559083195594
     },
     "down": 20,
     "captured": 0
    },
    "breadth": {
     "n": 108,
     "inputs": [
      5,
      6,
      10
     ],
     "groups": [
      3,
      3,
      5
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 108,
    "h": 20,
    "n": 108,
    "hold": 3.6378,
    "scores": [
     {
      "id": "extended",
      "hits": 61,
      "error": 3.6461
     }
    ],
    "declines": {
     "h": 20,
     "n": 46,
     "hold": 4.1475,
     "scores": [
      {
       "id": "extended",
       "hits": 11,
       "error": 4.5813
      }
     ]
    }
   },
   "older": {
    "regime": {
     "h": 20,
     "n": 41,
     "hold": 4.6992,
     "scores": [
      {
       "id": "extended",
       "hits": 26,
       "error": 4.5119
      }
     ],
     "rebound": {
      "n": 40,
      "hits": 26,
      "better": 26,
      "error": 4.474643565222886,
      "hold": 4.666844557036415
     },
     "down": 14,
     "captured": 0
    },
    "breadth": {
     "n": 108,
     "inputs": [
      6,
      9.5,
      17
     ],
     "groups": [
      3,
      5,
      7
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 108,
    "h": 20,
    "n": 108,
    "hold": 3.5453,
    "scores": [
     {
      "id": "extended",
      "hits": 61,
      "error": 3.4671
     }
    ],
    "declines": {
     "h": 20,
     "n": 41,
     "hold": 4.3558,
     "scores": [
      {
       "id": "extended",
       "hits": 5,
       "error": 4.639
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 20,
     "n": 36,
     "hold": 4.2178,
     "scores": [
      {
       "id": "extended",
       "hits": 18,
       "error": 4.2685
      }
     ],
     "rebound": {
      "n": 36,
      "hits": 18,
      "better": 18,
      "error": 4.268460960445763,
      "hold": 4.217780920556545
     },
     "down": 18,
     "captured": 0
    },
    "breadth": {
     "n": 107,
     "inputs": [
      6,
      16,
      25
     ],
     "groups": [
      3,
      7,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 108,
    "h": 20,
    "n": 107,
    "hold": 3.1306,
    "scores": [
     {
      "id": "extended",
      "hits": 67,
      "error": 3.0822
     }
    ],
    "declines": {
     "h": 20,
     "n": 37,
     "hold": 3.6866,
     "scores": [
      {
       "id": "extended",
       "hits": 1,
       "error": 4.0865
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 30,
     "frequency": {
      "usdkrw": 30,
      "sp500": 30,
      "nasdaq100": 30,
      "us10y": 12,
      "wti": 12
     },
     "breadth": {
      "n": 30,
      "inputs": [
       3,
       3,
       5
      ],
      "groups": [
       2,
       2,
       2
      ]
     }
    },
    {
     "id": "archive",
     "n": 30,
     "frequency": {
      "sofr": 30,
      "fed_assets": 30,
      "fed_treasuries": 30,
      "bank_reserves": 30,
      "tga": 30,
      "m2": 26,
      "us2y": 30,
      "us10y": 30,
      "usdkrw": 30,
      "wti": 30,
      "btc": 30,
      "nasdaq100_futures": 30,
      "sp500": 30,
      "dow": 30,
      "nasdaq": 30,
      "nasdaq100": 30,
      "sox": 30,
      "hy_spread": 30,
      "vix": 30,
      "cnn_fear_greed": 16,
      "fear_greed": 30,
      "margin_debt": 30,
      "sp500_forward_pe": 16,
      "nasdaq100_forward_pe": 24,
      "ppi_headline": 27,
      "ppi_core": 27,
      "pce_headline": 24,
      "pce_core": 24,
      "cpi_headline": 12,
      "cpi_core": 12,
      "nand_price": 8,
      "institutional_buying": 10,
      "fed_target_range": 1,
      "btc_etf": 10,
      "dram_price": 1
     },
     "breadth": {
      "n": 30,
      "inputs": [
       24,
       28,
       33
      ],
      "groups": [
       6,
       7,
       8
      ]
     }
    },
    {
     "id": "extended",
     "n": 36,
     "frequency": {
      "fed_assets": 24,
      "fed_treasuries": 24,
      "bank_reserves": 24,
      "tga": 24,
      "m2": 32,
      "us2y": 36,
      "us10y": 36,
      "usdkrw": 36,
      "wti": 36,
      "btc": 21,
      "nasdaq100_futures": 36,
      "sp500": 36,
      "dow": 25,
      "nasdaq": 25,
      "nasdaq100": 36,
      "sox": 36,
      "hy_spread": 36,
      "vix": 36,
      "margin_debt": 36,
      "sp500_forward_pe": 12,
      "nasdaq100_forward_pe": 24,
      "cpi_headline": 14,
      "cpi_core": 14,
      "pce_headline": 29,
      "pce_core": 29
     },
     "breadth": {
      "n": 36,
      "inputs": [
       13,
       21,
       25
      ],
      "groups": [
       5,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 20,
    "n": 30,
    "hold": 2.6715,
    "scores": [
     {
      "id": "snapshot",
      "hits": 17,
      "error": 2.6937
     },
     {
      "id": "archive",
      "hits": 15,
      "error": 2.6539
     }
    ],
    "up": 18,
    "declines": {
     "h": 20,
     "n": 12,
     "hold": 2.5202,
     "scores": [
      {
       "id": "snapshot",
       "hits": 3,
       "error": 3.0522
      },
      {
       "id": "archive",
       "hits": 3,
       "error": 3.0457
      }
     ]
    }
   },
   "depth": {
    "h": 20,
    "n": 30,
    "hold": 2.6715,
    "scores": [
     {
      "id": "archive",
      "hits": 15,
      "error": 2.6539
     },
     {
      "id": "extended",
      "hits": 18,
      "error": 2.6814
     }
    ],
    "up": 18,
    "declines": {
     "h": 20,
     "n": 12,
     "hold": 2.5202,
     "scores": [
      {
       "id": "archive",
       "hits": 3,
       "error": 3.0457
      },
      {
       "id": "extended",
       "hits": 0,
       "error": 2.9158
      }
     ]
    }
   },
   "long": {
    "h": 20,
    "n": 36,
    "hold": 2.7342,
    "scores": [
     {
      "id": "extended",
      "hits": 23,
      "error": 2.7131
     }
    ],
    "up": 23,
    "declines": {
     "h": 20,
     "n": 13,
     "hold": 2.367,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 2.7672
      }
     ]
    },
    "regime": {
     "h": 20,
     "n": 13,
     "hold": 3.0753,
     "scores": [
      {
       "id": "extended",
       "hits": 8,
       "error": 2.9712
      }
     ],
     "rebound": {
      "n": 13,
      "hits": 8,
      "better": 8,
      "error": 2.9711937293295234,
      "hold": 3.075281157324448
     },
     "down": 5,
     "captured": 0
    }
   }
  },
  "60": {
   "nearest": {
    "asOf": "2026-07-09",
    "comparable": 4,
    "minimum": 10
   },
   "srfNearest": {
    "asOf": "2026-10-02",
    "comparable": 3,
    "minimum": 10
   },
   "monthlyUses": 0,
   "coverage": {
    "dram_price": 10,
    "nand_price": 6,
    "srf": 7
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 120,
      "count": 45,
      "longest": 4,
      "current": 1,
      "start": "2026-10-02",
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-10-02",
       "excess": 1.7572867493482351
      },
      "previous": {
       "date": "2026-10-02",
       "asOf": "2026-07-09",
       "excess": -2.102054741916525
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 19,
       "used": 0
      },
      "cdx_hy": {
       "available": 8,
       "used": 0
      }
     },
     "recovered": {
      "hits": 77,
      "dipped": 62,
      "worst": {
       "asOf": "2009-02-06",
       "date": "2009-05-05",
       "day": "2009-03-09",
       "loss": 22.1125894183334,
       "gain": 4.052499792356791
      }
     },
     "spxMonthly": 7,
     "spxWeekly": 0,
     "ndxPE": 31,
     "none": 0,
     "minority": 39,
     "max": 0.5720876585928489
    },
    "risk": {
     "predictedDown": 4,
     "flatMiss": 0,
     "riseMiss": 39,
     "hit": 1,
     "worst": {
      "asOf": "2008-08-15",
      "date": "2008-11-10",
      "drop": 29.193494334760025,
      "forecast": 0.09592688293043557
     }
    },
    "h": 60,
    "n": 120,
    "hold": 5.8327,
    "scores": [
     {
      "id": "extended",
      "hits": 78,
      "error": 5.699
     }
    ],
    "slots": 120,
    "up": 80,
    "declines": {
     "h": 60,
     "n": 40,
     "hold": 6.8141,
     "scores": [
      {
       "id": "extended",
       "hits": 1,
       "error": 8.1014
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 60,
     "n": 19,
     "hold": 7.1483,
     "scores": [
      {
       "id": "extended",
       "hits": 12,
       "error": 7.3717
      }
     ],
     "rebound": {
      "n": 19,
      "hits": 12,
      "better": 11,
      "error": 7.371691167833343,
      "hold": 7.148316025776697
     },
     "down": 7,
     "captured": 0
    },
    "breadth": {
     "n": 36,
     "inputs": [
      5,
      6,
      10
     ],
     "groups": [
      3,
      3,
      5
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 36,
    "h": 60,
    "n": 36,
    "hold": 6.6113,
    "scores": [
     {
      "id": "extended",
      "hits": 22,
      "error": 6.7447
     }
    ],
    "declines": {
     "h": 60,
     "n": 15,
     "hold": 7.5256,
     "scores": [
      {
       "id": "extended",
       "hits": 1,
       "error": 9.279
      }
     ]
    }
   },
   "older": {
    "regime": {
     "h": 60,
     "n": 14,
     "hold": 5.3904,
     "scores": [
      {
       "id": "extended",
       "hits": 11,
       "error": 5.2449
      }
     ],
     "rebound": {
      "n": 14,
      "hits": 11,
      "better": 11,
      "error": 5.244941513586009,
      "hold": 5.39039804483668
     },
     "down": 3,
     "captured": 0
    },
    "breadth": {
     "n": 36,
     "inputs": [
      7,
      10,
      16
     ],
     "groups": [
      3,
      5,
      6
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 36,
    "h": 60,
    "n": 36,
    "hold": 5.8385,
    "scores": [
     {
      "id": "extended",
      "hits": 21,
      "error": 5.7544
     }
    ],
    "declines": {
     "h": 60,
     "n": 12,
     "hold": 7.5861,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 8.6344
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 60,
     "n": 14,
     "hold": 4.5863,
     "scores": [
      {
       "id": "extended",
       "hits": 11,
       "error": 4.0959
      }
     ],
     "rebound": {
      "n": 14,
      "hits": 11,
      "better": 10,
      "error": 4.095896081535506,
      "hold": 4.586336137215379
     },
     "down": 3,
     "captured": 0
    },
    "breadth": {
     "n": 36,
     "inputs": [
      11,
      16,
      25
     ],
     "groups": [
      6,
      7,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 36,
    "h": 60,
    "n": 36,
    "hold": 5.1344,
    "scores": [
     {
      "id": "extended",
      "hits": 27,
      "error": 4.7427
     }
    ],
    "declines": {
     "h": 60,
     "n": 9,
     "hold": 5.928,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 6.664
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 4,
     "frequency": {
      "usdkrw": 4,
      "sp500": 4,
      "nasdaq100": 4
     },
     "breadth": {
      "n": 4,
      "inputs": [
       3,
       3,
       3
      ],
      "groups": [
       2,
       2,
       2
      ]
     }
    },
    {
     "id": "archive",
     "n": 4,
     "frequency": {
      "sofr": 4,
      "fed_assets": 4,
      "fed_treasuries": 4,
      "bank_reserves": 4,
      "tga": 4,
      "m2": 3,
      "us2y": 4,
      "us10y": 4,
      "usdkrw": 4,
      "wti": 4,
      "btc": 4,
      "nasdaq100_futures": 3,
      "sp500": 4,
      "dow": 4,
      "nasdaq": 4,
      "nasdaq100": 4,
      "sox": 4,
      "hy_spread": 4,
      "vix": 4,
      "fear_greed": 4,
      "margin_debt": 4,
      "sp500_forward_pe": 2,
      "nasdaq100_forward_pe": 2,
      "ppi_headline": 1,
      "ppi_core": 1,
      "pce_headline": 1,
      "pce_core": 1
     },
     "breadth": {
      "n": 4,
      "inputs": [
       20,
       23,
       24
      ],
      "groups": [
       5,
       6,
       6
      ]
     }
    },
    {
     "id": "extended",
     "n": 12,
     "frequency": {
      "fed_assets": 8,
      "fed_treasuries": 8,
      "bank_reserves": 8,
      "tga": 8,
      "m2": 11,
      "us2y": 12,
      "us10y": 12,
      "usdkrw": 12,
      "wti": 12,
      "btc": 4,
      "nasdaq100_futures": 12,
      "sp500": 12,
      "dow": 9,
      "nasdaq": 9,
      "nasdaq100": 12,
      "sox": 12,
      "hy_spread": 12,
      "vix": 12,
      "margin_debt": 12,
      "sp500_forward_pe": 4,
      "nasdaq100_forward_pe": 9,
      "cpi_headline": 5,
      "cpi_core": 5,
      "pce_headline": 10,
      "pce_core": 10
     },
     "breadth": {
      "n": 12,
      "inputs": [
       13,
       21.5,
       24
      ],
      "groups": [
       5,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 60,
    "n": 4,
    "hold": 4.8197,
    "scores": [
     {
      "id": "snapshot",
      "hits": 3,
      "error": 4.9465
     },
     {
      "id": "archive",
      "hits": 2,
      "error": 5.033
     }
    ],
    "up": 3,
    "declines": {
     "h": 60,
     "n": 1,
     "hold": 4.4542,
     "scores": [
      {
       "id": "snapshot",
       "hits": 0,
       "error": 5.7279
      },
      {
       "id": "archive",
       "hits": 0,
       "error": 5.8311
      }
     ]
    }
   },
   "depth": {
    "h": 60,
    "n": 4,
    "hold": 4.8197,
    "scores": [
     {
      "id": "archive",
      "hits": 2,
      "error": 5.033
     },
     {
      "id": "extended",
      "hits": 3,
      "error": 4.1934
     }
    ],
    "up": 3,
    "declines": {
     "h": 60,
     "n": 1,
     "hold": 4.4542,
     "scores": [
      {
       "id": "archive",
       "hits": 0,
       "error": 5.8311
      },
      {
       "id": "extended",
       "hits": 0,
       "error": 6.2115
      }
     ]
    }
   },
   "long": {
    "h": 60,
    "n": 12,
    "hold": 5.5744,
    "scores": [
     {
      "id": "extended",
      "hits": 8,
      "error": 5.2646
     }
    ],
    "up": 8,
    "declines": {
     "h": 60,
     "n": 4,
     "hold": 3.8243,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 5.3209
      }
     ]
    },
    "regime": {
     "h": 60,
     "n": 4,
     "hold": 7.5572,
     "scores": [
      {
       "id": "extended",
       "hits": 3,
       "error": 6.7528
      }
     ],
     "rebound": {
      "n": 4,
      "hits": 3,
      "better": 3,
      "error": 6.752848154504734,
      "hold": 7.557215964998207
     },
     "down": 1,
     "captured": 0
    }
   }
  },
  "120": {
   "nearest": {
    "asOf": "2026-07-09",
    "comparable": 2,
    "minimum": 10
   },
   "srfNearest": {
    "asOf": "2026-07-09",
    "comparable": 1,
    "minimum": 10
   },
   "monthlyUses": 0,
   "coverage": {
    "dram_price": 5,
    "nand_price": 3,
    "srf": 3
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 60,
      "count": 24,
      "longest": 5,
      "current": 1,
      "start": "2026-07-09",
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-07-09",
       "excess": 2.917481488911746
      },
      "previous": {
       "date": "2026-07-09",
       "asOf": "2026-01-14",
       "excess": -1.3000657589974187
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 10,
       "used": 0
      },
      "cdx_hy": {
       "available": 4,
       "used": 0
      }
     },
     "recovered": {
      "hits": 36,
      "dipped": 30,
      "worst": {
       "asOf": "2025-01-30",
       "date": "2025-07-24",
       "day": "2025-04-08",
       "loss": 17.92735035173603,
       "gain": 4.812584387211716
      }
     },
     "spxMonthly": 3,
     "spxWeekly": 0,
     "ndxPE": 14,
     "none": 1,
     "minority": 21,
     "max": 0.39705882352941174
    },
    "risk": {
     "predictedDown": 2,
     "flatMiss": 0,
     "riseMiss": 22,
     "hit": 0,
     "worst": {
      "asOf": "2008-05-21",
      "date": "2008-11-10",
      "drop": 33.903542234428095,
      "forecast": 0.9802969267016742
     }
    },
    "h": 120,
    "n": 60,
    "hold": 8.9688,
    "scores": [
     {
      "id": "extended",
      "hits": 36,
      "error": 9.2979
     }
    ],
    "slots": 60,
    "up": 38,
    "declines": {
     "h": 120,
     "n": 22,
     "hold": 8.8853,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 12.9888
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 120,
     "n": 9,
     "hold": 11.7512,
     "scores": [
      {
       "id": "extended",
       "hits": 6,
       "error": 12.8456
      }
     ],
     "rebound": {
      "n": 9,
      "hits": 6,
      "better": 6,
      "error": 12.845558665822946,
      "hold": 11.75117418935573
     },
     "down": 3,
     "captured": 0
    },
    "breadth": {
     "n": 18,
     "inputs": [
      5,
      6,
      10
     ],
     "groups": [
      3,
      3,
      5
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 18,
    "h": 120,
    "n": 18,
    "hold": 10.5536,
    "scores": [
     {
      "id": "extended",
      "hits": 8,
      "error": 11.6843
     }
    ],
    "declines": {
     "h": 120,
     "n": 9,
     "hold": 10.124,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 15.4055
      }
     ]
    }
   },
   "older": {
    "regime": {
     "h": 120,
     "n": 6,
     "hold": 5.329,
     "scores": [
      {
       "id": "extended",
       "hits": 4,
       "error": 6.0647
      }
     ],
     "rebound": {
      "n": 6,
      "hits": 4,
      "better": 4,
      "error": 6.064728129513509,
      "hold": 5.329033142423269
     },
     "down": 2,
     "captured": 0
    },
    "breadth": {
     "n": 18,
     "inputs": [
      8,
      10,
      16
     ],
     "groups": [
      4,
      5,
      6
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 18,
    "h": 120,
    "n": 18,
    "hold": 9.7097,
    "scores": [
     {
      "id": "extended",
      "hits": 11,
      "error": 10.206
     }
    ],
    "declines": {
     "h": 120,
     "n": 6,
     "hold": 12.5274,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 16.3544
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 120,
     "n": 9,
     "hold": 6.2229,
     "scores": [
      {
       "id": "extended",
       "hits": 6,
       "error": 6.0169
      }
     ],
     "rebound": {
      "n": 9,
      "hits": 6,
      "better": 6,
      "error": 6.016889465174039,
      "hold": 6.222871791381483
     },
     "down": 3,
     "captured": 0
    },
    "breadth": {
     "n": 18,
     "inputs": [
      13,
      15.5,
      23
     ],
     "groups": [
      6,
      6,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 18,
    "h": 120,
    "n": 18,
    "hold": 7.3484,
    "scores": [
     {
      "id": "extended",
      "hits": 12,
      "error": 7.1753
     }
    ],
    "declines": {
     "h": 120,
     "n": 6,
     "hold": 4.5274,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 7.3381
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "archive",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "extended",
     "n": 6,
     "frequency": {
      "fed_assets": 6,
      "fed_treasuries": 6,
      "bank_reserves": 6,
      "tga": 6,
      "m2": 6,
      "us2y": 6,
      "us10y": 6,
      "usdkrw": 6,
      "wti": 6,
      "nasdaq100_futures": 6,
      "sp500": 6,
      "dow": 6,
      "nasdaq": 6,
      "nasdaq100": 6,
      "sox": 6,
      "hy_spread": 6,
      "vix": 6,
      "margin_debt": 6,
      "sp500_forward_pe": 2,
      "nasdaq100_forward_pe": 5,
      "cpi_headline": 4,
      "cpi_core": 4,
      "pce_headline": 4,
      "pce_core": 4,
      "btc": 3
     },
     "breadth": {
      "n": 6,
      "inputs": [
       21,
       22,
       24
      ],
      "groups": [
       6,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 120,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 120,
     "n": 0
    }
   },
   "depth": {
    "h": 120,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 120,
     "n": 0
    }
   },
   "long": {
    "h": 120,
    "n": 6,
    "hold": 6.8529,
    "scores": [
     {
      "id": "extended",
      "hits": 5,
      "error": 5.7817
     }
    ],
    "up": 5,
    "declines": {
     "h": 120,
     "n": 1,
     "hold": 2.0321,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 4.9496
      }
     ]
    },
    "regime": {
     "h": 120,
     "n": 1,
     "hold": 14.3575,
     "scores": [
      {
       "id": "extended",
       "hits": 1,
       "error": 11.6217
      }
     ],
     "rebound": {
      "n": 1,
      "hits": 1,
      "better": 1,
      "error": 11.62169289306858,
      "hold": 14.357528006822717
     },
     "down": 0,
     "captured": 0
    }
   }
  },
  "240": {
   "nearest": {
    "asOf": "2026-01-14",
    "comparable": 1,
    "minimum": 10
   },
   "srfNearest": {
    "asOf": "2026-01-14",
    "comparable": 0,
    "minimum": 10
   },
   "monthlyUses": 0,
   "coverage": {
    "dram_price": 2,
    "nand_price": 1,
    "srf": 1
   },
   "pooledStats": {
    "evidence": {
     "loss": {
      "n": 24,
      "count": 4,
      "longest": 1,
      "current": 0,
      "start": null,
      "latest": {
       "date": "2026-12-29",
       "asOf": "2026-01-14",
       "excess": -3.0600959084759434
      },
      "previous": {
       "date": "2026-01-14",
       "asOf": "2025-01-30",
       "excess": -3.568789628071554
      }
     },
     "creditUsage": {
      "cdx_ig": {
       "available": 5,
       "used": 0
      },
      "cdx_hy": {
       "available": 2,
       "used": 0
      }
     },
     "recovered": {
      "hits": 20,
      "dipped": 19,
      "worst": {
       "asOf": "2008-11-10",
       "date": "2009-10-23",
       "day": "2009-03-09",
       "loss": 26.40092980655081,
       "gain": 17.448673293300143
      }
     },
     "spxMonthly": 0,
     "spxWeekly": 0,
     "ndxPE": 7,
     "none": 0,
     "minority": 4,
     "max": 0.19642857142857142
    },
    "risk": {
     "predictedDown": 0,
     "flatMiss": 0,
     "riseMiss": 4,
     "hit": 0,
     "worst": {
      "asOf": "2007-11-28",
      "date": "2008-11-10",
      "drop": 37.42699148062208,
      "forecast": 6.79778978358034
     }
    },
    "h": 240,
    "n": 24,
    "hold": 12.8661,
    "scores": [
     {
      "id": "extended",
      "hits": 20,
      "error": 10.6788
     }
    ],
    "slots": 30,
    "up": 20,
    "declines": {
     "h": 240,
     "n": 4,
     "hold": 19.3761,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 27.429
      }
     ]
    }
   },
   "early": {
    "regime": {
     "h": 240,
     "n": 2,
     "hold": 8.3848,
     "scores": [
      {
       "id": "extended",
       "hits": 2,
       "error": 3.8614
      }
     ],
     "rebound": {
      "n": 2,
      "hits": 2,
      "better": 2,
      "error": 3.8613786203646474,
      "hold": 8.384830077198714
     },
     "down": 0,
     "captured": 0
    },
    "breadth": {
     "n": 3,
     "inputs": [
      5,
      5,
      5
     ],
     "groups": [
      3,
      3,
      3
     ]
    },
    "from": "1998-05-14",
    "through": "2006-12-13",
    "slots": 9,
    "h": 240,
    "n": 3,
    "hold": 7.1668,
    "scores": [
     {
      "id": "extended",
      "hits": 3,
      "error": 2.8927
     }
    ],
    "declines": {
     "h": 240,
     "n": 0
    }
   },
   "older": {
    "regime": {
     "h": 240,
     "n": 4,
     "hold": 24.6353,
     "scores": [
      {
       "id": "extended",
       "hits": 3,
       "error": 23.021
      }
     ],
     "rebound": {
      "n": 4,
      "hits": 3,
      "better": 3,
      "error": 23.02101320599843,
      "hold": 24.635304405772825
     },
     "down": 1,
     "captured": 0
    },
    "breadth": {
     "n": 9,
     "inputs": [
      5,
      8,
      14
     ],
     "groups": [
      3,
      4,
      6
     ]
    },
    "from": "2006-12-13",
    "through": "2015-07-16",
    "slots": 9,
    "h": 240,
    "n": 9,
    "hold": 15.7628,
    "scores": [
     {
      "id": "extended",
      "hits": 8,
      "error": 13.242
     }
    ],
    "declines": {
     "h": 240,
     "n": 1,
     "hold": 59.8133,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 70.6771
      }
     ]
    }
   },
   "previous": {
    "regime": {
     "h": 240,
     "n": 4,
     "hold": 12.4829,
     "scores": [
      {
       "id": "extended",
       "hits": 2,
       "error": 13.6337
      }
     ],
     "rebound": {
      "n": 4,
      "hits": 2,
      "better": 2,
      "error": 13.633685242484107,
      "hold": 12.4828728334414
     },
     "down": 2,
     "captured": 0
    },
    "breadth": {
     "n": 9,
     "inputs": [
      13,
      15,
      17
     ],
     "groups": [
      6,
      6,
      7
     ]
    },
    "from": "2015-07-16",
    "through": "2024-02-14",
    "slots": 9,
    "h": 240,
    "n": 9,
    "hold": 12.1249,
    "scores": [
     {
      "id": "extended",
      "hits": 6,
      "error": 11.3501
     }
    ],
    "declines": {
     "h": 240,
     "n": 3,
     "hold": 5.8971,
     "scores": [
      {
       "id": "extended",
       "hits": 0,
       "error": 13.013
      }
     ]
    }
   },
   "periods": [
    {
     "id": "snapshot",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "archive",
     "n": 0,
     "frequency": {},
     "breadth": null
    },
    {
     "id": "extended",
     "n": 3,
     "frequency": {
      "fed_assets": 2,
      "fed_treasuries": 2,
      "bank_reserves": 2,
      "tga": 2,
      "m2": 3,
      "us2y": 3,
      "us10y": 3,
      "usdkrw": 3,
      "wti": 3,
      "nasdaq100_futures": 3,
      "sp500": 3,
      "dow": 2,
      "nasdaq": 2,
      "nasdaq100": 3,
      "sox": 3,
      "hy_spread": 3,
      "vix": 3,
      "margin_debt": 3,
      "nasdaq100_forward_pe": 3,
      "cpi_headline": 3,
      "cpi_core": 3,
      "pce_headline": 1,
      "pce_core": 1
     },
     "breadth": {
      "n": 3,
      "inputs": [
       17,
       21,
       21
      ],
      "groups": [
       7,
       7,
       7
      ]
     }
    }
   ],
   "same": {
    "h": 240,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 240,
     "n": 0
    }
   },
   "depth": {
    "h": 240,
    "n": 0,
    "up": 0,
    "declines": {
     "h": 240,
     "n": 0
    }
   },
   "long": {
    "h": 240,
    "n": 3,
    "hold": 12.099,
    "scores": [
     {
      "id": "extended",
      "hits": 3,
      "error": 8.7617
     }
    ],
    "up": 3,
    "declines": {
     "h": 240,
     "n": 0
    },
    "regime": {
     "h": 240,
     "n": 0,
     "rebound": {
      "n": 0
     },
     "down": 0,
     "captured": 0
    }
   }
  }
 }
};
