"""Private matched-window descriptive sector comparison, never a ranking/model.
Existing labor/Treasury/homebuilder review supplies the fixed anchor eligibility.
Additional sector paths use the identical supplied sessions, horizon and benchmark.
"""
from collections import Counter, defaultdict
from statistics import median
from phase2_sector_joint_labor_rates import labor_rate_review
from phase2_sector_recovery_review import day, need, number, path_metrics

def compare_labor_sectors(packet, *, local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review permission required")
    need(isinstance(packet,dict) and set(packet)=={"format","labor","additionalSectors"} and packet["format"]=="INVESTLAB_LABOR_TREASURY_MULTI_SECTOR_LOCAL_V1","comparison schema")
    result=labor_rate_review(packet["labor"],local_review_confirmed=True)
    base=packet["labor"]["joint"]["base"]
    defs=base["definitions"];plan=base["plan"];sessions=base["sessions"]
    positions={d:i for i,d in enumerate(sessions)}
    cutoff=day(plan["cutoff"])
    extra=packet["additionalSectors"]
    need(isinstance(extra,list) and 1<=len(extra)<=12,"sector count")
    need((len(extra)+2)*len(sessions)<=300000,"aggregate series size")
    def index(rows):
        need(isinstance(rows,list) and len(rows)<=len(sessions),"series size")
        out={}
        for r in rows:
            need(isinstance(r,dict) and set(r)=={"date","value","availableDate"} and r["date"] in positions and r["date"] not in out,"observation identity")
            need(day(r["availableDate"])>=day(r["date"]),"availability chronology")
            need(r["value"] is None or number(r["value"]) and r["value"]>0,"positive price/return index")
            out[r["date"]]=r
        return out
    sector_maps={defs["sectorId"]:index(base["sector"])}
    for s in extra:
        need(isinstance(s,dict) and set(s)=={"seriesId","currency","returnBasis","rows"},"sector schema")
        sid=s["seriesId"]
        need(isinstance(sid,str) and 0<len(sid)<=150 and sid.strip()==sid and sid not in sector_maps and sid not in (defs["benchmarkId"],defs["driverId"]),"distinct sector identity")
        need(s["currency"]==defs["currency"] and s["returnBasis"]==defs["returnBasis"],"same currency and return basis")
        sector_maps[sid]=index(s["rows"])
    benchmark=index(base["benchmark"])
    def values(series,dates):
        rows=[series.get(d) for d in dates]
        if any(r is None or r["value"] is None or day(r["availableDate"])>=cutoff for r in rows):return None
        return [r["value"] for r in rows]
    audit=[];cohorts=defaultdict(list)
    for a in result["audit"]:
        rec={"anchor":a["anchor"],"end":a["end"],"laborStatus":a["status"],"status":"base-excluded","sectorStatuses":{},"laborPeriods":a["laborPeriods"],"nominalPeakSignal":a["nominalPeakSignal"],"unemploymentDirection":a["unemploymentDirection"],"rateDirections":a["rateDirections"],"outcomes":None}
        audit.append(rec)
        if a["status"]!="included":continue
        i=positions[a["anchor"]];dates=sessions[i:i+plan["horizon"]+1]
        bv=values(benchmark,dates);metrics={}
        for sid,series in sector_maps.items():
            sv=values(series,dates)
            if sv is None or bv is None:
                rec["sectorStatuses"][sid]="missing-or-late";continue
            try: m=path_metrics(sv,bv,dates,plan["relativeRecoveryPct"])
            except (ValueError,OverflowError,ZeroDivisionError):
                rec["sectorStatuses"][sid]="numeric-range";continue
            rec["sectorStatuses"][sid]="included"
            metrics[sid]=m
        if len(metrics)!=len(sector_maps):
            rec["status"]="incomplete-common-window";continue
        rec.update(status="included",outcomes=metrics)
        key=("peak-signal" if a["nominalPeakSignal"] else "control",a["unemploymentDirection"],*[a["rateDirections"][k] for k in ("nominal10","real10","spread10minus2")])
        cohorts[key].append(rec)
    def summary(rows):
        unique=len({tuple(r["laborPeriods"]) for r in rows})
        out={}
        for sid in sector_maps:
            ms=[r["outcomes"][sid] for r in rows]
            out[sid]={"n":len(ms),"recovered":sum(m["recovered"] is True for m in ms),
                      "medianSectorReturnPct":median(m["sectorReturnPct"] for m in ms) if ms else None,
                      "medianRelativeReturnPct":median(m["relativeReturnPct"] for m in ms) if ms else None,
                      "medianMaxDrawdownPct":median(m["maxDrawdownPct"] for m in ms) if ms else None,
                      "firstRecoveryCount":sum(m["firstRecoveryDate"] is not None for m in ms)}
        return {"n":len(rows),"uniqueLaborPeriodPairs":unique,"repeatedLaborPairAnchors":len(rows)-unique,"sectorSummaries":out}
    included=[r for r in audit if r["status"]=="included"]
    return {"format":"INVESTLAB_LABOR_TREASURY_MULTI_SECTOR_RESULT_V1","classification":result["classification"],
            "visibility":"private-local-only","benchmarkId":defs["benchmarkId"],"baseSectorId":defs["sectorId"],
            "sectorIds":list(sector_maps),"currency":defs["currency"],"returnBasis":defs["returnBasis"],
            "plan":dict(plan),"monthLag":result["monthLag"],"flatThresholdPp":result["flatThresholdPp"],"flatThresholdBp":result["flatThresholdBp"],
            "plannedCount":len(audit),"includedCount":len(included),"coverage":dict(Counter(r["status"] for r in audit)),
            "baseCoverage":result["coverage"],"overall":summary(included),
            "cohorts":[{"nominalPeakGroup":k[0],"unemploymentDirection":k[1],"nominalDirection":k[2],"realDirection":k[3],"spreadDirection":k[4],**summary(rows)} for k,rows in sorted(cohorts.items())],
            "audit":audit,"sourceIdentityVerified":False,"sourceRightsVerified":False,"calendarVerified":False,"firstAvailableVerified":False,
            "independentSampleVerified":False,"matchedControlsVerified":False,"actualPerformanceVerified":False,"causalEffectVerified":False,
            "rankingAllowed":False,"modelEligible":False,"alertEligible":False,"sharedPublicationAllowed":False,"requests":0,"databaseWrites":0}
