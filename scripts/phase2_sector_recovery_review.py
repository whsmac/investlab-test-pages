"""Offline cross-market research with predeclared nonoverlapping windows.
Supplied data only; no live fetch, causal claim, model approval or trading.
"""
import datetime as dt
import math
from statistics import median
from collections import Counter

STUDIES={'dollar-em':'percent','yield-homebuilders':'bp','oil-consumer':'percent','credit-breadth':'bp'}
def need(ok,msg):
    if not ok: raise ValueError(msg)
def day(s):
    d=dt.date.fromisoformat(s)
    need(d.isoformat()==s,'date format')
    return d
def number(x):
    return type(x) in (int,float) and math.isfinite(x) and abs(x)<=1e12
def path_metrics(sv,bv,dates,recovery):
    """Same complete input paths; no calendar or source authentication."""
    def change(x,y):
        z=100*(x/y-1)
        need(number(z),'outcome ratio range')
        return z
    absolute=[change(v,sv[0]) for v in sv]
    benchmark=[change(v,bv[0]) for v in bv]
    relative=[change(v/sv[0],b/bv[0]) for v,b in zip(sv,bv)]
    peak=sv[0]; peak_idx=0; worst=0; worst_peak=0; trough=0
    for i,v in enumerate(sv):
        if v>peak:peak=v;peak_idx=i
        dd=change(v,peak)
        if dd<worst:worst=dd;worst_peak=peak_idx;trough=i
    recovered_at=next((i for i in range(1,len(sv)) if absolute[i]>0 and relative[i]>=recovery),None)
    regained=next((i for i in range(trough+1,len(sv)) if sv[i]>=sv[worst_peak]),None) if worst<0 else None
    return {'sectorReturnPct':absolute[-1],'benchmarkReturnPct':benchmark[-1],
            'relativeReturnPct':relative[-1],'maxDrawdownPct':worst,
            'drawdownPeakDate':dates[worst_peak] if worst<0 else None,
            'drawdownTroughDate':dates[trough] if worst<0 else None,
            'drawdownRecoveryDate':dates[regained] if regained is not None else None,
            'firstRecoveryDate':dates[recovered_at] if recovered_at is not None else None,
            'firstRecoveryObservations':recovered_at,
            'recovered':absolute[-1]>0 and relative[-1]>=recovery,
            'recoveryRetainedAtHorizon':None if recovered_at is None else absolute[-1]>0 and relative[-1]>=recovery}

