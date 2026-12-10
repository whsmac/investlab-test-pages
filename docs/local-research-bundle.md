# One local research bundle
Use only with authorized data, outside the repository. First prepare the M2 edition JSON with the private repository's alfred_m2_environment.py. Then run:
```
node scripts/prepare-local-research-bundle.mjs NDX /local/NASDAQ100.csv /local/DGS10.csv /local/VIXCLS.csv /local/calendar.json /local/m2-editions.json 2026-07-27 pre_break /local/ndx-research.json --confirm-local-research
```
Choose this one JSON in the existing short or long composite research panel (not alongside the three separate files), or in the market inflection screen. Explicit local-use confirmation is required. The pre-break date is an example only; use a completed session in the chosen regime. Post-break samples may be insufficient. The same bundle must not be published, uploaded to a database, or committed. A prior-only event table shows up to 60 candidate sessions before the event, with missing values retained as unknown. A/B/C/D paths are historical median paths, not forecasts. No actual source rights, timestamps, calendar, or predictive skill are certified.
