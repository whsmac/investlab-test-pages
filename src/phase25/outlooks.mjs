// whsmac/investlab-test-pages 01217f25, docs/phase2/institution-evidence-samples-20261215.json
// Preserve year-end precision and distinguish a publisher summary from a research report.
const editions=[
  {
    "id": "GS-SPX-20260429",
    "providerId": "goldman-sachs",
    "department": "Goldman Sachs Research",
    "ticker": "SPX",
    "targetYear": 2026,
    "targetPrecision": "year-end",
    "unit": "index_points",
    "scenario": "central",
    "value": 7600,
    "publicArticleDate": "2026-04-29",
    "quotedReferenceDate": "2026-04-24",
    "sourceUrl": "https://www.goldmansachs.com/insights/articles/us-stocks-forecast-to-rise-in-2026",
    "documentKind": "publisher-public-summary"
  },
  {
    "id": "GS-SPX-20260528",
    "providerId": "goldman-sachs",
    "department": "Goldman Sachs Research",
    "ticker": "SPX",
    "targetYear": 2026,
    "targetPrecision": "year-end",
    "unit": "index_points",
    "scenario": "central",
    "value": 8000,
    "publicArticleDate": "2026-05-28",
    "quotedReferenceDate": "2026-05-26",
    "sourceUrl": "https://www.goldmansachs.com/insights/articles/s-and-p-500-forecast-to-climb-as-earnings-growth-powers-stocks-higher",
    "documentKind": "publisher-public-summary"
  }
];
export const publishedOutlooks=editions.map(r=>({
 source:r.department,date:r.quotedReferenceDate,published:r.publicArticleDate,
 target:r.targetYear+'년 말',precision:r.targetPrecision,index:r.ticker,level:r.value,
 url:r.sourceUrl,modelEligible:false
}));
