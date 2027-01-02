"""Retain new TFF metadata only. PRE update time is not initial publication."""
import csv
import json
import subprocess
import sys
from pathlib import Path

ES = '13874A'
NQ = '209742'


def blob(path, expected):
    if subprocess.check_output(['git', 'hash-object', path], text=True).strip() != expected:
        raise ValueError('archive version changed')
    return json.loads(path.read_text())


def extract(root, path, comparison):
    archive = blob(path, 'a78b7dc56ce1027629892a6e6852f479ce2571c0')
    sample = blob(comparison, 'fe7713faeee5512bd23a9b00fc6f01d4e2d2f1a8')
    history = json.loads((root / 'history260.json').read_text())
    weeks = {**history['weeks'], **history['extra']['weeks'], **json.loads((root / 'weeks259.json').read_text())['weeks']}
    with (root / 'cftc252.csv').open() as f:
        for r in csv.reader(f):
            if r[3] == ES:
                weeks[r[2]] = {ES: dict(oi=int(r[7]), long=int(r[11]), short=int(r[12]))}
    june = json.loads((root / 'kyiv253.json').read_text())['positions_by_contract']['ES']
    weeks['2026-06-23'] = {ES: dict(oi=june['total_open_interest'], long=june['asset_mgr_long'], short=june['asset_mgr_short'])}
    dec = json.loads(subprocess.check_output(['git', 'show', '209d78f08ecb50bbc3ad0e7ee6ec7b5b788269e3:docs/phase2/cftc-tff-source-sample-20261215.json']))
    for r in dec['records']:
        if r['marketCode'] in (ES, NQ):
            buy, sell, _ = r['positions']['asset-manager']
            weeks.setdefault(r['observationDate'], {})[r['marketCode']] = dict(oi=r['openInterest'], long=buy, short=sell)
    for r in sample:
        code, day = r['cftc_contract_market_code'], r['report_date_as_yyyy_mm_dd'][:10]
        if code not in (ES, NQ):
            continue
        value = dict(oi=int(r['open_interest_all']), long=int(r['asset_mgr_positions_long']), short=int(r['asset_mgr_positions_short']))
        if day == '2026-11-24' and weeks[day][code] != value:
            raise ValueError('November mismatch')
        if day == '2026-12-01':
            weeks.setdefault(day, {})[code] = value
    rows = []
    for r in archive['observations']:
        day = r['date']
        if day > '2026-12-08':
            break
        prior = weeks[day][ES]
        if (r['contract_code'] != ES or r['trader_category'] != 'asset_manager' or r['report_type'] != 'TFF_FUTURES_ONLY'
                or prior != dict(oi=r['open_interest'], long=r['long_position'], short=r['short_position'])
                or prior['long'] - prior['short'] != r['net_position']):
            raise ValueError(day)
        rows.append(dict(date=day, updated=r.get('released_at'), net=r['net_position']))
    if len(rows) != 179 or rows[-1]['date'] != '2026-12-08':
        raise ValueError('unexpected TFF range')
    return dict(source=history['source'], retrieved=archive['source']['retrieved_at'],
                archive='https://api.github.com/repos/laubonghaudoi/bubble/git/blobs/a78b7dc56ce1027629892a6e6852f479ce2571c0',
                kind='보고 재게시 · 시스템 갱신일 기반 모의 추정', firstPublished=None, rows=rows,
                sample=dict(date='2026-12-01', archived='2026-12-10', values=weeks['2026-12-01'],
                            source='https://api.github.com/repos/y0ngha/siglens/git/blobs/fe7713faeee5512bd23a9b00fc6f01d4e2d2f1a8',
                            kind='테스트용 재게시 · NQ 원문 확인 전'))


if __name__ == '__main__':
    print(json.dumps(extract(*map(Path, sys.argv[1:])), ensure_ascii=False))
