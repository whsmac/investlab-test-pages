"""Offline, consent-gated review of the three 2026 macro uploads. No network or writes."""
import csv, datetime as dt, hashlib, io, json, re
from decimal import Decimal
from pathlib import Path
from statistics import mean
NOMINAL=['date','1 mo','1.5 mo','2 mo','3 mo','4 mo','6 mo','1 yr','2 yr','3 yr','5 yr','7 yr','10 yr','20 yr','30 yr']
REAL=['date','5 yr','7 yr','10 yr','20 yr','30 yr']
def require(ok,msg):
    if not ok: raise ValueError(msg)
def treasury(raw,kind):
    require(kind in ('nominal','real') and isinstance(raw,bytes) and 0<len(raw)<=8000000,'kind or size')
    rows=list(csv.reader(io.StringIO(raw.decode('utf-8-sig'),newline=''),strict=True))
    require(2<=len(rows)<=30007,'rows')
    header=[x.strip().lower() for x in rows[0]]
    header=['1.5 mo' if x=='1.5 month' else x for x in header]
    require(header==(NOMINAL if kind=='nominal' else REAL),'header')
    out={};prev=''
    for row in rows[1:]:
        require(len(row)==len(header) and re.fullmatch(r'\d{2}/\d{2}/\d{4}',row[0]),'row')
        d=dt.datetime.strptime(row[0],'%m/%d/%Y').date();k=d.isoformat()
        require('2026-01-01'<=k<='2026-12-14' and k>prev and d.weekday()<5,'date')
        require(all(re.fullmatch(r'[+-]?\d+(?:\.\d{1,2})?',x) for x in row[1:]),'numeric or missing')
        values=[Decimal(x) for x in row[1:]]
        require(all(-100<=x<=100 and (kind=='real' or x>=0) for x in values),'range')
        out[k]=dict(zip(header[1:],values));prev=k
    return out
def unique(pairs):
    result={}
    for k,v in pairs:
        require(k not in result,'duplicate JSON property');result[k]=v
    return result
def bls(raw):
    require(isinstance(raw,bytes) and 0<len(raw)<=4000000,'BLS size')
    obj=json.loads(raw,object_pairs_hook=unique);require(obj['status']=='REQUEST_SUCCEEDED' and obj['message']==[],'BLS status')
    series=obj['Results']['series'];require(len(series)==1 and series[0]['seriesID']=='LNS14000000','BLS identity')
    out={};foot={}
    for x in series[0]['data']:
        y,p,v=x['year'],x['period'],x['value'];require(re.fullmatch(r'\d{4}',y) and re.fullmatch(r'M(0[1-9]|1[0-2])',p),'month')
        k=y+'-'+p[1:];require('2024-01'<=k<='2026-11' and k not in out,'scope or duplicate')
        require(v=='-' or re.fullmatch(r'\d+(?:\.\d+)?',v),'value');out[k]=None if v=='-' else Decimal(v)
        require(out[k] is None or 0<=out[k]<=100,'range')
        f=x.get('footnotes',[]);require(isinstance(f,list) and all(isinstance(z,dict) for z in f),'footnotes')
        if any(f):foot[k]=[z.get('code') for z in f if z]
    require(bool(out),'no BLS rows')
    return out,foot
def review(nraw,rraw,braw,*,consent=False):
    require(consent is True,'local consent')
    n,r=treasury(nraw,'nominal'),treasury(rraw,'real');u,foot=bls(braw)
    dates=sorted(n.keys()&r.keys());require(len(dates)>0,'no common dates')
    def describe(xs):
        return {'first':str(xs[0]),'last':str(xs[-1]),'min':str(min(xs)),'max':str(max(xs)),'mean':str(round(mean(xs),4)),'change':str(xs[-1]-xs[0])}
    overlap=''.join(f"{k}|{n[k]['2 yr']:.2f}|{n[k]['10 yr']:.2f}\n" for k in sorted(n) if k<='2026-12-08')
    fields={'nominal2':lambda k:n[k]['2 yr'],'nominal10':lambda k:n[k]['10 yr'],'real10':lambda k:r[k]['10 yr'],'nominalSlope':lambda k:n[k]['10 yr']-n[k]['2 yr'],'inflationCompensationProxy':lambda k:n[k]['10 yr']-r[k]['10 yr']}
    return {'format':'INVESTLAB_MACRO_UPLOAD_REVIEW_V1','classification':'user-supplied-observations-descriptive-only','files':[{'kind':k,'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'rows':len(x),'first':min(x),'last':max(x)} for k,b,x in [('nominal',nraw,n),('real',rraw,r),('unemployment',braw,u)]],'pairedYieldDates':len(dates),'unmatchedYieldDates':len(n.keys()^r.keys()),'nominalOverlapDigest':hashlib.sha256(overlap.encode()).hexdigest(),'nominalOverlapDates':sum(k<='2026-12-08' for k in n),'nominalExtensionDates':sum(k>'2026-12-08' for k in n),'unemploymentNumericMonths':sum(v is not None for v in u.values()),'unemploymentMissingMonths':[k for k,v in sorted(u.items()) if v is None],'unemploymentFootnoteCodes':foot,'paired2026MonthsWithUnemployment':len({k[:7] for k in dates if u.get(k[:7]) is not None}),'descriptive':{k:describe([f(d) for d in dates]) for k,f in fields.items()},'sourceAuthenticityVerified':False,'firstAvailableVerified':False,'officialCalendarVerified':False,'predictiveStudyResults':None,'modelEligible':False,'databaseWrites':0}
if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('--nominal',required=True);p.add_argument('--real',required=True);p.add_argument('--unemployment',required=True);p.add_argument('--confirm-local-review',action='store_true');a=p.parse_args()
    if not a.confirm_local_review:p.error('explicit local review required')
    def read(s,limit):
        with Path(s).open('rb') as f:return f.read(limit+1)
    print(json.dumps(review(read(a.nominal,8000000),read(a.real,8000000),read(a.unemployment,4000000),consent=True),indent=2))
