"""Join an Alternative.me archive to the retained 1.5 observations, privately."""
import csv
import sys
from datetime import date
from pathlib import Path


def observations(path, retained):
    result = {}
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            if retained:
                if row['ID'] != 'fear_greed':
                    continue
                if (row['출처'], row['단위'], row['보고·추정']) != ('Alternative.me', '포인트', '보고'):
                    raise ValueError('1.5 심리지수 정의 확인')
                day, raw = row['관측일·월'], row['값']
            else:
                day, raw = row['date'], row['value']
            day = date.fromisoformat(day)
            if day in result or not 0 <= int(raw) <= 100:
                raise ValueError(day)
            result[day] = int(raw)
    return result


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    public = observations(Path(sys.argv[2]), False)
    stored = observations(folder / 'indicator-history.csv', True)
    common = public.keys() & stored.keys()
    if not common or min(stored) not in common or any(public[d] != stored[d] for d in common):
        raise ValueError('공통 관측일·수치 대조 필요')
    prefix = {d: v for d, v in public.items() if d < min(stored)}
    with (folder / 'sentiment-241.csv').open('w', newline='') as out:
        csv.writer(out).writerows(sorted((prefix | stored).items()))
    print(len(prefix), len(common), len(stored))
