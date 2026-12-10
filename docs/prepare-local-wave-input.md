# Local index files → existing wave research screen
For an authorized local research source only, use the existing candidate calendar generator and convert the native NDX CSV or SPX CSV/plain macOS RTF:
```
python scripts/generate_index_calendar_candidate.py --start 1990-01-01 --end 2026-12-10 --output /local/calendar.json
node scripts/prepare-local-wave-input.mjs NDX /local/NASDAQ100.csv /local/calendar.json 2026-12-09 /local/ndx-wave.json --confirm-local-research
```
Choose the resulting JSON in the existing long-risk-research.html wave panel. Keep all files local and outside the repository. Explicit null for missing sessions, non-calendar observations excluded, no future closes. The supplied calendar and source rights are not independently verified. Do not run with real restricted data unless authorized. No DB or deployment.
