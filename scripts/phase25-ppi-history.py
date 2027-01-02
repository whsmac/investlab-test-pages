"""Offline BLS final demand NSA. Revised observations for retrospective use only."""
import calendar, csv, re, sys
from datetime import datetime
from pathlib import Path

root = Path(sys.argv[1])
# econvitals/replication fb0a1da history/pce-tracking-backtest.csv
dates, sources = {}, {}
def add(month, day, source):
    dates.setdefault(month, set()).add(day)
    sources.setdefault(month, []).append(source+' '+(day or '취소'))

with (root/'macro-244/pce-tracking-backtest.csv').open() as f:
    for row in csv.DictReader(f):
        month, day = row['target_month'], row['ppi_release_date']
        if day:
            add(month, day, 'EconVitals')
# BLS-linked schedule, including changes during the federal funding lapse.
# Do not use a cancelled date or choose between conflicting calendars.
with (root/'macro-245/calendar.csv').open() as f:
    for row in csv.DictReader(f):
        if row['event_code'] != 'US_PPI' or row['publisher'] != 'BLS':
            continue
        day = row['date_local'] if row['status'] != 'cancelled' else ''
        add(row['reference_period'], day, row['source_url'])
source = Path('src/market/phase15-public-gap-followup.mjs').read_text()
reports = re.search(r'const ppiReportUrls=\[(.*?)\]', source)[1]
for i, raw in enumerate(re.findall(r'\d{8}', reports), 4):
    add(f'2026-{i:02}', datetime.strptime(raw,'%m%d%Y').date().isoformat(), '1.5 BLS')

audit = csv.writer(sys.stdout)
audit.writerow(['관측월','BLS 계열','정의','당월 자료','전년 자료','발표일 근거(재게시 일정 추정)','전년동월비(보고값 계산, %)','사후 모의 판정'])

for key, code in [('ppi_headline','WPUFD4'), ('ppi_core','WPUFD49104')]:
    with (root/'indicator-history.csv').open(encoding='utf-8-sig') as f:
        stored = {r[1]:r for r in csv.reader(f) if r[0]==key}
    levels = {k:float(r[3]) for k,r in stored.items()}
    # chrisconlon/ProfitsInflation cde406a proc_data/ppi.csv
    with (root/'macro-245/ppi.csv').open() as f:
        past = {y+'-'+m[1:]:float(v) for s,y,m,v,n in csv.reader(f)
                if s==code and m!='M13' and 'Preliminary' not in n}
    overlap = past.keys() & levels.keys()
    if len(overlap)<12 or any(past[k]!=levels[k] for k in overlap):
        raise ValueError(code+' overlap')
    start = min(levels)
    levels.update({k:v for k,v in past.items() if k<start})
    def origin(k):
        if k in stored:
            return '1.5 '+stored[k][5]+' '+stored[k][7]
        return 'ProfitsInflation 재게시 보고' if k in levels else '미확보'

    with (root/(key+'-245.csv')).open('w') as out:
        for month, days in sorted(dates.items()):
            y,m = map(int,month.split('-'))
            prior = f'{y-1}-{m:02}'
            reason = ('별도 발표 취소' if not all(days) else '발표일 충돌' if len(days)!=1
                      else '보고 지수 부족' if month not in levels or prior not in levels else '')
            audit.writerow([month, code, '식품·에너지 제외 대안' if key=='ppi_core' else '최종수요 전체',
                            origin(month), origin(prior), ' / '.join(sources[month]),
                            '' if reason else f'{(levels[month]/levels[prior]-1)*100:.1f}',
                            reason or '사후 모의용 · 발표 익일부터 비교 가능 · 최초 발표판 미검증'])
            if reason:
                continue
            end = calendar.monthrange(y,m)[1]
            yoy = (levels[month]/levels[prior]-1)*100
            print(f'{month}-{end},{next(iter(days))},{yoy:.1f}',file=out)
