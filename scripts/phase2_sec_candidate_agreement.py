"""Review candidate amount agreement without selecting or emitting financial values."""
from datetime import date,timedelta
from phase2_sec_ttm_continuity import QUARTERS,CUTOFF,METRICS,CIKS,FORMS,require,valid_day,accession,load_private_zip
def paths_for_slot(gaap,tags,end,fiscal_start):
    e=date.fromisoformat(end)
    start=date(e.year,e.month-2,1);prior=(start-timedelta(days=1)).isoformat()
    fiscal=date(e.year-(e.month<fiscal_start),fiscal_start,1)
    paths={}
    for tag in tags:
        rows=[r for r in gaap.get(tag,{}).get('units',{}).get('USD',[]) if valid_day(r.get('start')) and valid_day(r.get('end')) and valid_day(r.get('filed')) and r['start']<=r['end']<r['filed']<CUTOFF and r.get('form') in FORMS and accession(r.get('accn')) is not None and type(r.get('val')) in (int,float) and abs(r['val'])<=10**15]
        for r in rows:
            if r['end']!=end:continue
            if r['start']==start.isoformat(): predecessors=[None]
            elif fiscal<start and r['start']==fiscal.isoformat(): predecessors=[p for p in rows if p['start']==r['start'] and p['end']==prior and p['filed']<=r['filed']]
            else:continue
            for p in predecessors:
                key=(tag,'direct' if p is None else 'ytd',r['accn'],r['filed'],r['val'],p['accn'] if p else None,p['filed'] if p else None,p['val'] if p else None)
                amend=r['form'].endswith('/A') or bool(p and p['form'].endswith('/A'))
                paths[key]={'tag':tag,'amount':r['val']-(p['val'] if p else 0),'accessions':(r['accn'],p['accn']) if p else (r['accn'],),'amendment':amend or paths.get(key,{}).get('amendment',False)}
    return list(paths.values())
def empty():
    return dict(slots=0,available=0,uniqueValue=0,conflictingValues=0,multiplePaths=0,multipleTags=0,amendmentPaths=0,distinctAccessions=0)
def describe(payloads,*,consent=False):
    require(consent is True and set(payloads)==set(CIKS),'consent or issuer set')
    total=empty();by=[];gaps=[]
    for ticker in CIKS:
        p=payloads[ticker];require(str(p['cik']).lstrip('0')==CIKS[ticker],'issuer')
        stats=empty();ids=set()
        for metric,tags in METRICS.items():
            for end in QUARTERS:
                stats['slots']+=1
                paths=paths_for_slot(p['facts']['us-gaap'],tags,end,7 if ticker=='MSFT' else 1)
                if not paths:continue
                stats['available']+=1
                values={x['amount'] for x in paths}
                stats['uniqueValue' if len(values)==1 else 'conflictingValues']+=1
                stats['multiplePaths']+=int(len(paths)>1)
                stats['multipleTags']+=int(len({x['tag'] for x in paths})>1)
                stats['amendmentPaths']+=int(any(x['amendment'] for x in paths))
                for x in paths:ids.update(x['accessions'])
                if len(values)>1:gaps.append(dict(ticker=ticker,metric=metric,periodEnd=end,distinctValues=len(values),paths=len(paths)))
        stats['distinctAccessions']=len(ids);by.append(dict(ticker=ticker,**stats))
        for k in total:total[k]+=stats[k]
    return dict(format='INVESTLAB_SEC_CANDIDATE_AGREEMENT_V1',classification='stored-candidate-agreement-only',quarters=list(QUARTERS),captureCutoffExclusive=CUTOFF,issuers=by,totals=total,conflicts=gaps,valuesSelected=False,ttmComputed=False,originalFilingsReconciled=False,firstAvailableVerified=False,modelEligible=False,databaseWrites=0)
def review(raw,digest,*,consent=False):
    require(consent is True,'explicit local consent')
    return describe(load_private_zip(raw,digest),consent=True)
