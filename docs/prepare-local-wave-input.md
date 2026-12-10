# Local index files → existing wave research screen
For an authorized local research source only, use the existing candidate calendar generator and convert the native NDX CSV or SPX CSV/plain macOS RTF:
```
python scripts/generate_index_calendar_candidate.py --start 1990-01-01 --end 2026-12-10 --output /local/calendar.json
node scripts/prepare-local-wave-input.mjs NDX /local/NASDAQ100.csv /local/calendar.json 2026-12-09 /local/ndx-wave.json --confirm-local-research
```
Choose the resulting JSON in the existing long-risk-research.html wave panel. Keep all files local and outside the repository. Explicit null for missing sessions, non-calendar observations excluded, no future closes. The supplied calendar and source rights are not independently verified. Do not run with real restricted data unless authorized. No DB or deployment.

The same wave JSON is accepted in market-inflection-research.html after local-use confirmation. Known missing closes split event sequences; no local anchor export yet. Prepare daily macro input for the existing environment matcher (authorized sources only):
```
node scripts/prepare-local-daily-environment.mjs /local/DGS10.csv /local/VIXCLS.csv /local/calendar.json 2026-12-09 /local/daily-environment.json --confirm-local-research
```
Exact candidate trading dates only, paired valid observations, file SHA256 per source. The matcher applies the prior exact session; actual release time and permissions remain unverified. Not a complete M2/price matching pipeline yet.
