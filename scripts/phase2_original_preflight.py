"""Offline partial original intake: metadata only, no download, writes, or model activation."""
import argparse
import hashlib
import json
from pathlib import Path
from phase2_direct_csv import PROFILES, START, need, observation, parse
from phase2_market_source import parse_cboe, parse_ebp, parse_h10

MARKET = {"VIX_History.csv": ("I10",), "VXN_History.csv": ("I11",),
          "ebp_csv.csv": ("I15",), "FRB_H10.zip": ("I28", "I29")}
NAMES = tuple(dict.fromkeys([n for p in PROFILES.values() for n in p[1]] + list(MARKET)))
LIMIT = 8_000_000

def preflight(root, through, *, local_review_confirmed=False):
    need(local_review_confirmed is True, "explicit local review required")
    through = observation(through, "day")
    need(through >= START, "invalid research cutoff")
    root = Path(root).resolve(strict=True)
    need(root.is_dir(), "directory required")
    raw, files = {}, {}
    for name in NAMES:
        p = root / name
        row = {"name":name, "status":"not-located", "sha256":None, "bytes":None}
        files[name] = row
        if p.is_symlink():
            row["status"] = "blocked-path"
            continue
        if not p.exists():
            continue
        if not p.is_file() or p.stat().st_size > LIMIT:
            row["status"] = "blocked-path-or-size"
            continue
        try:
            with p.open("rb") as stream:
                data = stream.read(LIMIT+1)
            need(0 < len(data) <= LIMIT, "file size")
            raw[name] = data
            row.update(status="bytes-read", sha256=hashlib.sha256(data).hexdigest(), bytes=len(data))
        except (OSError, ValueError):
            row["status"] = "read-failed"
    series = []
    def blocked(i, names, reason):
        return {"indicatorId":i,"files":list(names),"status":reason,"rows":None,"first":None,"last":None,"missing":None,"qualityFlagged":None}
    for i,p in PROFILES.items():
        names=p[1]
        if not all(n in raw for n in names):
            series.append(blocked(i,names,"required-file-unavailable"))
            continue
        try:
            merged={}
            for n in names:
                for day,label,val in parse(raw[n],p):
                    need(day<=through,"future date")
                    need(day not in merged or merged[day]==(label,val),"overlap conflict")
                    merged[day]=(label,val)
            dates=sorted(d for d in merged if d>=START)
            need(dates,"no in-scope rows")
            series.append({"indicatorId":i,"files":list(names),"sourceSeries":p[2],"status":"structural-review","rows":len(dates),"first":dates[0],"last":dates[-1],"missing":sum(merged[d][1] is None for d in dates),"qualityFlagged":None})
        except (ValueError, UnicodeError, OSError, IndexError, KeyError):
            series.append(blocked(i,names,"schema-or-coverage-review-failed"))
    for n,ids in MARKET.items():
        if n not in raw:
            series.extend(blocked(i,[n],"required-file-unavailable") for i in ids)
            continue
        try:
            if n.startswith("VIX_"): packets=[parse_cboe(raw[n],"VIX",through)]
            elif n.startswith("VXN_"): packets=[parse_cboe(raw[n],"VXN",through)]
            elif n=="ebp_csv.csv": packets=[parse_ebp(raw[n],through)]
            else: packets=parse_h10(raw[n],through)
            for p in packets:
                series.append({"indicatorId":p["indicatorId"],"files":[n],"sourceSeries":p["sourceSeries"],"status":"structural-review","rows":p["rows"],"first":p["first"],"last":p["last"],"missing":p["missing"],"qualityFlagged":p["flagged"]})
        except Exception:
            # Invalid archives/XML/CSV must not halt other independent inputs; no exception text or values exported.
            series.extend(blocked(i,[n],"schema-or-coverage-review-failed") for i in ids)
    for r in series:
        r.update(sourceIdentityVerified=False,rightsVerified=False,firstAvailableVerified=False,calendarVerified=False,modelEligible=False)
    complete={r["indicatorId"] for r in series if r["status"]=="structural-review"}
    return {"format":"INVESTLAB_ORIGINAL_PREFLIGHT_V1","through":through,"files":list(files.values()),"series":series,"candidateFiles":len(NAMES),"readFiles":len(raw),"structurallyReviewedIndicators":len(complete),"independentlyVerifiedIndicators":0,"actualEvaluatedWindows":0,"networkRequests":0,"databaseWrites":0,"modelEligible":False}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("root",type=Path)
    p.add_argument("--through",required=True)
    p.add_argument("--confirm-local-review",action="store_true")
    a=p.parse_args()
    print(json.dumps(preflight(a.root,a.through,local_review_confirmed=a.confirm_local_review),ensure_ascii=False,indent=2))
