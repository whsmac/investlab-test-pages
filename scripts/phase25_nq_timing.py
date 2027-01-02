"""Offline only: use common PRE update times as estimates, never consolidated positions."""
import csv
import json
import sys
from pathlib import Path

TIMING = 'https://api.github.com/repos/laubonghaudoi/bubble/git/blobs/c9a0782c11cade5a0e229b0c35e28c2e46084b35'


def extract(root, metadata):
    def read(name):
        return json.loads((root / name).read_text())
    es = read('updates261.json')
    history = read('history260.json')
    weeks = {**history['weeks'], **history['extra']['weeks'], **read('weeks259.json')['weeks']}
    with (root / 'cftc252.csv').open() as f:
        for r in csv.reader(f):
            if r[3] == '209742':
                weeks[r[2]] = {'209742': dict(oi=int(r[7]), long=int(r[11]), short=int(r[12]))}
    june = read('kyiv253.json')['positions_by_contract']['NQ']
    if june['cftc_code'] != '209742':
        raise ValueError('NQ code')
    weeks['2026-06-23'] = {'209742': dict(oi=june['total_open_interest'], long=june['asset_mgr_long'], short=june['asset_mgr_short'])}
    timing = json.loads(metadata.read_text())
    stamps = {}
    for r in timing['observations']:
        day = r['date']
        if r['contract_code'] != '20974+' or r['report_type'] != 'TFF_FUTURES_ONLY' or day in stamps:
            raise ValueError('PRE reference')
        stamps[day] = r.get('released_at')
    rows = []
    for item in es['rows']:
        day = item['date']
        if day > '2026-11-24':
            continue
        v = weeks[day]['209742']
        if not 0 <= min(v['long'], v['short']) <= max(v['long'], v['short']) <= v['oi']:
            raise ValueError(day)
        common = item['updated'] if item['updated'] == stamps.get(day) else None
        rows.append(dict(date=day, updated=common, net=v['long']-v['short']))
    if len(rows) != 177 or rows[-1]['date'] != '2026-11-24':
        raise ValueError('NQ archive cutoff')
    return dict(contract='209742', source=history['source'], archive=history['archive'],
                extra=history['extra']['archive'], timing=[es['archive'], TIMING],
                retrieved=timing['source']['retrieved_at'], firstPublished=None,
                kind='자산운용사 순계약 보고 · 두 계열 공통 갱신 시각으로 사용 가능일 추정', rows=rows)


if __name__ == '__main__':
    print(json.dumps(extract(*map(Path, sys.argv[1:])), ensure_ascii=False))
