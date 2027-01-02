"""Validate CFTC Futures Only archive against retained weeks, output private rows."""
import csv
import datetime as dt
import hashlib
from pathlib import Path
import json
import sys
import xlrd

source = 'https://www.cftc.gov/files/dea/history/fut_fin_xls_2026.zip'
archive = 'https://github.com/dadismad/la-gazzetta-di-kyiv/blob/159b922aad128571d0fa65e856cd897ef3ebeb09/data/cftc_financial_tiff.xls'
codes = {'13874A': 'ES', '209742': 'NQ'}


def extract(path, retained):
    with open(retained, encoding='utf-8-sig') as f:
        reader = csv.reader(f)
        header = next(reader)
        prior = {(r[3], r[2]): list(map(int, r[7:24])) for r in reader if r[3] in codes}
    if hashlib.sha256(Path(path).read_bytes()).hexdigest() != '2c07cac0d5da7fd6d3a48ffeaf6b873b982b28d1af1b99ea02aa7456156897e9':
        raise ValueError('unexpected archive edition')
    book = xlrd.open_workbook(path)
    sheet = book.sheet_by_index(0)
    if sheet.row_values(0)[:24] != header[:24] or len(prior) != 16:
        raise ValueError('TFF columns or retained weeks')
    weeks = {}
    for i in range(1, sheet.nrows):
        row = sheet.row_values(i)
        code = row[3]
        if code not in codes:
            continue
        date = xlrd.xldate_as_datetime(row[2], book.datemode).date()
        day = date.isoformat()
        if int(date.strftime('%y%m%d')) != row[1] or code in weeks.setdefault(day, {}):
            raise ValueError(day)
        if not all(isinstance(v, (float, int)) and int(v) == v and v >= 0 for v in row[7:24]):
            raise ValueError(day)
        for side in (0, 1):
            total = sum(row[k+side] + row[k+2] for k in range(8, 20, 3))
            if total != row[20+side] or total + row[22+side] != row[7]:
                raise ValueError((day, code, side))
        if prior.pop((code, day), row[7:24]) != row[7:24]:
            raise ValueError(('revision', code, day))
        weeks[day][code] = dict(oi=int(row[7]), long=int(row[11]), short=int(row[12]))
    dates = [(dt.date(2026, 1, 6) + dt.timedelta(weeks=i)).isoformat() for i in range(25)]
    if prior or sorted(weeks) != dates or any(set(w) != set(codes) for w in weeks.values()):
        raise ValueError('incomplete weekly pair')
    endpoint = json.loads(Path(retained).with_name('kyiv253.json').read_text())['positions_by_contract']
    for code, root in codes.items():
        row = endpoint[root]
        if row['report_date'][:10] != dates[-1] or weeks[dates[-1]][code] != dict(
                oi=row['total_open_interest'], long=row['asset_mgr_long'], short=row['asset_mgr_short']):
            raise ValueError('June endpoint mismatch')
    return dict(source=source, archive=archive, archived='2026-06-27', kind='보고',
                firstPublished=None, contracts=codes, weeks={d: weeks[d] for d in dates[8:-1]})


if __name__ == '__main__':
    print(json.dumps(extract(*sys.argv[1:]), ensure_ascii=False, indent=2))
