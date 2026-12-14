"""Private descriptive joint Treasury-rate/sector study, no network or publication.
Nominal 10y peak signal and price outcomes reuse the reviewed sector engine.
All additional rate changes use the same two completed pre-anchor observations.
Declared source identities and sessions are not authenticated.
"""
from collections import Counter, defaultdict
from statistics import median
from phase2_sector_recovery_review import review, day, need, number

NOMINAL_ID = "US-TREASURY-NOMINAL-10Y"
RATE_ROLES = {"real10": "US-TREASURY-REAL-10Y", "nominal2": "US-TREASURY-NOMINAL-2Y"}

def joint_review(packet, *, local_review_confirmed=False):
    need(local_review_confirmed is True, "explicit local review permission required")
    need(isinstance(packet, dict) and set(packet) == {"format","classification","base","rateSeries","flatThresholdBp"}
         and packet["format"] == "INVESTLAB_JOINT_TREASURY_SECTOR_LOCAL_V1", "joint schema")
    need(packet["classification"] in ("synthetic","user-supplied-unverified"), "classification")
    flat = packet["flatThresholdBp"]
    need(number(flat) and 0 <= flat <= 1000, "flat threshold bp")
    base = packet["base"]
    need(isinstance(base,dict) and base.get("study") == "yield-homebuilders"
         and base.get("definitions",{}).get("driverId") == NOMINAL_ID, "nominal 10y base required")
    result = review(base, local_review_confirmed=True)
    dates = base["sessions"]
    positions = {d:i for i,d in enumerate(dates)}
    series = packet["rateSeries"]
    need(isinstance(series,dict) and set(series) == set(RATE_ROLES), "rate roles")
    maps = {"nominal10": {r["date"]:r for r in base["driver"]}}
    for role, expected in RATE_ROLES.items():
        entry = series[role]
        need(isinstance(entry,dict) and set(entry)=={"seriesId","unit","rows"}
             and entry["seriesId"]==expected and entry["unit"]=="percent-level", "rate identity/unit")
        rows = entry["rows"]
        need(isinstance(rows,list) and len(rows)<=len(dates), "rate row count")
        by_date = {}
        for row in rows:
            need(isinstance(row,dict) and set(row)=={"date","value","availableDate"}
                 and row["date"] in positions and row["date"] not in by_date, "rate observation identity")
            need(day(row["availableDate"])>=day(row["date"]), "rate availability chronology")
            need(row["value"] is None or number(row["value"]), "rate numeric value")
            by_date[row["date"]] = row
        maps[role] = by_date

    def pair(role, previous, latest, anchor):
        observations = [maps[role].get(d) for d in (previous,latest)]
        if any(r is None or r["value"] is None or day(r["availableDate"])>=day(anchor) for r in observations):
            return None
        return tuple(r["value"] for r in observations)

    def direction(bp):
        return "up" if bp>flat else "down" if bp< -flat else "flat"

    audit = []
    cohorts = defaultdict(list)
    for row in result["audit"]:
        rec = {"anchor":row["anchor"], "end":row["end"], "nominalPeakSignal":row["signal"],
               "baseStatus":row["status"], "status":"base-excluded", "rateDates":None,
               "changesBp":None,"directions":None,"relativeReturnPct":None,"maxDrawdownPct":None,
               "recovered":None,"firstRecoveryDate":None}
        audit.append(rec)
        if row["status"] != "included":
            continue
        i=positions[row["anchor"]]
        previous,latest=dates[i-2:i]
        rec["rateDates"]=[previous,latest]
        n,s,t=(pair(role,previous,latest,row["anchor"]) for role in ("nominal10","nominal2","real10"))
        if any(x is None for x in (n,s,t)):
            rec["status"]="rate-missing-or-late"
            continue
        # Percent levels -> basis points; round floating representation noise only.
        changes={"nominal10":round((n[1]-n[0])*100,8),
                 "real10":round((t[1]-t[0])*100,8),
                 "spread10minus2":round(((n[1]-s[1])-(n[0]-s[0]))*100,8)}
        if not all(number(v) for v in changes.values()):
            rec["status"]="rate-numeric-range"
            continue
        directions={k:direction(v) for k,v in changes.items()}
        rec.update(status="included",changesBp=changes,directions=directions,
                   relativeReturnPct=row["relativeReturnPct"],maxDrawdownPct=row["maxDrawdownPct"],
                   recovered=row["recovered"],firstRecoveryDate=row["firstRecoveryDate"])
        key=("peak-signal" if row["signal"] else "control",directions["nominal10"],
             directions["real10"],directions["spread10minus2"])
        cohorts[key].append(rec)
    summaries=[]
    for key,rows in sorted(cohorts.items()):
        recovered=sum(r["recovered"] is True for r in rows)
        summaries.append({"nominalPeakGroup":key[0],"nominalDirection":key[1],"realDirection":key[2],
                          "spreadDirection":key[3],"n":len(rows),"recovered":recovered,
                          "descriptiveRecoveryPct":100*recovered/len(rows),
                          "medianRelativeReturnPct":median(r["relativeReturnPct"] for r in rows),
                          "medianMaxDrawdownPct":median(r["maxDrawdownPct"] for r in rows)})
    return {"format":"INVESTLAB_JOINT_TREASURY_SECTOR_RESULT_V1","classification":packet["classification"],
            "visibility":"private-local-only","definitions":dict(base["definitions"]),
            "rateDefinitions":{"nominal10":NOMINAL_ID,**RATE_ROLES,"spread":"nominal10-minus-nominal2"},
            "flatThresholdBp":flat,"plan":dict(base["plan"]),"plannedCount":len(audit),
            "includedCount":sum(x["status"]=="included" for x in audit),
            "coverage":dict(Counter(x["status"] for x in audit)),
            "baseCoverage":result["coverage"],"audit":audit,"cohorts":summaries,
            "sourceIdentityVerified":False,"sourceRightsVerified":False,"calendarVerified":False,
            "firstAvailableVerified":False,"independentSampleVerified":False,"matchedControlsVerified":False,
            "actualPerformanceVerified":False,"causalEffectVerified":False,"modelEligible":False,
            "alertEligible":False,"sharedPublicationAllowed":False,"requests":0,"databaseWrites":0}
