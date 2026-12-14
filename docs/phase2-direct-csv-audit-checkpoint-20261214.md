# D1/D4 original-publisher CSV adapter and actual local schema audit — 2026-12-14 KST

Baseline: existing 587 management rows and 23-1~240 preserved; 16 risk domains and 40 approved indicator definitions unchanged. This is a prerequisite for D4 risk timeline, D5 regime research and D7 empirical validation, not completed acceptance. Collection scope 2000 onward; existing earlier originals retained.

## Actual code and source audit

scripts/phase2_direct_csv.py uses Python standard library and explicit profiles. Fed column-oriented DDP CSV: exact unique identifier, definition (including adjustment and Wednesday level), unit, currency, multiplier, series name. G.17 transposed DDP CSV checked separately. Treasury nominal and real header lists deliberately distinct. Native source values/multipliers preserved, date ordering and uniqueness checked, nonfinite values rejected, explicit missing retained. Monthly observationDate is a month-end label only (original sourcePeriod kept); not a verified publication date. Files hashed SHA256 for version reference. Split files allow identical overlaps, reject conflicts. Pre-2000 observations excluded from research packet only; originals never altered. All packet records retain publishedAt=null, availableAt=null, firstAvailableVerified=false, rightsVerified=false, modelEligible=false. CLI prints only schema and coverage summary (no observation values). Fixed original filenames are current local profiles, not general download routes; current CLI requires the full eight-file set. Rights, authenticity and availability require separate evidence; no public data publication or model ingestion.

Actual local command: python phase2_direct_csv.py /mnt/data --through 2026-12-14. Final local script Git blob SHA 25dfd2205b1dc46bb20e917395f8d798f46db44c matches verified GitHub blob exactly. Final output rerun after fix: eight unique input files, nine indicators, 23,067 rows (23,065 numeric, 2 explicit missing). 5,498 pre-2000 indicator observations omitted from research packet (not necessarily unique dates).

| ID | Input filenames | Exact source code | Native unit | Research first | Last | Rows | Missing |
|---|---|---|---|---|---|---:|---:|
| I01 | FRB_H6.csv | H6/H6_M2/M2.M | USD billions | 2000-01-31 | 2026-10-31 | 322 | 0 |
| I02 | FRB_H41.csv | H41/H41/RESPPMA_N.WW | USD millions | 2002-12-18 | 2026-12-09 | 1252 | 0 |
| I03 | FRB_H41_1.csv + FRB_H41_2.csv | H41/H41/RESH4R_N.WW | USD millions | 2002-12-18 | 2026-12-09 | 1252 | 0 |
| I05 | FRB_H41.csv | H41/H41/RESPPLLDT_N.WW | USD millions | 2002-12-18 | 2026-12-09 | 1252 | 0 |
| I07 | par-yield-curve-rates-1990-2023.csv | 2 yr nominal | percent | 2000-01-03 | 2023-12-29 | 6004 | 1 |
| I08 | par-yield-curve-rates-1990-2023.csv | 10 yr nominal | percent | 2000-01-03 | 2023-12-29 | 6004 | 1 |
| I09 | par-real-yield-curve-rates-2003-2023.csv | 10 yr real | percent | 2003-01-02 | 2023-12-29 | 5254 | 0 |
| I20 | FRB_G17.csv | G17/IP_MARKET_GROUPS/IP.B50001.S | index 2022=100 SA | 2000-01-31 | 2026-10-31 | 322 | 0 |
| I32 | FRB_H8 (1).csv | H8/H8/B1058NCBA | USD millions SA | 2000-01-05 | 2026-12-02 | 1405 | 0 |

Direct source definitions are candidate mappings to approved indicator IDs, not a proof of equivalence across providers/releases. No FRED data used; no raw file or values committed. I06 target rate upper bound is not IOER/IORB; uploaded PRATES is an auxiliary candidate for I35, not I06. I33 total loans not automatically emergency lending. Treasury 2024 onward not yet acquired by this adapter. Other received original files are not claimed as transformed this increment. Rights review and vintage evidence still pending; 0 newly verified historical vintages, no production model or warning inputs.

## Verification

- Code eb96dfda244b95a48755b23e97060fa84a14c7e3; tests 3fff7b5009aeb7fbd0aacf58974854323ff530cd; isolated workflow c8b6d6b9d777652f2a79b9e3a07150dfb34240d5. Initial isolated run 49221355694: 5 passed, one error in overlapping split-file comparison (list vs tuple). Fixed 7e5e3b383342b8c1dd4b7c16439234349c307556. Local real-file audit rerun with exact matching Git blob confirmed the same 23,067/2 counts.
- Final dedicated run 49221441219 completed/success for fix, six unittest methods (metadata, native units/month, transposed industrial production, real/nominal separation, invalid values/dates/duplicates, split overlap/conflict, cutoff and unverified gates). UI run 49221441200 and Pilot 49221441239 not yet confirmed at checkpoint. No deployment.

## Next

Extend original-source adapters (EBP, Cboe VIX/VXN, H.10 SDMX, other received files) with provenance and usage-rights gates, source-specific definitions, valid release vintages, then local descriptive vs verified as-of timeline handoff. Retrieve Treasury 2024+ via allowed official routes if possible. Do not ask user to re-download existing files; only request genuinely needed unavailable materials with source URL. D4 real market comparison and risk research remain open. No DB changes, no automatic transport, no main merge, no TEST deploy; OP after D10. User intervention not required for current schema implementation.

## Final regression confirmation

UI 49221441200 and Pilot 49221441239 completed/success for final adapter fix 7e5e3b383342b8c1dd4b7c16439234349c307556, alongside dedicated source schema run 49221441219. All three isolated workflows passed; no production data, deployment or rights/vintage certification implied.
