"""Local, consent-gated SEC ZIP inventory; no external requests, values or paths in output."""
import argparse, hashlib, json, re, stat, zipfile
from pathlib import Path
from datetime import date
EXPECTED={'MSFT':'789019','GOOGL':'1652044','AMZN':'1018724','META':'1326801','TSLA':'1318605','SPCX':'1181412'}
def require(ok,msg):
    if not ok: raise ValueError(msg)
def audit(path, *, consent=False):
    require(consent is True,'explicit local consent required')
    p=Path(path);require(p.is_file() and not p.is_symlink() and p.stat().st_size<=25_000_000,'archive size or type')
    with zipfile.ZipFile(p) as z:
        info=z.infolist();names=[x.filename for x in info]
        expected={x+'.json' for x in EXPECTED}|{'manifest.json','quarterly-preview.json'}
        require(len(names)==8 and set(names)==expected,'archive member scope')
        require(sum(x.file_size for x in info)<=50_000_000 and all(0<x.file_size<=10_000_000 and not x.flag_bits&1 and not stat.S_ISLNK(x.external_attr>>16) for x in info),'member bounds')
        require(z.testzip() is None,'CRC failure')
        raw={name:z.read(name) for name in names};data={k:json.loads(v) for k,v in raw.items()}
        m=data['manifest.json'];require(m.get('format')=='INVESTLAB_SEC_MANUAL_CAPTURE_V1' and all(m.get(k) is False for k in ('source_server_hash_verified','filing_reconciled','backtest_eligible')),'manifest boundary')
        entries=m.get('entries');require(isinstance(entries,list) and len(entries)==6 and {x['ticker'] for x in entries}==set(EXPECTED),'manifest scope')
        by={e['ticker']:e for e in entries};out=[]
        for ticker,cik in EXPECTED.items():
            name=ticker+'.json';s=data[name];e=by[ticker]
            require(str(s.get('cik')).lstrip('0')==cik and str(e.get('cik')).lstrip('0')==cik and s.get('entityName')==e.get('entity_name'),'declared issuer identity')
            count=dates=acc=tags=0;first=last=None
            for ns in s['facts'].values():
                for tag in ns.values():
                    tags+=1
                    for rows in tag.get('units',{}).values():
                        require(isinstance(rows,list),'fact rows')
                        for row in rows:
                            count+=1;d=row.get('filed');a=row.get('accn')
                            if isinstance(d,str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}',d):
                                try: valid=date.fromisoformat(d).isoformat()==d
                                except ValueError: valid=False
                                if valid: dates+=1;first=min(first,d) if first else d;last=max(last,d) if last else d
                            if isinstance(a,str) and a: acc+=1
            require(count==e['fact_rows'],'declared fact count')
            require(e.get('bytes')==len(raw[name]) and e.get('sha256')==hashlib.sha256(raw[name]).hexdigest(),'member SHA-256 or size mismatch')
            out.append({'ticker':ticker,'declaredCik':cik,'tags':tags,'rows':count,'filingDateFieldCount':dates,'accessionFieldCount':acc,'firstFiled':first,'lastFiled':last,'memberSha256Verified':True,'sourceIdentityIndependentlyVerified':False})
        require(sum(x['rows'] for x in out)==m['total_fact_rows'],'aggregate count')
        return {'issuers':out,'zipEntries':len(info),'crc32Verified':True,'sourceServerVerified':False,'filingAccessionReconciled':False,'pointInTimeVerified':False,'modelEligible':False,'databaseWrites':0,'newProviderRequests':0}
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--local-private-zip',required=True);a=parser.parse_args()
    print(json.dumps(audit(a.local_private_zip,consent=True),ensure_ascii=False,indent=2))
