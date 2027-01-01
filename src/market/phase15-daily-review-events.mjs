// Append-only KST execution evidence; no market observations or owner identity.
// 12/27 B66/B67 legacy runs preserved, new B68 V2 run snapshots actual collection modes.
export const DAILY_REVIEW_LOG=Object.freeze([
  {
    "checkedOn": "2026-12-27",
    "completedAt": "2026-12-27T12:10:25.897Z",
    "items": [
      {
        "id": "on_rrp",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977"
      },
      {
        "id": "srf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017"
      },
      {
        "id": "sofr",
        "outcome": "new-observation",
        "observedOn": "2026-12-23",
        "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
        "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30"
      },
      {
        "id": "fed_assets",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "fed_treasuries",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "bank_reserves",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "tga",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "fed_target_range",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "m2",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "us2y",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
        "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb"
      },
      {
        "id": "us10y",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null
      },
      {
        "id": "usdkrw",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
        "receiptKey": null
      },
      {
        "id": "wti",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null
      },
      {
        "id": "btc",
        "outcome": "new-observation",
        "observedOn": "2026-12-26",
        "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
        "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc"
      },
      {
        "id": "nasdaq100_futures",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "sp500",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null
      },
      {
        "id": "dow",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240"
      },
      {
        "id": "nasdaq",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88"
      },
      {
        "id": "nasdaq100",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null
      },
      {
        "id": "sox",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://indexes.nasdaq.com/Index/History/SOX",
        "receiptKey": null
      },
      {
        "id": "hy_spread",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "cdx_ig",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "cdx_hy",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "vix",
        "outcome": "offline-only",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "cnn_fear_greed",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "fear_greed",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
        "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea"
      },
      {
        "id": "margin_debt",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "retail_buying",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "algo_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null
      },
      {
        "id": "pension_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null
      },
      {
        "id": "institutional_buying",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "btc_etf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://farside.co.uk/BTC/",
        "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d"
      },
      {
        "id": "sp500_forward_pe",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm",
        "receiptKey": null
      },
      {
        "id": "nasdaq100_forward_pe",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
        "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe"
      },
      {
        "id": "sox_forward_pe",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "sp500_growth_margin",
        "outcome": "not-checked",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "nasdaq100_growth_margin",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://chartrow.com/terms",
        "receiptKey": null
      },
      {
        "id": "cpi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af"
      },
      {
        "id": "cpi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85"
      },
      {
        "id": "ppi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976"
      },
      {
        "id": "ppi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3"
      },
      {
        "id": "pce_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6"
      },
      {
        "id": "pce_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311"
      },
      {
        "id": "dram_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null
      },
      {
        "id": "nand_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null
      },
      {
        "id": "hbm_price",
        "outcome": "new-observation",
        "observedOn": "2026-10-02",
        "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
        "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c"
      },
      {
        "id": "gpu_price",
        "outcome": "new-observation",
        "observedOn": "2026-12-25",
        "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
        "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1"
      }
    ]
  },
  {
    "checkedOn": "2026-12-27",
    "completedAt": "2026-12-27T12:16:20.954Z",
    "items": [
      {
        "id": "on_rrp",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977"
      },
      {
        "id": "srf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017"
      },
      {
        "id": "sofr",
        "outcome": "new-observation",
        "observedOn": "2026-12-23",
        "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
        "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30"
      },
      {
        "id": "fed_assets",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null
      },
      {
        "id": "fed_treasuries",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null
      },
      {
        "id": "bank_reserves",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null
      },
      {
        "id": "tga",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null
      },
      {
        "id": "fed_target_range",
        "outcome": "unchanged",
        "observedOn": "2026-12-10",
        "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
        "receiptKey": null
      },
      {
        "id": "m2",
        "outcome": "not-due",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
        "receiptKey": null
      },
      {
        "id": "us2y",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
        "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb"
      },
      {
        "id": "us10y",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null
      },
      {
        "id": "usdkrw",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
        "receiptKey": null
      },
      {
        "id": "wti",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null
      },
      {
        "id": "btc",
        "outcome": "new-observation",
        "observedOn": "2026-12-26",
        "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
        "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc"
      },
      {
        "id": "nasdaq100_futures",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://algoindex.com/terms-of-service",
        "receiptKey": null
      },
      {
        "id": "sp500",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null
      },
      {
        "id": "dow",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240"
      },
      {
        "id": "nasdaq",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88"
      },
      {
        "id": "nasdaq100",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null
      },
      {
        "id": "sox",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://indexes.nasdaq.com/Index/History/SOX",
        "receiptKey": null
      },
      {
        "id": "hy_spread",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
        "receiptKey": null
      },
      {
        "id": "cdx_ig",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://terminalfin.com/derivatives/credit/indices",
        "receiptKey": null
      },
      {
        "id": "cdx_hy",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://terminalfin.com/derivatives/credit/indices",
        "receiptKey": null
      },
      {
        "id": "vix",
        "outcome": "offline-only",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null
      },
      {
        "id": "cnn_fear_greed",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://stockcast.tw/en/briefing/2026-12-24/",
        "receiptKey": null
      },
      {
        "id": "fear_greed",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
        "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea"
      },
      {
        "id": "margin_debt",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.vettafi.com/terms-of-use",
        "receiptKey": null
      },
      {
        "id": "retail_buying",
        "outcome": "no-report",
        "observedOn": null,
        "sourceUrl": "https://www.reuters.com/world/china/us-stock-futures-edge-higher-us-china-trade-truce-lifts-sentiment-2026-12-24/",
        "receiptKey": null
      },
      {
        "id": "algo_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null
      },
      {
        "id": "pension_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null
      },
      {
        "id": "institutional_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html",
        "receiptKey": null
      },
      {
        "id": "btc_etf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://farside.co.uk/BTC/",
        "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d"
      },
      {
        "id": "sp500_forward_pe",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm",
        "receiptKey": null
      },
      {
        "id": "nasdaq100_forward_pe",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
        "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe"
      },
      {
        "id": "sox_forward_pe",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://dollarliquidity.com/en/license",
        "receiptKey": null
      },
      {
        "id": "sp500_growth_margin",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
        "receiptKey": null
      },
      {
        "id": "nasdaq100_growth_margin",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://chartrow.com/terms",
        "receiptKey": null
      },
      {
        "id": "cpi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af"
      },
      {
        "id": "cpi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85"
      },
      {
        "id": "ppi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976"
      },
      {
        "id": "ppi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3"
      },
      {
        "id": "pce_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6"
      },
      {
        "id": "pce_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311"
      },
      {
        "id": "dram_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null
      },
      {
        "id": "nand_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null
      },
      {
        "id": "hbm_price",
        "outcome": "new-observation",
        "observedOn": "2026-10-02",
        "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
        "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c"
      },
      {
        "id": "gpu_price",
        "outcome": "new-observation",
        "observedOn": "2026-12-25",
        "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
        "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1"
      }
    ]
  },
  {
    "schemaVersion": 2,
    "checkedOn": "2026-12-27",
    "completedAt": "2026-12-27T12:24:00.865Z",
    "items": [
      {
        "id": "on_rrp",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977",
        "mode": "recurring",
        "route": "nyfed-overnight-ops"
      },
      {
        "id": "srf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017",
        "mode": "recurring",
        "route": "nyfed-overnight-ops"
      },
      {
        "id": "sofr",
        "outcome": "new-observation",
        "observedOn": "2026-12-23",
        "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
        "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30",
        "mode": "recurring",
        "route": "nyfed-sofr"
      },
      {
        "id": "fed_assets",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "fed_treasuries",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "bank_reserves",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "tga",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "fed_target_range",
        "outcome": "unchanged",
        "observedOn": "2026-12-10",
        "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
        "receiptKey": null,
        "mode": "recurring",
        "route": "fomc"
      },
      {
        "id": "m2",
        "outcome": "not-due",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
        "receiptKey": null,
        "mode": "reuse",
        "route": "existing-board-h6"
      },
      {
        "id": "us2y",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
        "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb",
        "mode": "recurring",
        "route": "treasury"
      },
      {
        "id": "us10y",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-trends"
      },
      {
        "id": "usdkrw",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "portfolio-fx"
      },
      {
        "id": "wti",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-trends"
      },
      {
        "id": "btc",
        "outcome": "new-observation",
        "observedOn": "2026-12-26",
        "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
        "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc",
        "mode": "recurring",
        "route": "coinmetrics-btc"
      },
      {
        "id": "nasdaq100_futures",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://algoindex.com/terms-of-service",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-indices"
      },
      {
        "id": "dow",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-indices"
      },
      {
        "id": "sox",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/",
        "receiptKey": "phase15_report_sox_primary_20261227_ac8a393782def9ed",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "hy_spread",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cdx_ig",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://terminalfin.com/derivatives/credit/indices",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cdx_hy",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://terminalfin.com/derivatives/credit/indices",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "vix",
        "outcome": "offline-only",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null,
        "mode": "offline",
        "route": null
      },
      {
        "id": "cnn_fear_greed",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://stockcast.tw/en/briefing/2026-12-24/",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "fear_greed",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
        "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea",
        "mode": "recurring",
        "route": "crypto-fng"
      },
      {
        "id": "margin_debt",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.vettafi.com/terms-of-use",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "retail_buying",
        "outcome": "no-report",
        "observedOn": null,
        "sourceUrl": "https://www.reuters.com/world/china/us-stock-futures-edge-higher-us-china-trade-truce-lifts-sentiment-2026-12-24/",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "algo_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "pension_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "institutional_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "btc_etf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://farside.co.uk/BTC/",
        "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500_forward_pe",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100_forward_pe",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
        "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe",
        "mode": "recurring",
        "route": "dollarliquidity-ndx-pe"
      },
      {
        "id": "sox_forward_pe",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://dollarliquidity.com/en/license",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500_growth_margin",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100_growth_margin",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://chartrow.com/terms",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cpi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af",
        "mode": "recurring",
        "route": "cpi"
      },
      {
        "id": "cpi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85",
        "mode": "recurring",
        "route": "cpi"
      },
      {
        "id": "ppi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976",
        "mode": "recurring",
        "route": "ppi"
      },
      {
        "id": "ppi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3",
        "mode": "recurring",
        "route": "ppi"
      },
      {
        "id": "pce_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
        "mode": "recurring",
        "route": "pce"
      },
      {
        "id": "pce_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
        "mode": "recurring",
        "route": "pce"
      },
      {
        "id": "dram_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nand_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "hbm_price",
        "outcome": "new-observation",
        "observedOn": "2026-10-02",
        "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
        "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "gpu_price",
        "outcome": "new-observation",
        "observedOn": "2026-12-25",
        "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
        "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1",
        "mode": "web-review",
        "route": null
      }
    ]
  },
  {
    "schemaVersion": 2,
    "checkedOn": "2026-12-27",
    "completedAt": "2026-12-27T12:42:32.975Z",
    "items": [
      {
        "id": "on_rrp",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977",
        "mode": "recurring",
        "route": "nyfed-overnight-ops"
      },
      {
        "id": "srf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017",
        "mode": "recurring",
        "route": "nyfed-overnight-ops"
      },
      {
        "id": "sofr",
        "outcome": "new-observation",
        "observedOn": "2026-12-23",
        "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
        "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30",
        "mode": "recurring",
        "route": "nyfed-sofr"
      },
      {
        "id": "fed_assets",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "fed_treasuries",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "bank_reserves",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "tga",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "fed_target_range",
        "outcome": "unchanged",
        "observedOn": "2026-12-10",
        "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
        "receiptKey": null,
        "mode": "recurring",
        "route": "fomc"
      },
      {
        "id": "m2",
        "outcome": "not-due",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
        "receiptKey": null,
        "mode": "reuse",
        "route": "existing-board-h6"
      },
      {
        "id": "us2y",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
        "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb",
        "mode": "recurring",
        "route": "treasury"
      },
      {
        "id": "us10y",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-trends"
      },
      {
        "id": "usdkrw",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "portfolio-fx"
      },
      {
        "id": "wti",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-trends"
      },
      {
        "id": "btc",
        "outcome": "new-observation",
        "observedOn": "2026-12-26",
        "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
        "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc",
        "mode": "recurring",
        "route": "coinmetrics-btc"
      },
      {
        "id": "nasdaq100_futures",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://algoindex.com/terms-of-service",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-indices"
      },
      {
        "id": "dow",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-indices"
      },
      {
        "id": "sox",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/",
        "receiptKey": "phase15_report_sox_primary_20261227_ac8a393782def9ed",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "hy_spread",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cdx_ig",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://terminalfin.com/derivatives/credit/indices",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cdx_hy",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://terminalfin.com/derivatives/credit/indices",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "vix",
        "outcome": "offline-only",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null,
        "mode": "offline",
        "route": null
      },
      {
        "id": "cnn_fear_greed",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026",
        "receiptKey": "phase15_report_cnn_fear_greed_primary_20261227_c2083ec693a64795",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "fear_greed",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
        "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea",
        "mode": "recurring",
        "route": "crypto-fng"
      },
      {
        "id": "margin_debt",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.vettafi.com/terms-of-use",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "retail_buying",
        "outcome": "no-report",
        "observedOn": null,
        "sourceUrl": "https://www.reuters.com/world/china/us-stock-futures-edge-higher-us-china-trade-truce-lifts-sentiment-2026-12-24/",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "algo_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "pension_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "institutional_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "btc_etf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://farside.co.uk/BTC/",
        "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500_forward_pe",
        "outcome": "new-observation",
        "observedOn": "2026-12-23",
        "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
        "receiptKey": "phase15_report_sp500_forward_pe_primary_20261227_947f4fdac33f3c80",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100_forward_pe",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
        "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe",
        "mode": "recurring",
        "route": "dollarliquidity-ndx-pe"
      },
      {
        "id": "sox_forward_pe",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://dollarliquidity.com/en/license",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500_growth_margin",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100_growth_margin",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://chartrow.com/terms",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cpi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af",
        "mode": "recurring",
        "route": "cpi"
      },
      {
        "id": "cpi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85",
        "mode": "recurring",
        "route": "cpi"
      },
      {
        "id": "ppi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976",
        "mode": "recurring",
        "route": "ppi"
      },
      {
        "id": "ppi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3",
        "mode": "recurring",
        "route": "ppi"
      },
      {
        "id": "pce_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
        "mode": "recurring",
        "route": "pce"
      },
      {
        "id": "pce_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
        "mode": "recurring",
        "route": "pce"
      },
      {
        "id": "dram_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nand_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "hbm_price",
        "outcome": "new-observation",
        "observedOn": "2026-10-02",
        "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
        "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "gpu_price",
        "outcome": "new-observation",
        "observedOn": "2026-12-25",
        "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
        "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1",
        "mode": "web-review",
        "route": null
      }
    ]
  },
  {
    "schemaVersion": 2,
    "checkedOn": "2026-12-27",
    "completedAt": "2026-12-27T12:54:55.196Z",
    "items": [
      {
        "id": "on_rrp",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977",
        "mode": "recurring",
        "route": "nyfed-overnight-ops"
      },
      {
        "id": "srf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
        "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017",
        "mode": "recurring",
        "route": "nyfed-overnight-ops"
      },
      {
        "id": "sofr",
        "outcome": "new-observation",
        "observedOn": "2026-12-23",
        "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
        "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30",
        "mode": "recurring",
        "route": "nyfed-sofr"
      },
      {
        "id": "fed_assets",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "fed_treasuries",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "bank_reserves",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "tga",
        "outcome": "failed",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
        "receiptKey": null,
        "mode": "recurring",
        "route": "h41"
      },
      {
        "id": "fed_target_range",
        "outcome": "unchanged",
        "observedOn": "2026-12-10",
        "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
        "receiptKey": null,
        "mode": "recurring",
        "route": "fomc"
      },
      {
        "id": "m2",
        "outcome": "not-due",
        "observedOn": null,
        "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
        "receiptKey": null,
        "mode": "reuse",
        "route": "existing-board-h6"
      },
      {
        "id": "us2y",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
        "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb",
        "mode": "recurring",
        "route": "treasury"
      },
      {
        "id": "us10y",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-trends"
      },
      {
        "id": "usdkrw",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "portfolio-fx"
      },
      {
        "id": "wti",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-trends"
      },
      {
        "id": "btc",
        "outcome": "new-observation",
        "observedOn": "2026-12-26",
        "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
        "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc",
        "mode": "recurring",
        "route": "coinmetrics-btc"
      },
      {
        "id": "nasdaq100_futures",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://algoindex.com/terms-of-service",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-indices"
      },
      {
        "id": "dow",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
        "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100",
        "outcome": "existing-reused",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
        "receiptKey": null,
        "mode": "reuse",
        "route": "market-indices"
      },
      {
        "id": "sox",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/",
        "receiptKey": "phase15_report_sox_primary_20261227_ac8a393782def9ed",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "hy_spread",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cdx_ig",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://irates.today/credit.html",
        "receiptKey": "phase15_report_cdx_ig_primary_20261227_6b7c840eb805d184",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cdx_hy",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://irates.today/credit.html",
        "receiptKey": "phase15_report_cdx_hy_primary_20261227_e0a6eb7cb10ff02f",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "vix",
        "outcome": "offline-only",
        "observedOn": null,
        "sourceUrl": null,
        "receiptKey": null,
        "mode": "offline",
        "route": null
      },
      {
        "id": "cnn_fear_greed",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026",
        "receiptKey": "phase15_report_cnn_fear_greed_primary_20261227_c2083ec693a64795",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "fear_greed",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
        "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea",
        "mode": "recurring",
        "route": "crypto-fng"
      },
      {
        "id": "margin_debt",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.vettafi.com/terms-of-use",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "retail_buying",
        "outcome": "no-report",
        "observedOn": null,
        "sourceUrl": "https://www.reuters.com/world/china/us-stock-futures-edge-higher-us-china-trade-truce-lifts-sentiment-2026-12-24/",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "algo_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "pension_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "institutional_buying",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "btc_etf",
        "outcome": "new-observation",
        "observedOn": "2026-12-24",
        "sourceUrl": "https://farside.co.uk/BTC/",
        "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500_forward_pe",
        "outcome": "new-observation",
        "observedOn": "2026-12-23",
        "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
        "receiptKey": "phase15_report_sp500_forward_pe_primary_20261227_947f4fdac33f3c80",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100_forward_pe",
        "outcome": "new-observation",
        "observedOn": "2026-12-27",
        "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
        "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe",
        "mode": "recurring",
        "route": "dollarliquidity-ndx-pe"
      },
      {
        "id": "sox_forward_pe",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://dollarliquidity.com/en/license",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "sp500_growth_margin",
        "outcome": "definition-hold",
        "observedOn": null,
        "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nasdaq100_growth_margin",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://chartrow.com/terms",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "cpi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af",
        "mode": "recurring",
        "route": "cpi"
      },
      {
        "id": "cpi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85",
        "mode": "recurring",
        "route": "cpi"
      },
      {
        "id": "ppi_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976",
        "mode": "recurring",
        "route": "ppi"
      },
      {
        "id": "ppi_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
        "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3",
        "mode": "recurring",
        "route": "ppi"
      },
      {
        "id": "pce_headline",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
        "mode": "recurring",
        "route": "pce"
      },
      {
        "id": "pce_core",
        "outcome": "new-observation",
        "observedOn": "2026-11",
        "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
        "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
        "mode": "recurring",
        "route": "pce"
      },
      {
        "id": "dram_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "nand_price",
        "outcome": "rights-hold",
        "observedOn": null,
        "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
        "receiptKey": null,
        "mode": "web-review",
        "route": null
      },
      {
        "id": "hbm_price",
        "outcome": "new-observation",
        "observedOn": "2026-10-02",
        "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
        "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c",
        "mode": "web-review",
        "route": null
      },
      {
        "id": "gpu_price",
        "outcome": "new-observation",
        "observedOn": "2026-12-25",
        "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
        "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1",
        "mode": "web-review",
        "route": null
      }
    ]
  },
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-27",
  "completedAt": "2026-12-27T13:19:24.565Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "unchanged",
      "observedOn": "2026-12-10",
      "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-26",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://algoindex.com/terms-of-service",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/",
      "receiptKey": "phase15_report_sox_primary_20261227_ac8a393782def9ed",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20261227_6b7c840eb805d184",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20261227_e0a6eb7cb10ff02f",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "offline-only",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "offline",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026",
      "receiptKey": "phase15_report_cnn_fear_greed_primary_20261227_c2083ec693a64795",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
      "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "new-observation",
      "observedOn": "2026-09-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip",
      "receiptKey": "phase15_rec_margin_debt_primary_20261227_bab899313c1dbea0",
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.reuters.com/world/china/us-stock-futures-edge-higher-us-china-trade-truce-lifts-sentiment-2026-12-24/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "algo_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "institutional_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "btc_etf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://farside.co.uk/BTC/",
      "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
      "receiptKey": "phase15_report_sp500_forward_pe_primary_20261227_947f4fdac33f3c80",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
      "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe",
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/en/license",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://chartrow.com/terms",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nand_price",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://www.trendforce.com/news/2026/12/23/insights-memory-spot-price-update-dram-selling-pressure-mounts-as-ddr5-2gx8-prices-slide-16-since-early-december",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hbm_price",
      "outcome": "new-observation",
      "observedOn": "2026-10-02",
      "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
      "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "new-observation",
      "observedOn": "2026-12-25",
      "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
      "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1",
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-27",
  "completedAt": "2026-12-27T13:32:50.100Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261224/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "unchanged",
      "observedOn": "2026-12-10",
      "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-26",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://algoindex.com/terms-of-service",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/",
      "receiptKey": "phase15_report_sox_primary_20261227_ac8a393782def9ed",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20261227_6b7c840eb805d184",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20261227_e0a6eb7cb10ff02f",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "offline-only",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "offline",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026",
      "receiptKey": "phase15_report_cnn_fear_greed_primary_20261227_c2083ec693a64795",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
      "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "new-observation",
      "observedOn": "2026-09-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip",
      "receiptKey": "phase15_rec_margin_debt_primary_20261227_bab899313c1dbea0",
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.reuters.com/world/china/us-stock-futures-edge-higher-us-china-trade-truce-lifts-sentiment-2026-12-24/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "algo_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "institutional_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "btc_etf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://farside.co.uk/BTC/",
      "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
      "receiptKey": "phase15_report_sp500_forward_pe_primary_20261227_947f4fdac33f3c80",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
      "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe",
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/en/license",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://chartrow.com/terms",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://ecos.bok.or.kr/#/SearchStat",
      "receiptKey": "phase15_rec_dram_price_primary_20261227_e7f72dda8b38ff86",
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://ecos.bok.or.kr/#/SearchStat",
      "receiptKey": "phase15_rec_nand_price_primary_20261227_3a97aa7c237c16cd",
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "new-observation",
      "observedOn": "2026-10-02",
      "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
      "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "new-observation",
      "observedOn": "2026-12-25",
      "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
      "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1",
      "mode": "web-review",
      "route": null
    }
  ]
}
,
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-27",
  "completedAt": "2026-12-27T13:42:57.339Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "unchanged",
      "observedOn": "2026-12-10",
      "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-26",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://algoindex.com/terms-of-service",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/",
      "receiptKey": "phase15_report_sox_primary_20261227_ac8a393782def9ed",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20261227_6b7c840eb805d184",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20261227_e0a6eb7cb10ff02f",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "offline-only",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "offline",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026",
      "receiptKey": "phase15_report_cnn_fear_greed_primary_20261227_c2083ec693a64795",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
      "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "new-observation",
      "observedOn": "2026-09-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip",
      "receiptKey": "phase15_rec_margin_debt_primary_20261227_bab899313c1dbea0",
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.reuters.com/world/china/us-stock-futures-edge-higher-us-china-trade-truce-lifts-sentiment-2026-12-24/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "algo_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "institutional_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://finance.yahoo.com/markets/stocks/articles/140-billion-stock-buying-could-213216963.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "btc_etf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://farside.co.uk/BTC/",
      "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
      "receiptKey": "phase15_report_sp500_forward_pe_primary_20261227_947f4fdac33f3c80",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
      "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe",
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/en/license",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://chartrow.com/terms",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://ecos.bok.or.kr/#/SearchStat",
      "receiptKey": "phase15_rec_dram_price_primary_20261227_e7f72dda8b38ff86",
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://ecos.bok.or.kr/#/SearchStat",
      "receiptKey": "phase15_rec_nand_price_primary_20261227_3a97aa7c237c16cd",
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "new-observation",
      "observedOn": "2026-10-02",
      "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
      "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "new-observation",
      "observedOn": "2026-12-25",
      "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
      "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1",
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-27",
  "completedAt": "2026-12-27T14:07:58.449Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20261227_e9b3e27b40f5b977",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2023-12-27&endDate=2026-12-27&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20261227_4b946201b6c98017",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2023-12-27&endDate=2026-12-27&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20261227_c739ae2a39c62c30",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "unchanged",
      "observedOn": "2026-12-10",
      "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_gap_20261227_us2y_primary_73081feaf76b9fcb",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-26",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20261227_f1cbcb543a1c52dc",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://algoindex.com/terms-of-service",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_dow_primary_20261227_520cbce5a7bea240",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://cbci.co.kr/news/articleView.html?idxno=639181",
      "receiptKey": "phase15_report_nasdaq_primary_20261227_0711d8a2258f3f88",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/",
      "receiptKey": "phase15_report_sox_primary_20261227_ac8a393782def9ed",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://fred.stlouisfed.org/graph/?graph_id=1626581",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20261227_6b7c840eb805d184",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20261227_e0a6eb7cb10ff02f",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "offline-only",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "offline",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026",
      "receiptKey": "phase15_report_cnn_fear_greed_primary_20261227_c2083ec693a64795",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
      "receiptKey": "phase15_rec_fear_greed_primary_20261227_f06cb470b6259aea",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "new-observation",
      "observedOn": "2026-09-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip",
      "receiptKey": "phase15_rec_margin_debt_primary_20261227_bab899313c1dbea0",
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "new-observation",
      "observedOn": "2026-09-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip",
      "receiptKey": "phase15_rec_retail_buying_primary_20261227_8efa77bc05d9dcf4",
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "new-observation",
      "observedOn": "2026-09-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip",
      "receiptKey": "phase15_rec_pension_buying_primary_20261227_c1344cc289689a8a",
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "new-observation",
      "observedOn": "2026-09-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip",
      "receiptKey": "phase15_rec_institutional_buying_primary_20261227_5ed611ee0d3eb816",
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://farside.co.uk/BTC/",
      "receiptKey": "phase15_report_btc_etf_primary_20261227_8e2acba5a1d19d6d",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
      "receiptKey": "phase15_report_sp500_forward_pe_primary_20261227_947f4fdac33f3c80",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
      "receiptKey": "phase15_rec_nasdaq100_forward_pe_primary_20261227_f47ff7fc55e0ebbe",
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/en/license",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://chartrow.com/terms",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_headline_NSA_22d69c2bc23648af",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_cpi_core_NSA_08f5e90a1d7a3d85",
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_gap_20261227_ppi_headline_NSA_7315e296861bd976",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://api.bls.gov/publicAPI/v1/timeseries/data/",
      "receiptKey": "phase15_rec_ppi_core_NSA_20261227_410317089d7eb8b3",
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_headline_SA_20261227_e98bb9a68a3a79c6",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://apps.bea.gov/national/Release/XLS/Survey/Section2All_xls.xlsx",
      "receiptKey": "phase15_rec_pce_core_SA_20261227_96cc9f36fdbc6311",
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://ecos.bok.or.kr/#/SearchStat",
      "receiptKey": "phase15_rec_dram_price_primary_20261227_e7f72dda8b38ff86",
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "new-observation",
      "observedOn": "2026-11",
      "sourceUrl": "https://ecos.bok.or.kr/#/SearchStat",
      "receiptKey": "phase15_rec_nand_price_primary_20261227_3a97aa7c237c16cd",
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "new-observation",
      "observedOn": "2026-10-02",
      "sourceUrl": "https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1",
      "receiptKey": "phase15_report_hbm_price_primary_20261227_9b5f12658cf2b59c",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "new-observation",
      "observedOn": "2026-12-25",
      "sourceUrl": "https://aliteq.com/h100-price?v=dec27",
      "receiptKey": "phase15_report_gpu_price_primary_20261227_8b2464e9480b9bf1",
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-28",
  "completedAt": "2026-12-27T22:23:06.504Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://finance.yahoo.com/quote/NQ%3DF/history/?p=NQ%3DF",
      "receiptKey": "phase15_tracker_fact_nasdaq100_futures_20261228_2bde41b70c10ed8d",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://fred.stlouisfed.org/series/BAMLH0A0HYM2",
      "receiptKey": "phase15_tracker_fact_hy_spread_20261228_7b71537077014864",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://www.insiderfinance.io/stock-market-today",
      "receiptKey": "phase15_tracker_fact_vix_20261228_87e8c3b5553d41ff",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "new-observation",
      "observedOn": "2026-12-21",
      "sourceUrl": "https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16",
      "receiptKey": "phase15_tracker_fact_algo_buying_20261228_8d23461d5be66240",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "new-observation",
      "observedOn": "2026-12-25",
      "sourceUrl": "https://dollarliquidity.com/en/valuation/semiconductor-forward-pe",
      "receiptKey": "phase15_tracker_fact_sox_forward_pe_20261228_df5a8b3eea69a3fd",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "new-observation",
      "observedOn": "2026-12-18",
      "sourceUrl": "https://signalfresco.com/charts/sp500-revenue-and-margins-in-2027-record-16-4-pct-net-margin-on-9-9-pct-growth/",
      "receiptKey": "phase15_tracker_fact_sp500_growth_margin_20261228_5c61d379f0b613ce",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://chartrow.com/nasdaq-100/earnings",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-28",
  "completedAt": "2026-12-27T22:30:46.933Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.newyorkfed.org/aboutthefed/holiday_schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.newyorkfed.org/aboutthefed/holiday_schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.newyorkfed.org/aboutthefed/holiday_schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/candidate-bundle-20261225-m2-edition-history.md",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://home.treasury.gov/",
      "receiptKey": null,
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2023-12-27&end_time=2026-12-26&page_size=2000",
      "receiptKey": null,
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://www.cmegroup.com/market-data/license-data.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.nasdaq.com/market-activity/stock-market-holiday-schedule",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.nasdaq.com/market-activity/stock-market-holiday-schedule",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.nasdaq.com/market-activity/stock-market-holiday-schedule",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://fred.stlouisfed.org/legal/terms/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://www.cboe.com/terms/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://api.alternative.me/fng/?limit=1097",
      "receiptKey": null,
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.nyse.com/trade/hours-calendars",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/api/series/ndx-forward-pe?days=1096",
      "receiptKey": null,
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/en/license",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.marketwatch.com/story/the-s-p-500s-earnings-growth-runs-through-nvidia-and-micron-for-now-4d483bc0",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://longbridge.com/en/news/308283438",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/portal/bbs/B0000501/view.do?menuNo=201264&nttId=11068050",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/portal/bbs/B0000501/view.do?menuNo=201264&nttId=11068050",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://memoryindex.io/chart/hbm3e-36",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://aliteq.com/gpu-prices",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-29",
  "completedAt": "2026-12-28T22:36:22.352Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-28&endDate=2026-12-28&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20261229_073b4472c3928748",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-28&endDate=2026-12-28&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20261229_6e336f0203cfb9d5",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-24&endDate=2026-12-24&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20261229_cf3c22ed43cd3a94",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261228/",
      "receiptKey": "phase15_rec_fed_assets_primary_20261229_306daed180f70d48",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261228/",
      "receiptKey": "phase15_rec_fed_treasuries_primary_20261229_1b7e6c1a6045d553",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261228/",
      "receiptKey": "phase15_rec_bank_reserves_primary_20261229_da412e98759544c5",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "new-observation",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261228/",
      "receiptKey": "phase15_rec_tga_primary_20261229_f27e00f2e12e5bb3",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "unchanged",
      "observedOn": "2026-12-10",
      "sourceUrl": "https://www.federalreserve.gov/monetarypolicy/openmarket.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_rec_us2y_primary_20261229_2f33412c69065bfd",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-27",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-27&end_time=2026-12-27&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20261229_36cfcbab59969d7e",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://www.cmegroup.com/market-data/license-data/market-data-policy-education-center.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://apnews.com/article/1ddfc7c05f6a6ae4723282764044f2be",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://apnews.com/article/1ddfc7c05f6a6ae4723282764044f2be",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.reuters.com/business/us-stock-futures-fall-cuba-strikes-looming-chip-curbs-sap-risk-appetite-2026-12-28/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://fred.stlouisfed.org/legal/terms/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "unchanged",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "unchanged",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://www.cboe.com/terms/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.feargreedindex.org/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://api.alternative.me/fng/?limit=1",
      "receiptKey": "phase15_rec_fear_greed_primary_20261229_55bb09ee989d39c6",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://ph.investing.com/news/stock-market-news/hedge-funds-cut-us-market-exposure-while-buying-single-stocks-93CH-2768844",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://farside.co.uk/BTC/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "unchanged",
      "observedOn": "2026-12-23",
      "sourceUrl": "https://grantbishop.com/answers/is-the-sp-500-overvalued",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/en/license",
      "receiptKey": null,
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "rights-hold",
      "observedOn": null,
      "sourceUrl": "https://dollarliquidity.com/en/license",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://insight.factset.com/sp-500-cy-2027-earnings-preview-analysts-expect-earnings-growth-of-16.4",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/nasdaq-100",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2026-12&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2026-12&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://memoryindex.io/chart/hbm3e-36",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "unchanged",
      "observedOn": "2026-12-25",
      "sourceUrl": "https://aliteq.com/h100-price",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-30",
  "completedAt": "2026-12-29T22:36:05.415Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-29&endDate=2026-12-29&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20261230_1f6b75abdf09fff9",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-29&endDate=2026-12-29&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20261230_01110318c0df6d21",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-28&endDate=2026-12-28&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20261230_071a076ab1951257",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/feeds/press_monetary.xml",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_rec_us2y_primary_20261230_3f5e0ff8666ef9e8",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-28&end_time=2026-12-28&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20261230_23bd88a7a830835d",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv",
      "receiptKey": "phase15_day_nq_20261229_9174967a475346769e4618af",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://apnews.com/article/wall-street-stocks-dow-nasdaq-a258be904578b15928e8122c9aebd531",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2026-11-30T00:00:00.000&endDate=2026-12-29T00:00:00.000&timeOfDay=EOD",
      "receiptKey": "phase15_day_giwcomp_20261229_acf481e3a0dbcdcc2612cec5",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2026-11-30T00:00:00.000&endDate=2026-12-29T00:00:00.000&timeOfDay=EOD",
      "receiptKey": "phase15_day_giwsox_20261229_baae0fcf07d80789f4b0e83f",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20261230_c3612ed6b5fd5202",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20261230_33a7fee50533aa5f",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://feargreedflow.com/api/fear-greed/csv",
      "receiptKey": "phase15_day_sentiment_20261229_2b38cbf2fdf5e299229708cf",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.coinboss.com/api/etf/flows?asset=BTC",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/publications/financial-stability-report.htm",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://stock.dollarliquidity.com/en/ndx-forward-pe",
      "receiptKey": null,
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://historyofmarket.com/semi/semi-fwdpe/",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/sp-500",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/nasdaq-100",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule/next-year",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule/next-year",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2026-12&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2026-12&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://semixclub.com/report/2026-12-29",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "unchanged",
      "observedOn": "2026-12",
      "sourceUrl": "https://gpupoet.com/gpu/learn/price/december-2026/nvidia-h100-pcie",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2026-12-31",
  "completedAt": "2026-12-30T22:34:11.398Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-30&endDate=2026-12-30&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20261231_aeedd97d0cf768fc",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-30&endDate=2026-12-30&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20261231_0198a8a3a829e76b",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-29&endDate=2026-12-29&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20261231_e1bc59d0d1e50287",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2026-december.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/feeds/press_monetary.xml",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_rec_us2y_primary_20261231_e7b4e7deee9f34a5",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-29&end_time=2026-12-29&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20261231_a53f03ec400396c6",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv",
      "receiptKey": "phase15_day_nq_20261230_3905bad1f0897b2249e59f4c",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://apnews.com/article/452fc0f1432ad4cb4c2f33d1ca5b34a4",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2026-11-30T00:00:00.000&endDate=2026-12-30T00:00:00.000&timeOfDay=EOD",
      "receiptKey": "phase15_day_giwcomp_20261230_3b6f4a245876a5517764ca05",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2026-11-30T00:00:00.000&endDate=2026-12-30T00:00:00.000&timeOfDay=EOD",
      "receiptKey": "phase15_day_giwsox_20261230_88d5010be32a2490e7cda696",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20261231_18f778f70d2b8bdc",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20261231_f7ce7ef92b226f1e",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://feargreedflow.com/api/fear-greed/csv",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://api.alternative.me/fng/?limit=2",
      "receiptKey": "phase15_rec_fear_greed_primary_20261231_22f6f3adec7152c5",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "new-observation",
      "observedOn": "2026-12-29",
      "sourceUrl": "https://www.coinboss.com/api/etf/flows?asset=BTC",
      "receiptKey": "phase15_day_btc_20261229_85a37349b44eb421c3509f78",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/publications/financial-stability-report.htm",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://stock.dollarliquidity.com/en/ndx-forward-pe",
      "receiptKey": null,
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://corgiam.com/blog/chip-sell-off-lithography-ai-photonics",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/sp-500",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/nasdaq-100",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule/next-year",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule/next-year",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2026-12&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2026-12&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://semixclub.com/report/2026-12-30",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://gpupoet.com/gpu/learn/price/december-2026/nvidia-h100-pcie",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2027-01-01",
  "completedAt": "2026-12-31T22:33:11.955Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-31&endDate=2026-12-31&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_on_rrp_primary_20270101_59b60aa6e44dfe7b",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://markets.newyorkfed.org/api/rp/results/search.json?startDate=2026-12-31&endDate=2026-12-31&operationTypes=Repo%2CReverse%20Repo&term=overnight",
      "receiptKey": "phase15_rec_srf_primary_20270101_d09cf07098fafa7a",
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-30&endDate=2026-12-30&type=rate",
      "receiptKey": "phase15_rec_sofr_primary_20270101_92cc31dd805b659b",
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261231/",
      "receiptKey": "phase15_rec_fed_assets_primary_20270101_2c0d2f2ec93b5c6b",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261231/",
      "receiptKey": "phase15_rec_fed_treasuries_primary_20270101_5464f4c39807b87d",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261231/",
      "receiptKey": "phase15_rec_bank_reserves_primary_20270101_b714b6a340b34fa5",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://www.federalreserve.gov/releases/h41/20261231/",
      "receiptKey": "phase15_rec_tga_primary_20270101_0fedfcad46e12bcb",
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/feeds/press_monetary.xml",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612",
      "receiptKey": "phase15_rec_us2y_primary_20270101_78f0b219273b9b3b",
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-30&end_time=2026-12-30&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20270101_60dda6aa774f5305",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://apnews.com/article/5100e06c7dfd3bae4fc2b18021c0b273",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2026-11-30T00:00:00.000&endDate=2026-12-31T00:00:00.000&timeOfDay=EOD",
      "receiptKey": "phase15_day_giwcomp_20261231_90574f8ee1e0052d4650f5f5",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2026-11-30T00:00:00.000&endDate=2026-12-31T00:00:00.000&timeOfDay=EOD",
      "receiptKey": "phase15_day_giwsox_20261231_faf3472a2184f90c31d849fe",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20270101_48a257143c8a926b",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20270101_5ab57f734e35e311",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://feargreedflow.com/api/fear-greed/csv",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://api.alternative.me/fng/?limit=1",
      "receiptKey": "phase15_rec_fear_greed_primary_20270101_9368bb5fc60eee54",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "new-observation",
      "observedOn": "2026-12-30",
      "sourceUrl": "https://www.coinboss.com/api/etf/flows?asset=BTC",
      "receiptKey": "phase15_day_btc_20261230_417ce04f2fcfac2427475252",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/publications/financial-stability-report.htm",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://stock.dollarliquidity.com/en/ndx-forward-pe",
      "receiptKey": null,
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://corgiam.com/blog/chip-sell-off-lithography-ai-photonics",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/sp-500",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/nasdaq-100",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule/next-year",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule/next-year",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2027-01&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2027-01&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://semixclub.com/report/2026-12-31",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://gpupoet.com/gpu/learn/price/december-2026/nvidia-h100-pcie",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    }
  ]
},
{
  "schemaVersion": 2,
  "checkedOn": "2027-01-02",
  "completedAt": "2027-01-01T22:32:57.449Z",
  "items": [
    {
      "id": "on_rrp",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.newyorkfed.org/aboutthefed/holiday_schedule.html",
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "srf",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.newyorkfed.org/aboutthefed/holiday_schedule.html",
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-overnight-ops"
    },
    {
      "id": "sofr",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.newyorkfed.org/aboutthefed/holiday_schedule.html",
      "receiptKey": null,
      "mode": "recurring",
      "route": "nyfed-sofr"
    },
    {
      "id": "fed_assets",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2027-january.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_treasuries",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2027-january.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "bank_reserves",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2027-january.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "tga",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2027-january.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "h41"
    },
    {
      "id": "fed_target_range",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/feeds/press_monetary.xml",
      "receiptKey": null,
      "mode": "recurring",
      "route": "fomc"
    },
    {
      "id": "m2",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/H6/current/",
      "receiptKey": null,
      "mode": "reuse",
      "route": "existing-board-h6"
    },
    {
      "id": "us2y",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/newsevents/2027-january.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "treasury"
    },
    {
      "id": "us10y",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "usdkrw",
      "outcome": "existing-reused",
      "observedOn": "2026-12-24",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "portfolio-fx"
    },
    {
      "id": "wti",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-trends"
    },
    {
      "id": "btc",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD&frequency=1d&start_time=2026-12-31&end_time=2026-12-31&page_size=2000",
      "receiptKey": "phase15_rec_btc_primary_20270102_e517c2b2b40d2e23",
      "mode": "recurring",
      "route": "coinmetrics-btc"
    },
    {
      "id": "nasdaq100_futures",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/HEAD/data/nq_daily/history.csv",
      "receiptKey": "phase15_day_nq_20261231_8401a0ffcbc7ca43010d46ec",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "dow",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.nyse.com/trade/hours-calendars",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100",
      "outcome": "existing-reused",
      "observedOn": "2026-12-28",
      "sourceUrl": "https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json",
      "receiptKey": null,
      "mode": "reuse",
      "route": "market-indices"
    },
    {
      "id": "sox",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.nasdaq.com/market-activity/stock-market-holiday-schedule?display=b2b",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "hy_spread",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_ig",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_ig_primary_20270102_f838f23c7625fd4e",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cdx_hy",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://irates.today/credit.html",
      "receiptKey": "phase15_report_cdx_hy_primary_20270102_8399a9a61f23c1a7",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "vix",
      "outcome": "not-checked",
      "observedOn": null,
      "sourceUrl": null,
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cnn_fear_greed",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://feargreedflow.com/api/fear-greed/csv",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "fear_greed",
      "outcome": "new-observation",
      "observedOn": "2027-01-01",
      "sourceUrl": "https://api.alternative.me/fng/?limit=1",
      "receiptKey": "phase15_rec_fear_greed_primary_20270102_5d37d48d2bbda6b6",
      "mode": "recurring",
      "route": "crypto-fng"
    },
    {
      "id": "margin_debt",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "retail_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "algo_buying",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "pension_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "institutional_buying",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/releases/z1/default.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "z1-margin"
    },
    {
      "id": "btc_etf",
      "outcome": "new-observation",
      "observedOn": "2026-12-31",
      "sourceUrl": "https://www.coinboss.com/api/etf/flows?asset=BTC",
      "receiptKey": "phase15_day_btc_20261231_4cc2d1c9947d18fa3b20e58e",
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_forward_pe",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.federalreserve.gov/publications/financial-stability-report.htm",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_forward_pe",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://stock.dollarliquidity.com/en/ndx-forward-pe",
      "receiptKey": null,
      "mode": "recurring",
      "route": "dollarliquidity-ndx-pe"
    },
    {
      "id": "sox_forward_pe",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://corgiam.com/blog/chip-sell-off-lithography-ai-photonics",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "sp500_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/sp-500",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "nasdaq100_growth_margin",
      "outcome": "definition-hold",
      "observedOn": null,
      "sourceUrl": "https://www.filings.report/indices/nasdaq-100",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "cpi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "cpi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/cpi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "cpi"
    },
    {
      "id": "ppi_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "ppi_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bls.gov/schedule/news_release/ppi.htm",
      "receiptKey": null,
      "mode": "recurring",
      "route": "ppi"
    },
    {
      "id": "pce_headline",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "pce_core",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bea.gov/news/schedule",
      "receiptKey": null,
      "mode": "recurring",
      "route": "pce"
    },
    {
      "id": "dram_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2027-01&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "nand_price",
      "outcome": "not-due",
      "observedOn": null,
      "sourceUrl": "https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?date=2027-01&menuNo=400359",
      "receiptKey": null,
      "mode": "recurring",
      "route": "bok-memory-ppi"
    },
    {
      "id": "hbm_price",
      "outcome": "no-report",
      "observedOn": null,
      "sourceUrl": "https://semixclub.com/report/2027-01-01",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    },
    {
      "id": "gpu_price",
      "outcome": "failed",
      "observedOn": null,
      "sourceUrl": "https://gpupoet.com/gpu/learn/price/january-2027/nvidia-h100-pcie",
      "receiptKey": null,
      "mode": "web-review",
      "route": null
    }
  ]
}
]);
