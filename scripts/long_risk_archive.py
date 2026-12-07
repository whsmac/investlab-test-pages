"""Append-only research archive with checked lineage. No DB or alert writes."""
import argparse
import hashlib
import json
import math
import os
import re
import tempfile
from collections import Counter
from datetime import datetime, date
from pathlib import Path
from zoneinfo import ZoneInfo
from scripts.long_risk_monitor import FORMAT as MONITOR_FORMAT, SIGNAL_IDS

FORMAT = "INVESTLAB_RISK_ARCHIVE_V1"
KST = ZoneInfo("Asia/Seoul")

def canonical(value):
    return json.dumps(value,sort_keys=True,separators=(",",":"),ensure_ascii=False,allow_nan=False).encode("utf-8")

def digest(value):
    return hashlib.sha256(canonical(value)).hexdigest()

def stamp(value):
    dt=datetime.fromisoformat(value)
    if dt.tzinfo is None:
        raise ValueError("timezone required")
    return dt

def validate_monitor(m):
    if m.get("format")!=MONITOR_FORMAT or m.get("actual_alerts_enabled") is not False or m.get("backtest_eligible") is not False or m.get("database_writes")!=0:
        raise ValueError("unsafe monitor")
    dt=stamp(m["checked_at"])
    if m.get("prior_checked_at") is not None and stamp(m["prior_checked_at"])>=dt:
        raise ValueError("invalid prior timestamp")
    if set(m["signals"])!=set(SIGNAL_IDS):
        raise ValueError("registry mismatch")
    for k,s in m["signals"].items():
        if s.get("alert_eligible") is not False or s.get("checked_at")!=m["checked_at"]:
            raise ValueError("signal guard")
        if s.get("status") not in ("candidate","outside_tail","unknown"):
            raise ValueError("unknown status")
        if s["status"]!="unknown":
            if date.fromisoformat(s["observed_at"])>dt.date():
                raise ValueError("future observation")
            if not all(isinstance(s.get(x),(int,float)) and not isinstance(s[x],bool) and math.isfinite(s[x]) for x in ("value","percentile")) or not 0<=s["percentile"]<=100:
                raise ValueError("invalid numeric signal")
    return dt

def summarize(current, prior):
    changes={}
    for key,s in current["signals"].items():
        p=(prior or {}).get("signals",{}).get(key)
        change={"status":s["status"],"transition":s["transition"],
                "candidate_first_seen":s.get("candidate_first_seen"),
                "elapsed_calendar_days":s.get("elapsed_calendar_days"),
                "observation_change":None,"percentile_change":None,"observation_gap_days":None,
                "interrupted":False}
        if p and p.get("status")=="unknown":
            change["interrupted"]=True
        # Compare actual successive known observations, not revisions or unknown readings.
        if p and p["status"]!="unknown" and s["status"]!="unknown":
            delta=(date.fromisoformat(s["observed_at"])-date.fromisoformat(p["observed_at"])).days
            if delta>0:
                change.update(observation_gap_days=delta,
                              observation_change=round(s["value"]-p["value"],6),
                              percentile_change=round(s["percentile"]-p["percentile"],4))
        changes[key]=change
    counts=Counter(x["status"] for x in changes.values())
    transitions=Counter(x["transition"] for x in changes.values())
    return {"tracked":len(changes),"candidate":counts["candidate"],"outside_tail":counts["outside_tail"],
            "unknown":counts["unknown"],"transitions":dict(sorted(transitions.items())),"changes":changes}

