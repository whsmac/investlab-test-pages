"""Private Wednesday balances. Use public calendars, never substitute weekly means."""
import csv
from datetime import date, timedelta
from pathlib import Path
import sys
import duckdb

folder, calendar, archive = map(Path, sys.argv[1:])
keys = ['fed_assets', 'bank_reserves', 'tga', 'fed_treasuries']
balances = {k: {} for k in keys}
days = {}
def add(day, published):
    if day.weekday() != 2 or not 1 <= (published-day).days <= 8:
        raise ValueError('H.4.1 date mismatch')
    days.setdefault(day, set()).add(published)

for line in calendar.read_text().splitlines():
    if line.strip() == 'current':
        continue
    published = date.fromisoformat(line.strip())
    add(published-timedelta(days=(published.weekday()-2)%7), published)

original = {}
for obs, series, value, release in duckdb.read_parquet(str(archive)).fetchall():
    day = obs.date()
    if series != 'fred.WALCL' or day > date(2026,12,23):
        continue
    if day in original or abs(value*1000-round(value*1000)) > 1e-5:
        raise ValueError('WALCL unit or duplicate')
    original[day] = round(value*1000)
    add(day, release.date())

with (folder/'indicator-history.csv').open(encoding='utf-8-sig') as f:
    for row in csv.reader(f):
        key = row[0]
        if key not in balances:
            continue
        day = date.fromisoformat(row[1])
        if day in balances[key] or row[4:7] != ['USD 백만','보고','Federal Reserve Board']:
            raise ValueError('H.4.1 source or duplicate')
        balances[key][day] = int(row[3])
        if row[2]:
            add(day, date.fromisoformat(row[2]))

# Use the public prefix only. No weekly means, interpolations or overwrites.
bonds = balances['fed_treasuries']
with (folder/'TREAST-240.csv').open() as f:
    raw = [(date.fromisoformat(r['observation_date']), int(r['TREAST'])) for r in csv.DictReader(f)]
public = dict(raw)
shared = public.keys() & bonds.keys()
if (len(raw) != len(public) or not shared or min(shared) != min(bonds)
        or any(d.weekday() != 2 or v <= 0 for d,v in raw)
        or any(public[d] != bonds[d] for d in shared)):
    raise ValueError('TREAST overlap')
boundary = min(bonds)
bonds.update((d,v) for d,v in raw if d < boundary)
print('TREAST overlap',len(shared),'prefix',sum(d < boundary for d in public))

if not original or not original.keys() <= balances['fed_assets'].keys():
    raise ValueError('H.4.1 overlap')
conflicts = {d for d,v in original.items() if balances['fed_assets'][d] != v}
print('WALCL', len(original), 'balance conflicts', len(conflicts),
      'publication conflicts', sum(len(ds)>1 for ds in days.values()))
for key in keys:
    with (folder/(key+'-weekly.csv')).open('w', newline='') as f:
        out = csv.writer(f)
        for d, releases in sorted(days.items()):
            if len(releases)!=1 or (key=='fed_assets' and d in conflicts) or d not in balances[key]:
                continue
            out.writerow([d, next(iter(releases)), balances[key][d]])
