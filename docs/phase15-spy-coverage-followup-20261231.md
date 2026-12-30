# Phase 1.5 — 2026-12-31 KST SPY coverage and data-gap follow-up

Base release 11c91f9cb5d4b15a195bb618eac6905a5dab0457. Prior live 1m: 58/504, disclosed-weight coverage 65.9%. Reuse existing source paths and primary feed. No change to 13 section order, 47 indicators, 59×6 acceptance criteria, navigation, automation, account data, or private restoration.

## SPY
Added 12 high-weight exact holdings from the existing SEC 2026-09-30 SPY filing: C, ANET, STX, APH, IBM, QCOM, ADI, VZ, CRM, GILD, DIS, PEP. Issuer security identity links plus four published USD closing-price facts (2026-11-27, 12-22, 12-28, 12-29) are retained in phase15-heatmap-followup.mjs. Reported public closes, not estimates, and not a bulk price series. SEC disclosed weights not live ETF composition. Existing same-date prices take priority; no splice to incomplete primary series; no carry-forward, no missing=flat. Dates are exact and supplementary quotes apply to 12/29 only, not the future current-date comparison. Classified with existing sector scheme, not an official current GICS membership file. 12 additional prices in local fixture; full deployed denominator must be confirmed on screen.

## Gap audit (no duplicate intake)
- HBM: VLSI public 12/26 memo (https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/) confirms no public monthly contract series; 10/02 $1.50/Gb LTA report already recorded; range and spot are different bases, not daily same-spec contract observations. No synthetic history. 
- GPU: https://ccir.io/hardware 12/27 aggregate is already recorded/linked, 180-day 8 executions, not daily original transaction tape. GPUDojo 12/30 updated asking-price page mixes item conditions, not actual transactions. No new comparable traded price.
- Supplier inventory: actual product physical stock by supplier unavailable in sources reviewed; existing reported corporate book inventories and public supply forecasts separate, not quantity. 
- ETF: SPY partial coverage above; existing SEC composition is dated. Need missing ticker/date pairs and reliable same-date classification; not impossible in principle. No missing values inferred.
- CNN: https://feargreedflow.com/fear-and-greed-index-today 12/30 public observations conflict across retrievals (12/29 49.1 versus 51.3; 12/30 intraday 49 vs 51.4). No final observation added or replacement of existing series. Direct CNN original continuous history still unverified.
- NDX/SOX forward P/E: current NDX Chart in Motion 12/29 18.4x is independent calculation, not tracker 18.9x; earlier Siblis 19.97x (Nov) already separate; no new compatible history. SOX identical-method long history remains unconfirmed and paid product not adopted.
- NDX growth/margin: Chart in Motion 12/29 own CY2027 EPS +24.1%, sales +21.3% already present in reference record; no new source matching tracker 2027 annual full-index margin or forecast methodology. No inferred margin. 
- CDX: existing LCH 12/28 settlement price separate from DTCC/CFTC transaction median 12/29 and market spread. No new matching same-series market close. 
- Investor flows: existing GS/Vanda/ETF reports and scenario estimates stay separated; no new comparable actual daily individual/institution/pension/CTA series verified. No double-counted articles or forecasts as actual.
- All other areas: current screen structure and source paths unchanged; actual public rendering to be checked after release. Account-dependent holdings and private history cannot be accepted from public view alone. VIX existing Yahoo path reused rather than recollected.
- Muse can provide tracker's precise original URLs, dates, units, methodology and allowed raw samples for scarce series, not gap-filled lines. Hansuk only needed for private account/restore and unavailable original-data access, not public gap work. No paid purchase, main merge, actual delivery or server startup.

Focused offline tests: tracker layout + SEC price reference, 23/23 pass. This is not new 354-cell acceptance judgment.
