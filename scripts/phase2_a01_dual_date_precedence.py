"""Compare NDX and the previously reviewed SPX RTF observation-date coverage.
Personal offline research only. Does not export dates, price or return values.
"""
import argparse
import datetime as dt
import json
import re
from collections import Counter
from decimal import Decimal
from pathlib import Path

from phase2_a01_nontrading_precedence import audit, day, read_ndx, read_checkpoints, read_event_dates, require, DAY, FLOOR

ROW = re.compile(r"(\d{1,2}/\d{1,2}/\d{4}),(\d+(?:\.\d+)?)[\\}]?")

def read_spx_dates(text, start, stop):
    require(text.startswith("{\\rtf") and re.search(r"\bATE,SPX\\",text),"reviewed RTF format")
    states={}
    last=None
    quarantined=0
    for line in text.splitlines():
        row=ROW.fullmatch(line)
        if not row:
            require(not re.match(r"^\d{1,2}/\d{1,2}/\d{4},",line),"unrecognized SPX data row")
            continue
        d=dt.datetime.strptime(row[1],"%m/%d/%Y").date()
        if not start<=d<=stop:
            continue
        require(last is None or d>last,"duplicate/unordered SPX date")
        last=d
        require(Decimal(row[2])>0,"invalid SPX close")
        if d.weekday()>=5:
            quarantined+=1
        else:
            states[d]=True
    require(states,"no in-scope SPX numeric dates")
    return states,quarantined

def compare(ndx,spx,events,checkpoints,start,stop):
    # The only SPX checkpoint must be explicitly NYSE, still not an authoritative index calendar.
    n=audit(ndx,read_checkpoints(checkpoints),events,start,stop)
    spx_cp={}
    for row in checkpoints["checkpoints"]:
        if row["exchange"]=="NYSE":
            d=day(row["date"])
            require(d not in spx_cp and row["expected"] in {"closed","session"},"SPX checkpoint")
            spx_cp[d]=row["expected"]
    s=audit(spx,spx_cp,events,start,stop)
    pairs=Counter()
    for k in range((stop-start).days+1):
        d=start+k*DAY
        seen_ndx=ndx.get(d) is True
        seen_spx=spx.get(d) is True
        pairs["both" if seen_ndx and seen_spx else "NDX-only" if seen_ndx else "SPX-only" if seen_spx else "neither"]+=1
    require(sum(pairs.values())==n["calendarDays"]==s["calendarDays"],"cross-index denominator")
    direct=len({d for d,v in ndx.items() if v}&{d for d,v in spx.items() if v})
    require(direct==pairs["both"],"independent common-date check")
    return {"NDX":n,"SPX":s,"crossIndexObservationPresence":dict(sorted(pairs.items())),
            "calendarVerified":False,"modelEligible":False,"requests":0,"databaseWrites":0}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ("ndx","spx","checkpoints","policy","macro"):
        p.add_argument("--"+arg,type=Path,required=True)
    p.add_argument("--start",required=True);p.add_argument("--end",required=True)
    a=p.parse_args();start=day(a.start);stop=day(a.end)
    require(FLOOR<=start<=stop and (stop-start).days<=3*366,"research scope")
    with a.ndx.open(encoding="utf-8-sig",newline="") as f:
        ndx=read_ndx(f,start,stop)
    spx,quarantined=read_spx_dates(a.spx.read_text(encoding="utf-8"),start,stop)
    load=lambda p:json.loads(p.read_text(encoding="utf-8"))
    out=compare(ndx,spx,read_event_dates(load(a.policy),load(a.macro)),load(a.checkpoints),start,stop)
    out["SPXWeekendQuarantined"]=quarantined
    print(json.dumps(out,indent=2))

if __name__=="__main__":
    main()
