"""Private revised-series replay. Do not treat later observations as first prints."""
import csv
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path


def read(path):
    with open(path, encoding='utf-8-sig', newline='') as stream:
        yield from csv.DictReader(stream)


def calendar(archive, series, stored):
    days = defaultdict(set)
    for r in read(archive / (series + '-dates.csv')):
        if r['alignment_date'] != r['realtime_start']:
            raise ValueError('publication alignment')
        days[r['date'][:7]].add(r['realtime_start'])
    if series == 'M2SL':
        for r in stored:
            published = date.fromisoformat(r['확인된 발표일'])
            month = published.replace(day=1) - timedelta(days=1)
            days[month.isoformat()[:7]].add(published.isoformat())
    else:
        for r in read(archive / 'pce-tracking-backtest.csv'):
            stamp = r['bea_first_print_vintage'].split('_')[-1]
            days[r['target_month']].add(datetime.strptime(stamp, '%B-%d-%Y').date().isoformat())
        for r in read(archive / 'pce-tracking.csv'):
            days[r['target_month']].add(r['bea_release_date'])
        days['2026-11'].add('2026-12-23')
    return days


def build(folder, archive, key, series):
    stored = [r for r in read(folder / 'indicator-history.csv') if r['ID'] == key]
    money = series == 'M2SL'
    expected = ('Federal Reserve Board H.6', 'USD 십억') if money else ('U.S. Bureau of Economic Analysis', '물가 지수 수준')
    public = {}
    for r in read(archive / (series + '.csv')):
        month = (r.get('date') or r['observation_date'])[:7]
        value = Decimal(r.get('value') or r[series])
        if month in public or not value.is_finite() or value <= 0:
            raise ValueError(series)
        public[month] = value
    blocked = set()
    seen = set()
    for r in stored:
        m = r['관측일·월']
        if m in seen or (r['출처'], r['단위']) != expected or r['보고·추정'] != '보고':
            raise ValueError(key)
        seen.add(m)
        value = Decimal(r['값'])
        if public[m] != value:
            blocked.add(m)
        public[m] = value
    if not seen or max(seen) != '2026-11' or max(seen) in blocked:
        raise ValueError('missing latest overlap')
    dates = calendar(archive, 'M2SL' if money else 'PCEPI', stored)
    print(key, 'matched',len(seen-blocked),'conflict',len(blocked),'ambiguous dates',sum(len(v)>1 for v in dates.values()))
    with (folder / (key + '-244.csv')).open('w', newline='') as out:
        writer = csv.writer(out)
        for m, stamps in sorted(dates.items()):
            observation = date.fromisoformat(m+'-01')
            end = (observation.replace(day=28)+timedelta(days=4)).replace(day=1)-timedelta(days=1)
            pub = date.fromisoformat(min(stamps))
            if end >= pub or pub > date(2026,12,29):
                raise ValueError((m, pub))
            value = ''
            if len(stamps)==1 and m not in blocked and m in public:
                if money:
                    value = public[m]
                else:
                    prior = observation.replace(year=observation.year-1).isoformat()[:7]
                    if prior in public and prior not in blocked:
                        value = ((public[m]/public[prior]-1)*100).quantize(Decimal('0.000001'))
            writer.writerow((end, pub, value))


if __name__ == '__main__':
    for key, series in [('m2','M2SL'), ('pce_headline','PCEPI'), ('pce_core','PCEPILFE')]:
        build(Path(sys.argv[1]), Path(sys.argv[2]), key, series)
