"""Offline BLS monthly response diagnostic; no network, storage or model input."""
import datetime as dt
import hashlib
import json
import re
from decimal import Decimal

PROFILES={
    'CUUR0000SA0': ('CPI-U all items US city average','index','NSA',None),
    'WPSFD4': ('PPI final demand','index','SA',None),
    'LNS14000000': ('Unemployment rate','percent','SA','I18'),
    'LNS11300000': ('Labor force participation rate','percent','SA',None),
}
def need(ok,msg):
    if not ok: raise ValueError(msg)
def unique_object(pairs):
    result={}
    for k,v in pairs:
        need(k not in result,'duplicate JSON property')
        result[k]=v
    return result
def month(s):
    need(isinstance(s,str) and re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])',s) is not None,'month format')
    y,m=map(int,s.split('-'));return y*12+m-1
def label(n):
    return f'{n//12:04d}-{n%12+1:02d}'
def review(raw,series_ids,start,end,retrieved_date,*,local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review permission required')
    need(isinstance(raw,bytes) and 0<len(raw)<=4000000,'response size')
    a,b=month(start),month(end)
    d=dt.date.fromisoformat(retrieved_date)
    need(d.isoformat()==retrieved_date and month('1990-01')<=a<=b<month(retrieved_date[:7]),'scope or incomplete month')
    need(isinstance(series_ids,list) and 0<len(series_ids)<=len(PROFILES) and len(set(series_ids))==len(series_ids) and all(s in PROFILES for s in series_ids),'requested identities')
    obj=json.loads(raw.decode('utf-8-sig'),object_pairs_hook=unique_object)
    need(obj.get('status')=='REQUEST_SUCCEEDED' and obj.get('message')==[],'API status or warning requires review')
    results=obj['Results']['series'];need(isinstance(results,list) and len(results)==len(series_ids),'response series count')
    need(set(s['seriesID'] for s in results)==set(series_ids),'response identities')
    summary=[]
    for s in results:
        sid=s['seriesID']; desc,unit,adjustment,core=PROFILES[sid]
        rows={};annual=set();footnotes=0;data=s['data']
        need(isinstance(data,list) and 0<len(data)<=2000,'row count')
        for r in data:
            y,per,v=r['year'],r['period'],r['value']
            need(isinstance(y,str) and re.fullmatch(r'\d{4}',y) is not None and isinstance(per,str),'period type')
            need(isinstance(v,str) and (v in ('','-') or re.fullmatch(r'[+-]?\d+(?:\.\d+)?',v) is not None),'value format')
            f=r.get('footnotes',[])
            need(isinstance(f,list) and all(isinstance(x,dict) for x in f),'footnote format')
            if per=='M13':
                need(y not in annual and int(start[:4])<=int(y)<=int(end[:4]),'annual average identity')
                annual.add(y);continue
            need(re.fullmatch(r'M(0[1-9]|1[0-2])',per) is not None,'nonmonthly period')
            k=month(y+'-'+per[1:]);need(a<=k<=b and k not in rows,'scope or duplicate month')
            value=None if v in ('','-') else Decimal(v)
            if value is not None:
                need(0<=value<=100 if unit=='percent' else value>0,'invalid unit range')
            rows[k]=value
            if any(x for x in f):footnotes+=1
        valid=[k for k,v in rows.items() if v is not None]
        summary.append({'seriesId':sid,'definition':desc,'unit':unit,'seasonalAdjustment':adjustment,'candidateCoreId':core,
                        'expectedMonths':b-a+1,'presentMonths':len(rows),'numericMonths':len(valid),'explicitMissingMonths':len(rows)-len(valid),
                        'absentMonths':b-a+1-len(rows),'excludedAnnualAverages':len(annual),'footnotedMonths':footnotes,
                        'firstNumericMonth':label(min(valid)) if valid else None,'lastNumericMonth':label(max(valid)) if valid else None})
    return {'format':'INVESTLAB_BLS_RESPONSE_REVIEW_V1','retrievedDateDeclared':retrieved_date,'requestedStart':start,'requestedEnd':end,
            'responseSha256':hashlib.sha256(raw).hexdigest(),'series':summary,
            'sourceIdentityVerified':False,'firstAvailableVerified':False,'historicalVintageVerified':False,'rightsVerified':False,
            'backtestEligible':False,'modelEligible':False,'requests':0,'databaseWrites':0}
