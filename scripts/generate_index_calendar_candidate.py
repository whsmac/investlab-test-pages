"""Offline library-derived XNYS proxy dates, not an independently verified index calendar."""
import argparse
import json
from datetime import date, timedelta
from pathlib import Path
import exchange_calendars as xc

VERSION = "4.11.1"
def parse_day(value):
    d = date.fromisoformat(value)
    if d.isoformat() != value:
        raise ValueError("ISO date required")
    return d

def generate(start, end):
    if xc.__version__ != VERSION:
        raise ValueError("pinned exchange_calendars version required")
    a, b = parse_day(start), parse_day(end)
    if a < date(1990, 1, 1) or b < a or (b-a).days > 48*366:
        raise ValueError("calendar scope")
    cal = xc.get_calendar("XNYS", start=(a-timedelta(days=7)).isoformat(), end=(b+timedelta(days=7)).isoformat())
    sessions = [s.date().isoformat() for s in cal.sessions if a <= s.date() <= b]
    if not 0 < len(sessions) <= 12000:
        raise ValueError("calendar session count")
    return dict(format="INVESTLAB_INDEX_CALENDAR_CANDIDATE_V1", start=start, end=end, timezone="America/New_York", calendar="XNYS_PROXY", sourceRef="exchange_calendars 4.11.1 XNYS library-generated; independent review required", sessions=sessions, calendarVerified=False)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--start", required=True)
    p.add_argument("--end", required=True)
    p.add_argument("--output", type=Path, required=True)
    args=p.parse_args()
    result=generate(args.start,args.end)
    with args.output.open("x", encoding="utf-8") as f:
        json.dump(result,f,ensure_ascii=False,indent=2)
        f.write("\n")
    print("Candidate sessions:",len(result["sessions"]),"first",result["sessions"][0],"last",result["sessions"][-1],"verified=false")

if __name__=="__main__":
    main()
