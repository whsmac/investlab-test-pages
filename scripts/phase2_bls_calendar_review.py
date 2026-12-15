"""Date-only reconciliation of pinned archive with bounded exchange schedule."""
import argparse, datetime as dt, json
from pathlib import Path
from phase2_macro_index_alignment import index_dates, require, day

def review(packet, dates):
    require(packet['format']=='INVESTLAB_BOUNDED_EXCHANGE_CALENDAR_RIGHTS_REVIEW_V1','format')
    c=packet['calendar']; lo=packet['scope']['start']; hi=packet['scope']['end']
    start=dt.date.fromisoformat(lo); end=dt.date.fromisoformat(hi)
    require(0<=(end-start).days<=1100,'range')
    all_days=[start+dt.timedelta(days=i) for i in range((end-start).days+1)]
    weekdays={d.isoformat() for d in all_days if d.weekday()<5}
    closed=set(c['closures']); early=set(c['earlyCloses'])
    require(len(closed)==len(c['closures']) and len(early)==len(c['earlyCloses']) and closed<=weekdays and early<=weekdays-closed,'holiday identity')
    expected=weekdays-closed
    out={}
    for t in ('NDX','SPX'):
        seq=dates[t]; require(all(day(x)==x for x in seq),'date')
        obs={x for x in seq if lo<=x<=hi}
        out[t]={'observed':len(obs),'missing':sorted(expected-obs),'extra':sorted(obs-expected),'earlyPresent':len(early&obs)}
    return {'days':len(all_days),'weekdays':len(weekdays),'weekends':len(all_days)-len(weekdays),'expected':len(expected),'years':{str(y):sum(d.startswith(str(y)) for d in expected) for y in range(start.year,end.year+1)},'series':out}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--review',required=True);p.add_argument('--index-archive',required=True);p.add_argument('--confirm-local-review',action='store_true');a=p.parse_args()
    if not a.confirm_local_review:p.error('explicit consent required')
    with Path(a.review).open('rb') as f:raw=f.read(1000001)
    require(len(raw)<=1000000,'review size')
    with Path(a.index_archive).open('rb') as f:z=f.read(2000001)
    print(json.dumps(review(json.loads(raw),index_dates(z,consent=True)),indent=2))
