"""Read phase25-replay.mjs --both JSON on stdin, local history CSV and --roles JSON.
Or pipe phase25-replay.mjs DATA --bundle here with only the history CSV argument.
Append --snapshot-csv to the bundled invocation for a single public 47-row CSV.
Use --windows-csv instead for public decisions and report timing by historical cutoff.
Use --paired-csv for 10-session v3 and unchanged-close errors on matched dates.
Never attach private rows or promote them to model inputs.
"""
import csv
import json
import sys
from collections import Counter, defaultdict
from datetime import date
from math import isclose
from statistics import fmean
from urllib.parse import parse_qs, urlparse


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
        if observed is None and (indicator not in ('pension_buying', 'sp500_growth_margin', 'nasdaq100_growth_margin',
                                                 'retail_buying', 'hbm_price')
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


def snapshot_reference(ref, cutoff):
    """Separate observation dates from evidence of publication before the close."""
    if not ref:
        return None
    raw = ref['date']
    observed = day(raw + '-01') if len(raw) == 7 else day(raw[:10])
    late = ref['afterCutoff']
    if type(late) is not bool or (observed > cutoff and not late):
        raise ValueError('Unmarked post-cutoff observation')
    selected = ref.get('earlier') if late else ref
    if not selected:
        return None
    if late and day(selected['date']) > cutoff:
        raise ValueError('Future fallback observation')
    event = selected.get('event') if late else None
    if event and (not selected['date'] <= day(event['published']) <= cutoff
                  or not event.get('source') or not event.get('timing') or not event.get('url', '').startswith('https://')):
        raise ValueError('Invalid archived release')
    disputed = bool(selected.get('disagreement') or selected.get('conflict'))
    links = selected.get('links') if late else [selected['url']]
    if not links or not all(link and link.startswith('https://') for link in links):
        raise ValueError('Missing observation provenance')
    return dict(date=selected['date'], source=selected['source'], kind=selected['kind'],
                display=None if disputed else selected.get('display'), links=links,
                timing=(selected.get('timing') or '이전 관측 · 종가 전 공개 여부 별도') if late else ref.get('timing', ''),
                disputed=disputed)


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
            link = urlparse(row['url'])
            params = parse_qs(link.query, keep_blank_values=True)
            path = '/api/rates/secured/sofr/search.json' if key == 'sofr' else '/api/rp/results/search.json'
            if (link.path != path or any(params.get(k) != [observed] for k in ('startDate', 'endDate'))
                    or observed > snapshot or observed in seen or 'published' in row
                    or not isinstance(row['afterSnapshotClose'], bool) or row['kind'] != '보고'
                    or not row['url'].startswith('https://markets.newyorkfed.org/api/')
                    or not observed <= day(row['collectedAt'][:10])
                    or (not row['afterSnapshotClose'] and row['collectedAt'][:10] > snapshot)):
                raise ValueError('Invalid rate receipt')
            seen.add(observed)
    return records


def match_inputs(snapshot, current):
    if current is None:
        return {}  # Legacy saved replay, no independent current-pair proof.
    inputs = current['inputs']
    direct = {r['id']: r for r in snapshot['rows'] if r['role'] == '직접 입력'}
    if (current['model'] != 'consensus' or snapshot['model'] != '트래커 방향 합의 v3'
            or day(current['asOf']) != snapshot['asOf'] or inputs.keys() != direct.keys()
            or any(bool(r['pair']) != (r['id'] in direct) for r in snapshot['rows'])):
        raise ValueError('Current v3 snapshot mismatch')
    for key, row in direct.items():
        item = inputs[key]
        if (not day(item['previousDate']) < day(item['date']) <= snapshot['asOf']
                or item['previousDate'] != row['previous'] or item['kind'] != '보고'
                or any(item[k] != row[k] for k in ('date', 'source', 'kind', 'pair'))
                or row.get('binding') != {k: item[k] for k in ('file', 'ticker')}
                or (item['generatedOn'] is not None and day(item['generatedOn']) < item['date'])):
            raise ValueError('Current input evidence mismatch: ' + key)
    return inputs


def publication_gap(key, ref, binding, receipts):
    if binding:
        if binding['generatedOn']:
            return '저장 파일 생성일만 확인 · 원시세 최초 공개일 미확인'
        return '보고 관측일만 확인 · 저장 파일 생성일 및 원자료 발표일 미확인'
    if receipts:
        return '운용일과 수집 시각 확인 · 결과 최초 공개 시각 미확인'
    if ref.get('comparisonHold'):
        return ref['comparisonHold'] + ' · 별도 발표판 미연결'
    return {
        'us2y': '미 국채 수익률 관측일만 확인 · 해당 일자 게시 시각 미확인',
        'hy_spread': 'FRED 관측일 확인 · 해당 스프레드 최초 게시일 미확인',
        'vix': '종가 거래일과 최초 게시 시각 별도 · 게시 시각 미확인',
        'fear_greed': 'Alternative.me 일별 대안 지수 · 최초 게시 시각 미확인',
    }.get(key, '별도 발표판 미연결')


def review(periods, archive, roles, reports=None, receipts=None, current=None):
    report = {}
    for symbol in ('NDX', 'SPX'):
        rows = roles['results'][symbol]['rows']
        refs = {r['id']: r['reference'] for r in rows}
        checks = current[symbol].get('references') if current is not None else None
        if checks is not None:
            if checks.keys() != refs.keys():
                raise ValueError('Reference registry mismatch')
            for key, ref in refs.items():
                if checks[key]['ref'] != ref:
                    raise ValueError('Reference snapshot mismatch: ' + key)
        counts = defaultdict(Counter)
        exclusions = defaultdict(Counter)
        releases = defaultdict(Counter)
        seen = set()
        snapshot = day(roles['results'][symbol]['asOf'])
        rates = rate_history(receipts, snapshot)
        inputs = match_inputs(roles['results'][symbol], current[symbol] if current is not None else None)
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
            prior_review = ref.get('priorReview')
            if prior_review and (ref.get('earlier') is not None or not ref.get('afterCutoff') or key not in ('institutional_buying', 'btc_etf')
                                 or not day(prior_review['date']) <= day(prior_review['checked']) < snapshot
                                 or not prior_review['source'] or not prior_review['note']
                                 or not prior_review['url'].startswith('https://')):
                raise ValueError('Invalid archived review: ' + key)
            earlier = ref.get('earlier')
            if key == 'sofr' and ref and checks is not None:
                selected = earlier if ref.get('afterCutoff') else ref
                if selected and day(selected['date']) >= snapshot:
                    raise ValueError('Same-day SOFR is not yet published')
                event = (earlier or {}).get('event')
                if event and not any(e['date'] == earlier['date'] and e['url'] == event['url']
                                     and e['published'] == event['published']
                                     and e.get('observationUrl') in earlier['links']
                                     for e in (reports or {}).get(key, [])):
                    raise ValueError('SOFR observation and release mismatch')
            if earlier and (not ref.get('afterCutoff') or day(earlier['date']) > snapshot
                            or (earlier.get('disagreement') and earlier.get('display') is not None)):
                raise ValueError('Invalid earlier reference: ' + key)
            editions = first_windows((reports or {}).get(key, []), cutoffs, snapshot, key)
            if key == 'gpu_price' and earlier and checks is not None:
                event = earlier.get('event') or {}
                matching = [e for e in editions if e['published'] == event.get('published')
                            and e['url'] == event.get('url') and e['source'] == earlier['source']
                            and e['kind'] == earlier['kind'] and e['observations'] == [earlier['date']]]
                if len(matching) != 1 or earlier.get('prior') or event['published'] >= snapshot:
                    raise ValueError('Unverified earlier GPU offer')
            held = checks[key].get('held') if checks is not None else None
            if held:
                if (row['pair'] or key in inputs or day(held['date']) > snapshot
                        or len(held['sources']) < 2 or not held['reason']
                        or any(not s['url'].startswith('https://') or not s['source'] for s in held['sources'])):
                    raise ValueError('Invalid held evidence: ' + key)
                if key == 'btc_etf':
                    if sum(held[k] for k in ('blank', 'exact', 'roundedOnly', 'unresolved')) != held['common']:
                        raise ValueError('ETF date counts do not reconcile')
                elif held['date'] != (earlier or ref)['date']:
                    raise ValueError('Held observation date mismatch: ' + key)
            checked = checks[key].get('reportCheck') if checks is not None else None
            if checked:
                if (ref.get('afterCutoff') or ref.get('conflict') or checked['path'] != ref['url']
                        or any(checked[k] != ref[k] for k in ('display', 'date', 'source', 'kind'))):
                    raise ValueError('Stored report differs from reference: ' + key)
                published = (ref.get('release') or {}).get('published')
                if checked.get('published') != published or (published and not any(
                        e['published'] == published and e['url'] == checked['path'] for e in editions)):
                    raise ValueError('Stored report edition mismatch: ' + key)
            indicators.append({'id': key, 'label': row['label'], 'inputOrArchive': counts[key],
                               'replayInputWindows': counts[key]['v3 직접 입력'],
                               'replayExclusions': exclusions[key],
                               'collectionReceipts': rates.get(key, []),
                               'trackerComparison': checks[key].get('tracker') if checks is not None else None,
                               'heldEvidence': held,
                               'verifiedInput': inputs.get(key),
                               'publicationGap': None if (reports or {}).get(key) else
                                   publication_gap(key, ref, inputs.get(key), rates.get(key)),
                               'earlierReference': earlier, 'priorReview': prior_review,
                               'snapshotInputDate': row['date'] if row['pair'] else None,
                               'snapshotReference': snapshot_reference(ref, snapshot) if checks is not None else None,
                               'referenceAfterCutoff': ref.get('afterCutoff'),
                               'referenceTiming': ref.get('timing'),
                               'referenceDisplay': ref.get('display'),
                               'reportCheck': checked,
                               'supplementalCheck': checks[key].get('supplemental') if checks is not None else None,
                               'chartCheck': checks[key]['chart'] if checks is not None else None,
                               'referenceLimits': reference_limits(ref),
                               'snapshotInputSource': row['source'] if row['pair'] else None,
                               'snapshotInputKind': row['kind'] if row['pair'] else None,
                               'datedReports': editions,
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


def coverage_summary(result):
    # Count each indicator once, even when it has both input and reference evidence.
    groups = Counter()
    direct = 0
    seen = set()
    for row in result['indicators']:
        key = row['id']
        if key in seen:
            raise ValueError('Duplicate indicator: ' + key)
        seen.add(key)
        direct += int(bool(row['verifiedInput']))
        chart = row['chartCheck'] or {}
        routes = [label for label, evidence in (
            ('그래프', chart.get('value') is not None and chart.get('unit') and chart.get('url')),
            ('별도 보관값', row['supplementalCheck']),
            ('저장 보고서', row['reportCheck']),
            ('비교 보류', row['heldEvidence']),
        ) if evidence]
        # A late headline does not supersede a verified direct input.
        if not routes and row.get('referenceAfterCutoff') and not row.get('snapshotReference'):
            cutoff = result['referenceAsOf']
            publication = (row.get('release') or {}).get('published')
            raw = row['referenceDate']
            observed = day(raw + '-01' if len(raw) == 7 else raw[:10])
            if observed > cutoff or (publication and day(publication) > cutoff):
                if not (row.get('referenceUrl') or '').startswith('https://') or not row['source'] or not row['referenceKind']:
                    raise ValueError('Missing late source: ' + key)
                routes.append('직접 입력만' if row['verifiedInput'] else '기준일 이후 보류')
        if not routes and row['verifiedInput'] and not row['referenceDate']:
            routes.append('직접 입력만')
        if len(routes) != 1 or (row['verifiedInput'] and row['heldEvidence']):
            raise ValueError('Missing or conflicting evidence route: ' + key)
        row['reviewRoute'] = routes[0]
        groups[routes[0]] += 1
    if len(seen) != 47:
        raise ValueError('Incomplete indicator registry')
    return {'total': len(seen), 'direct': direct, 'referenceOnly': len(seen)-direct,
            'withDatedReports': sum(bool(r['datedReports']) for r in result['indicators']),
            'routes': groups}


def retained_windows(periods, saved):
    """Join each saved finding to its original historical windows, never to the forecast."""
    edition = day(saved['edition'])
    if not saved['source'].strip() or saved['kind'] != '보고':
        raise ValueError('Missing retained source or report classification')
    windows = {}
    expected = set()
    for period in periods.values():
        for symbol, result in period.items():
            for item in result['indicators']:
                key = item['id']
                if key not in ('us10y', 'wti'):
                    continue
                for gap in item.get('shortages', []):
                    cutoff = day(gap['asOf'])
                    target = (symbol, key, cutoff)
                    missing = gap['required'] - gap['comparable']
                    ends = gap['ends']
                    if (target in windows or missing <= 0 or len(set(ends)) != len(ends)
                            or len(ends) != gap['short'] or gap['total'] !=
                            gap['comparable'] + gap['short'] + gap['stale'] + gap['discontinuous']):
                        raise ValueError('Invalid shortage window ' + str(target))
                    windows[target] = dict(symbol=symbol, id=key, label=item['label'], asOf=cutoff,
                                           ticker=gap['ticker'], first=gap['first'], total=gap['total'],
                                           required=gap['required'], comparable=gap['comparable'],
                                           missingToThreshold=missing, short=len(ends),
                                           independentPairs=0, holds=Counter())
                    expected.update((target, end) for end in ends)

    seen = set()
    starts = {}
    for row in saved['rows']:
        key, end = row['id'], day(row['end'])
        start = row['savedFirst']
        if ((key, end) in seen or not row['windows'] or ('pair' in row) == ('hold' in row)
                or starts.setdefault(key, start) != start or (start and day(start) > edition)):
            raise ValueError('Inconsistent retained evidence ' + key)
        seen.add((key, end))
        if 'pair' in row:
            pair = row['pair']
            if (not start or not start <= day(pair['from']) < day(pair['to']) <= min(end, edition)
                    or any(type(pair[k]) not in (int, float) or not abs(pair[k]) < float('inf')
                           for k in ('previous', 'current'))):
                raise ValueError('Invalid retained pair ' + key)
        elif (not row['hold'] or (row['hold'] == '보관 이력 시작 전') != bool(start and end < start)
              or (start is None) != (row['hold'] == '보관본에 해당 종목 없음')):
            raise ValueError('Invalid retained hold ' + key)
        for link in row['windows']:
            target = (link['symbol'], key, link['asOf'])
            if (target, end) not in expected or end > link['asOf']:
                raise ValueError('Unexpected retained link ' + str(target))
            expected.remove((target, end))
            window = windows[target]
            if any(row[k] != window[k] for k in ('first', 'ticker')):
                raise ValueError('Retained series mismatch ' + key)
            if 'pair' in row:
                window['independentPairs'] += 1
            else:
                window['holds'][row['hold']] += 1
    if expected or len(seen) != saved['unique'] or sum(w['short'] for w in windows.values()) != saved['occurrences']:
        raise ValueError('Incomplete retained history')
    return dict(edition=edition, source=saved['source'], kind='보고', savedFirst=starts,
                scope='보관본 단독 대조 · 기준 충족에 부족한 사례 수 · 판본 합산 및 모델 입력 제외',
                unique=saved['unique'], occurrences=saved['occurrences'],
                windows=[windows[k] for k in sorted(windows)])


def evidence_columns(item, cutoff):
    """Preserve the basis of a match, including dates different from the input."""
    direct = item['verifiedInput'] or {}
    route = item['reviewRoute']
    if route == '기준일 이후 보류':
        published = (item.get('release') or {}).get('published')
        reason = published + ' 발표·보도' if published and published > cutoff else item['referenceDate'] + ' 관측·확인'
        review = item.get('priorReview')
        if review:
            # This date identifies the reviewed report, not a usable observation.
            return [review['date'], '보고서 기준일 · 수치 보류', '보고 · 대조 전용',
                    review['source'], review['url'],
                    f"{review['checked']} 확인 · {review['note']} · {reason} 기준일 이후 · 입력 제외"]
        return [None, '시점 보류', item['referenceKind'], item['source'], item['referenceUrl'],
                reason + ' · 기준일 이후 · 입력 제외']
    evidence = item[{'그래프': 'chartCheck', '별도 보관값': 'supplementalCheck',
                     '저장 보고서': 'reportCheck', '직접 입력만': 'verifiedInput',
                     '비교 보류': 'heldEvidence'}[route]]
    observed = evidence['date']
    if day(observed[:10]) > cutoff or not evidence['kind']:
        raise ValueError('Invalid observation or kind: ' + item['id'])
    if route == '비교 보류':
        sources = evidence['sources']
        if item['id'] == 'btc_etf':
            first = day(evidence['first'])
            if not first <= observed <= day(evidence['checked']) <= cutoff:
                raise ValueError('Invalid ETF comparison window')
            observed = first + ' ~ ' + observed
        return [observed, '비교 보류', evidence['kind'],
                ' | '.join(s['source'] for s in sources), ' | '.join(s['url'] for s in sources),
                evidence['reason']]
    basis = evidence.get('basis', '관측일')
    if route in ('그래프', '별도 보관값'):
        expected = item['snapshotReference']['date'][:10]
        if route == '그래프' and item['id'] == 'algo_buying':
            expected = item['release']['published']
        if observed[:len(expected)] != expected:
            raise ValueError('Evidence date mismatch: ' + item['id'])
    if route == '그래프' and len(item['snapshotReference']['date']) == 7:
        # Month-start and month-end plot anchors are not publication dates.
        observed = observed[:7]
        basis = '관측월'
    source = evidence['source']
    path = evidence.get('path') or evidence.get('url') or evidence.get('file')
    if not source or not path:
        raise ValueError('Missing evidence provenance: ' + item['id'])
    status = evidence.get('status', '직접 입력 원자료 대조')
    if item['id'] == 'gpu_price' and route == '그래프':
        # The later comparison article repeats the original three listings.
        prior = [e for e in item['datedReports'] if observed in e['observations']
                 and e['published'] < (item['release'] or {}).get('published', '') and e['url'] != path]
        if len(prior) == 1:
            status += ' · 같은 호가 ' + prior[0]['published'] + ' 보도 · 재집계 제외'
            path += ' | ' + prior[0]['url']
    if direct and route != '직접 입력만' and direct['date'] != observed:
        status += ' · 모델 입력과 관측일 다름 · 대체 제외'
    return [observed, basis, evidence['kind'], source, path, status]


def comparison_columns(item):
    direct = item['verifiedInput']
    if direct:
        pair = direct['pair']
        change = direct.get('change') or {}
        return ['v3 직접 입력 · 직전 관측 대비', direct['previousDate'], pair['previous'],
                direct['date'], pair['current'], pair['unit'], change.get('display'),
                direct['source'], direct['file']]
    chart = item['chartCheck'] or {}
    if item['id'] == 'hy_spread' and item.get('reportCheck'):
        chart = item['reportCheck']
    if item['id'] == 'vix' and item.get('supplementalCheck'):
        chart = item['supplementalCheck']
    comparison = chart.get('comparison') or {}
    if not comparison or comparison.get('hold'):
        reason = comparison.get('hold') or (item['heldEvidence'] or {}).get('reason')
        return [reason or '그래프 증감 대조 대상 외'] + [None] * 8
    def show(value):
        return ' / '.join(map(str, value)) if isinstance(value, list) else value
    if (not comparison['prior'] < comparison['date'] or comparison['unit'] != chart['unit']
            or comparison['date'] != chart['date'][:len(comparison['date'])]):
        raise ValueError('Invalid comparison period: ' + item['id'])
    links = [comparison['url']]
    if comparison.get('upperUrl'):
        links.append(comparison['upperUrl'])
    return [comparison['basis'], comparison['prior'], show(comparison['from']),
            comparison['date'], show(comparison['to']), comparison['unit'],
            f"{show(comparison['delta'])} {comparison['changeUnit']}", comparison['source'], ' | '.join(links)]


def tracker_columns(item, cutoff):
    # Older bundles do not carry the tracker proof. Do not infer one from a chart.
    audit = item.get('trackerComparison')
    if not audit:
        return [None] * 15
    if bool(audit.get('hold')) == bool(audit.get('display')):
        raise ValueError('Invalid tracker status')
    if 'display' in audit:
        late = audit['afterCutoff']
        if (audit['date'] > cutoff and not late) or (late and item['verifiedInput']):
            raise ValueError('Invalid tracker cutoff')
        return [audit['alignment'], audit['basis'], audit.get('old'), audit.get('before'),
                audit['date'], audit.get('after'), audit.get('valueUnit'),
                None if late else audit['display'], audit['display'] if late else None,
                audit.get('priorUrl')] + [None] * 5
    extra = audit.get('extra')
    held = ['비교 보류', audit['hold']] + [None] * 8
    if not extra:
        return held + [None] * 5
    a, b = extra['points']
    late = any(max(p['date'], p.get('published') or '') > cutoff for p in (a, b))
    if late != extra['afterCutoff']:
        raise ValueError('Invalid supplemental cutoff')
    series = extra.get('series') or {}
    left, right = series.get('observations', [{}, {}])
    def describe(p, proof):
        unit = p.get('unit') or ('%' if item['id'].startswith('cpi_') else extra.get('unit'))
        title = p.get('label', '')
        publication = ' · 발표/보도 ' + p['published'] if p.get('published') else ''
        text = f"{p['date']} {title} {p['value']} {unit}{publication}".replace('  ', ' ')
        if p.get('timing'):
            text += ' · ' + p['timing']
        if not proof:
            return text
        if unit != proof['unit']:
            raise ValueError('Supplemental unit mismatch: ' + item['id'])
        note = [proof['series'], proof['source'], proof['kind']]
        if proof.get('edition'):
            note.extend([proof['edition'], '최초 발표 ' + (proof.get('firstRelease') or '미확인')])
        return text + ' · ' + ' · '.join(note)
    delta = None
    if 'amount' in extra:
        delta = f"{extra['amount']} {extra['unit']}"
    scope = '사후 자료 포함' if late else '별도 참고'
    links = [a['url'], b['url']]
    basis = scope + ' · ' + extra['basis']
    if 'dashboard' in series:
        dashboard = series['dashboard']
        editions = dashboard['editions']
        if not editions or any(day(e['date']) > day(e['published']) or e['published'] >= cutoff
                               for e in editions):
            raise ValueError('Invalid dashboard edition')
        if len(editions) > 1:
            dates = ', '.join(e['published'] for e in editions)
            basis += (f" · 발표판 {len(editions)}건에서 {dashboard['value']}배와 5년 평균 "
                      f"{dashboard['average']}배 반복 · 시장 변동 없음으로 해석 제외 · 발표일 {dates}")
            links = [e['url'] for e in editions] + links
    return held + [basis, describe(a, left), describe(b, right), delta,
                   ' | '.join(dict.fromkeys(links))]


def held_source_timing(held):
    # Preserve the ordering of source names and links in evidence_columns.
    def describe(s):
        parts = [s['source']]
        if s.get('scope'):
            parts.append(s['scope'])
        for field, label in [('published', '보도'), ('checked', '대조'), ('collectedAt', '수집')]:
            if s.get(field):
                parts.append(label + ' ' + s[field])
        if s.get('receiptUrl'):
            parts.append('수집 원문 ' + s['receiptUrl'])
        # Legacy bundles used a single ambiguous label for all three clocks.
        timing = s.get('timing')
        if timing and timing != '기준일 종가 이후':
            parts.append(timing)
        elif not s.get('published'):
            parts.append('최초 공개 시각 미확인')
        return ' · '.join(parts)
    return ' | '.join(describe(s) for s in held.get('sources', []))


def write_snapshot(results, stream):
    """Export common public fields only. Never flatten later observations into the review date."""
    def rows(result):
        for item in result['indicators']:
            direct = item['verifiedInput'] or {}
            pair = direct.get('pair', {})
            ref = item['snapshotReference'] or {}
            late = item if item['referenceAfterCutoff'] else {}
            release = item['release'] if not late else (item.get('earlierReference') or {}).get('event')
            held = item['heldEvidence'] or {}
            timing_note = ref.get('timing') or item['publicationGap']
            review = item.get('priorReview')
            if review:
                timing_note = f"{review['source']} · {review['date']} 기준 · {review['checked']} 확인 · {review['note']} · {review['url']}"
            disagreement = (item.get('earlierReference') or {}).get('disagreement')
            if disagreement:
                timing_note += ' · 수치 보류 · ' + ' / '.join(disagreement)
            if item['id'] == 'sofr' and late:
                timing_note = (timing_note or '') + ' · 사후 자료는 유효일 다음 영업일 공표'
            for receipt in item.get('collectionReceipts', []):
                if receipt['date'] == ref.get('date') and not held:
                    timing_note = (timing_note or '') + f" · {receipt['date']} 관측분 수집 {receipt['collectedAt']} (발표 시각과 별도)"
            if item.get('editionNote'):
                timing_note += ' · ' + item['editionNote']
            late_release = late.get('release') or {}
            yield [item['id'], item['label'], result['referenceAsOf'],
                   '직접 입력' if direct else '참고·보류', item['reviewRoute'],
                   direct.get('date'), pair.get('current'), pair.get('unit'), direct.get('source'),
                   direct.get('kind'), direct.get('file'), direct.get('generatedOn'),
                   ref.get('date'), ref.get('display'), ref.get('source'), ref.get('kind'),
                   ' | '.join(ref.get('links', [])), timing_note,
                   (release or {}).get('published'), (release or {}).get('timing'),
                   (release or {}).get('url'), held.get('reason') or ' · '.join(item['referenceLimits']),
                   late.get('referenceDate'), late.get('referenceDisplay'), late.get('source'),
                   late.get('referenceKind'), late.get('referenceUrl'),
                   *evidence_columns(item, result['referenceAsOf']), *comparison_columns(item),
                   *tracker_columns(item, result['referenceAsOf']),
                   late_release.get('published'), late_release.get('timing'),
                   late_release.get('source'), late_release.get('url'), held_source_timing(held)]
    common = list(rows(results['NDX']))
    if (len(common) != 47 or len({r[0] for r in common}) != 47
            or common != list(rows(results['SPX']))):
        raise ValueError('NDX/SPX common snapshot mismatch')
    stream.write('\ufeff')
    writer = csv.writer(stream)
    writer.writerow(['ID', 'NDX·SPX 공통 지표', '전망 기준일', 'v3 역할', '대조 경로', '입력 관측일',
                     '입력값', '단위', '입력 출처', '입력 구분', '1.5 파일', '파일 생성일',
                     '기준일 이내 관측', '참고값', '참고 출처', '참고 구분', '참고 링크',
                     '시점 유의사항', '발표·보도일', '발표 구분', '발표 링크', '비교 제한',
                     '사후 관측일', '사후 참고값', '사후 출처', '사후 구분', '사후 링크',
                     '대조 기준일·기간', '기준 구분', '대조 자료 구분', '대조 출처', '대조 원문·파일', '대조 결과',
                     '증감 기준·제외 사유', '이전 기간', '이전 값', '비교 기간', '비교 값', '값 단위',
                     '증감(계산)', '이전 출처', '이전 원문·파일',
                     '트래커 대조 결과', '트래커 기준·보류 사유', '트래커 이전 기간', '트래커 이전 값',
                     '트래커 비교 기간', '트래커 비교 값', '트래커 단위', '트래커 증감(기준일 이내 관측)',
                     '트래커 사후 증감', '트래커 이전 출처', '별도 근거(모델 제외)', '별도 자료 A',
                     '별도 자료 B', '별도 증감(계산)', '별도 원문',
                     '사후 자료 발표·보도일', '사후 발표 구분', '사후 발표 출처', '사후 발표 원문',
                     '비교 보류 출처별 관측 기준·보도·대조·수집 시점'])
    writer.writerows(common)


def window_decisions(window, inputs, registered):
    decisions = window['decisions']
    evidence = {r['id']: r for r in window['predictions'][0]['evidence']}
    if set(decisions) != registered:
        raise ValueError('Incomplete window decisions')
    for key, record in decisions.items():
        if key not in evidence:
            if set(record) != {'excluded'} or not record['excluded'].strip():
                raise ValueError('Missing window exclusion: ' + key)
            continue
        binding = inputs[key]
        if ('excluded' in record or any(record[k] != binding[k] for k in ('file', 'ticker', 'generatedOn'))
                or record['unit'] != binding['pair']['unit']
                or any(type(record[k]) not in (float, int) or not abs(record[k]) < float('inf')
                       for k in ('value', 'previousValue'))):
            raise ValueError('Invalid window binding: ' + key)
        generated = record['generatedOn']
        if generated and day(generated) < evidence[key]['date']:
            raise ValueError('Observation after file generation: ' + key)
    return evidence


def reconcile_editions(replay, results):
    """Bind the two saved editions to each real use without counting reused quotes twice."""
    points = {}
    for p in replay['editionCheck']:
        key = (p['id'], day(p['date']))
        old, value = p['olderValue'], p['value']
        generated, older = p['generatedOn'], p['olderGeneratedOn']
        if (key in points or p['kind'] != '보고' or type(value) not in (int, float)
                or not abs(value) < float('inf')
                or (p['id'] != 'usdkrw' and not day(older) < day(generated))
                or (p['id'] == 'wti' and key[1] >= generated)):
            raise ValueError('Invalid edition observation: ' + str(key))
        if old is None:
            if p['status'] not in ('보관본에 없음', '보관본 보고값 확인 필요'):
                raise ValueError('Missing earlier quote: ' + str(key))
        else:
            expected = ('선물 종가 확정 전' if p['id'] == 'wti' and key[1] >= older
                        else '일치' if old == value else '보고값 차이')
            if type(old) not in (int, float) or not abs(old) < float('inf') or p['status'] != expected:
                raise ValueError('Invalid edition status: ' + str(key))
        points[key] = p

    uses = defaultdict(Counter)
    for symbol, result in results.items():
        rows = {r['id']: r for r in result['indicators']}
        inputs = {k: r['verifiedInput'] for k, r in rows.items() if r['verifiedInput']}

        def record(key, date, role, value=None):
            p = points.get((key, date))
            binding = inputs[key]
            provider = 'Federal Reserve H.10 DEXKOUS' if key == 'usdkrw' else 'Yahoo Finance'
            if (not p or any(p[k] != binding[k] for k in ('file', 'ticker', 'generatedOn'))
                    or p['unit'] != binding['pair']['unit'] or p['source'] != provider
                    or not binding['source'].startswith(provider) or (value is not None and p['value'] != value)):
                raise ValueError('Edition binding mismatch: ' + key + ' ' + date)
            uses[key, date][symbol + ' ' + role] += 1
            return p['status']

        for key, item in inputs.items():
            prior = record(key, item['previousDate'], '현재 직전', item['pair']['previous'])
            latest = record(key, item['date'], '현재 입력', item['pair']['current'])
            edition = points[key, item['date']]['olderGeneratedOn'] or '생성일 미확인'
            rows[key]['editionNote'] = (f'1.5 이전 보관본({edition}) 대조 · '
                                        f"{item['previousDate']} 관측분 {prior} · {item['date']} 관측분 {latest}")
        index = 'nasdaq100' if symbol == 'NDX' else 'sp500'
        for period in replay['periods'].values():
            for w in period[symbol]['windows']:
                for key, e in window_decisions(w, inputs, set(rows)).items():
                    d = w['decisions'][key]
                    record(key, e['previousDate'], '모의 직전', d['previousValue'])
                    record(key, e['date'], '모의 입력', d['value'])
                record(index, w['asOf'], '기준 종가', w['base'])
                for date in w['sessions']:
                    record(index, date, '평가 종가', w['reported'] if date == w['through'] else None)
    if points.keys() != uses.keys() or any(p['uses'] != dict(uses[k]) for k, p in points.items()):
        raise ValueError('Edition usage mismatch')
    return dict(Counter(p['status'] for p in points.values()))


def release_interval(editions, previous, cutoff):
    # Report a document just once per indicator. A same-day publication is
    # separate until the next cutoff. Never use it to infer a model input.
    prior, same = {}, set()
    for edition in editions:
        published = edition['published']
        key = (published, edition['url'])
        effective = max(edition['observations'], default=published)
        if effective > cutoff:
            continue
        if published == cutoff:
            same.add(key)
        elif published < cutoff and (not previous or previous <= published or previous < effective):
            prior[key] = edition
    return list(prior.values()), len(same)


def paired_scores(results, periods):
    """Compare the existing forecasts on identical realized trading sessions only."""
    timeline = defaultdict(dict)
    metrics = {}
    for symbol, result in results.items():
        registry = {r['id']: r for r in result['indicators']}
        inputs = {k: r['verifiedInput'] for k, r in registry.items() if r['verifiedInput']}
        for name in ('prior', 'recent'):
            period = periods[name][symbol]
            checked = []
            for window in period['windows']:
                start = window['asOf']
                sessions = window.get('sessions') or []
                if (symbol in timeline[start] or len(sessions) != 10 or sessions[-1] != window['through']
                        or any(day(a) >= day(b) for a, b in zip([start] + sessions, sessions))):
                    raise ValueError('Invalid realized sessions: ' + start)
                evidence = window_decisions(window, inputs, set(registry))
                prediction, = window['predictions']
                base, actual, estimate = window['base'], window['reported'], prediction['estimate']
                if any(type(v) not in (int, float) or not 0 < v < float('inf') for v in (base, actual, estimate)):
                    raise ValueError('Invalid realized or forecast level: ' + start)
                error = abs(100 * (estimate / actual - 1))
                flat = abs(100 * (base / actual - 1))
                hit = ((estimate > base) - (estimate < base)) == ((actual > base) - (actual < base))
                checked.append((error, flat, hit))
                timeline[start][symbol] = window
                metrics[symbol, start] = dict(asOf=start, through=sessions[-1], period=name,
                    inputs=len(evidence), base=base, reported=actual, estimate=estimate,
                    error=error, flat=flat, hit=hit)
            score, = period['scores']
            if (score['n'] != len(checked) or score['hits'] != sum(h for _, _, h in checked)
                    or (checked and (not isclose(score['mapePct'], fmean(e for e, _, _ in checked))
                                     or not isclose(period['flatMapePct'], fmean(f for _, f, _ in checked))))):
                raise ValueError('Stored replay scores do not reconcile: ' + symbol)
    for start, windows in timeline.items():
        both = len(windows) == 2
        same = None
        if both:
            left, right = windows['NDX'], windows['SPX']
            if left['sessions'] != right['sessions']:
                raise ValueError('Different realized calendars: ' + start)
            # Different index-specific eligibility is legitimate. A shared
            # observation must nevertheless agree in dates, provider and value.
            def used(w):
                return {p['id']: (p, w['decisions'][p['id']]) for p in w['predictions'][0]['evidence']}
            a, b = used(left), used(right)
            same = left['decisions'] == right['decisions']
            if any(a[k] != b[k] for k in a.keys() & b.keys()):
                raise ValueError('Different shared input: ' + start)
        for symbol, window in windows.items():
            metrics[symbol, start].update(common=both, sessions=window['sessions'],
                sameDecisions=same)
    output = {}
    for symbol in results:
        rows = [metrics[symbol, start] for start in sorted(timeline) if symbol in timeline[start]]
        common = [r for r in rows if r['common']]
        output[symbol] = dict(windows=rows, common=len(common),
            mapePct=fmean(r['error'] for r in common) if common else None,
            flatMapePct=fmean(r['flat'] for r in common) if common else None,
            hits=sum(r['hit'] for r in common), lowerError=sum(r['error'] < r['flat'] for r in common))
    return output


def write_paired(scores, stream):
    stream.write('\ufeff')
    writer = csv.writer(stream)
    writer.writerow(['지수', '기간 구분', '동일 거래일', '지표 입력·제외 일치', '평가 기준일', '종료일',
                     '직접 입력 수', '기준 종가(보고)', '10거래일 종가(보고)', 'v3 전망(추정)',
                     'v3 절대백분율오차(%)', '기준 종가 유지 오차(%)', '오차 차이(%p)', '방향 적중',
                     '거래일', '종가 출처', '범위'])
    for symbol, result in scores.items():
        for r in result['windows']:
            writer.writerow([symbol, r['period'], '공통' if r['common'] else '단독',
                             {True: '일치', False: '다름', None: ''}[r['sameDecisions']],
                             r['asOf'], r['through'], r['inputs'], r['base'], r['reported'], r['estimate'],
                             r['error'], r['flat'], r['error'] - r['flat'], int(r['hit']),
                             ' | '.join(r['sessions']), 'Yahoo Finance · 1.5 market-index-benchmarks.json',
                             '사후 모의 · 입력 최초 공개 시각 미확인 · 실제 발행 실적 제외'])


def write_windows(results, periods, stream):
    rows = []
    sessions = defaultdict(set)
    for period in periods.values():
        for symbol, result in period.items():
            for w in result['windows']:
                sessions[w['asOf'], w['through']].add(symbol)
    for symbol, result in results.items():
        indicators = {r['id']: r for r in result['indicators']}
        inputs = {k: r['verifiedInput'] for k, r in indicators.items() if r['verifiedInput']}
        previous = None
        for name in ('prior', 'recent'):
            period = periods[name][symbol]
            excluded = defaultdict(Counter)
            for window in period['windows']:
                cutoff = window['asOf']
                evidence = window_decisions(window, inputs, set(indicators))
                for key, item in indicators.items():
                    decision = window['decisions'][key]
                    point = evidence.get(key, {})
                    if not point:
                        excluded[key][decision['excluded']] += 1
                    docs, same = release_interval(item['datedReports'], previous, cutoff)
                    generated = decision.get('generatedOn')
                    timing = ''
                    if point:
                        timing = ('평가일 이후 생성된 파일' if generated and generated > cutoff else
                                  '파일 생성일 미확인' if not generated else '평가일 이내 생성된 파일')
                        timing += ' · 원자료 종가 전 공개 미확인'
                    citations = ' | '.join(
                        f"{e['published']} {e['source']} ({e['kind']}) "
                        f"{e['publicationKind'] or ''} {' / '.join(e['observations'])} {e['url']}"
                        for e in docs)
                    rows.append([symbol, cutoff, window['through'], key, item['label'],
                                 '사후 모의 직접 입력' if point else '입력 제외', decision.get('excluded'),
                                 point.get('previousDate'), decision.get('previousValue'), point.get('date'),
                                 decision.get('value'), decision.get('unit'), point.get('source'),
                                 '보고' if point else None, decision.get('file'), generated, timing,
                                 previous, len(docs), same, citations,
                                 '공통' if len(sessions[cutoff, window['through']]) == 2 else symbol + ' 단독'])
                previous = cutoff
            for item in period['indicators']:
                if excluded[item['id']] != item['exclusions']:
                    raise ValueError('Window exclusions disagree: ' + item['id'])
    stream.write('\ufeff')
    writer = csv.writer(stream)
    writer.writerow(['지수', '평가 기준일', '평가 종료일', 'ID', '지표', 'v3 사후 모의', '모델 입력 제외 사유(참고 문서와 별도)',
                     '직전 관측일', '직전 값', '관측일', '입력값', '단위', '입력 출처', '구분', '1.5 파일',
                     '파일 생성일', '공개 시점 한계', '발표 집계 시작일(공란은 보관 시작)',
                     '기준일 전 새 문서 수', '당일 문서 수(별도)', '기준일 전 발표·보도(참고 전용)', '두 지수 동일 기간 여부'])
    writer.writerows(rows)


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf-8-sig', newline='') as stream:
        archive = read_dates(stream)
    replay = json.load(sys.stdin)
    windows = sys.argv[2:] == ['--windows-csv']
    paired = sys.argv[2:] == ['--paired-csv']
    export = paired or windows or sys.argv[2:] == ['--snapshot-csv']
    if export and 'roles' not in replay:
        raise ValueError('Snapshot CSV requires --bundle')
    if 'roles' in replay:
        if not export and len(sys.argv) != 2:
            raise ValueError('Bundled replay already includes roles')
        roles = replay['roles']
        required = {'market-index-benchmarks', 'market-trends-public-review',
                    'portfolio-public-history', 'recent-usdkrw-history'}
        if replay['reads'] != {key: 'read' for key in required} or not replay.get('currentBindings'):
            raise ValueError('Incomplete saved snapshot')
    else:
        with open(sys.argv[2], encoding='utf-8') as stream:
            roles = json.load(stream)
    results = review(replay['periods'], archive, roles, replay.get('datedReports'), replay.get('rateReceipts'),
                     replay.get('currentBindings'))
    if 'roles' in replay:
        for symbol, result in results.items():
            result['coverage'] = coverage_summary(result)
            path = replay['currentBindings'][symbol]['path']
            if len(path) != 10 or not all(type(v) in (float, int) and 0 < v < float('inf') for v in path):
                raise ValueError('Invalid forecast path: ' + symbol)
            result['forecastPath'] = path
            result['forecastScope'] = '트래커 방향 합의 v3 · 기준일 이후 10거래일 추정 · 지수 포인트'
    extra = {}
    if 'editionCheck' in replay:
        extra['editionCounts'] = reconcile_editions(replay, results)
    if 'savedTrends' in replay:
        extra['retained'] = retained_windows(replay['periods'], replay['savedTrends'])
    if paired or ('roles' in replay and any('sessions' in w for p in replay['periods'].values()
                                             for result in p.values() for w in result['windows'])):
        extra['pairedScores'] = paired_scores(results, replay['periods'])
    if export:
        if paired:
            write_paired(extra['pairedScores'], sys.stdout)
        elif windows:
            write_windows(results, replay['periods'], sys.stdout)
        else:
            write_snapshot(results, sys.stdout)
        sys.exit(0)
    print(json.dumps({**extra, 'scope': '1.5 보관본 최신 관측의 판본일 대조 · 사전 가용성·모델 적격성 미확정',
                      'datedReportScope': '저장 보도별 최초 후속 평가 기준일 · 당일 제외 · null은 후속 평가 없음 · 실제 당시 이용 및 수치 일치 미확정 · 모델 입력 제외',
                      'inputScope': '직접 입력의 두 관측값과 1.5 파일·종목 대조 · generatedOn은 파일 생성일 · 최초 공개일 미확정',
                      'receiptScope': '뉴욕 연준 1.5 단일 관측일 수집 기록 · 미국 종가 기준 · 최초 발표일 및 모델 입력 제외',
                      'marketScope': 'Yahoo Finance 보고 종가 · 1.5 market-index-benchmarks.json · 발표일 다음 첫 관측 종가 이후 최대 10거래일 · 평가 실적 제외',
                      'sharedEditions': shared_editions(results, replay.get('followUps')), 'results': results}, ensure_ascii=False, indent=2))
