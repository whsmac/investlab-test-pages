"""Extract paired changes only. Keep 1.5 observations from the first shared day."""
import csv
import json
import sys
from datetime import date, timedelta
from pathlib import Path


def changes(lower, upper):
    last = previous = None
    result = {}
    for a, b in zip(csv.DictReader(lower), csv.DictReader(upper), strict=True):
        day = date.fromisoformat(a['observation_date'])
        if a['observation_date'] != b['observation_date'] or last and day != last + timedelta(days=1):
            raise ValueError('FRED daily dates')
        pair = float(a['DFEDTARL']), float(b['DFEDTARU'])
        if not 0 <= pair[0] < pair[1] or pair[1] - pair[0] != 0.25:
            raise ValueError(day)
        if previous and pair != previous:
            result[day] = pair
        previous, last = pair, day
    return result, last


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    with open(sys.argv[2]) as lower, open(sys.argv[3]) as upper:
        reported, end = changes(lower, upper)
    retained = {}
    with (folder / 'indicator-history.csv').open(encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            if row['ID'] != 'fed_target_range':
                continue
            day = date.fromisoformat(row['관측일·월'])
            data = json.loads(row['값'])
            if day in retained or (row['단위'], row['보고·추정'], row['출처']) != ('%', '보고', 'Federal Reserve Board'):
                raise ValueError(day)
            retained[day] = data['lower'], data['upper']
    boundary = min(retained)
    common = {d: v for d, v in reported.items() if d >= boundary}
    if len(retained) != 8 or max(retained) != date(2026, 12, 10) or not common or common != {d: v for d, v in retained.items() if d <= end}:
        raise ValueError('B201 overlap')
    prefix = {d: v for d, v in reported.items() if d < boundary}
    with (folder / 'policy-242.csv').open('w', newline='') as f:
        csv.writer(f).writerows((d, *v) for d, v in sorted((prefix | retained).items()))
    print(len(prefix), len(common), min(prefix), end)
