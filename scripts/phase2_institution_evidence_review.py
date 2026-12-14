"""Local evidence metadata review, not a forecast/holdings data acquisition or trading engine."""
import datetime as dt
import re
from decimal import Decimal
from urllib.parse import urlsplit

def need(ok,msg):
    if not ok: raise ValueError(msg)
def day(s):
    need(isinstance(s,str),'date type')
    d=dt.date.fromisoformat(s)
    need(d.isoformat()==s,'date format')
    return d
def text(s):
    return isinstance(s,str) and 0<len(s)<=500 and s.strip()==s
def safe_url(s,host):
    need(text(s),'URL')
    u=urlsplit(s)
    need(u.scheme=='https' and u.netloc==host and not u.query and not u.fragment,'source URL')
    return u.path
def review(packet,cutoff,*,local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review required')
    end=day(cutoff)
    need(packet.get('format')=='INVESTLAB_INSTITUTION_EVIDENCE_SAMPLES_V1','format')
    need(all(packet.get(k) is False for k in ('historyComplete','firstAvailableVerified','rightsVerified','modelEligible')),'packet gates')
    forecasts=packet['forecasts'];filings=packet['filings']
    need(isinstance(forecasts,list) and isinstance(filings,list) and len(forecasts)<=500 and len(filings)<=500,'record bounds')
    fs=[];seen=set()
    for r in forecasts:
        need(set(r)=={'id','providerId','department','ticker','targetYear','targetPrecision','unit','scenario','value','publicArticleDate','quotedReferenceDate','sourceUrl','documentKind'},'forecast fields')
        need(all(text(r[k]) for k in ('id','providerId','department','scenario')) and r['id'] not in seen,'forecast identity')
        seen.add(r['id'])
        need(r['providerId']=='goldman-sachs' and r['department']=='Goldman Sachs Research' and r['ticker']=='SPX' and r['targetPrecision']=='year-end' and r['unit']=='index_points' and r['documentKind']=='publisher-public-summary','sample scope')
        d=day(r['publicArticleDate']);ref=day(r['quotedReferenceDate'])
        need(ref<=d and type(r['targetYear']) is int and d.year<=r['targetYear']<=2100,'forecast chronology')
        need(type(r['value']) in (int,float) and 0<r['value']<1e7,'forecast value')
        need(safe_url(r['sourceUrl'],'www.goldmansachs.com').startswith('/insights/articles/'),'publisher path')
        # Only date precision: exclude same-day from historical candidate view.
        if d<end:fs.append(r)
    revisions=[]
    groups={}
    for r in fs:
        k=tuple(r[x] for x in ('providerId','department','ticker','targetYear','targetPrecision','unit','scenario'))
        groups.setdefault(k,[]).append(r)
    for group in groups.values():
        ordered=sorted(group,key=lambda r:r['publicArticleDate'])
        for a,b in zip(ordered,ordered[1:]):
            # Do not treat two articles on the same day as an ordered revision.
            if a['publicArticleDate']==b['publicArticleDate'] or sum(r['publicArticleDate'] in (a['publicArticleDate'],b['publicArticleDate']) for r in ordered)!=2:continue
            delta=Decimal(str(b['value']))-Decimal(str(a['value']))
            revisions.append({'fromId':a['id'],'toId':b['id'],'pointsChange':str(delta),'targetChangePct':str(round(100*delta/Decimal(str(a['value'])),4)),'historyComplete':False,'performanceVerified':False})
    visible=[];acc=set()
    for r in filings:
        need(set(r)=={'id','filer','cik','accession','form','periodEnd','filingDate','acceptedTimeDisplayed','sourceIndexUrl','valueUnitRule','holdingsRead'},'filing fields')
        need(all(text(r[k]) for k in ('id','filer')) and r['id'] not in seen,'filing identity')
        seen.add(r['id'])
        cik=r['cik'];ac=r['accession']
        need(isinstance(cik,str) and re.fullmatch(r'\d{10}',cik) and int(cik)>0 and isinstance(ac,str) and re.fullmatch(r'\d{10}-\d{2}-\d{6}',ac) and ac not in acc,'accession/CIK')
        acc.add(ac)
        p,d=day(r['periodEnd']),day(r['filingDate'])
        need((p.month,p.day) in ((3,31),(6,30),(9,30),(12,31)) and p<=d and r['form']=='13F-HR','filing chronology')
        t=dt.datetime.strptime(r['acceptedTimeDisplayed'],'%Y-%m-%d %H:%M:%S')
        need(t.strftime('%Y-%m-%d %H:%M:%S')==r['acceptedTimeDisplayed'] and t.date()==d,'displayed acceptance date')
        prefix='/Archives/edgar/data/'+str(int(cik))+'/'+ac.replace('-','')+'/'+ac+'-index.'
        need(safe_url(r['sourceIndexUrl'],'www.sec.gov') in (prefix+'htm',prefix+'html'),'index path')
        expected='USD' if d>=dt.date(2023,1,3) else 'USD_THOUSANDS'
        need(r['valueUnitRule']==expected and r['holdingsRead'] is False,'unit/coverage gate')
        if d<end:visible.append({'id':r['id'],'filer':r['filer'],'cik':cik,'periodEnd':r['periodEnd'],'filingDate':r['filingDate'],'reportLagCalendarDays':(d-p).days,'holdingsRead':False})
    return {'visibleForecastIds':[r['id'] for r in fs],'observedRevisions':revisions,'visibleFilingMetadata':visible,'forecastActionPairs':[],'reason':'No verified same decision-making entity, exposure, holdings reconciliation or action timing','historyComplete':False,'firstAvailableVerified':False,'tradeInference':False,'performanceVerified':False,'modelEligible':False,'requests':0,'databaseWrites':0}
