"""Cross-check dated decisions without adding holds to the effective-change series."""
import csv
import re
import sys
from datetime import date, timedelta
from fractions import Fraction
from pathlib import Path

source = 'https://api.github.com/repositories/1146196464/git/blobs/d9d197f6dc8967eb9a1ef83ee3f93e8236ea068a'
decision = re.compile(
    r'Committee decided(?: today)? to (maintain|keep|raise|lower) the target range for the federal funds rate '
    r'(?:by [0-9/.-]+ percentage points?,? )?(?:at|to) ([0-9/.-]+) to ([0-9/.-]+) percent'
)


def rate(text):
    return sum(map(Fraction, text.split('-')))


def compare(folder):
    with (folder / 'policy-242.csv').open() as saved:
        limits = {date.fromisoformat(day): (rate(lo), rate(hi)) for day, lo, hi in csv.reader(saved)}
    seen = set()
    with (folder / 'fomc316.csv').open() as statements:
        for row in csv.DictReader(statements):
            day = date.fromisoformat(row['date'])
            if day < min(limits):
                continue
            text = ' '.join(row['statement'].replace('‑', '-').split())
            found = decision.findall(text)
            if len(found) != 1:
                continue
            if day in seen or not row['url'].startswith('https://www.federalreserve.gov/'):
                raise ValueError(day)
            seen.add(day)
            action, lo, hi = found[0]
            effective = max(d for d in limits if d <= day + timedelta(days=1))
            same = limits[effective] == (rate(lo), rate(hi)) and rate(hi) - rate(lo) == Fraction(1, 4)
            same &= (effective < day) == (action in ('keep', 'maintain'))
            yield day, action, lo, hi, effective, '일치' if same else '대조 보류', '보고·재게시', row['url'], source
    if not seen:
        raise ValueError('결정문 추출 확인')


if __name__ == '__main__':
    out = csv.writer(sys.stdout)
    out.writerow(['발표일', '결정', '하한', '상한', '저장 효력일', '대조', '구분', '원출처', '재게시'])
    out.writerows(compare(Path(sys.argv[1])))
