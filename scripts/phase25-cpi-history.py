"""Private replay of year-over-year changes in BLS all-items and core NSA CPI."""
import csv
import sys
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path


def records(path):
    with open(path, encoding='utf-8-sig', newline='') as stream:
        yield from csv.DictReader(stream)


def prefix(early, recent):
    common = early.keys() & recent.keys()
    if not common or min(recent) not in common or any(early[m] != recent[m] for m in common):
        raise ValueError('CPI overlap')
    print(len(common), 'matched')
    return {m: v for m, v in early.items() if m < min(recent)} | recent


def releases(path):
    calendar = {}
    for row in records(path):
        day = date.fromisoformat(row['date'])
        if not date(1990, 1, 1) <= day <= date(2026, 12, 29):
            continue
        month = (day.replace(day=1) - timedelta(days=1)).replace(day=1)
        calendar[month] = day if month not in calendar else None
    if calendar[date(2026, 11, 1)] != date(2026, 12, 10):
        raise ValueError('1.5 CPI release date')
    return calendar


def build(folder, calendar, key, series, bls, fred):
    stored = {}
    for r in records(folder / 'indicator-history.csv'):
        if r['ID'] != key:
            continue
        if (r['단위'], r['보고·추정'], r['출처']) != ('물가 지수 수준', '보고', 'U.S. Bureau of Labor Statistics'):
            raise ValueError(key)
        stored[date.fromisoformat(r['관측일·월'] + '-01')] = Decimal(r['값'])
    middle = {}
    for r in records(bls):
        if r['seriesId'] != series:
            raise ValueError(series)
        if r['value'] == '-' or r['period'] == 'M13':
            continue
        middle[date(int(r['year']), int(r['period'][1:]), 1)] = Decimal(r['value'])
    older = {}
    for r in records(fred):
        month = date.fromisoformat(r.get('DATE') or r['date'])
        if month.year >= 1989:
            older[month] = Decimal(r['CPIAUCNS' if key == 'cpi_headline' else 'CPILFENS'])
    values = prefix(prefix(older, middle), stored)
    print(key, len(values), len(stored))
    with (folder / (key + '-243.csv')).open('w', newline='') as out:
        writer = csv.writer(out)
        for month, released in sorted(calendar.items()):
            if not released:
                continue
            prior = month.replace(year=month.year - 1)
            # Keep unavailable values as barriers to carrying over an old signal.
            rate = ''
            if month in values and prior in values:
                rate = ((values[month] / values[prior] - 1) * 100).quantize(Decimal('0.000001'))
            writer.writerow((month, released, rate))


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    calendar = releases(sys.argv[2])
    build(folder, calendar, 'cpi_headline', 'CUUR0000SA0', *sys.argv[3:5])
    build(folder, calendar, 'cpi_core', 'CUUR0000SA0L1E', *sys.argv[5:7])
