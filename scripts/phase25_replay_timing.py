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


def first_windows(records, cutoffs, snapshot, indicator=None):
    # One observation per citation. Count distinct editions separately so
    # a single article quoting multiple periods is not several releases.
    editions = defaultdict(list)
    for record in records:
        published = day(record['published'])
        url = urlparse(record['url'])
        observed = None if record['date'] is None else day(record['date'])
        if observed is None and (indicator not in ('pension_buying', 'sp500_growth_margin', 'nasdaq100_growth_margin')
                                 or '산정일 미확인' not in (record.get('publicationKind') or '')):
            raise ValueError('Unmarked missing observation date')
        decision = indicator == 'fed_target_range' and record.get('publicationKind') == '결정일 · 관측일은 효력일'
        if (published > snapshot or (observed and (observed > snapshot or (observed > published and not decision)))
                or url.scheme != 'https'
                or not url.hostname or not record['source'].strip() or not record['kind'].strip()):
            raise ValueError('Invalid dated public report')
        key = (published, record['source'], record['url'], record['kind'], record.get('publicationKind'), record.get('observationUrl'))
        dates = editions[key]
        if observed and observed not in dates:
            dates.append(observed)
    return [{'published': published, 'source': source, 'url': url, 'kind': kind,
             'publicationKind': label, 'observationUrl': observation_url, 'observations': sorted(dates),
             'firstLaterCutoff': next((d for d in cutoffs if d > published and d >= max(dates, default=published)), None)}
            for (published, source, url, kind, label, observation_url), dates in sorted(editions.items(), key=lambda item: item[0][:3])]


def reference_limits(ref):
    # A late or disputed snapshot does not invalidate earlier dated articles.
    if not ref:
        return []
    limits = []
    if ref.get('afterCutoff'):
        limits.append('기준일 이후 참고')
    if ref.get('conflict'):
        limits.append('출처 간 불일치')
    if ref.get('comparisonHold'):
        limits.append(ref['comparisonHold'])
    return limits


def rate_history(receipts, snapshot):
    if receipts is None:
        return {}
    if receipts['asOf'] != snapshot:
        raise ValueError('Receipt snapshot mismatch')
    records = receipts['records']
    for key, rows in records.items():
        if key not in ('on_rrp', 'srf', 'sofr'):
            raise ValueError('Unexpected rate receipt')
        seen = set()
        for row in rows:
            observed = day(row['date'])
            if (observed > snapshot or observed in seen or 'published' in row
                    or not isinstance(row['afterSnapshotClose'], bool) or row['kind'] != '보고'
                    or not row['url'].startswith('https://markets.newyorkfed.org/api/')
                    or not observed <= day(row['collectedAt'][:10])
                    or (not row['afterSnapshotClose'] and row['collectedAt'][:10] > snapshot)):
                raise ValueError('Invalid rate receipt')
            seen.add(observed)
    return records


