"""Join only missing public rate observations to the retained 1.5 reports, offline."""
import csv
import sys
from datetime import date
from math import isfinite
from pathlib import Path

folder, dgs2, sofr = map(Path, sys.argv[1:])
for key, path, provider, cutoff in [
    ('us2y', dgs2, 'U.S. Department of the Treasury', '2026-12-29'),
    ('sofr', sofr, 'Federal Reserve Bank of New York', '2026-12-29'),
]:
    with (folder / 'indicator-history.csv').open(encoding='utf-8-sig') as source:
        stored = [r for r in csv.reader(source) if r[0] == key and r[1] <= cutoff]
    if not stored or any(r[4:7] != ['%', '보고', provider] for r in stored):
        raise ValueError(key + ' 출처·단위 확인 필요')
    retained = {r[1]: r[3] for r in stored}
    with path.open(encoding='utf-8-sig') as source:
        public = [(r['date'], r['value']) for r in csv.DictReader(source)
                  if r['value'] and r['date'] <= cutoff]
    quotes = dict(public)
    if (not quotes or max(quotes) != cutoff
            or any(date.fromisoformat(d).isoformat() != d or not isfinite(float(v))
                   for d, v in public)):
        raise ValueError(key + ' 기준일 및 일별 수치 확인 필요')
    start, end = min(retained), max(retained)
    if (len(retained) != len(stored) or len(quotes) != len(public)
            or any(d not in quotes or float(quotes[d]) != float(v) for d, v in retained.items())
            or any(start <= d <= end and d not in retained for d in quotes)):
        raise ValueError(key + ' 보관 관측일·보고값 불일치')
    with (folder / (key+'-joined-237.csv')).open('w', newline='') as out:
        csv.writer(out).writerows((d, retained.get(d, v)) for d, v in sorted(public))
    print(key, len(retained), len(public)-len(retained), max(quotes))
