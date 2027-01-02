"""Validate public history before extending the private 1.5 replay."""
import csv
from datetime import date
from math import isfinite
from pathlib import Path
import sys

folder, crude, fx = map(Path, sys.argv[1:])
for key, path, field in [('wti', crude, 'Close'), ('usdkrw', fx, 'Value')]:
    with (folder / (key + '-before.csv')).open() as f:
        retained = dict(csv.reader(f))
    last = max(retained)
    with path.open(encoding='utf-8-sig') as f:
        pairs = [(r['Date'], r[field]) for r in csv.DictReader(f)
                 if '1990-01-01' <= r['Date'] <= last]
    public = dict(pairs)
    if (len(public) != len(pairs) or list(public) != sorted(public)
            or any(date.fromisoformat(d).isoformat() != d or not isfinite(float(v)) for d, v in pairs)
            or any(d not in public or abs(float(public[d])-float(v)) > .00001
                   for d, v in retained.items())):
        raise ValueError(key + ' overlap or date mismatch')
    boundary = min(retained)
    prefix = [(d, v) for d, v in pairs if d <= boundary]
    if len(prefix) < 2:
        raise ValueError(key + ' missing earlier history')
    with (folder / (key+'-early.csv')).open('w', newline='') as out:
        csv.writer(out).writerows(prefix)
    print(key, prefix[0][0], boundary, len(prefix)-1, len(retained))
