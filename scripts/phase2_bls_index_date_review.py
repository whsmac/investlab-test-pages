"""Offline BLS archive date coverage and direction sensitivity; never use prices."""
import argparse,bisect,json
from pathlib import Path
from phase2_macro_index_alignment import index_dates,day,require

def review(packet, dates):
    require(packet['format']=='INVESTLAB_BLS_ARCHIVE_VINTAGE_REVIEW_V1','archive format')
    rows=packet['rows']
    require([r['month'] for r in rows]==[f'{2024+i//12}-{1+i%12:02}' for i in range(35)],'month coverage')
    require([r['month'] for r in rows if r['headlineTenthsPercent'] is None]==['2025-10'],'missing month')
    dates=sorted(set(dates))
    require(bool(dates) and all(day(d)==d for d in dates),'date coverage')
    coverage=[]; pairs=[]
    for i,r in enumerate(rows):
        v=r['headlineTenthsPercent']
        if v is None: continue
        require(type(v) is int and type(r['snapshotMinusArchiveTenthsPp']) is int,'numeric value')
        d=r['embargoDate']; day(d)
        pos=bisect.bisect_left(dates,d); nxt=bisect.bisect_right(dates,d)
        coverage.append(dict(month=r['month'],date=d,same=pos<len(dates) and dates[pos]==d,prior=dates[pos-1] if pos else None,next=dates[nxt] if nxt<len(dates) else None,nextFive=dates[nxt:nxt+5],full5=len(dates[nxt:nxt+5])==5))
        if i and rows[i-1]['headlineTenthsPercent'] is not None:
            a=rows[i-1]; h=v-a['headlineTenthsPercent']; s=h+r['snapshotMinusArchiveTenthsPp']-a['snapshotMinusArchiveTenthsPp']
            pairs.append(dict(month=r['month'],archiveChangeTenthsPp=h,snapshotChangeTenthsPp=s))
    def sign(v): return (v>0)-(v<0)
    def count(k): return dict(up=sum(x[k]>0 for x in pairs),flat=sum(x[k]==0 for x in pairs),down=sum(x[k]<0 for x in pairs))
    diffs=[x for x in pairs if sign(x['archiveChangeTenthsPp'])!=sign(x['snapshotChangeTenthsPp'])]
    return {'coverage':{'published':len(coverage),'sameDate':sum(r['same'] for r in coverage),'priorObservation':sum(r['prior'] is not None for r in coverage),'followingFive':sum(r['full5'] for r in coverage),'exceptions':[r for r in coverage if not r['same'] or not r['full5']]},'direction':{'pairs':len(pairs),'magnitudeDifferences':sum(x['archiveChangeTenthsPp']!=x['snapshotChangeTenthsPp'] for x in pairs),'directionDifferences':len(diffs),'archive':count('archiveChangeTenthsPp'),'snapshot':count('snapshotChangeTenthsPp'),'differences':diffs,'missingMonth':'2025-10','comparisonExcludedMonths':['2024-01','2025-10','2025-11']},'gates':{'officialCalendarVerified':False,'sourceRightsVerified':False,'historicalFirstAvailableVerified':False,'actualMarketReturns':None,'actualPredictiveResults':None,'modelEligible':False,'rawPricesPublished':False,'newProviderRequests':0,'databaseWrites':0,'requirementsPromoted':0}}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--bls-review',required=True);p.add_argument('--index-archive',required=True);p.add_argument('--confirm-local-review',action='store_true');a=p.parse_args()
    if not a.confirm_local_review:p.error('explicit local review required')
    with Path(a.bls_review).open('rb') as f: raw=f.read(1000001)
    require(len(raw)<=1000000,'review size')
    with Path(a.index_archive).open('rb') as f: z=f.read(2000001)
    idx=index_dates(z,consent=True)
    print(json.dumps(review(json.loads(raw),idx['NDX']&idx['SPX']),indent=2))
