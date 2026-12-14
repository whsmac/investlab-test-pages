"""Offline cross-market research with predeclared nonoverlapping windows.
Supplied data only; no live fetch, causal claim, model approval or trading.
"""
import datetime as dt
import math
from statistics import median

STUDIES={'dollar-em':'percent','yield-homebuilders':'bp','oil-consumer':'percent','credit-breadth':'bp'}
def need(ok,msg):
    if not ok: raise ValueError(msg)
def day(s):
    d=dt.date.fromisoformat(s)
    need(d.isoformat()==s,'date format')
    return d
def number(x):
    return type(x) in (int,float) and math.isfinite(x) and abs(x)<=1e12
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
        rec={'anchor':anchor,'end':dates[i+H],'status':'pending','signal':None,'recovered':None,'sectorReturnPct':None,'relativeReturnPct':None}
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
        rec['signal']=drop(hist[-2])<threshold<=drop(hist[-1])
        window=dates[i:i+H+1]
        sv,bv=get(s,window,cutoff),get(b,window,cutoff)
        if sv is None or bv is None:rec['status']='outcome-missing-or-late';continue
        sr=100*(sv[-1]/sv[0]-1)
        rr=100*((sv[-1]/sv[0])/(bv[-1]/bv[0])-1)
        rec.update(status='included',sectorReturnPct=sr,relativeReturnPct=rr,recovered=sr>0 and rr>=recovery)
    included=[r for r in audit if r['status']=='included']
    groups={}
    for state,label in ((True,'signal'),(False,'control')):
        a=[r for r in included if r['signal'] is state]
        hits=sum(r['recovered'] for r in a)
        groups[label]={'n':len(a),'recovered':hits,'recoveryRate':hits/len(a) if a else None,'medianRelativeReturnPct':median(r['relativeReturnPct'] for r in a) if a else None}
    return {'study':kind,'plan':plan,'audit':audit,'groups':groups,'plannedCount':len(anchors),'includedCount':len(included),
            'falseDiscoveryRate':1-groups['signal']['recoveryRate'] if groups['signal']['n'] else None,
            'calendarVerified':False,'firstAvailableVerified':False,'rightsVerified':False,'preregisteredVerified':False,
            'causalityVerified':False,'actualPerformanceVerified':False,'modelEligible':False,'requests':0,'databaseWrites':0}
