"""Local CFTC TFF sample reconciliation; no source fetch or model promotion."""
import datetime as dt
import re
from decimal import Decimal
from urllib.parse import urlsplit

MARKETS={'209742':'NQ','13874A':'ES','097741':'6J'}
CATEGORIES=('dealer','asset-manager','leveraged-funds','other-reportables','nonreportable')
def need(ok,msg):
    if not ok: raise ValueError(msg)
def day(s):
    need(isinstance(s,str),'date type')
    d=dt.date.fromisoformat(s)
    need(d.isoformat()==s,'date format')
    return d
def integer(v):
    return type(v) is int and 0<=v<=10**10
def review(packet,cutoff,*,local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review required')
    asof=day(cutoff)
    need(packet.get('format')=='INVESTLAB_TFF_SOURCE_SAMPLE_V1','format')
    need(all(packet.get(k) is False for k in ('firstAvailableVerified','rightsVerified','modelEligible','historyComplete')),'packet gates')
    rows=packet['records']
    need(isinstance(rows,list) and 0<len(rows)<=5000,'record bounds')
    out=[];seen=set()
    for r in rows:
        need(set(r)=={'marketCode','root','scope','observationDate','scheduledReleaseDate','reviewedDate','sourceUrl','openInterest','positions'},'row schema')
        code=r['marketCode'];scope=r['scope']
        need(code in MARKETS and r['root']==MARKETS[code] and scope in ('futures-only','futures-options-combined'),'market scope')
        obs,release,reviewed=map(day,(r['observationDate'],r['scheduledReleaseDate'],r['reviewedDate']))
        need(dt.date(2006,6,13)<=obs<release<=reviewed,'date chronology')
        key=(code,scope,obs)
        need(key not in seen,'duplicate observation');seen.add(key)
        u=urlsplit(r['sourceUrl'])
        need(u.scheme=='https' and u.netloc=='www.cftc.gov' and not u.query and not u.fragment and
             (u.path==('/dea/futures/financial_lf.htm' if scope=='futures-only' else '/dea/options/financial_lof.htm') or
              u.path.startswith('/sites/default/files/files/dea/cotarchives/')),'source path')
        oi=r['openInterest'];pos=r['positions']
        need(integer(oi) and oi>0 and isinstance(pos,dict) and set(pos)==set(CATEGORIES),'position scope')
        longs=shorts=0;net={}
        for k in CATEGORIES:
            v=pos[k]
            need(isinstance(v,list) and len(v)==(2 if k=='nonreportable' else 3) and all(integer(x) for x in v),'position quantity')
            l,s=v[:2];spread=v[2] if len(v)==3 else 0
            longs+=l+spread;shorts+=s+spread;net[k]=l-s
        need(longs==shorts==oi and sum(net.values())==0,'open interest reconciliation')
        # Scheduled release is not evidence of actual historical availability.
        if release<asof and reviewed<=asof:
            out.append({'marketCode':code,'root':r['root'],'scope':scope,'observationDate':obs.isoformat(),
                        'scheduledReleaseDate':release.isoformat(),'openInterest':oi,'netPositions':net,
                        'leveragedNetPctOfOI':str(round(Decimal(net['leveraged-funds'])*100/Decimal(oi),4)),
                        'openInterestReconciled':True,'firstAvailableVerified':False})
    return {'candidateRows':out,'excludedByDate':len(rows)-len(out),'firstAvailableVerified':False,
            'sourceIndependentlyVerified':False,'rightsVerified':False,'modelEligible':False,
            'directionInferred':False,'backtestEligible':False,'requests':0,'databaseWrites':0}
