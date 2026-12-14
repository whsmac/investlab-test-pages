"""Explicit local SEC request gate and metadata history. No scheduler or DB."""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import tempfile
import urllib.error
import urllib.request
from phase2_fed_feed import NoRedirect, need, utc, stamp
from phase2_sec_submissions import ISSUERS, LIMIT, distinct, parse_submissions, compare_metadata

FORMAT="INVESTLAB_SEC_HISTORY_V1"
MAX_BYTES=20_000_000
MAX_RUNS=1000
MAX_ROWS=50000
HOLDS={"started","access-blocked","rate-limited","format-review"}
FAILURES=HOLDS|{"http-failure","transport-failure"}

def blank():
    return {"format":FORMAT,"runs":[]}

def validate(h):
    need(isinstance(h,dict) and set(h)=={"format","runs"} and h["format"]==FORMAT
         and isinstance(h["runs"],list) and len(h["runs"])<=MAX_RUNS,"invalid SEC history")
    known={t:{} for t in ISSUERS}
    last=None
    total=0
    for i,run in enumerate(h["runs"]):
        need(isinstance(run,dict) and set(run)=={"issuer","at","status","packet"} and run["issuer"] in ISSUERS
             and run["status"] in FAILURES|{"metadata-observed"},"invalid run")
        at=utc(run["at"])
        need(last is None or at>=last,"out of order run")
        last=at
        if run["status"] in FAILURES:
            need(run["packet"] is None,"unexpected failed packet")
            need(run["status"]!="started" or i==len(h["runs"])-1,"unfinished prior run")
            continue
        p=run["packet"];t=run["issuer"]
        need(isinstance(p,dict) and isinstance(p.get("rows"),list) and p.get("issuer")==t,"invalid packet")
        need(utc(p["observedAt"])<=at,"invalid observation time")
        total+=len(p["rows"]);need(total<=MAX_ROWS,"history row limit")
        # Reconstruct the normalized input and re-run the parser; compare every field.
        recent={k:[] for k in ("accessionNumber","filingDate","reportDate","acceptanceDateTime","form","primaryDocument")}
        for r in p["rows"]:
            for k,v in zip(recent,(r["accession"],r["filingDate"],r["reportDate"] or "",r["acceptedAt"],r["form"],r["sourceUrl"].rsplit("/",1)[-1])):
                recent[k].append(v)
        rebuilt=parse_submissions(json.dumps({"cik":ISSUERS[t],"filings":{"recent":recent}}).encode(),t,p["observedAt"])
        need(rebuilt==p,"invalid or altered metadata")
        for r in p["rows"]:known[t][r["accession"]]=r["versionRef"]
    return known

def load(path):
    if not path.exists() and not path.is_symlink():return blank()
    need(path.is_file() and not path.is_symlink(),"invalid history file")
    with path.open("rb") as f:raw=f.read(MAX_BYTES+1)
    need(len(raw)<=MAX_BYTES,"history size limit")
    h=json.loads(raw,object_pairs_hook=distinct);validate(h);return h

def save(path,h):
    validate(h)
    raw=json.dumps(h,separators=(",",":"),ensure_ascii=False).encode()
    need(len(raw)<=MAX_BYTES,"history size limit")
    fd,tmp=tempfile.mkstemp(prefix=".sec-history-",dir=path.parent)
    try:
        with os.fdopen(fd,"wb") as f:f.write(raw);f.flush();os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):os.unlink(tmp)

def gate(h,now):
    """Shared across issuers in this directory; no claims about other collectors."""
    runs=h["runs"]
    if not runs:return None
    last=runs[-1];at=utc(last["at"]);current=utc(now)
    need(current>=at,"clock moved backwards")
    if last["status"] in HOLDS:return {"status":"manual-review-required","reason":last["status"],"nextEligibleAt":None}
    eligible=at+dt.timedelta(hours=1)
    if current<eligible:return {"status":"cooldown","nextEligibleAt":stamp(eligible)}
    return None

def contact():
    agent=os.environ.get("INVESTLAB_SEC_USER_AGENT","").strip()
    need(8<=len(agent)<=200 and re.fullmatch(r"[ -~]+",agent) and re.search(r"[^ @]+@[^ @]+\.[^ @]+",agent),"configure identifying SEC contact locally")
    return agent

def fetch_once(ticker,agent):
    url="https://data.sec.gov/submissions/CIK"+ISSUERS[ticker]+".json"
    req=urllib.request.Request(url,headers={"User-Agent":agent,"Accept":"application/json"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=15) as response:
        need(response.geturl()==url and response.headers.get_content_type()=="application/json","unexpected response")
        return response.read(LIMIT+1)

def run_once(directory,ticker,*,fetch=None,clock=None):
    need(ticker in ISSUERS,"unregistered issuer")
    # Live access remains disabled until aggregate controls and prior access blocks are resolved.
    need(fetch is not None,"live SEC transport not activated")
    agent=contact()
    directory=Path(directory).resolve()
    need(not any((p/".git").exists() for p in (directory,*directory.parents)),"private directory outside Git required")
    directory.mkdir(mode=0o700,parents=True,exist_ok=True)
    path=directory/"sec-history.json";lock=directory/"sec-history.lock"
    fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    try:
        h=load(path);known=validate(h)[ticker]
        need(len(h["runs"])<MAX_RUNS,"history run limit")
        clock=clock or (lambda:stamp(dt.datetime.now(dt.timezone.utc)))
        at=stamp(utc(clock()))
        blocked=gate(h,at)
        if blocked:return {"issuer":ticker,**blocked,"rows":0,"modelEligible":False}
        # Durable pre-attempt state: if interrupted, future requests are held.
        h["runs"].append({"issuer":ticker,"at":at,"status":"started","packet":None});save(path,h)
        packet=None;changes=[]
        try:
            packet=parse_submissions(fetch(ticker,agent),ticker,at)
            changes=compare_metadata(packet,known);status="metadata-observed"
        except urllib.error.HTTPError as e:
            status="access-blocked" if e.code in (401,403) else "rate-limited" if e.code==429 else "http-failure"
        except (urllib.error.URLError,TimeoutError,OSError):
            status="transport-failure"
        except (ValueError,TypeError,KeyError,AttributeError):
            status="format-review"
        finished=stamp(utc(clock()));need(utc(finished)>=utc(at),"clock moved backwards")
        h["runs"][-1]={"issuer":ticker,"at":finished,"status":status,"packet":packet if status=="metadata-observed" else None}
        save(path,h)
        return {"issuer":ticker,"status":status,"rows":len(changes),
                "new":sum(r["status"]=="new-metadata" for r in changes),
                "changed":sum(r["status"]=="changed-metadata" for r in changes),
                "retainedRuns":len(h["runs"]),"modelEligible":False}
    finally:lock.unlink()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--directory",required=True,type=Path)
    p.add_argument("--status",action="store_true",required=True)
    a=p.parse_args()
    directory=a.directory.resolve()
    need(directory.is_dir() and not any((x/".git").exists() for x in (directory,*directory.parents)),"private directory required")
    h=load(directory/"sec-history.json");known=validate(h)
    print(json.dumps({"format":FORMAT,"runs":len(h["runs"]),"observedByIssuer":{k:len(v) for k,v in known.items()},
                      "lastStatus":h["runs"][-1]["status"] if h["runs"] else "not-checked","liveEnabled":False,"modelEligible":False}))

if __name__=="__main__":main()
