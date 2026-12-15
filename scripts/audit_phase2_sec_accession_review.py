"""Offline accession and named-tag metadata audit; no values, identifiers or paths emitted."""
import argparse
import hashlib
import io
import json
import re
import stat
import zipfile
from pathlib import Path
from datetime import date

CIKS={'MSFT':'789019','GOOGL':'1652044','AMZN':'1018724','META':'1326801','TSLA':'1318605','SPCX':'1181412'}
METRICS={
 'revenue':(('RevenueFromContractWithCustomerExcludingAssessedTax','SalesRevenueNet'),('Revenues','RevenueNotFromContractWithCustomer')),
 'capex':(('PaymentsToAcquirePropertyPlantAndEquipment',),('PaymentsToAcquireProductiveAssets',)),
 'operatingIncome':(('OperatingIncomeLoss',),()),
}
FORMS={'10-K','10-Q','10-K/A','10-Q/A'}
SNAPSHOT_SHA256='62af62179792df99f45a4b1b5e81a900778f9ee16c8d9dbdb8a90827866ac1b8'
CUTOFF='2026-11-24'

def require(ok,msg):
    if not ok: raise ValueError(msg)

def valid_day(s):
    try: return isinstance(s,str) and date.fromisoformat(s).isoformat()==s
    except ValueError: return False

def accession(s):
    return s.replace('-','') if isinstance(s,str) and re.fullmatch(r'\d{10}-\d{2}-\d{6}',s) else None

def pairs(items):
    out={}
    for k,v in items:
        require(k not in out,'duplicate JSON key')
        out[k]=v
    return out

def parse(raw):
    def fail(_): raise ValueError('nonfinite JSON')
    return json.loads(raw,object_pairs_hook=pairs,parse_constant=fail)

def read_bounded(path,limit):
    p=Path(path)
    require(p.is_file() and not p.is_symlink(),'local regular file required')
    with p.open('rb') as f: raw=f.read(limit+1)
    require(0<len(raw)<=limit,'file size')
    return raw

def load_private_zip(raw,expected_sha256):
    require(isinstance(expected_sha256,str) and re.fullmatch('[0-9a-f]{64}',expected_sha256),'expected digest required')
    require(isinstance(raw,bytes) and 0<len(raw)<=25_000_000 and hashlib.sha256(raw).hexdigest()==expected_sha256,'archive digest or size')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        info=z.infolist()
        expected={t+'.json' for t in CIKS}|{'manifest.json','quarterly-preview.json'}
        require(len(info)==8 and {x.filename for x in info}==expected,'member set')
        require(sum(x.file_size for x in info)<=50_000_000 and all(0<x.file_size<=10_000_000 and not x.flag_bits&1 and not stat.S_ISLNK(x.external_attr>>16) and x.compress_type in (0,8) for x in info),'member bounds')
        require(z.testzip() is None,'CRC')
        m=parse(z.read('manifest.json'))
        require(m.get('format')=='INVESTLAB_SEC_MANUAL_CAPTURE_V1' and all(m.get(k) is False for k in ('source_server_hash_verified','filing_reconciled','backtest_eligible')),'manifest boundaries')
        entries=m['entries']
        require(len(entries)==6 and {x['ticker'] for x in entries}==set(CIKS),'manifest issuer set')
        payloads={}
        for e in entries:
            ticker=e['ticker']; b=z.read(ticker+'.json'); p=parse(b)
            require(str(p['cik']).lstrip('0')==CIKS[ticker] and str(e['cik']).lstrip('0')==CIKS[ticker] and p['entityName']==e['entity_name'],'issuer identity')
            require(len(b)==e['bytes'] and hashlib.sha256(b).hexdigest()==e['sha256'],'member digest')
            require(isinstance(p['facts']['us-gaap'],dict),'US GAAP')
            payloads[ticker]=p
        return payloads

def parse_snapshot(raw):
    require(isinstance(raw,bytes) and hashlib.sha256(raw).hexdigest()==SNAPSHOT_SHA256,'snapshot digest')
    text=raw.decode('utf-8');require(text.endswith('\n'),'snapshot boundary')
    groups={}; ticker=None; seen=set()
    for line in text.splitlines():
        if line.startswith('@'):
            m=re.fullmatch(r'@([A-Z]+) ([0-9,]+)',line)
            require(m is not None and m[1] in CIKS and m[1] not in groups,'header')
            ticker=m[1]; ids=m[2].split(',')
            require(len(ids)==len(set(ids)) and all(re.fullmatch(r'\d{18}',x) for x in ids),'accession list')
            groups[ticker]={'ids':ids,'rows':[]}
        else:
            p=line.split('|')
            require(ticker is not None and len(p)==10 and re.fullmatch(r'[AZDM]{4}',p[6]) and valid_day(p[0]) and p[0]<=CUTOFF,'row')
            require((ticker,p[0]) not in seen,'duplicate quarter');seen.add((ticker,p[0]))
            refs=[]
            for value in p[7:10]:
                if value=='-': refs.append([]);continue
                require(re.fullmatch(r'\d+(\+\d+)?',value),'reference syntax')
                indices=[int(v) for v in value.split('+')]
                require(all(i<len(groups[ticker]['ids']) for i in indices),'reference index')
                refs.append([groups[ticker]['ids'][i] for i in indices])
            groups[ticker]['rows'].append((p[0],p[6][:3],refs))
    require(set(groups)==set(CIKS) and sum(len(g['rows']) for g in groups.values())==117,'snapshot scope')
    return groups

