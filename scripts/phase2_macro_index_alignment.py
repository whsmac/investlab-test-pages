"""Local date coverage audit. No prices, returns, publication or network."""
import argparse, collections, datetime as dt, hashlib, io, json, stat, zipfile
from pathlib import Path
from phase2_macro_upload_review import treasury, bls, require
PIN='baf385fd4253c26d60c35a82e79cd7c52074c9146a62fdeb05329707a46b099f'
def day(x):
    require(isinstance(x,str),'date type')
    d=dt.date.fromisoformat(x)
    require(d.isoformat()==x and d.weekday()<5,'date or weekday')
    return x
def index_dates(raw, *, consent=False):
    require(consent is True and isinstance(raw,bytes) and 0<len(raw)<=2000000,'consent or archive size')
    require(hashlib.sha256(raw).hexdigest()==PIN,'existing archive digest')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        info=z.infolist()
        require(len(info)==7 and len({x.filename for x in info})==7 and sum(x.file_size for x in info)<=3000000 and all(not x.flag_bits&1 and not stat.S_ISLNK(x.external_attr>>16) for x in info),'archive members')
        require(z.testzip() is None,'CRC')
        p=json.loads(z.read('research/history.json'))
    require(p['format']=='INVESTLAB_PATTERN_RESEARCH_V1' and p['source']=='Yahoo Finance unofficial chart endpoint' and p['asOf']=='2026-12-04','catalog scope')
    out={}
    for t in ('NDX','SPX'):
        s=p['series'][t]
        require(s['ticker']==t and s['priceBasis']=='index_close' and s['status']=='ok','index identity')
        a=[day(x['date']) for x in s['rows']]
        require(len(a)==s['count']==5032 and a==sorted(set(a)) and a[0]==s['first']=='2006-12-04' and a[-1]==s['last']=='2026-12-04','index coverage')
        out[t]=set(a)
    return out
def align(n,r,u,idx):
    for a in [n,r,idx['NDX'],idx['SPX']]:
        require(bool(a) and all(day(x)==x for x in a),'date coverage')
    i=set(idx['NDX'])&set(idx['SPX']);y=set(n)&set(r)
    require(bool(i) and bool(y),'common source dates')
    lo,hi=min(y),max(y); window={d for d in i if lo<=d<=hi};c=sorted(i&y)
    require(bool(c),'no intersection')
    months=sorted({d[:7] for d in c})
    month_rows=[]
    for m in months:
        ylast=max(d for d in y if d.startswith(m))
        clast=max(d for d in c if d.startswith(m))
        month_rows.append({'month':m,'commonDays':sum(d.startswith(m) for d in c),'yieldLast':ylast,'commonLast':clast,'lastYieldDateMatched':ylast==clast,'unemploymentNumeric':u.get(m) is not None})
    im={d[:7] for d in i}
    return {'format':'INVESTLAB_MACRO_INDEX_DATE_ALIGNMENT_V1','classification':'observed-date-coverage-only','indexCommonDates':len(i),'indexFirst':min(i),'indexLast':max(i),'yieldCommonDates':len(y),'indexDatesInYieldRange':len(window),'commonDates':len(c),'first':c[0],'last':c[-1],'yieldOnlyWithinIndexRange':sorted(d for d in y-i if min(i)<=d<=max(i)),'yieldAfterIndexCutoff':sorted(d for d in y if d>max(i)),'indexOnlyWithinYieldRange':sorted(window-y),'months':month_rows,'numericUnemploymentCommonMonths':sum(x['unemploymentNumeric'] for x in month_rows),'unemploymentIndexCalendarMonths':len(im&set(u)),'unemploymentIndexNumericMonths':len(im&{m for m,v in u.items() if v is not None}),'officialCalendarVerified':False,'sourceRightsVerified':False,'firstAvailableVerified':False,'actualMarketReturns':None,'actualPredictiveResults':None,'modelEligible':False,'newProviderRequests':0,'databaseWrites':0}
def review(nraw,rraw,braw,zraw,*,consent=False):
    require(consent is True,'local consent required')
    n=treasury(nraw,'nominal');r=treasury(rraw,'real');u,_=bls(braw)
    return align(n,r,u,index_dates(zraw,consent=True))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--nominal',required=True);p.add_argument('--real',required=True);p.add_argument('--unemployment',required=True);p.add_argument('--index-archive',required=True);p.add_argument('--confirm-local-review',action='store_true');a=p.parse_args()
    if not a.confirm_local_review:p.error('explicit local review required')
    def read(s,limit):
        with Path(s).open('rb') as f:return f.read(limit+1)
    print(json.dumps(review(read(a.nominal,8000000),read(a.real,8000000),read(a.unemployment,4000000),read(a.index_archive,2000000),consent=True),indent=2))
