"""Read phase25-replay.mjs --both JSON on stdin, local history CSV and --roles JSON.
Compare dates only. Never attach private rows or promote them to model inputs.
"""
import csv
import json
import sys
from collections import Counter, defaultdict
from datetime import date
from urllib.parse import urlparse


def day(value):
    if date.fromisoformat(value).isoformat() != value:
        raise ValueError('Invalid date')
    return value


def read_dates(stream):
    reader = csv.reader(stream, strict=True)
    if next(reader)[:8] != ['ID', '관측일·월', '확인된 발표일', '값', '단위', '보고·추정', '출처', '출처 경로']:
        raise ValueError('Unexpected archive columns')
    dates = defaultdict(dict)
    for key, period, published, _, _, kind, source, url, _, _, scope in reader:
        stamp = day(period + '-01' if len(period) == 7 else period)
        if len(period) == 7 and published and published[:7] <= period:
            raise ValueError('Monthly release must follow the observation month')
        if (not source.strip() or urlparse(url).scheme != 'https' or not urlparse(url).hostname
                or scope != '보관 조회 전용' or kind not in ('보고', '보고 · 잠정', '추정')
                or period in dates[key] or (published and day(published) < stamp)):
            raise ValueError('Invalid archive timing or provenance')
        dates[key][period] = published, kind
    return dates


def timing(records, cutoff):
    if not records:
        return '보관 CSV 범위 밖'
    # Use only the latest nonfuture observation. Do not silently move back
    # to an older vintage or infer a release date from a period label.
    period = max((p for p in records if (p < cutoff[:7] if len(p) == 7 else p <= cutoff)), default=None)
    if not period:
        return '기준일 이내 관측 없음'
    published, kind = records[period]
    if not published:
        return '판본일 미확인'
    if published > cutoff:
        return '사후 판본'
    if published == cutoff:
        return '당일 판본 · 종가 전 공개 미확인'
    return '이전 판본 · ' + kind


def public_timing(ref, cutoff):
    if not ref:
        return '별도 참고 자료 없음'
    release = ref.get('release')
    if not release:
        return '발표·보도일 미확인'
    published = day(release['published'])
    if published > cutoff:
        return '사후 발표·보도'
    if published == cutoff:
        return '당일 발표·보도 · 종가 전 공개 미확인'
    return '이전 발표·보도'


def review(periods, archive, roles):
    report = {}
    for symbol in ('NDX', 'SPX'):
        rows = roles['results'][symbol]['rows']
        refs = {r['id']: r['reference'] for r in rows}
        counts = defaultdict(Counter)
        releases = defaultdict(Counter)
        seen = set()
        ids = None
        for name in ('prior', 'recent'):
            result = periods[name][symbol]
            registered = {d['id'] for d in result['indicators']}
            if len(rows) != 47 or registered != refs.keys() or len(registered) != 47 or len(result['indicators']) != 47 or (ids and registered != ids):
                raise ValueError('Inconsistent tracker registry')
            ids = registered
            for window in result['windows']:
                cutoff = day(window['asOf'])
                prediction, = window['predictions']
                direct = set(prediction['inputs'])
                if prediction['id'] != 'consensus' or cutoff in seen or not direct <= ids or len(direct) != len(prediction['inputs']):
                    raise ValueError('Invalid v3 window')
                if cutoff > day(roles['results'][symbol]['asOf']):
                    raise ValueError('Replay newer than reference snapshot')
                evidence = prediction['evidence']
                if (len(evidence) != len(direct) or {v['id'] for v in evidence} != direct
                        or any(not v['source'] or v['estimated'] is not False
                               or not day(v['previousDate']) < day(v['date']) <= cutoff for v in evidence)):
                    raise ValueError('Inconsistent public input evidence')
                seen.add(cutoff)
                for key in ids:
                    status = 'v3 직접 입력' if key in direct else timing(archive.get(key), cutoff)
                    counts[key][status] += 1
                    releases[key][public_timing(refs[key], cutoff)] += 1
        indicators = []
        for row in rows:
            key = row['id']
            ref = refs[key] or {}
            indicators.append({'id': key, 'label': row['label'], 'inputOrArchive': counts[key],
                               'snapshotInputSource': row['source'] if row['pair'] else None,
                               'snapshotInputKind': row['kind'] if row['pair'] else None,
                               'publicReferenceTiming': releases[key], 'referenceDate': ref.get('date'),
                               'referenceKind': ref.get('kind'), 'source': ref.get('source'),
                               'release': ref.get('release'), 'referenceUrl': ref.get('url')})
        report[symbol] = {'scored': len(seen), 'cutoffs': sorted(seen),
                          'referenceAsOf': roles['results'][symbol]['asOf'], 'indicators': indicators}
    return report


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8-sig', newline='') as stream:
        archive = read_dates(stream)
    with open(sys.argv[2], encoding='utf-8') as stream:
        roles = json.load(stream)
    print(json.dumps({'scope': '1.5 보관본 최신 관측의 판본일 대조 · 사전 가용성·모델 적격성 미확정',
                      'results': review(json.load(sys.stdin)['periods'], archive, roles)}, ensure_ascii=False, indent=2))
