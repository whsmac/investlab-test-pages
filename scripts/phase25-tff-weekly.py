"""Extract weekly changes from two archived CFTC Futures Only editions."""
import csv
import json
import sys
from datetime import date
from pathlib import Path

markets = {'13874A': 'ES', '209742': 'NQ'}
directory = Path(sys.argv[1])


def read(file):
    result = {}
    with (directory / file).open(encoding='utf-8-sig') as stream:
        for row in csv.DictReader(stream):
            code = row['CFTC_Contract_Market_Code']
            if code not in markets:
                continue
            day = row['Report_Date_as_MM_DD_YYYY']
            key = (day, markets[code])
            if (key in result or date.fromisoformat(day).weekday() != 1
                    or row['FutOnly_or_Combined'] != 'FutOnly' or row['CFTC_Market_Code'].strip() != 'CME'):
                raise ValueError(key)
            values = []
            for side in ('Long', 'Short'):
                total = 0
                for name in ('Dealer', 'Asset_Mgr', 'Lev_Money', 'Other_Rept'):
                    for field in (side, 'Spread'):
                        count = int(row[f'{name}_Positions_{field}_All'])
                        if count < 0:
                            raise ValueError(key)
                        values.append(count)
                        total += count
                other = int(row[f'NonRept_Positions_{side}_All'])
                if other < 0 or total + other != int(row['Open_Interest_All']) or total != int(row[f'Tot_Rept_Positions_{side}_All']):
                    raise ValueError(key)
                values.append(other)
            net = int(row['Asset_Mgr_Positions_Long_All']) - int(row['Asset_Mgr_Positions_Short_All'])
            result[key] = (net, values)
    return result


recent = read('cftc252.csv')
prior = read('arc252.csv')
days = sorted(set(d for d, _ in recent))
if len(recent) != 16 or len(prior) != 14 or days[0] != '2026-01-06' or days[-1] != '2026-02-24':
    raise ValueError('CFTC coverage')
for key, value in prior.items():
    if recent.get(key) != value or key[0] == days[-1]:
        raise ValueError(key)
weekly = []
for start, end in zip(days, days[1:]):
    if (date.fromisoformat(end) - date.fromisoformat(start)).days != 7:
        raise ValueError(end)
    entry = {'from': start, 'to': end}
    for market in markets.values():
        change = recent[end, market][0] - recent[start, market][0]
        entry[market] = (change > 0) - (change < 0)
    weekly.append(entry)
print(json.dumps(weekly))
