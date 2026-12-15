"""Reproduce A-01 476/477 local descriptive aggregates from existing Board CSVs only."""
import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path
from statistics import correlation
from phase2_direct_csv import PROFILES, parse, need

CREDIT = {
    'B1001NCBA': 'Bank credit',
    'B1020NCBA': 'Loans and leases in bank credit',
    'B1023NCBA': 'Commercial and industrial loans',
}
def credit_profile(code):
    return ('fed-column', ('FRB_H8 (1).csv',), 'H8/H8/'+code,
            CREDIT[code]+', all commercial banks, seasonally adjusted', 'Currency', 1e6, 'USD', 'day')
def previous_year(month):
    return f'{int(month[:4])-1:04d}'+month[4:]
def monthly(raw, profile, through):
    rows = parse(raw, profile)
    need(all(d <= through for d, _, _ in rows), 'observation after cutoff')
    rows = [(d, v) for d, _, v in rows if d >= '2000-01-01']
    need(bool(rows) and all(v is not None and v > 0 for _, v in rows), 'missing/nonpositive observation')
    if profile[-1] == 'day':
        days = [dt.date.fromisoformat(d) for d, _ in rows]
        need(all(d.weekday() == 2 for d in days) and all((b-a).days == 7 for a,b in zip(days,days[1:])), 'weekly gap or non-Wednesday')
    result = {d[:7]:(d,v) for d,v in rows}
    months = list(result)
    def index(m): return int(m[:4])*12+int(m[5:7])
    need(all(index(b)-index(a)==1 for a,b in zip(months,months[1:])), 'monthly gap')
    return result
def growth(rows):
    return {m:(v/rows[previous_year(m)][1]-1)*100 for m,(_,v) in rows.items() if previous_year(m) in rows}
def compare(a,b):
    x,y=growth(a),growth(b)
    months=sorted(x.keys() & y.keys())
    need(len(months)>=36,'insufficient common months')
    def summary(ks):
        pairs=[(x[k],y[k]) for k in ks]
        counts=[sum(u>0 and v>0 for u,v in pairs),sum(u<0 and v<0 for u,v in pairs),
                sum(u>0 and v<0 for u,v in pairs),sum(u<0 and v>0 for u,v in pairs),
                sum(u==0 or v==0 for u,v in pairs)]
        return {'n':len(ks),'first':ks[0],'last':ks[-1],'pearson':correlation(*zip(*pairs)),
                'directionCounts':counts}
    k=months[-1]
    return {'full':summary(months),'recent':summary(months[-36:]),
            'latest':{'month':k,'m2YoYPct':x[k],'otherYoYPct':y[k],
                      'otherDate':b[k][0],'otherLagDate':b[previous_year(k)][0]}}
def joint_liquidity(data):
    """Window-bounded direction, month-to-month growth slowdown and persistence, not risk scores."""
    keys=('M2','FED_ASSETS','B1001NCBA')
    series={k:growth(data[k]) for k in keys}
    months=sorted(set.intersection(*(set(v) for v in series.values())))
    need(len(months)>=36,'insufficient common months')
    def index(m): return int(m[:4])*12+int(m[5:7])
    need(all(index(b)-index(a)==1 for a,b in zip(months,months[1:])), 'common month gap')
    def summary(ks):
        rows=[(k,[series[s][k] for s in keys]) for k in ks]
        histogram=[0]*4; episodes=[]; run=[]
        def close_run():
            if run:
                episodes.append({'first':run[0],'last':run[-1],'months':len(run),
                                 'touchesWindowStart':run[0]==ks[0],'touchesWindowEnd':run[-1]==ks[-1]})
                run.clear()
        for k,values in rows:
            n=sum(v<0 for v in values);histogram[n]+=1
            if n>=2:run.append(k)
            else:close_run()
        close_run()
        counts=[sum(y<x for x,y in zip(a[1],b[1])) for a,b in zip(rows,rows[1:])]
        return {'n':len(ks),'first':ks[0],'last':ks[-1],
                'negativeCountHistogram':histogram,'episodes':episodes,
                'changePairs':len(counts),'allThreeGrowthRatesSlowed':counts.count(3),
                'atLeastTwoGrowthRatesSlowed':sum(n>=2 for n in counts)}
    return {'full':summary(months),'recent':summary(months[-36:]),
            'series':list(keys),'classification':'descriptive-only','riskScore':None,
            'firstAvailableVerified':False,'predictiveResults':None,'modelEligible':False}
def review(root,through,*,consent=False):
    need(consent is True,'explicit local consent required')
    need(dt.date.fromisoformat(through).isoformat()==through and through>='2000-01-01','invalid cutoff')
    profiles={'M2':PROFILES['I01'],'FED_ASSETS':PROFILES['I02'],**{c:credit_profile(c) for c in CREDIT}}
    data={}; hashes={}
    for key, profile in profiles.items():
        name=profile[1][0]
        raw=(root/name).read_bytes()
        hashes[name]=hashlib.sha256(raw).hexdigest()
        data[key]=monthly(raw,profile,through)
    return {'classification':'retrospective-descriptive-only','sha256':hashes,
            'results':{k:compare(data['M2'],v) for k,v in data.items() if k!='M2'},
            'jointLiquidity':joint_liquidity(data),
            'firstAvailableVerified':False,'modelEligible':False,'predictiveResults':None,
            'rawPublished':False,'requests':0,'databaseWrites':0}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path);p.add_argument('--through',required=True)
    p.add_argument('--consent',action='store_true')
    a=p.parse_args();print(json.dumps(review(a.root,a.through,consent=a.consent),indent=2))
