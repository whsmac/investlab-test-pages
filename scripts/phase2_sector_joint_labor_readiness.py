"""Metadata-only coverage review of locally reconciled research input.
No outcome values, ranking, sample-independence or empirical readiness claim.
"""
from collections import Counter
from phase2_sector_joint_labor_sources import reconcile_labor_sectors
from phase2_sector_joint_labor_rates import labor_rate_review
from phase2_sector_recovery_review import day, need

def review_study_readiness(packet, rate_manifest, equity_manifest, nominal, real, equity_extracts,
                           labor_manifest, labor_extract, extra_manifest, extra_extracts, design, *,local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review permission required")
    need(isinstance(design,dict) and set(design)=={"format","periods","minUniqueLaborPairsPerGroup"}
         and design["format"]=="INVESTLAB_LABOR_SECTOR_READINESS_PLAN_V1","readiness design")
    minimum=design["minUniqueLaborPairsPerGroup"]
    need(type(minimum) is int and 1<=minimum<=5000,"declared minimum")
    periods=design["periods"]
    need(isinstance(periods,list) and 1<=len(periods)<=100,"period count")
    seen=set();previous=None;parsed=[]
    for p in periods:
        need(isinstance(p,dict) and set(p)=={"id","start","end"},"period schema")
        ident=p["id"];a,b=day(p["start"]),day(p["end"])
        need(isinstance(ident,str) and 0<len(ident)<=80 and ident.strip()==ident and ident not in seen
             and a.year>=1990 and a<=b and (previous is None or a>previous),"ordered nonoverlapping periods")
        previous=b;seen.add(ident);parsed.append((p,a,b))
    local=reconcile_labor_sectors(packet,rate_manifest,equity_manifest,nominal,real,equity_extracts,
                                labor_manifest,labor_extract,extra_manifest,extra_extracts,local_review_confirmed=True)
    comp=local["comparison"]
    labor= labor_rate_review(packet["labor"],local_review_confirmed=True)
    by_anchor={a["anchor"]:a for a in labor["audit"]}
    need(all(b<day(comp["plan"]["cutoff"]) for _,a,b in parsed),"period must end before study cutoff")
    def summary(rows):
        included=[r for r in rows if r["status"]=="included"]
        pair=lambda rs:{tuple(r["laborPeriods"]) for r in rs}
        groups={}
        for flag,label in ((True,"peak-signal"),(False,"control")):
            rs=[r for r in included if r["nominalPeakSignal"] is flag]
            pairs=pair(rs)
            groups[label]={"anchors":len(rs),"uniqueLaborPairs":len(pairs),"repeatedAnchors":len(rs)-len(pairs),
                           "declaredMinimumMet":len(pairs)>=minimum}
        signal=pair([r for r in included if r["nominalPeakSignal"] is True])
        control=pair([r for r in included if r["nominalPeakSignal"] is False])
        reasons=Counter();sector_reasons={s:Counter() for s in comp["sectorIds"]}
        for r in rows:
            a=by_anchor[r["anchor"]]
            if r["status"]=="base-excluded":
                if a["status"]=="labor-excluded":
                    reasons.update("labor:"+s for s in a["laborStatus"] if s!="selected")
                else:reasons.update(["joint:"+a["jointStatus"]])
            elif r["status"]=="incomplete-common-window":
                for s,reason in r["sectorStatuses"].items():
                    if reason!="included":sector_reasons[s][reason]+=1
        return {"plannedAnchors":len(rows),"includedAnchors":len(included),"coverage":dict(Counter(r["status"] for r in rows)),
                "uniqueLaborPairs":len(pair(included)),"repeatedLaborAnchors":len(included)-len(pair(included)),
                "sharedLaborPairsBetweenGroups":len(signal&control),"groups":groups,
                "declaredMinimumsMet":all(g["declaredMinimumMet"] for g in groups.values()),
                "exclusionReasonCounts":dict(reasons),"sectorExclusionCounts":{s:dict(c) for s,c in sector_reasons.items()}}
    assigned=set();out=[];boundary=[]
    for p,a,b in parsed:
        rows=[]
        for r in comp["audit"]:
            if a<=day(r["anchor"])<=b:
                assigned.add(r["anchor"])
                if day(r["end"])<=b:rows.append(r)
                else:boundary.append(r["anchor"])
        out.append({**p,**summary(rows)})
    unassigned=[r["anchor"] for r in comp["audit"] if r["anchor"] not in assigned]
    return {"format":"INVESTLAB_LABOR_SECTOR_READINESS_RESULT_V1","classification":comp["classification"],
            "visibility":"private-local-only","sectorIds":comp["sectorIds"],"benchmarkId":comp["benchmarkId"],
            "returnBasis":comp["returnBasis"],"cutoff":comp["plan"]["cutoff"],"monthLag":comp["monthLag"],
            "minUniqueLaborPairsPerGroup":minimum,"minimumIsUserDeclaredNotStatistical":True,
            "plannedCount":comp["plannedCount"],"periods":out,"crossBoundaryAnchors":boundary,"outsidePeriodAnchors":unassigned,
            "allPlannedAnchorsAccounted":sum(x["plannedAnchors"] for x in out)+len(boundary)+len(unassigned)==comp["plannedCount"],
            "localExtractsMatched":True,"historicalCoverageVerified":False,"sourceIdentityVerified":False,
            "rightsVerified":False,"firstAvailableVerified":False,"calendarVerified":False,"independentSampleVerified":False,
            "actualPerformanceVerified":False,"backtestEligible":False,"modelEligible":False,"sharedPublicationAllowed":False,"requests":0,"databaseWrites":0}

MAX_READINESS_EXPORT_BYTES=1000000

def export_readiness(packet, rate_manifest, equity_manifest, nominal, real, equity_extracts,
                     labor_manifest, labor_extract, extra_manifest, extra_extracts, design, destination,
                     *,local_review_confirmed=False):
    """Recompute from supplied local bytes; exclusive metadata-only JSON export."""
    import json
    import os
    from pathlib import Path
    need(local_review_confirmed is True,"explicit local review permission required")
    target=Path(destination)
    need(target.suffix.lower()==".json","JSON output required")
    result=review_study_readiness(packet,rate_manifest,equity_manifest,nominal,real,equity_extracts,
                                 labor_manifest,labor_extract,extra_manifest,extra_extracts,design,
                                 local_review_confirmed=True)
    payload=(json.dumps(result,ensure_ascii=False,sort_keys=True,indent=2,allow_nan=False)+"\n").encode("utf-8")
    need(len(payload)<=MAX_READINESS_EXPORT_BYTES,"readiness export size")
    fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,"wb") as stream:stream.write(payload)
    return result
