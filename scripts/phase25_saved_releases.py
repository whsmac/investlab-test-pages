"""Pipe phase25-tracker-audit.mjs DIR --session-map here with indicator-history.csv
as argv[1]. Compare public releases locally. Never export archived values or
treat a later vintage's old observations as available on their period dates.
"""
import csv
import json
import sys
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlparse

from phase25_saved_sessions import day

BOARD = 'Federal Reserve Board'
WEEKLY = {'fed_assets', 'fed_treasuries', 'bank_reserves', 'tga'}
PRICE = {f'{family}_{kind}' for family in ('cpi', 'ppi', 'pce') for kind in ('headline', 'core')}
IDS = WEEKLY | PRICE | {'m2'}


def contract(key):
    if key in WEEKLY:
        return BOARD, 'www.federalreserve.gov', 'USD 백만'
    if key == 'm2':
        return BOARD + ' H.6', 'www.federalreserve.gov', 'USD 십억'
    if key.startswith('pce_'):
        return 'U.S. Bureau of Economic Analysis', 'apps.bea.gov', '물가 지수 수준'
    return 'U.S. Bureau of Labor Statistics', 'api.bls.gov', '물가 지수 수준'


def load(stream):
    rows = csv.reader(stream, strict=True)
    if next(rows)[:8] != ['ID', '관측일·월', '확인된 발표일', '값', '단위', '보고·추정', '출처', '출처 경로']:
        raise ValueError('Unexpected archive columns')
    result = {key: {} for key in IDS}
    for row in rows:
        if not row or row[0] not in IDS:
            continue
        key, period, published, raw, unit, kind, provider, url, _, _, scope = row
        stamp = day(period if key in WEEKLY else period + '-01')
        value = Decimal(raw)
        if (period in result[key] or not value.is_finite() or scope != '보관 조회 전용'
                or (provider, urlparse(url).netloc, unit) != contract(key)
                or urlparse(url).scheme != 'https' or kind not in ('보고', '보고 · 잠정')
                or (published and day(published) < stamp) or (key in PRICE and value <= 0)):
            raise ValueError(f'{key}: invalid or duplicate observation on {period}')
        result[key][period] = value, published, kind, url
    return result


def previous_year(month):
    return str(int(month[:4]) - 1) + month[4:]


def check(index, ref, records, same_basis_from):
    key, period, change = ref['id'], ref['period'], ref['change']
    published = day(ref['release']['published'])
    cutoff = day(index['asOf'])
    cpi = key.startswith('cpi_')
    if cpi:
        pair = change['supplement']
        prior, before, after = pair['a']['date'], pair['a']['value'], pair['b']['value']
        if prior != previous_year(period) or pair['b']['date'] != period:
            raise ValueError(key + ' CPI comparison period mismatch')
    else:
        pair = change
        prior, before, after = change['old'], change['before'], change['after']
        if key in WEEKLY:
            expected = (date.fromisoformat(period) - timedelta(days=7)).isoformat()
        else:
            expected = (date.fromisoformat(period + '-01') - timedelta(days=1)).isoformat()[:7]
        if prior != expected or change['period'] != period:
            raise ValueError(key + ' comparison period mismatch')
    months = {period, prior}
    if key in PRICE:
        months.update(previous_year(m) for m in (prior, period))
    missing = sorted(months - records.keys())
    dates = {records[m][1] for m in months if m in records}
    provisional = any(records[m][2] == '보고 · 잠정' for m in months if m in records)
    if missing:
        status = '보관 관측 누락 ' + ', '.join(missing)
    elif published > cutoff or any(d > cutoff for d in dates):
        status = '기준일 이후 판본 제외'
    elif key == 'm2' and (prior < same_basis_from or dates != {published}
                          or any(records[m][3] != ref['release']['url'] for m in months)):
        status = 'M2 비교 판본 불일치'
    elif records[period][1] and records[period][1] != published:
        status = '발표판 불일치'
    else:
        def measured(m):
            v = records[m][0]
            if key in PRICE:
                # Round each YoY rate separately before comparing % points.
                return ((v / records[previous_year(m)][0] - 1) * 100).quantize(Decimal('0.1'), ROUND_HALF_UP)
            return v

        unit = '%' if key in PRICE else '십억 USD' if key == 'm2' else 'USD 백만'
        value, label = ref['display'].split(' ', 1)
        ok = (measured(prior) == before and measured(period) == after == Decimal(value)
              and after - before == pair['amount'] and label == unit
              and pair['unit'] == ('%p' if key in PRICE else unit))
        status = '일치' if ok else '수치·단위 불일치'
    # Dates only. Count each release once even if it restates many months.
    vintages = {r[1] for r in records.values() if r[1] and r[1] <= cutoff}
    windows = sum(any(c['start'] <= d < c['end'] for d in vintages) for c in index['sessionMap'])
    paired_windows = ''
    if key == 'm2':
        editions = set()
        for m, (_, pub, _, link) in records.items():
            prev = (date.fromisoformat(m + '-01') - timedelta(days=1)).isoformat()[:7]
            if (prev >= same_basis_from and prev in records and pub and pub <= cutoff and m < pub[:7]
                    and records[prev][1] == pub and records[prev][3] == link
                    and link == 'https://www.federalreserve.gov/releases/h6/' + pub.replace('-', '') + '/'):
                editions.add(pub)
        paired_windows = sum(any(c['start'] <= d < c['end'] for d in editions) for c in index['sessionMap'])
    return [index['symbol'], cutoff, key, prior, period, published, records.get(period, (None, ''))[1],
            '보고 · 잠정' if provisional else '보고', contract(key)[0], ref['release']['url'],
            '전년 동월비 1년 전과 비교' if cpi else change['basis'], len(vintages), windows, paired_windows, status]


if __name__ == '__main__':
    data = json.load(sys.stdin, parse_float=Decimal)
    with open(sys.argv[1], encoding='utf-8-sig', newline='') as f:
        history = load(f)
    rows = []
    for index in data['indices']:
        refs = [r for r in index['releases'] if r['id'] in IDS]
        if len(refs) != len(IDS) or {r['id'] for r in refs} != IDS:
            raise ValueError('Missing or duplicate release')
        rows.extend(check(index, r, history[r['id']], data['sameBasisFrom']) for r in refs)
    sys.stdout.write('\ufeff')
    writer = csv.writer(sys.stdout)
    writer.writerow(['지수', '전망 기준일', '지표', '비교 기준', '관측 기간', '공식 발표일', '보관 판본일',
                     '원자료 구분', '기관', '발표 출처', '비교 방식', '확인된 보관 판본일 수',
                     '구간 내 종료일 전 판본일이 있는 사례 수(모델 미반영)', 'M2 동일 기준·판본 연속 두 달 확인 사례 수', '표시값·변화량 대조'])
    writer.writerows(rows)
    if not rows or any(r[-1] != '일치' for r in rows):
        sys.exit('발표 자료 대조 보류 · CSV 확인 필요')
