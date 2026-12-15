"""A-01 H.10 offline same-date currency comparison. No market/model inference or transport."""
import argparse
import calendar
import datetime as dt
import json
import math
from pathlib import Path
from statistics import correlation
from phase2_market_source import parse_h10, FX
from phase2_direct_csv import need, observation

START, END = "2023-12-05", "2026-12-04"
CODES = tuple(FX)
BROAD = CODES[0]
INVERSE = "RXI$US_N.B.EU"  # source USD/EUR -> reciprocal EUR/USD, for common USD direction only

def usd_log_change(code, a, b):
    need(a > 0 and b > 0, "positive FX values required")
    return (-1 if code == INVERSE else 1) * 100 * math.log(b/a)

def compare(pairs):
    result = {}
    for code in CODES[1:]:
        x = [p[BROAD] for p in pairs]
        y = [p[code] for p in pairs]
        try:
            r = round(correlation(x,y),6)
        except ValueError:
            r = None
        result[code] = {"pairs":len(x), "pearson":r,
            "sameNonzeroDirection":sum(a*b>0 for a,b in zip(x,y)),
            "oppositeNonzeroDirection":sum(a*b<0 for a,b in zip(x,y)),
            "zeroEither":sum(a==0 or b==0 for a,b in zip(x,y))}
    return result

def days(a,b):
    return (dt.date.fromisoformat(b)-dt.date.fromisoformat(a)).days

def month_next(k):
    y,m=map(int,k.split("-"))
    return f"{y+(m==12):04d}-{m%12+1:02d}"

def summarize(maps,start=START,end=END):
    need(start==observation(start,"day") and end==observation(end,"day") and "2000-01-01"<=start<=end,"research range")
    need(set(maps)==set(CODES),"exact selected FX definitions")
    scoped={k:{d:v for d,v in maps[k].items() if start<=d<=end} for k in CODES}
    for values in scoped.values():
        for date,value in values.items():
            need(observation(date,"day")==date and (value is None or math.isfinite(value) and value>0),"invalid observation")
    planned=sorted(set().union(*(set(v) for v in scoped.values())))
    common=[d for d in planned if all(scoped[k].get(d) is not None for k in CODES)]
    valid=set(common)
    need(bool(common),"no common numeric rows")
    def changes(a,b):
        return {k:usd_log_change(k,scoped[k][a],scoped[k][b]) for k in CODES}
    adjacent=[changes(a,b) for a,b in zip(planned,planned[1:]) if a in valid and b in valid and 0<days(a,b)<=3]
    # Last available common exact observation in each completed calendar month; never bridge an absent month.
    last_by_month={}
    for d in common:
        y,m=map(int,d[:7].split("-"))
        month_end=f"{d[:7]}-{calendar.monthrange(y,m)[1]:02d}"
        if month_end<=end:
            last_by_month[d[:7]]=d
    keys=sorted(last_by_month)
    monthly=[changes(last_by_month[a],last_by_month[b]) for a,b in zip(keys,keys[1:]) if month_next(a)==b]
    end_return={k:round(100*((scoped[k][common[0]]/scoped[k][common[-1]] if k==INVERSE else scoped[k][common[-1]]/scoped[k][common[0]])-1),6) for k in CODES}
    lags=[days(d,f"{k}-{calendar.monthrange(*map(int,k.split('-')))[1]:02d}") for k,d in last_by_month.items()]
    return {"window":{"start":start,"end":end,"firstCommon":common[0],"lastCommon":common[-1],"plannedUnionDates":len(planned),"commonNumericDates":len(common),"notJointNumeric":len(planned)-len(common)},
        "seriesCoverage":{k:{"suppliedRows":len(scoped[k]),"numeric":sum(v is not None for v in scoped[k].values()),"missing":sum(v is None for v in scoped[k].values()),"absentUnionDates":len(planned)-len(scoped[k])} for k in CODES},
        "endpointUsdDirectionChangePct":end_return,
        "adjacentSuppliedObservations":{"pairs":len(adjacent),"excludedAdjacentPairs":max(0,len(planned)-1-len(adjacent)),"broadVsBilateral":compare(adjacent)},
        "completedMonthEndCommonObservations":{"months":len(keys),"firstMonth":keys[0] if keys else None,"lastMonth":keys[-1] if keys else None,"firstAnchorDate":last_by_month[keys[0]] if keys else None,"lastAnchorDate":last_by_month[keys[-1]] if keys else None,"maxCalendarDaysFromMonthEnd":max(lags,default=None),"adjacentMonthPairs":len(monthly),"broadVsBilateral":compare(monthly)}}

def analyze(path,through="2026-12-16"):
    parsed=parse_h10(Path(path).read_bytes(),through)
    maps={s["sourceSeries"]:{r["observationDate"]:r["value"] for r in s["packet"]} for s in parsed}
    report=summarize(maps)
    report["source"]={"sha256":parsed[0]["sha256"],"packagePrepared":parsed[0]["packagePrepared"],
                     "nativeSeries":[{k:s[k] for k in ("sourceSeries","unit","first","last","rows","missing","flagged")} for s in parsed]}
    return report

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("zip_path")
    p.add_argument("--through",default="2026-12-16")
    args=p.parse_args()
    print(json.dumps(analyze(args.zip_path,args.through),indent=2,allow_nan=False))
