/* Generated from reviewed public filing facts and example. No personal data. */
globalThis.INVESTLAB_RESEARCH_DATA = {
  "facts": {
    "format": "INVESTLAB_CURATED_CASH_FACTS_V1",
    "reviewed_on": "2026-12-08",
    "provenance": "Manually transcribed from public 2026 Q3 10-Q consolidated cash flow statements and filing indexes; comparative 2025 figures as presented in 2026 filings, not original 2025 vintage; not API response.",
    "records": [
      {
        "issuer": "GOOGL",
        "cik": "1652044",
        "accession": "0001652044-26-000084",
        "filed": "2026-10-29",
        "form": "10-Q",
        "source_url": "https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm",
        "index_url": "https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/0001652044-26-000084-index.htm",
        "unit": "USD_millions",
        "scope": "cash_ppe",
        "statement": "consolidated_cash_flows",
        "periods": [
          {
            "start": "2025-01-01",
            "end": "2025-09-30",
            "cash_investment": 63596,
            "operating_cashflow": 112311
          },
          {
            "start": "2026-01-01",
            "end": "2026-09-30",
            "cash_investment": 131953,
            "operating_cashflow": 127149
          }
        ]
      },
      {
        "issuer": "AMZN",
        "cik": "1018724",
        "accession": "0001018724-26-000040",
        "filed": "2026-10-30",
        "form": "10-Q",
        "source_url": "https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/amzn-20260930.htm",
        "index_url": "https://www.sec.gov/Archives/edgar/data/1018724/000101872426000040/0001018724-26-000040-index.htm",
        "unit": "USD_millions",
        "scope": "cash_ppe",
        "statement": "consolidated_cash_flows",
        "periods": [
          {
            "start": "2025-01-01",
            "end": "2025-09-30",
            "cash_investment": 92297,
            "operating_cashflow": 85055
          },
          {
            "start": "2026-01-01",
            "end": "2026-09-30",
            "cash_investment": 175670,
            "operating_cashflow": 113841
          }
        ]
      },
      {
        "issuer": "META",
        "cik": "1326801",
        "accession": "0001628280-26-066773",
        "filed": "2026-10-22",
        "form": "10-Q",
        "source_url": "https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/meta-20260930.htm",
        "index_url": "https://www.sec.gov/Archives/edgar/data/1326801/000162828026066773/0001628280-26-066773-index.htm",
        "unit": "USD_millions",
        "scope": "cash_ppe",
        "statement": "consolidated_cash_flows",
        "periods": [
          {
            "start": "2025-01-01",
            "end": "2025-09-30",
            "cash_investment": 48308,
            "operating_cashflow": 79586
          },
          {
            "start": "2026-01-01",
            "end": "2026-09-30",
            "cash_investment": 83055,
            "operating_cashflow": 96873
          }
        ]
      },
      {
        "issuer": "CRWV",
        "cik": "1769628",
        "accession": "0001769628-26-000465",
        "filed": "2026-11-12",
        "form": "10-Q",
        "source_url": "https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/crwv-20260930.htm",
        "index_url": "https://www.sec.gov/Archives/edgar/data/1769628/000176962826000465/0001769628-26-000465-index.htm",
        "unit": "USD_millions",
        "scope": "cash_ppe_including_internal_software",
        "statement": "consolidated_cash_flows",
        "periods": [
          {
            "start": "2025-01-01",
            "end": "2025-09-30",
            "cash_investment": 6249,
            "operating_cashflow": 1499
          },
          {
            "start": "2026-01-01",
            "end": "2026-09-30",
            "cash_investment": 23558,
            "operating_cashflow": 5638
          }
        ]
      }
    ]
  },
  "sample": {
    "format": "INVESTLAB_RESEARCH_EXCHANGE_V1",
    "claims": [
      {
        "id": "example-1",
        "issuer": "GOOGL",
        "kind": "reported_actual",
        "claim": "2026 first nine months cash purchases of property and equipment were USD 131,953 million.",
        "source_urls": [
          "https://www.sec.gov/Archives/edgar/data/1652044/000165204426000084/goog-20260930.htm"
        ],
        "numeric": {
          "metric": "cash_investment",
          "period_end": "2026-09-30",
          "unit": "USD_millions",
          "value": 131953,
          "scope": "cash_ppe"
        }
      },
      {
        "id": "example-2",
        "issuer": "CRWV",
        "kind": "external_estimate",
        "claim": "Illustrative unverified claim: investment plans may decline next year.",
        "source_urls": []
      }
    ]
  }
};