def review_issuer(ticker,group,payload):
    require(ticker in CIKS and str(payload['cik']).lstrip('0')==CIKS[ticker],'issuer')
    facts=payload['facts']; gaap=facts['us-gaap']
    inventory={}
    for ns in facts.values():
        for tag in ns.values():
            for rows in tag.get('units',{}).values():
                for row in rows:
                    k=accession(row.get('accn'))
                    if k is not None:
                        entry=inventory.setdefault(k,{'forms':set(),'dates':set()})
                        entry['forms'].add(row.get('form'));entry['dates'].add(row.get('filed'))
    def rows(tag):
        return [x for x in gaap.get(tag,{}).get('units',{}).get('USD',[]) if x.get('form') in FORMS and valid_day(x.get('filed')) and x['filed']<=CUTOFF]
    def match(rows,ids):
        available={accession(x.get('accn')) for x in rows}
        return all(i in available for i in ids)
    ids=group['ids'];matched=[i for i in ids if i in inventory]
    out={'ticker':ticker,'headerIds':len(ids),'matchedIds':len(matched),'unmatchedIds':len(ids)-len(matched),'matchedEligibleForms':sum(bool(inventory[i]['forms']&FORMS) for i in matched),'matchedDateBeforeSnapshot':sum(any(valid_day(d) and d<=CUTOFF for d in inventory[i]['dates']) for i in matched),'ambiguousFilingDates':sum(len(inventory[i]['dates'])!=1 for i in matched),'quarters':len(group['rows']),'metricRefs':0,'allRefsMatched':0,'exactTagAllRefsMatched':0,'withTargetPeriodTagRef':0,'missingRefSlots':0}
    gaps=[];missing=[]
    for period,status,refs in group['rows']:
        for i,(metric,(exact,alternates)) in enumerate(METRICS.items()):
            ids=refs[i]
            if not ids:
                out['missingRefSlots']+=1;missing.append({'ticker':ticker,'metric':metric,'periodEnd':period,'priorStatus':status[i]});continue
            out['metricRefs']+=1;out['allRefsMatched']+=int(all(k in inventory for k in ids))
            exact_rows=[x for tag in exact for x in rows(tag)]
            exact_match=match(exact_rows,ids)
            out['exactTagAllRefsMatched']+=int(exact_match)
            out['withTargetPeriodTagRef']+=int(any(x.get('end')==period and accession(x.get('accn')) in ids for x in exact_rows))
            if not exact_match:
                alt=[]
                for tag in alternates:
                    candidates=rows(tag)
                    if match(candidates,ids) and any(x.get('end')==period and accession(x.get('accn')) in ids for x in candidates):alt.append(tag)
                gaps.append({'ticker':ticker,'metric':metric,'periodEnd':period,'priorStatus':status[i],'alternativeTags':alt,'exactTagPartialRef':any(match(exact_rows,[k]) for k in ids)})
    return out,gaps,missing

def review(raw,snapshot,expected_sha256,*,consent=False):
    require(consent is True,'explicit local review consent required')
    payloads=load_private_zip(raw,expected_sha256);groups=parse_snapshot(snapshot)
    results=[];gaps=[];missing=[]
    for ticker,group in groups.items():
        out,g,m=review_issuer(ticker,group,payloads[ticker]);results.append(out);gaps.extend(g);missing.extend(m)
    return {'format':'INVESTLAB_SEC_LOCAL_ACCESSION_REVIEW_V1','classification':'stored-artifact-metadata-crosscheck-only','issuers':results,'mismatchSlots':gaps,'missingReferences':missing,'originalFilingsReconciled':False,'valuesReconciled':False,'firstAvailableVerified':False,'modelEligible':False,'actualEmpiricalResults':None,'newProviderRequests':0,'databaseWrites':0,'privateArchiveWrites':0}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--local-private-zip',required=True);p.add_argument('--expected-sha256',required=True)
    p.add_argument('--local-snapshot',required=True);p.add_argument('--confirm-local-review',action='store_true')
    a=p.parse_args()
    if not a.confirm_local_review: p.error('explicit local review required')
    try:
        result=review(read_bounded(a.local_private_zip,25_000_000),read_bounded(a.local_snapshot,100_000),a.expected_sha256,consent=True)
        print(json.dumps(result,sort_keys=True,allow_nan=False))
    except (ValueError,KeyError,TypeError,IndexError,OSError,zipfile.BadZipFile,RuntimeError):
        raise SystemExit('Local metadata review failed; no output emitted.') from None
if __name__=='__main__':main()
