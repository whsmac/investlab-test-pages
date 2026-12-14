"""Local metadata-only inventory of a separately authorized credit snapshot archive.
Not a substitute for the private archive's full canonical chain verifier.
No requests, raw-value export, writes, or model eligibility.
"""
import datetime as dt
import hashlib
import json
import math
import re
from pathlib import Path

SOURCES = {
    'FED_DELINQUENCY_SA': tuple('FED_DEL_'+x+'_SA' for x in ('CARD','CI','CRE','RES','TOTAL')),
    'FED_SLOOS_202610': tuple('FED_SLOOS_CI_'+x+'_'+y for x in ('LARGE','SMALL') for y in ('DEMAND','SPREAD','TIGHTEN')),
    'UST_ARCHIVE': ('UST_2Y','UST_10Y'),
    'UST_2025': ('UST_2Y','UST_10Y'),
    'UST_2026': ('UST_2Y','UST_10Y'),
}
def need(ok,message):
    if not ok: raise ValueError(message)
def hexhash(s):
    return isinstance(s,str) and re.fullmatch(r'[a-f0-9]{64}',s) is not None
def read_bounded(p):
    need(not p.is_symlink() and p.is_file() and p.stat().st_size<=2_000_000,'local file bounds')
    return p.read_bytes()
def iso(s):
    return dt.date.fromisoformat(s).isoformat()==s
def inventory(root, *, local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review permission required')
    root=Path(root)
    need(not root.is_symlink() and not (root/'snapshots').is_symlink(),'archive directory')
    m=json.loads(read_bounded(root/'manifest.json'))
    need(m.get('format')=='INVESTLAB_CREDIT_PRIMARY_V1' and m.get('scope_start')=='1990-01-01','manifest format')
    need(all(m.get(k) is False for k in ('finalized','independent_backup_verified','actual_alerts_enabled')),'archive gates')
    entries=m['entries']
    need([e['source'] for e in entries]==list(SOURCES),'source order')
    prev='0'*64; dates=set(); totals={}; summary=[]
    for i,e in enumerate(entries,1):
        key=e['source']; rate=key.startswith('UST')
        need(e['seq']==i and e['previous']==prev and hexhash(e['hash']) and hexhash(e['snapshot_sha256']),'chain pointers')
        need(e.get('raw_retained') is False,'raw retention gate')
        b=read_bounded(root/'snapshots'/(e['snapshot_sha256']+'.json'))
        need(hashlib.sha256(b).hexdigest()==e['snapshot_sha256'],'snapshot byte digest')
        o=json.loads(b)
        need(all(o.get(k)==e.get(k) for k in ('source','url','retrieved_at','response_sha256')) and hexhash(o.get('response_sha256')),'manifest snapshot metadata')
        need(o.get('first_available_at') is None and o.get('backtest_eligible') is False and o.get('actual_alerts_enabled') is False and o.get('database_writes')==0,'snapshot gates')
        need(set(o['series'])==set(SOURCES[key]),'series identity')
        sets={}; coverage={}
        for sid,v in o['series'].items():
            rows=v if rate else v['rows']; need(isinstance(rows,list) and 0<len(rows)<=30000,'series length')
            ds=[]; prior=''
            for d,value in rows:
                need(iso(d) and '1990-01-01'<=d and prior<d and type(value) in (int,float) and math.isfinite(value),'observation')
                if rate:
                    y=int(d[:4]); need(dt.date.fromisoformat(d).weekday()<5 and (1990<=y<=2024 if key=='UST_ARCHIVE' else y==int(key[-4:])),'rate date scope')
                ds.append(d);prior=d
            sets[sid]=set(ds)
            coverage[sid]={'count':len(ds),'first':ds[0],'last':ds[-1]}
            totals[sid]=totals.get(sid,0)+len(ds)
        if rate:
            common=sorted(sets['UST_2Y']&sets['UST_10Y'])
            need(common and not dates.intersection(common),'paired date overlap')
            dates.update(common)
            coverage['UST_10Y_MINUS_2Y']={'count':len(common),'first':common[0],'last':common[-1]}
        need(coverage==e['coverage'],'manifest coverage mismatch')
        summary.append({'source':key,'coverage':coverage})
        prev=e['hash']
    need(m['head']==prev,'manifest head')
    return {'format':'INVESTLAB_CREDIT_INVENTORY_REVIEW_V1','sources':summary,'sourceCount':len(summary),
            'pairedYieldDates':len(dates),'firstYieldDate':min(dates),'lastYieldDate':max(dates),
            'seriesRows':totals,'snapshotByteDigestsVerified':True,'chainPointersMatch':True,
            'canonicalEntryHashesVerified':False,'originalResponseBytesVerified':False,
            'candidateCoreMappings':{'UST_2Y':'I07','UST_10Y':'I08'},
            'auxiliaryCreditSeries':[s for s in totals if s.startswith('FED_')],
            'firstAvailableVerified':False,'rightsVerified':False,'calendarVerified':False,
            'independentBackupVerified':False,'modelEligible':False,'backtestEligible':False,
            'requests':0,'databaseWrites':0}
