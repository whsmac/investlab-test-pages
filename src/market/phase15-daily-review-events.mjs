// Append-only KST execution evidence; no market observations or owner identity.
// 12/27 initial partial run + later full-scope status reconciliation.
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
  }
]);
