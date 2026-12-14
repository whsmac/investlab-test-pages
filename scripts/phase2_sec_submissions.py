"""D6 SEC recent filings review. Offline local file only; no network or DB."""
import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
from phase2_fed_feed import need, utc, stamp

ISSUERS={"MSFT":"0000789019","GOOGL":"0001652044","AMZN":"0001018724",
         "META":"0001326801","TSLA":"0001318605"}
FORMS={"10-K","10-Q","8-K","10-K/A","10-Q/A","8-K/A"}
FIELDS=("accessionNumber","filingDate","reportDate","acceptanceDateTime","form","primaryDocument")
LIMIT=8_000_000
MAX_ROWS=15000

def distinct(pairs):
    result={}
    for k,v in pairs:
        need(k not in result,"duplicate JSON key")
        result[k]=v
    return result

def day(s):
    need(isinstance(s,str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}",s),"invalid date")
    return dt.date.fromisoformat(s)

def parse_submissions(raw,ticker,observed_at):
    need(ticker in ISSUERS and isinstance(raw,bytes) and 0<len(raw)<=LIMIT,"invalid issuer or size")
    cutoff=utc(observed_at)
    data=json.loads(raw.decode("utf-8"),object_pairs_hook=distinct)
    need(isinstance(data,dict),"invalid response")
    cik=data.get("cik")
    need(type(cik) in (int,str) and re.fullmatch(r"[0-9]{1,10}",str(cik)) and str(cik).zfill(10)==ISSUERS[ticker],"CIK mismatch")
    filings=data.get("filings")
    need(isinstance(filings,dict) and isinstance(filings.get("recent"),dict),"missing recent filings")
    cols=[filings["recent"].get(k) for k in FIELDS]
    need(all(isinstance(c,list) and len(c)<=MAX_ROWS for c in cols) and len({len(c) for c in cols})==1,"invalid filing columns")
    records={}
    for acc,filed,reported,accepted,form,primary in zip(*cols):
        need(isinstance(form,str),"invalid form")
        if form not in FORMS:continue
        need(isinstance(acc,str) and re.fullmatch(r"[0-9]{10}-[0-9]{2}-[0-9]{6}",acc),"invalid accession")
        filing_day=day(filed)
        report_day=day(reported) if reported!="" else None
        need(report_day is None or report_day<=filing_day,"report date after filing date")
        accept=utc(accepted)
        need(accept<=cutoff,"future acceptance timestamp")
        need(isinstance(primary,str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,255}",primary),"invalid primary document")
        base="https://www.sec.gov/Archives/edgar/data/"+str(int(ISSUERS[ticker]))+"/"+acc.replace("-","")+"/"
        version=hashlib.sha256(json.dumps([ticker,acc,filed,reported,stamp(accept),form,primary],separators=(",",":")).encode()).hexdigest()
        row={"issuer":ticker,"cik":ISSUERS[ticker],"accession":acc,"filingDate":filed,
             "reportDate":reported or None,"acceptedAt":stamp(accept),"form":form,
             "amendment":form.endswith("/A"),"sourceUrl":base+primary,"versionRef":version,
             "amendsAccession":None,"firstAvailableVerified":False,"modelEligible":False}
        need(acc not in records or records[acc]==row,"conflicting accession metadata")
        records[acc]=row
    return {"format":"INVESTLAB_SEC_SUBMISSIONS_V1","issuer":ticker,"observedAt":stamp(cutoff),
            "coverage":"recent-only","rows":sorted(records.values(),key=lambda r:(r["acceptedAt"],r["accession"])),
            "independentlyVerified":False,"modelEligible":False}

def compare_metadata(packet,known):
    """Compare against a supplied version map; absent recent records are not deletions."""
    need(isinstance(known,dict) and len(known)<=100000 and all(
        isinstance(k,str) and re.fullmatch(r"[0-9]{10}-[0-9]{2}-[0-9]{6}",k) and
        isinstance(v,str) and re.fullmatch(r"[0-9a-f]{64}",v) for k,v in known.items()),"invalid prior versions")
    return [{**r,"status":"new-metadata" if r["accession"] not in known else
            "unchanged-metadata" if known[r["accession"]]==r["versionRef"] else "changed-metadata"}
            for r in packet["rows"]]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("ticker",choices=ISSUERS)
    p.add_argument("--local-file",type=Path,required=True)
    a=p.parse_args()
    with a.local_file.open("rb") as f:raw=f.read(LIMIT+1)
    result=parse_submissions(raw,a.ticker,stamp(dt.datetime.now(dt.timezone.utc)))
    print(json.dumps(result,ensure_ascii=False))

if __name__=="__main__":main()
