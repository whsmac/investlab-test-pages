"""Compare reported operations, not outstanding balances, to the retained 1.5 series."""
import csv
import sys
from datetime import date
from pathlib import Path

import duckdb

folder, cutoff = Path(sys.argv[1]), date.fromisoformat(sys.argv[2])
operations = {}
for obs, series, value, release in duckdb.read_parquet(str(folder / 'alfred-239.parquet')).fetchall():
    if series != 'fred.RRPONTSYD' or not release or max(obs.date(), release.date()) > cutoff:
        continue
    if obs.date() in operations or release < obs or value < 0 or abs(value * 1000 - round(value * 1000)) > 1e-6:
        raise ValueError(obs)
    operations[obs.date()] = (round(value * 1000), release.date())
stored = {}
with (folder / 'indicator-history.csv').open(encoding='utf-8-sig') as f:
    for row in csv.DictReader(f):
        if row['ID'] != 'on_rrp':
            continue
        day = date.fromisoformat(row['관측일·월'])
        if day > cutoff:
            continue
        if day in stored or (row['단위'], row['보고·추정'], row['출처']) != ('USD 백만', '보고', 'Federal Reserve Bank of New York'):
            raise ValueError(day)
        stored[day] = int(row['값'])
if not stored or not stored.keys() <= operations.keys() or any(operations[d][0] != v for d, v in stored.items()):
    raise ValueError('ON RRP 공통 관측일 또는 단위·값 확인')
writer = csv.writer(sys.stdout)
writer.writerow(['기준일', '관측일', '발표일', 'USD 백만', '출처', '1.5 대조', '구분'])
for day, (value, release) in sorted(operations.items()):
    writer.writerow([cutoff, day, release, value, 'NY Fed / ALFRED RRPONTSYD · stock-dashboard',
                     '일치' if day in stored else '대조 대상 없음', '보고 · 국채 담보 낙찰액 대안 · 잔액 입력 제외'])
