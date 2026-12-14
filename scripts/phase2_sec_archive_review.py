"""Local SEC companyfacts archive diagnostic; metadata only, no live SEC requests."""
import datetime as dt
import hashlib
import io
import json
import re
import zipfile

ISSUERS={'MSFT':'0000789019','GOOGL':'0001652044','AMZN':'0001018724','META':'0001326801','TSLA':'0001318605'}
TAGS={
    'cashPpe':'PaymentsToAcquirePropertyPlantAndEquipment',
    'operatingCash':'NetCashProvidedByUsedInOperatingActivities',
    'netIncome':'NetIncomeLoss',
    'revenue':'RevenueFromContractWithCustomerExcludingAssessedTax',
    'cash':'CashAndCashEquivalentsAtCarryingValue',
    'debtCurrent':'LongTermDebtCurrent',
    'debtNoncurrent':'LongTermDebtNoncurrent',
    'interestExpense':'InterestExpense',
}
INSTANT={'cash','debtCurrent','debtNoncurrent'}
FORMS={'10-K','10-Q','10-K/A','10-Q/A'}
def need(ok,msg):
    if not ok: raise ValueError(msg)
def day(x):
    need(isinstance(x,str),'date type')
    d=dt.date.fromisoformat(x)
    need(d.isoformat()==x,'date format')
    return d
def distinct(pairs):
    out={}
    for k,v in pairs:
        need(k not in out,'duplicate JSON field')
        out[k]=v
    return out
def review_archive(raw,cutoff,*,local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review permission required')
    need(isinstance(raw,bytes) and 0<len(raw)<=20_000_000,'archive size')
    asof=day(cutoff)
    need(asof>=dt.date(1990,1,1),'research floor')
    results=[];held=[]
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        files=z.infolist()
        allowed={t+'.json' for t in ISSUERS}|{'SPCX.json','manifest.json','quarterly-preview.json'}
        need(1<=len(files)<=8 and len({f.filename for f in files})==len(files),'archive count/duplicate')
        need(all(f.filename in allowed and not f.is_dir() and not f.flag_bits&1 and f.compress_type in (0,8) and 0<f.file_size<=16_000_000 for f in files),'archive member')
        need(sum(f.file_size for f in files)<=50_000_000,'expanded size')
        for f in files:
            name=f.filename
            ticker=name[:-5]
            if ticker not in ISSUERS:
                held.append(name)
                continue
            b=z.read(f)
            o=json.loads(b.decode('utf-8-sig'),object_pairs_hook=distinct)
            cik=o.get('cik')
            need(type(cik) in (int,str) and str(cik).zfill(10)==ISSUERS[ticker],'CIK mismatch')
            gaap=o['facts']['us-gaap']
            need(isinstance(gaap,dict),'taxonomy')
            measures={}
            for k,tag in TAGS.items():
                r=gaap.get(tag,{}).get('units',{}).get('USD',[])
                need(isinstance(r,list) and len(r)<=30000,'fact count')
                dates=set();eligible=0;excluded=0;bad=0
                for x in r:
                    try:
                        end,filed=day(x['end']),day(x['filed'])
                        need(x.get('form') in FORMS and re.fullmatch(r'\d{10}-\d{2}-\d{6}',x.get('accn','')) is not None,'form/accession')
                        v=x['val'];need(type(v) in (int,float) and -1e15<=v<=1e15,'numeric value')
                        if k in INSTANT: need('start' not in x,'instant period')
                        else: need(day(x['start'])<=end,'duration period')
                        need(end<=filed,'filing period order')
                        if end<dt.date(1990,1,1) or filed>=asof:
                            excluded+=1;continue
                        eligible+=1;dates.add(end.isoformat())
                    except (KeyError,TypeError,ValueError,OverflowError):
                        bad+=1
                measures[k]={'tag':tag,'usdFactRows':len(r),'priorFiledCandidates':eligible,'excludedByCutoffOrScope':excluded,'invalidOrOtherForm':bad,'distinctPeriodEnds':len(dates),'firstPeriodEnd':min(dates) if dates else None,'lastPeriodEnd':max(dates) if dates else None}
            results.append({'ticker':ticker,'cik':ISSUERS[ticker],'fileSha256':hashlib.sha256(b).hexdigest(),'measures':measures})
    return {'format':'INVESTLAB_SEC_ARCHIVE_REVIEW_V1','archiveSha256':hashlib.sha256(raw).hexdigest(),'cutoffDate':cutoff,'issuers':results,'heldMembers':held,
            'archiveManifestVerified':False,'filingReconciled':False,'firstAvailableVerified':False,'rightsVerified':False,
            'aiSpecificCapexVerified':False,'totalDebtVerified':False,'modelEligible':False,'backtestEligible':False,'requests':0,'databaseWrites':0}