def review(packet,*,local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review permission required')
    need(set(packet)=={'format','study','definitions','plan','sessions','driver','sector','benchmark'} and packet['format']=='INVESTLAB_SECTOR_RECOVERY_LOCAL_V1','schema')
    kind=packet['study'];need(kind in STUDIES,'study')
    defs=packet['definitions']
    need(set(defs)=={'driverId','driverUnit','sectorId','benchmarkId','returnBasis','currency'} and all(isinstance(v,str) and 0<len(v)<=150 for v in defs.values()),'definitions')
    need(len({defs['driverId'],defs['sectorId'],defs['benchmarkId']})==3 and defs['currency']=='USD' and defs['returnBasis'] in ('price','total-return'),'comparable definitions')
    need(defs['driverUnit']==('percent-level' if STUDIES[kind]=='bp' else ('USD-per-barrel' if kind=='oil-consumer' else 'index-points')),'driver units')
    plan=packet['plan']
    need(set(plan)=={'cutoff','anchors','lookback','horizon','declineThreshold','relativeRecoveryPct'},'plan')
    cutoff=day(plan['cutoff']); L,H=plan['lookback'],plan['horizon']
    need(type(L) is int and 2<=L<=240 and type(H) is int and 1<=H<=240,'window lengths')
    threshold,recovery=plan['declineThreshold'],plan['relativeRecoveryPct']
    need(number(threshold) and 0<threshold<=10000 and number(recovery) and 0<=recovery<=100,'thresholds')
    dates=packet['sessions'];need(isinstance(dates,list) and L+H+2<=len(dates)<=30000,'session count')
    parsed=[day(s) for s in dates]
    need(parsed==sorted(set(parsed)) and parsed[0]>=dt.date(1990,1,1) and all(d.weekday()<5 for d in parsed),'supplied session order')
    idx={d:i for i,d in enumerate(dates)}
    anchors=plan['anchors'];need(isinstance(anchors,list) and 0<len(anchors)<=5000 and anchors==sorted(set(anchors)) and all(d in idx for d in anchors),'anchor list')
    prev=-H-1
    for a in anchors:
        i=idx[a];need(i>=L+1 and i+H<len(dates) and i>prev+H,'nonoverlapping complete planned windows');prev=i
    def rows(key):
        a=packet[key];need(isinstance(a,list) and len(a)<=len(dates),'series length')
        out={}
        for r in a:
            need(set(r)=={'date','value','availableDate'} and r['date'] in idx and r['date'] not in out,'observation identity')
            need(day(r['availableDate'])>=day(r['date']),'availability chronology')
            v=r['value'];need(v is None or number(v),'numeric value')
            if key!='driver':need(v is None or v>0,'positive index level')
            if key=='driver' and kind=='dollar-em':need(v is None or v>0,'positive dollar index')
            out[r['date']]=r
        return out
    d,s,b=map(rows,('driver','sector','benchmark'))
    def get(series,dates,limit):
        out=[]
        for date in dates:
            r=series.get(date)
            if r is None or r['value'] is None or day(r['availableDate'])>=limit:return None
            out.append(r['value'])
        return out
    audit=[]
    for anchor in anchors:
        i=idx[anchor];ad=day(anchor)
        rec={'anchor':anchor,'end':dates[i+H],'status':'pending','signal':None,'recovered':None,'sectorReturnPct':None,'relativeReturnPct':None,'benchmarkReturnPct':None,'maxDrawdownPct':None,'drawdownPeakDate':None,'drawdownTroughDate':None,'drawdownRecoveryDate':None,'firstRecoveryDate':None,'firstRecoveryObservations':None,'recoveryRetainedAtHorizon':None,'driverPeakDate':None,'driverPeakValue':None,'driverPreviousDecline':None,'driverLatestDecline':None,'driverDeclineUnit':STUDIES[kind]}
        audit.append(rec)
        if ad>=cutoff or day(dates[i+H])>=cutoff:continue
        # Only observations strictly prior to anchor and available before anchor.
        hist=get(d,dates[i-L-1:i],ad)
        if hist is None:rec['status']='driver-missing-or-late';continue
        # Compare two adjacent declines against one fixed previously observed peak
        # from the first L-1 values; dropping a peak cannot create a crossing.
        peak=max(hist[:-2])
        if STUDIES[kind]=='percent' and peak<=0:rec['status']='nonpositive-driver-peak';continue
        drop=lambda v:(peak-v)*100 if STUDIES[kind]=='bp' else (peak-v)/peak*100
        before,latest=drop(hist[-2]),drop(hist[-1])
        if not number(before) or not number(latest):
            rec['status']='driver-numeric-range';continue
        rec.update(driverPeakDate=dates[i-L-1+hist[:-2].index(peak)],driverPeakValue=peak,driverPreviousDecline=before,driverLatestDecline=latest)
        rec['signal']=before<threshold<=latest
        window=dates[i:i+H+1]
        sv,bv=get(s,window,cutoff),get(b,window,cutoff)
        if sv is None or bv is None:rec['status']='outcome-missing-or-late';continue
        try:
            metrics=path_metrics(sv,bv,window,recovery)
        except (ValueError,OverflowError,ZeroDivisionError):
            rec['status']='outcome-numeric-range';continue
        rec.update(status='included',**metrics)
    included=[r for r in audit if r['status']=='included']
    groups={}
    for state,label in ((True,'signal'),(False,'control')):
        a=[r for r in included if r['signal'] is state]
        hits=sum(r['recovered'] for r in a)
        first=[r['firstRecoveryObservations'] for r in a if r['firstRecoveryObservations'] is not None]
        groups[label]={'n':len(a),'recovered':hits,'recoveryRate':hits/len(a) if a else None,'medianRelativeReturnPct':median(r['relativeReturnPct'] for r in a) if a else None,
                       'medianSectorReturnPct':median(r['sectorReturnPct'] for r in a) if a else None,
                       'medianBenchmarkReturnPct':median(r['benchmarkReturnPct'] for r in a) if a else None,
                       'medianMaxDrawdownPct':median(r['maxDrawdownPct'] for r in a) if a else None,
                       'firstRecoveryCount':len(first),'medianFirstRecoveryObservations':median(first) if first else None,
                       'recoveryThenLostCount':sum(r['recoveryRetainedAtHorizon'] is False for r in a)}
    coverage={label:dict(Counter(r['status'] for r in audit if r['signal'] is state)) for state,label in ((True,'signal'),(False,'control'),(None,'unclassified'))}
    a,b=groups['signal'],groups['control']
    comparison={'recoveryRateDifferencePctPoints':100*(a['recoveryRate']-b['recoveryRate']) if a['n'] and b['n'] else None,
                'medianRelativeReturnDifferencePctPoints':a['medianRelativeReturnPct']-b['medianRelativeReturnPct'] if a['n'] and b['n'] else None,
                'matchedControlsVerified':False,'independentSamplesVerified':False,'causalEffectVerified':False}
    return {'study':kind,'plan':plan,'audit':audit,'groups':groups,'plannedCount':len(anchors),'includedCount':len(included),
            'falseDiscoveryRate':1-groups['signal']['recoveryRate'] if groups['signal']['n'] else None,
            'coverage':coverage,'comparison':comparison,
            'calendarVerified':False,'firstAvailableVerified':False,'rightsVerified':False,'preregisteredVerified':False,
            'causalityVerified':False,'actualPerformanceVerified':False,'modelEligible':False,'requests':0,'databaseWrites':0}
