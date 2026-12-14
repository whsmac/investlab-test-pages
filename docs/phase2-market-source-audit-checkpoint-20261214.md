# D1/D4 Cboe, EBP and H.10 local original-source adapters — 2026-12-14 KST

Existing 587 requirements and 23-1~240 preserved, 16 domains/40 indicator definitions unchanged, OP-01~57 after D10. Original-publisher data only, no FRED input. This increment implements local schema validation, not rights clearance, point-in-time backtest or operational collection.

## Code and actual local audit

scripts/phase2_market_source.py reuses the prior direct CSV adapter's date and numeric validators. Actual local command: python /tmp/investlab-direct/phase2_market_source.py /mnt/data --through 2026-12-14. Local Git blob ca29cd5b32d4c1d144ee79fbad5b5c421f6ebcfb matches GitHub blob. The following are coverage metadata from actual execution, not invented data. Four original files, seven source series, five indicator IDs. Source filename association is explicit; identical VIX/VXN CSV headers alone cannot prove index identity. Native close/EBP/FX values retained only in in-memory local packets; CLI emits metadata only.

| ID | File | Series | First (research) | Last | Rows | Missing | Quality flagged |
|---|---|---|---|---|---:|---:|---:|
| I10 | VIX_History.csv | VIX close | 2000-01-03 | 2026-12-11 | 6812 | 0 | 4 |
| I11 | VXN_History.csv | VXN close | 2009-09-14 | 2026-12-11 | 4341 | 0 | 0 |
| I15 | ebp_csv.csv | ebp | 2000-01-31 | 2026-11-30 | 323 | 0 | 0 |
| I28 | FRB_H10.zip | JRXWTFB_N.B | 2006-01-02 | 2026-12-04 | 5460 | 215 | 0 |
| I29 | FRB_H10.zip | RXI$US_N.B.EU (USD/EUR) | 2000-01-03 | 2026-12-04 | 7025 | 275 | 0 |
| I29 | FRB_H10.zip | RXI_N.B.JA (JPY/USD) | 2000-01-03 | 2026-12-04 | 7025 | 275 | 0 |
| I29 | FRB_H10.zip | RXI_N.B.KO (KRW/USD) | 2000-01-03 | 2026-12-04 | 7025 | 275 | 0 |

Total 38,011 observations, 1,040 explicitly missing, 36,971 numeric, 4 of the numeric rows flagged for OHLC inconsistency. VIX original contains 47 inconsistent OHLC records overall, 4 within research period (2002-09-11, 2004-10-26, 2004-11-08, 2006-02-08). Close retained as source-reported but flagged; no automatic correction or model use. Original files unmodified. EBP negative values allowed, GZ spread and source probability are separate, not I15. Month-end observationDate only period label; original month label retained. H.10 ZIP reads exact bounded XML member without extraction, rejects DTD/entity declarations, validates FRB H10 metadata and exact four selected series, preserves ND sentinel -9999 as null, rejects unrecognized statuses; package Prepared 2026-12-08T15:31:26 is metadata only and not historical publication/availability. I28 not DXY I27. I29 has distinct quote units/source IDs; do not blend three series into one or treat as fully validated aggregate. Prior single-source-per-ID timeline binding requires separate explicit variant handling. All packet records have publishedAt/availableAt null, firstAvailableVerified=false, rightsVerified=false, modelEligible=false. No automatic transport, no DB import, no real risk warning or probability. Actual provenance, source permissions, flagged row review and historical vintages still pending.

Cumulative with prior nine-ID direct CSV audit: 12 distinct source files, 14 distinct core IDs with at least one candidate series, 16 source series, 61,078 observation rows, 1,042 missing, 60,036 numeric (four quality flagged). Counts are across indicator-series observations, not unique dates, verified data or model-ready coverage.

## GitHub evidence

- Adapter 374d8f387738ef21135d212e9bb539b520266d61; test 9b638a66c5e0091e77182da2da70ef9b908b8add; CI be0c22313e218e7bc5489faf67e40e003173c5fc.
- Run 49223745973 completed/success, job 151431101767: prior six direct CSV tests and six new market-source tests, 12/12 passed. Exact metadata, native units, date/cutoff, duplicate and conflict rejection, OHLC flag, EBP definition, currency separation, ND conversion and prohibited XML declarations tested with synthetic fixtures only.
- UI 49223745897 and Pilot 49223745875 pending at checkpoint. No actual uploaded values in repository.

## Remaining

BLS, FINRA, World Bank, CFTC, NY Fed, other originals; verified source definitions, rights and historical release vintages; Treasury 2024+; local descriptive vs verified timeline integration, empirical D4/D5/D7 studies. User does not need to download already supplied data again. New research scope 2000 onward, older originals retained. No main merge or TEST deployment, DB/scheduler/email changes or paid service. No user intervention required at this checkpoint.

## Final regression confirmation

UI 49223745897 and Pilot 49223745875 completed/success for be0c22313e218e7bc5489faf67e40e003173c5fc, alongside source schema 49223745973. All three isolated workflows passed. These checks do not certify actual publication availability, rights or model use.
