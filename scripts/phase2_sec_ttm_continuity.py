"""Offline SEC same-tag four-quarter candidate continuity, no financial values emitted."""
from datetime import date,timedelta
from audit_phase2_sec_accession_review import load_private_zip,require,valid_day,accession,CIKS,FORMS
QUARTERS=('2025-12-31','2026-03-31','2026-06-30','2026-09-30')
CUTOFF='2026-12-09'
METRICS={'revenue':('RevenueFromContractWithCustomerExcludingAssessedTax','SalesRevenueNet'),'operatingIncome':('OperatingIncomeLoss',),'capex':('PaymentsToAcquirePropertyPlantAndEquipment',),'ocf':('NetCashProvidedByUsedInOperatingActivities',),'interest':('InterestExpense',)}
def candidate(rows,end,fiscal_start,days=None):
    e=date.fromisoformat(end);require(e.month in (3,6,9,12),'quarter end')
    start=date(e.year,e.month-2,1);prior=(start-timedelta(days=1)).isoformat()
    fiscal=date(e.year-(e.month<fiscal_start),fiscal_start,1)
    cap=(e+timedelta(days=days)).isoformat() if days is not None else CUTOFF
    good=[r for r in rows if valid_day(r.get('start')) and valid_day(r.get('end')) and valid_day(r.get('filed')) and r['start']<=r['end']<r['filed']<CUTOFF and r['filed']<=cap and r.get('form') in FORMS and accession(r.get('accn')) is not None and type(r.get('val')) in (int,float) and abs(r['val'])<=10**15]
    return any(r['end']==end and (r['start']==start.isoformat() or (fiscal<start and r['start']==fiscal.isoformat() and any(p['start']==r['start'] and p['end']==prior and p['filed']<=r['filed'] for p in good))) for r in good)
def issuer(ticker,payload):
    require(ticker in CIKS and str(payload['cik']).lstrip('0')==CIKS[ticker],'issuer')
    gaap=payload['facts']['us-gaap'];fiscal=7 if ticker=='MSFT' else 1
    out={'ticker':ticker}
    for metric,tags in METRICS.items():
        paths=[{k:[candidate(gaap.get(tag,{}).get('units',{}).get('USD',[]),e,fiscal,days) for e in QUARTERS] for k,days in [('capture',None),('within90',90)]} for tag in tags]
        out[metric]={k:[any(p[k][i] for p in paths) for i in range(4)] for k in ('capture','within90')}
        out[metric].update(sameTagCapture=any(all(p['capture']) for p in paths),sameTagWithin90=any(all(p['within90']) for p in paths))
    return out
def describe(payloads,*,consent=False):
    require(consent is True and set(payloads)==set(CIKS),'consent or issuer set')
    rows=[issuer(t,payloads[t]) for t in CIKS]
    cells=[r[k] for r in rows for k in METRICS]
    return {'format':'INVESTLAB_SEC_TTM_CANDIDATE_CONTINUITY_V1','classification':'stored-candidate-existence-only','quarters':list(QUARTERS),'captureCutoffExclusive':CUTOFF,'issuers':rows,'quarterMetricSlots':len(cells)*4,'captureQuarterCandidates':sum(sum(x['capture']) for x in cells),'within90QuarterCandidates':sum(sum(x['within90']) for x in cells),'issuerMetricCombinations':len(cells),'sameTagCaptureCombinations':sum(x['sameTagCapture'] for x in cells),'sameTagWithin90Combinations':sum(x['sameTagWithin90'] for x in cells),'capexAndOcfContinuity':[x['ticker'] for x in rows if x['capex']['sameTagCapture'] and x['ocf']['sameTagCapture']],'valuesSelected':False,'ttmComputed':False,'firstAvailableVerified':False,'originalFilingsReconciled':False,'aiSpecificCapexVerified':False,'modelEligible':False,'databaseWrites':0}
def review(raw,digest,*,consent=False):
    require(consent is True,'explicit consent')
    return describe(load_private_zip(raw,digest),consent=True)
