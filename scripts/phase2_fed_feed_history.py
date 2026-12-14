"""Local, append-only Fed RSS observation history. No database or scheduler.

Use a dedicated private directory outside the repository. Explicit single-process
operation with exclusive lock; stale locks require manual review, never automatic removal.
"""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
from phase2_fed_feed import ROUTES, collect, utc, stamp, need, article_url

FORMAT = "INVESTLAB_FED_FEED_HISTORY_V1"
MAX_BYTES = 20_000_000
MAX_RUNS = 10000
MAX_ROWS = 100000
SUCCESS = {"metadata-changes", "no-metadata-change", "empty-feed"}
FAILURE = {"access-blocked", "rate-limited", "http-failure", "transport-failure", "format-review"}
FIELDS = {"documentKey","versionRef","title","sourceUrl","publishedAt","sourceId","collectedAt","firstAvailableVerified","modelEligible","status"}

def blank():
    return {"format": FORMAT, "runs": []}

def hexkey(v):
    return isinstance(v, str) and re.fullmatch(r"[0-9a-f]{64}", v) is not None

def validate(history):
    need(isinstance(history,dict) and set(history)=={"format","runs"} and history["format"]==FORMAT
         and isinstance(history["runs"],list) and len(history["runs"])<=MAX_RUNS,"invalid history")
    maps = {route:{} for route in ROUTES}
    last = None
    total = 0
    for run in history["runs"]:
        need(isinstance(run,dict) and set(run)=={"route","at","status","rows"} and run["route"] in ROUTES
             and run["status"] in SUCCESS|FAILURE and isinstance(run["rows"],list) and len(run["rows"])<=500,"invalid run")
        at=utc(run["at"])
        need(last is None or at>=last,"out-of-order run")
        last=at
        rows=run["rows"]
        total+=len(rows)
        need(total<=MAX_ROWS,"history row limit")
        need((run["status"] in {"metadata-changes","no-metadata-change"})==bool(rows),"run status/rows mismatch")
        seen=set()
        known=maps[run["route"]]
        changes=False
        for r in rows:
            need(isinstance(r,dict) and set(r)==FIELDS and r["sourceId"]==run["route"]
                 and hexkey(r["documentKey"]) and hexkey(r["versionRef"])
                 and isinstance(r["title"],str) and 0<len(r["title"])<=1000
                 and isinstance(r["sourceUrl"],str) and len(r["sourceUrl"])<=2048
                 and r["firstAvailableVerified"] is False and r["modelEligible"] is False,
                 "invalid metadata row")
            link=article_url(r["sourceUrl"])
            published=utc(r["publishedAt"])
            need(published<=utc(r["collectedAt"])<=at,"invalid observation chronology")
            identity=hashlib.sha256(link.encode()).hexdigest()
            version=hashlib.sha256(json.dumps([r["title"],link,stamp(published)],ensure_ascii=False).encode()).hexdigest()
            need(identity==r["documentKey"] and version==r["versionRef"] and identity not in seen,"invalid identity or duplicate")
            seen.add(identity)
            expected="new-metadata" if identity not in known else "unchanged-metadata" if known[identity]==version else "changed-metadata"
            need(r["status"]==expected,"incorrect comparison")
            changes=changes or expected!="unchanged-metadata"
            known[identity]=version
        if rows:
            need((run["status"]=="metadata-changes")==changes,"invalid change summary")
    return maps

def load(path):
    if not path.exists():
        return blank()
    need(path.is_file() and not path.is_symlink(),"invalid history file")
    with path.open("rb") as f:
        raw=f.read(MAX_BYTES+1)
    need(len(raw)<=MAX_BYTES,"history size limit")
    h=json.loads(raw)
    validate(h)
    return h

def save_atomic(path, history):
    validate(history)
    raw=json.dumps(history,ensure_ascii=False,separators=(",",":")).encode()
    need(len(raw)<=MAX_BYTES,"history size limit")
    fd,tmp=tempfile.mkstemp(prefix=".fed-history-",dir=path.parent)
    try:
        with os.fdopen(fd,"wb") as f:
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)

def run_once(directory, route, *, fetch=None, now=None):
    need(route in ROUTES,"unregistered route")
    directory=Path(directory).resolve()
    # Refuse the repository itself or any child of a Git working tree.
    need(not any((p/".git").exists() for p in (directory,*directory.parents)),"choose a private directory outside Git")
    directory.mkdir(mode=0o700,parents=True,exist_ok=True)
    path=directory/"fed-feed-history.json"
    lock=directory/"fed-feed-history.lock"
    fd=os.open(lock,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
    os.close(fd)
    try:
        history=load(path)
        known=validate(history)[route]
        need(len(history["runs"])<MAX_RUNS,"history run limit")
        clock=now or (lambda:stamp(dt.datetime.now(dt.timezone.utc)))
        at=clock()
        if history["runs"]:
            need(utc(at)>=utc(history["runs"][-1]["at"]),"clock moved backwards")
        kwargs={"now":lambda:at}
        if fetch is not None:
            kwargs["fetch"]=fetch
        result=collect(route,known,**kwargs)
        # Record collection time after the request; publication cutoff remains conservative.
        finished=clock()
        need(utc(finished)>=utc(at),"clock moved backwards")
        history["runs"].append({"route":route,"at":finished,"status":result["status"],"rows":result["rows"]})
        save_atomic(path,history)
        return {"route":route,"status":result["status"],"rows":len(result["rows"]),
                "new":sum(r["status"]=="new-metadata" for r in result["rows"]),
                "changed":sum(r["status"]=="changed-metadata" for r in result["rows"]),
                "retainedRuns":len(history["runs"]),"modelEligible":False}
    finally:
        lock.unlink()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("route",choices=ROUTES)
    parser.add_argument("--directory",required=True,type=Path)
    parser.add_argument("--fetch",action="store_true")
    args=parser.parse_args()
    if not args.fetch:
        parser.error("--fetch required for live request")
    print(json.dumps(run_once(args.directory,args.route),ensure_ascii=False))

if __name__=="__main__":
    main()