def empty():
    return {"format":FORMAT,"entries":[],"actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0}

def validate(archive):
    if archive.get("format")!=FORMAT or archive.get("actual_alerts_enabled") is not False or archive.get("backtest_eligible") is not False or archive.get("database_writes")!=0:
        raise ValueError("archive guard")
    last=None
    ids=set()
    for entry in archive["entries"]:
        m=entry["monitor"]
        dt=validate_monitor(m)
        rid=entry["run_id"]
        if not isinstance(rid,str) or not re.fullmatch(r"[0-9]+",rid) or rid in ids:
            raise ValueError("invalid or duplicate run id")
        if not re.fullmatch(r"[0-9a-f]{40}",entry["source_commit"]):
            raise ValueError("invalid source commit")
        ids.add(rid)
        if entry["day_kst"]!=dt.astimezone(KST).date().isoformat():
            raise ValueError("day mismatch")
        if last and dt<=stamp(last["monitor"]["checked_at"]):
            raise ValueError("non-monotonic checks")
        if m.get("prior_checked_at")!=(last["monitor"]["checked_at"] if last else None):
            raise ValueError("monitor lineage mismatch")
        if entry["previous_hash"]!=(last["entry_hash"] if last else None):
            raise ValueError("hash lineage mismatch")
        if entry["entry_hash"]!=digest({k:v for k,v in entry.items() if k!="entry_hash"}):
            raise ValueError("entry hash mismatch")
        if entry["summary"]!=summarize(m,last["monitor"] if last else None):
            raise ValueError("summary mismatch")
        last=entry
    return archive

def append(archive, monitor, run_id, source_commit):
    validate(archive)
    dt=validate_monitor(monitor)
    for e in archive["entries"]:
        if e["run_id"]==run_id:
            if e["source_commit"]==source_commit and e["monitor"]==monitor:
                return archive,False
            raise ValueError("run id collision: immutable entry differs")
    last=archive["entries"][-1] if archive["entries"] else None
    e={"run_id":run_id,"source_commit":source_commit,"day_kst":dt.astimezone(KST).date().isoformat(),
       "previous_hash":last["entry_hash"] if last else None,"monitor":monitor,
       "summary":summarize(monitor,last["monitor"] if last else None)}
    e["entry_hash"]=digest(e)
    out=dict(archive,entries=[*archive["entries"],e])
    return validate(out),True

def daily(archive):
    validate(archive)
    days={}
    for e in archive["entries"]:
        d=e["day_kst"]
        prev=days.get(d)
        s=e["summary"]
        days[d]={"day_kst":d,"checks":(prev["checks"] if prev else 0)+1,"last_checked_at":e["monitor"]["checked_at"],
                 "candidate":s["candidate"],"outside_tail":s["outside_tail"],"unknown":s["unknown"],
                 "latest_run_id":e["run_id"]}
    return {"format":"INVESTLAB_RISK_DAILY_V1","actual_alerts_enabled":False,"backtest_eligible":False,
            "days":list(days.values()),"note":"Latest check per KST day. Missing days are not filled; same-day checks remain in archive."}

def write_atomic(path,value):
    path.parent.mkdir(parents=True,exist_ok=True)
    fd,name=tempfile.mkstemp(dir=path.parent,prefix=".archive-")
    try:
        with os.fdopen(fd,"wb") as f:
            f.write(canonical(value)+b"\n")
            f.flush()
            os.fsync(f.fileno())
        os.replace(name,path)
    finally:
        if os.path.exists(name):
            os.unlink(name)

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

def main():
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest="cmd",required=True)
    seed=sub.add_parser("seed")
    seed.add_argument("--monitor",type=Path,required=True)
    seed.add_argument("--archive",type=Path,required=True)
    seed.add_argument("--run-id",required=True)
    seed.add_argument("--source-commit",required=True)
    prior=sub.add_parser("prior")
    prior.add_argument("--archive",type=Path,required=True)
    prior.add_argument("--output",type=Path,required=True)
    add=sub.add_parser("append")
    add.add_argument("--archive",type=Path,required=True)
    add.add_argument("--monitor",type=Path,required=True)
    add.add_argument("--run-id",required=True)
    add.add_argument("--source-commit",required=True)
    add.add_argument("--daily",type=Path,required=True)
    args=p.parse_args()
    if args.cmd=="seed":
        if args.archive.exists():
            raise ValueError("seed cannot overwrite")
        a,_=append(empty(),read(args.monitor),args.run_id,args.source_commit)
        write_atomic(args.archive,a)
    elif args.cmd=="prior":
        a=validate(read(args.archive))
        if not a["entries"]:
            raise ValueError("empty archive")
        write_atomic(args.output,a["entries"][-1]["monitor"])
    else:
        a,added=append(read(args.archive),read(args.monitor),args.run_id,args.source_commit)
        write_atomic(args.archive,a)
        d=daily(a)
        write_atomic(args.daily,d)
        print("Archive entries:",len(a["entries"]),"KST days:",len(d["days"]),"added:",added)
        print("Latest transition counts:",a["entries"][-1]["summary"]["transitions"])
        print("Archive root:",a["entries"][-1]["entry_hash"])
if __name__=="__main__":
    main()
