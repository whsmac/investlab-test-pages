"""Keep only missing ES/NQ reports. Archive time cannot stand in for first publication."""
import csv
import hashlib
import json
import sys
from datetime import date, timedelta
from pathlib import Path

SOURCE = 'https://publicreporting.cftc.gov/resource/gpe5-46if.json'
URL = ('https://github.com/nigelcc-bit/useless-data/blob/ff191dbb937cf500a7ca33fda2e5fb316cf1f628/'
       'studies/11-2026-retail-vs-funds-ai-selloff/data/raw/cftc_tff_futures_es_nq_2014_now.csv')
CODES = {'13874A': 'ES', '209742': 'NQ'}


LATE = ('https://github.com/closeofbusiness/market-plumbing/blob/2f314da0f76df97af7bb7517f186411afc14ceb1/'
        'data/selloff_positioning/raw_tff.csv')


def extract(path, directory, late):
    if hashlib.sha256(path.read_bytes()).hexdigest() != 'd05f83a82b4452f99ab946def4e37df1db550a70d6d79006c880b4b177d2db1d':
        raise ValueError('unexpected archive')
    prior = json.loads((directory / 'weeks259.json').read_text())['weeks']
    with (directory / 'cftc252.csv').open() as f:
        for r in csv.reader(f):
            if r[3] in CODES:
                prior.setdefault(r[2], {})[r[3]] = dict(oi=int(r[7]), long=int(r[11]), short=int(r[12]))
    june = json.loads((directory / 'kyiv253.json').read_text())['positions_by_contract']
    for code, root in CODES.items():
        j = june[root]
        prior.setdefault('2026-06-23', {})[code] = dict(oi=j['total_open_interest'], long=j['asset_mgr_long'], short=j['asset_mgr_short'])
    weeks = {}
    with path.open() as f:
        for r in csv.DictReader(f):
            code = r['cftc_contract_market_code']
            if code not in CODES:
                continue
            day = r['report_date_as_yyyy_mm_dd'][:10]
            if r['futonly_or_combined'] != 'FutOnly' or code in weeks.setdefault(day, {}):
                raise ValueError((day, code))
            oi = int(r['open_interest_all'])
            for side in ('long', 'short'):
                total = sum(int(r[k + '_positions_' + side + suffix]) + int(r[k + '_positions_spread' + suffix])
                            for k, suffix in [('dealer', '_all'), ('asset_mgr', ''), ('lev_money', ''), ('other_rept', '')])
                if total + int(r['nonrept_positions_' + side + '_all']) != oi or oi <= 0:
                    raise ValueError((day, code, side))
            weeks[day][code] = dict(oi=oi, long=int(r['asset_mgr_positions_long']), short=int(r['asset_mgr_positions_short']))
    days = sorted(weeks)
    expected = [(date(2026, 1, 6) + timedelta(weeks=i)).isoformat() for i in range(46)]
    if len(days) != 672 or days[-46:] != expected or any(set(w) != set(CODES) for w in weeks.values()):
        raise ValueError('missing weekly pairs')
    if set(prior) != set(expected[:25]) or any(weeks[d] != v for d, v in prior.items()):
        raise ValueError('previous reports differ')
    if hashlib.sha256(late.read_bytes()).hexdigest() != 'ccc0e5ec6a113f517c580dbc72c6aeb8230b5f9a50183db0715b985b2e149787':
        raise ValueError('unexpected supplementary edition')
    supplement = {}
    with late.open() as f:
        for r in csv.DictReader(f):
            day, code = r['report_date_as_yyyy_mm_dd'], r['cftc_contract_market_code']
            if code not in CODES or day not in ('2026-11-17', '2026-11-24'):
                continue
            if code in supplement.setdefault(day, {}):
                raise ValueError('duplicate report')
            totals = [sum(int(v) for k, v in r.items() if '_positions_' + side in k) for side in ('long', 'short')]
            oi = int(r['open_interest_all'])
            if totals[0] != totals[1] or not 0 < totals[0] <= oi:
                raise ValueError('unbalanced positions')
            supplement[day][code] = dict(oi=oi, long=int(r['asset_mgr_positions_long']), short=int(r['asset_mgr_positions_short']))
    if supplement['2026-11-17'] != weeks[days[-1]] or set(supplement['2026-11-24']) != set(CODES):
        raise ValueError('supplement comparison')
    return dict(extra=dict(archive=LATE, archived='2026-12-03', weeks={'2026-11-24': supplement['2026-11-24']}),
                source=SOURCE, archive=URL, archived='2026-11-30', kind='보고', firstPublished=None,
                contracts=CODES, weeks={d: weeks[d] for d in days if d not in prior})


if __name__ == '__main__':
    print(json.dumps(extract(*map(Path, sys.argv[1:])), ensure_ascii=False))
