"""BLS release index and vintage calendar cross-check. No PPIACO levels."""
import calendar
import csv
from datetime import datetime
from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
folder = root / 'ppi315'
links = {}
for stamp, label in re.findall(r'ppi_(\d{8})\.htm">([A-Za-z]+ \d{4}) Producer Price Index', (folder/'bls.txt').read_text().replace('&nbsp;', ' ')):
    month = datetime.strptime(label, '%B %Y').strftime('%Y-%m')
    day = datetime.strptime(stamp, '%m%d%Y').date().isoformat()
    if links.setdefault(month, day) != day:
        raise ValueError(month)
with (folder/'vintage.csv').open() as f:
    vintage = {}
    for row in csv.DictReader(f):
        key, day = row['period_start_date'][:7], row['realtime_start_date']
        if vintage.setdefault(key, day) != day:
            raise ValueError(key)
required = {f'{y}-{m:02}' for y in range(2014, 2027) for m in range(1, 13)
            if (y, m) <= (2026, 2) and (y, m) != (2025, 10)}
if required - links.keys():
    raise ValueError('BLS 발표 목록 누락')
evidence = []
for key, series in [('ppi_headline','WPUFD4'), ('ppi_core','WPUFD49104')]:
    with (root/(key+'-245.csv')).open() as f:
        rows = {d[:7]:(d,day,v) for d,day,v in csv.reader(f)}
    with (root/'macro-245/ppi.csv').open() as f:
        levels = {y+'-'+m[1:]:float(v) for s,y,m,v,n in csv.reader(f)
                  if s==series and m!='M13' and 'Preliminary' not in n}
    for month, day in links.items():
        if month not in required:
            continue
        if vintage.get(month)!=day or day[:7]<=month:
            raise ValueError(month)
        previous = rows.get(month, ('','',''))[1]
        if month in rows:
            d,_,v=rows[month]
        else:
            y,m=map(int,month.split('-'))
            d=month+'-'+str(calendar.monthrange(y,m)[1])
            v=f'{100*(levels[month]/levels[f"{y-1}-{m:02}"]-1):.1f}'
        url = 'https://www.bls.gov/news.release/archives/ppi_'+datetime.fromisoformat(day).strftime('%m%d%Y')+'.htm'
        evidence.append([series, month, previous, day, vintage[month], url, v, '보고 지수 전년동월비 계산 · 사후 모의'])
        rows[month]=(d,day,v)
    if '2025-10' in rows or len(rows)!=154:
        raise ValueError('발표 누락·취소 확인')
    with (folder/(key+'.csv')).open('w') as f:
        csv.writer(f).writerows(sorted(rows.values()))

with (folder/'evidence.csv').open('w', encoding='utf-8-sig') as f:
    out = csv.writer(f)
    out.writerow(['계열','관측월','기존 사용일','BLS 발표일','빈티지 날짜','BLS 링크','전년동월비(%)','구분'])
    out.writerows(evidence)
