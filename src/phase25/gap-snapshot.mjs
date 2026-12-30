// Generated from phase15-b690-gap-disposition-20261230.json via scripts/phase25-gap-snapshot.mjs
export default {
 "checkedOn": "2026-12-30",
 "preparedAt": "2026-12-30T01:11:11.830Z",
 "items": [
  {
   "id": "cdx_ig",
   "classification": "free-exact-unconfirmed",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "cdx_hy",
   "classification": "free-exact-unconfirmed",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "margin_debt",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "retail_buying",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "algo_buying",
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
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "institutional_buying",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "sp500_forward_pe",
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
   "classification": "free-exact-unconfirmed",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "dram_price",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "nand_price",
   "classification": "basis-unverified",
   "unavailable": false,
   "constraints": []
  },
  {
   "id": "hbm_price",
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
