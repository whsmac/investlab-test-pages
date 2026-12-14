"""Offline derived official-table intake; never an original or point-in-time attestation."""
import argparse, datetime as dt, hashlib, json, re
from decimal import Decimal
from pathlib import Path

FORMAT='INVESTLAB_OFFICIAL_WEB_TABLE_EXTRACT_V1'
CLASS='actual-official-public-table-transcription-not-raw-download'
FALSE_KEYS=('sourceRawBytesAcquired','firstAvailableVerified','calendarVerified','modelEligible')
BLS=['https://data.bls.gov/timeseries/LNS14000000?years_option=all_years','https://www.bls.gov/charts/employment-situation/civilian-unemployment-rate.htm']
ROOT='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?'
REAL=[ROOT+'field_tdr_date_value=2024&type=daily_treasury_real_yield_curve',ROOT+'field_tdr_date_value=2025&type=daily_treasury_real_yield_curve',ROOT+'type=daily_treasury_real_yield_curve']
NOM=ROOT+'page=5&type=daily_treasury_yield_curve'

def require(ok,msg):
    if not ok: raise ValueError(msg)

def day(s):
    require(isinstance(s,str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',s),'date')
    return dt.date.fromisoformat(s)

def value(s,lo,hi):
    require(isinstance(s,str) and re.fullmatch(r'-?\d{1,3}(?:\.\d{1,6})?',s),'decimal')
    n=Decimal(s); require(lo<=n<=hi,'range'); return n

def intake(raw, expected_sha256):
    require(isinstance(raw,bytes) and 0<len(raw)<=8_000_000,'size')
    digest=hashlib.sha256(raw).hexdigest();require(digest==expected_sha256,'digest mismatch')
    p=json.loads(raw); require(p.get('format')==FORMAT and p.get('classification')==CLASS and all(p.get(k) is False for k in FALSE_KEYS),'format or promotion')
    cutoff=day(p['reviewDate']); b,r,n=(p[k] for k in ('bls','treasuryReal','treasuryNominal'))
    require(b['indicatorId']=='I18' and b['seriesId']=='LNS14000000' and b['unit']=='percent seasonally adjusted' and b['sources']==BLS,'BLS identity')
    require(r['indicatorId']=='I09' and r['unit']=='percent' and r['sources']==REAL,'real identity')
    require(n['indicatorIds']==['I07','I08'] and n['unit']=='percent' and n['source']==NOM,'nominal identity')
    records=[]
    def add(i,date,v,flag,source):
        records.append(dict(seriesId=i,observationDate=date,value=None if v is None else str(v),qualityFlag=flag,sourceRef=source,evidenceRef='sha256:'+digest,classification='derived-official-table-unverified',publishedAt=None,availableAt=None,firstAvailableVerified=False,rightsVerified=False,modelEligible=False))
    prev=''
    for x in b['rows']:
        require(set(x)=={'period','valuePct','flag'},'BLS row')
        period=x['period'];d=day(period+'-01');require(prev<period and d<=cutoff,'BLS order/cutoff')
        if prev:
            y,m=map(int,prev.split('-'));require(d==dt.date(y+(m==12),m%12+1,1),'BLS gap')
        prev=period;flag=x['flag'];v=x['valuePct']
        require(flag in (None,'official-missing-appropriations-lapse','population-controls-revision') and (v is None)==(flag=='official-missing-appropriations-lapse'),'BLS missing/flag')
        add('I18',period,None if v is None else value(v,0,100),flag,BLS[0])
    for group,fields,ids,source in [(r,['real10yPct'],['I09'],REAL[0]),(n,['nominal2yPct','nominal10yPct'],['I07','I08'],NOM)]:
        prev=''
        for x in group['rows']:
            date=x['date'];d=day(date);require(prev<date and d<=cutoff and d.weekday()<5,'yield order/cutoff/weekday');prev=date
            if group is n: require(x.get('segment')==('overlap-candidate' if date<='2026-12-08' else 'after-prior-cutoff'),'nominal segment')
            for field,i in zip(fields,ids):
                src=REAL[{'2024':0,'2025':1,'2026':2}[date[:4]]] if group is r else source
                add(i,date,value(x[field],-100 if i=='I09' else 0,100),None,src)
    require(all(any(x['seriesId']==i for x in records) for i in ('I07','I08','I09','I18')),'empty series')
    summary=[]
    for i in ('I07','I08','I09','I18'):
        xs=[x for x in records if x['seriesId']==i];summary.append(dict(indicatorId=i,first=xs[0]['observationDate'],last=xs[-1]['observationDate'],rows=len(xs),numeric=sum(x['value'] is not None for x in xs),missing=sum(x['value'] is None for x in xs),qualityFlagged=sum(x['qualityFlag'] is not None for x in xs)))
    return dict(format='INVESTLAB_OFFICIAL_EXTRACT_PREFLIGHT_V1',sha256=digest,bytes=len(raw),series=summary,records=records,rawOriginal=False,rightsVerified=False,firstAvailableVerified=False,calendarVerified=False,modelEligible=False,actualEvaluatedWindows=0)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('file',type=Path);p.add_argument('--sha256',required=True);a=p.parse_args()
    result=intake(a.file.read_bytes(),a.sha256);result.pop('records');print(json.dumps(result,indent=2,ensure_ascii=False))
