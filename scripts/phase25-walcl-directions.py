"""Private source comparison. Emit only additional agreed weekly directions."""
import csv
import json
import sys
from datetime import date, timedelta
from pathlib import Path
import duckdb

folder = Path(sys.argv[1])
calendar = {}
for stamp in (folder/'h41-dates-239.txt').read_text().splitlines():
    if stamp.strip() == 'current':
        continue
    release = date.fromisoformat(stamp.strip())
    day = release - timedelta(days=(release.weekday()-2) % 7)
    calendar.setdefault(day, set()).add(release)

balances = {}
with (folder/'indicator-history.csv').open(encoding='utf-8-sig') as stream:
    for row in csv.reader(stream):
        if row[0] != 'fed_assets':
            continue
        day = date.fromisoformat(row[1])
        if day in balances or row[4:7] != ['USD 백만','보고','Federal Reserve Board']:
            raise ValueError('H.4.1 source')
        balances[day] = int(row[3])
        if row[2]:
            calendar.setdefault(day, set()).add(date.fromisoformat(row[2]))

vintage = {}
for obs, series, value, release in duckdb.read_parquet(str(folder/'alfred-239.parquet')).fetchall():
    day = obs.date()
    if series != 'fred.WALCL' or release.date() > date(2026,12,29):
        continue
    if day in vintage or day not in balances or day.weekday()!=2 or abs(value*1000-round(value*1000))>1e-5:
        raise ValueError('WALCL duplicate, date or scale')
    vintage[day] = (round(value*1000),release.date())

def sign(delta):
    return (delta > 0) - (delta < 0)

agreed = []
for day, (value, release) in sorted(vintage.items()):
    prior = day - timedelta(days=7)
    if prior not in vintage:
        continue
    prev, earlier = vintage[prior]
    if (value,prev) == (balances[day],balances[prior]):
        continue
    if calendar.get(day)!={release} or calendar.get(prior)!={earlier} or not prior<earlier<release or not day<release<day+timedelta(days=7):
        continue
    direction = sign(value-prev)
    if direction == sign(balances[day]-balances[prior]):
        agreed.append([prior.isoformat(),day.isoformat(),release.isoformat(),direction])
print(json.dumps(agreed))
