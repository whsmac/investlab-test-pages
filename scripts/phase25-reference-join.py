"""Enrich private replay diagnostics only. Never feed references to a forecast."""
import csv
import sys
from datetime import date
from pathlib import Path


def load(path):
    with Path(path).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def combine(inputs, references):
    evidence = {}
    for row in references:
        key = row['전망 기준일'], row['지수'], row['지표']
        source = row['공개 입력 또는 참고 출처']
        stamp = row['공개 자료 기준일']
        status = row['공개 자료 보고·추정']
        if key in evidence or not all([source, stamp, status]):
            raise ValueError(key)
        observed = stamp + '-01' if len(stamp) == 7 else stamp[:10]
        later = date.fromisoformat(observed) > date.fromisoformat(key[0])
        evidence[key] = {
            '별도 참고 출처': source,
            '참고 기준일': stamp,
            '참고 보고·추정': status,
            '참고 링크': row['공개 자료 링크'],
            '참고 시점': '기준일 이후 · 사후 전용' if later else '발행 당시 이용 여부 별도 확인 · 참고 전용',
        }
    seen = set()
    for row in inputs:
        key = row['기준일'], row['지수'], row['v3 지표']
        identity = key, row['기간']
        if identity in seen or key not in evidence:
            raise ValueError(identity)
        seen.add(identity)
        yield {**row, **evidence[key]}
    if len(evidence) != 47 * 2 or len(seen) != 4 * len(evidence) or any(
        {k for k, h in seen if h == period} != evidence.keys() for period in {h for _, h in seen}
    ):
        raise ValueError('두 지수의 47개 지표와 네 기간 대조 필요')


if __name__ == '__main__':
    rows = list(combine(load(sys.argv[1]), load(sys.argv[2])))
    sys.stdout.write('\ufeff')
    writer = csv.DictWriter(sys.stdout, fieldnames=list(rows[0]), quoting=csv.QUOTE_ALL)
    writer.writeheader()
    writer.writerows(rows)
