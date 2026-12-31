"""Read-only date checks. Pipe phase25-tracker-audit.mjs DIR --session-map
into this script with the existing indicator-history.csv path as its argument.
Only aggregate counts leave the local archive. No backfill into the model.
"""
import csv
import json
import sys
from datetime import date
from decimal import Decimal
from urllib.parse import urlparse

NY = 'Federal Reserve Bank of New York'
CDX = 'Open-Sourced Rates Observatory, irates.today'
SERIES = {
    'us2y': ('U.S. Department of the Treasury', 'home.treasury.gov', '%', '보고', '최초 발표판 미확인'),
    'sofr': (NY, 'markets.newyorkfed.org', '%', '보고', '관측일과 공표일 구분 필요'),
    'on_rrp': (NY, 'markets.newyorkfed.org', 'USD 백만', '보고', '국채 담보 낙찰액과 잔액 구분'),
    'srf': (NY, 'markets.newyorkfed.org', 'USD 백만', '보고', '전체 낙찰액과 정규 사용액 구분'),
    'btc': ('Coin Metrics', 'community-api.coinmetrics.io', 'USD/BTC', '보고', '일말 기준과 장중가 구분'),
    'fear_greed': ('Alternative.me', 'api.alternative.me', '포인트', '보고', 'UTC 기준과 미국 마감 시각 구분'),
    'cdx_ig': (CDX, 'irates.today', 'bp', '추정', '거래 표본 중앙값 · 공식 종가 미확인'),
    'cdx_hy': (CDX, 'irates.today', 'bp', '추정', '등가 스프레드와 거래 가격 구분'),
}


def day(value):
    if date.fromisoformat(value).isoformat() != value:
        raise ValueError('Invalid observation date')
    return value


def read_history(stream):
    rows = csv.reader(stream, strict=True)
    if next(rows)[:8] != ['ID', '관측일·월', '확인된 발표일', '값', '단위', '보고·추정', '출처', '출처 경로']:
        raise ValueError('Unexpected archive columns')
    result = {key: {} for key in SERIES}
    for row in rows:
        if not row or row[0] not in SERIES:
            continue
        key, when, published, raw, unit, kind, source, url, _, _, scope = row
        provider, host, scale, category, _ = SERIES[key]
        value = Decimal(raw)
        if (day(when) in result[key] or not value.is_finite() or scope != '보관 조회 전용'
                or (source, urlparse(url).netloc, unit, kind) != (provider, host, scale, category)
                or urlparse(url).scheme != 'https' or (published and day(published) < when)):
            raise ValueError(f'{key}: invalid or duplicate observation on {when}')
        result[key][when] = value, published, url
    return result


def summarize(index, history, fred):
    cutoff = day(index['asOf'])
    pairs = set()
    for case in index['sessionMap']:
        start, prior, end = (day(case[k]) for k in ('start', 'prior', 'end'))
        if not start <= prior < end <= cutoff or (prior, end) in pairs:
            raise ValueError('Invalid session pair')
        pairs.add((prior, end))
    for key, records in history.items():
        source, _, unit, kind, reason = SERIES[key]
        available = {d: r for d, r in records.items() if d <= cutoff}
        matches = [(a, b) for a, b in pairs if a in available and b in available]
        first, last = min(available, default=''), max(available, default='')
        outside = sum(a < first or b > last for a, b in pairs)
        missing = sorted({d for a, b in pairs if first <= a and b <= last
                          for d in (a, b) if d not in available})
        # An end-day release without a timestamp is not proof of availability at close.
        dated = sum(all(available[d][1] and available[d][1] <= b for d in (a, b)) for a, b in matches)
        # H.15 republishes Treasury CMT. This is a consistency check only.
        common = available.keys() & fred.keys() if key == 'us2y' else set()
        conflicts = sorted(d for d in common if available[d][0] != fred[d])
        links = sorted({r[2] for r in available.values()})
        yield [index['symbol'], cutoff, key, source, ' | '.join(links), unit, kind,
               first, last, len(available),
               len(pairs), len(matches), dated, outside, len(pairs) - outside - len(matches),
               ' | '.join(missing), len(common) if key == 'us2y' else '',
               'https://fred.stlouisfed.org/data/DGS2' if key == 'us2y' else '',
               ' | '.join(conflicts), reason]


if __name__ == '__main__':
    data = json.load(sys.stdin, parse_float=Decimal)
    fred = {day(r['date']): r['value'] for r in data['dgs2']}
    if len(fred) != len(data['dgs2']):
        raise ValueError('Duplicate DGS2 observation')
    with open(sys.argv[1], encoding='utf-8-sig', newline='') as stream:
        history = read_history(stream)
    rows = [row for index in data['indices'] for row in summarize(index, history, fred)]
    sys.stdout.write('\ufeff')
    writer = csv.writer(sys.stdout)
    writer.writerow(['지수', '전망 기준일', '지표', '보관 출처', '원문', '단위', '보고/추정',
                     '첫 관측일', '끝 관측일', '관측 수', '유사 사례', '마지막 두 거래일 관측 일치',
                     '두 발표일 모두 종료일 이내(마감 시각 미확인)', '보관 기간 밖 사례', '기간 내 누락 사례',
                     '기간 내 누락 거래일', 'FRED DGS2 동일 날짜 수', 'DGS2 출처(2026-12-30 공개판·보고)', 'DGS2 값 불일치일',
                     '날짜 대조 전용 · 모델 제외 사유'])
    writer.writerows(rows)