def review(periods, archive, roles, reports=None, receipts=None):
    report = {}
    for symbol in ('NDX', 'SPX'):
        rows = roles['results'][symbol]['rows']
        refs = {r['id']: r['reference'] for r in rows}
        counts = defaultdict(Counter)
        exclusions = defaultdict(Counter)
        releases = defaultdict(Counter)
        seen = set()
        snapshot = day(roles['results'][symbol]['asOf'])
        rates = rate_history(receipts, snapshot)
        bindings = {r['id']: r['source'] for r in rows if r['pair']}
        last_end = None
        ids = None
        for name in ('prior', 'recent'):
            result = periods[name][symbol]
            registered = {d['id'] for d in result['indicators']}
            if len(rows) != 47 or registered != refs.keys() or len(registered) != 47 or len(result['indicators']) != 47 or (ids and registered != ids):
                raise ValueError('Inconsistent tracker registry')
            ids = registered
            if not set(reports or {}) <= ids:
                raise ValueError('Unknown report indicator')
            usage = Counter()
            for window in result['windows']:
                cutoff = day(window['asOf'])
                prediction, = window['predictions']
                direct = set(prediction['inputs'])
                if not direct or prediction['id'] != 'consensus' or cutoff in seen or not direct <= ids or len(direct) != len(prediction['inputs']):
                    raise ValueError('Invalid v3 window')
                end = day(window['through'])
                if not cutoff < end <= snapshot or (last_end and cutoff < last_end):
                    raise ValueError('Overlapping or out-of-range v3 outcomes')
                last_end = end
                usage.update(direct)
                evidence = prediction['evidence']
                if (len(evidence) != len(direct) or {v['id'] for v in evidence} != direct
                        or any(not v['source'] or v['source'] != bindings.get(v['id']) or v['estimated'] is not False
                               or not day(v['previousDate']) < day(v['date']) <= cutoff for v in evidence)):
                    raise ValueError('Inconsistent public input evidence')
                seen.add(cutoff)
                for key in ids:
                    status = 'v3 직접 입력' if key in direct else timing(archive.get(key), cutoff)
                    counts[key][status] += 1
                    releases[key][public_timing(refs[key], cutoff)] += 1
            for item in result['indicators']:
                key = item['id']
                reasons = item['exclusions']
                if (usage[key] != item['used'] or any(not reason.strip() or type(n) is not int or n <= 0
                                                       for reason, n in reasons.items())
                        or usage[key] + sum(reasons.values()) != len(result['windows'])):
                    raise ValueError('Direct usage and exclusions differ from replay evidence')
                exclusions[key].update(reasons)
        cutoffs = sorted(seen)
        indicators = []
        for row in rows:
            key = row['id']
            ref = refs[key] or {}
            indicators.append({'id': key, 'label': row['label'], 'inputOrArchive': counts[key],
                               'replayInputWindows': counts[key]['v3 직접 입력'],
                               'replayExclusions': exclusions[key],
                               'collectionReceipts': rates.get(key, []),
                               'snapshotInputDate': row['date'] if row['pair'] else None,
                               'referenceLimits': reference_limits(ref),
                               'snapshotInputSource': row['source'] if row['pair'] else None,
                               'snapshotInputKind': row['kind'] if row['pair'] else None,
                               'datedReports': first_windows((reports or {}).get(key, []), cutoffs, snapshot, key),
                               'publicReferenceTiming': releases[key], 'referenceDate': ref.get('date'),
                               'referenceKind': ref.get('kind'), 'source': ref.get('source'),
                               'release': ref.get('release'), 'referenceUrl': ref.get('url')})
        report[symbol] = {'scored': len(seen), 'cutoffs': sorted(seen),
                          'referenceAsOf': roles['results'][symbol]['asOf'], 'indicators': indicators}
    return report


def shared_editions(results, follow_ups=None):
    # The same dashboard may report multiple indices. Count the dated URL
    # once across indicators and symbols, keeping distinct evaluation dates.
    editions = {}
    for symbol, result in results.items():
        for row in result['indicators']:
            for record in row['datedReports']:
                key = (record['published'], record['url'])
                item = editions.setdefault(key, {'published': key[0], 'url': key[1],
                                                 'indicators': {}, 'firstLaterCutoff': {}})
                if follow_ups is not None:
                    path = follow_ups[record['published']][symbol]
                    if 'first' in path and not (record['published'] < day(path['first']) <= day(path['through'])
                                               <= result['referenceAsOf'] and 0 <= path['sessionsAfterFirst'] <= 10):
                        raise ValueError('Inconsistent post-publication close')
                    item.setdefault('marketFollowUp', {})[symbol] = path
                item['indicators'][row['id']] = row['label']
                item['firstLaterCutoff'][symbol] = record['firstLaterCutoff']
    return [editions[k] for k in sorted(editions)]


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8-sig', newline='') as stream:
        archive = read_dates(stream)
    with open(sys.argv[2], encoding='utf-8') as stream:
        roles = json.load(stream)
    replay = json.load(sys.stdin)
    results = review(replay['periods'], archive, roles, replay.get('datedReports'), replay.get('rateReceipts'))
    print(json.dumps({'scope': '1.5 보관본 최신 관측의 판본일 대조 · 사전 가용성·모델 적격성 미확정',
                      'datedReportScope': '저장 보도별 최초 후속 평가 기준일 · 당일 제외 · null은 후속 평가 없음 · 실제 당시 이용 및 수치 일치 미확정 · 모델 입력 제외',
                      'receiptScope': '뉴욕 연준 1.5 단일 관측일 수집 기록 · 미국 종가 기준 · 최초 발표일 및 모델 입력 제외',
                      'marketScope': 'Yahoo Finance 보고 종가 · 1.5 market-index-benchmarks.json · 발표일 다음 첫 관측 종가 이후 최대 10거래일 · 평가 실적 제외',
                      'sharedEditions': shared_editions(results, replay.get('followUps')), 'results': results}, ensure_ascii=False, indent=2))
