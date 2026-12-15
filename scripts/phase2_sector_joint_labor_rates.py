"""Local descriptive extension of joint Treasury/homebuilder review.
Monthly unemployment is a distinct, fixed-lag observation pair; never daily-filled.
All values and availability are declarations, not authenticated BLS vintages.
"""
import calendar
import datetime as dt
from collections import Counter, defaultdict
from statistics import median
from phase2_sector_joint_rates import joint_review
from phase2_sector_recovery_review import day, need, number

UNEMPLOYMENT_ID = "LNS14000000"

def month_end(label):
    need(isinstance(label,str) and len(label)==7,"month label")
    d=day(label+"-01")
    need(d>=dt.date(1990,1,1),"month scope")
    return dt.date(d.year,d.month,calendar.monthrange(d.year,d.month)[1])

def prior_month(anchor,lag):
    ordinal=anchor.year*12+anchor.month-1-lag
    year,month=divmod(ordinal,12)
    return f"{year:04d}-{month+1:02d}"

def labor_rate_review(packet, *, local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review permission required")
    need(isinstance(packet,dict) and set(packet)=={"format","joint","unemployment","monthLag","flatThresholdPp"} and packet["format"]=="INVESTLAB_LABOR_TREASURY_SECTOR_LOCAL_V1","labor schema")
    lag,flat=packet["monthLag"],packet["flatThresholdPp"]
    need(type(lag) is int and 1<=lag<=6 and number(flat) and 0<=flat<=100,"fixed month lag/threshold")
    joint=joint_review(packet["joint"],local_review_confirmed=True)
    u=packet["unemployment"]
    need(isinstance(u,dict) and set(u)=={"seriesId","provider","basis","unit","seasonalAdjustment","frequency","rows"}
         and (u["seriesId"],u["provider"],u["basis"],u["unit"],u["seasonalAdjustment"],u["frequency"])==(UNEMPLOYMENT_ID,"BLS","civilian U-3","percent-level","SA","monthly"),"unemployment identity")
    need(isinstance(u["rows"],list) and len(u["rows"])<=30000,"labor row count")
    history=defaultdict(list);keys=set()
    for row in u["rows"]:
        need(isinstance(row,dict) and set(row)=={"period","edition","value","publishedDate","availableDate","sourceVersion"},"labor row schema")
        period,edition=row["period"],row["edition"]
        end=month_end(period);pub=day(row["publishedDate"])
        available=None if row["availableDate"] is None else day(row["availableDate"])
        need(type(edition) is int and 1<=edition<=1000 and (period,edition) not in keys,"unique edition")
        need(pub>end and (available is None or available>=pub),"publication chronology")
        v=row["value"];need(v is None or number(v) and 0<=v<=100,"unemployment range")
        version=row["sourceVersion"];need(isinstance(version,str) and 0<len(version)<=160 and version.strip()==version,"source version")
        keys.add((period,edition));history[period].append(row)
    def select(period,anchor):
        rows=sorted((r for r in history.get(period,[]) if day(r["publishedDate"])<anchor),key=lambda r:r["edition"])
        if not rows:return None,"no-prior-publication"
        if any(r["edition"]!=i+1 or i and day(r["publishedDate"])<=day(rows[i-1]["publishedDate"]) for i,r in enumerate(rows)):
            return None,"edition-gap-or-order"
        # A later declared publication with unknown or late availability must not
        # silently fall back to an older numeric value.
        if any(r["availableDate"] is None or day(r["availableDate"])>=anchor for r in rows):
            return None,"availability-missing-or-late"
        if any(i and day(r["availableDate"])<day(rows[i-1]["availableDate"]) for i,r in enumerate(rows)):
            return None,"availability-order"
        r=rows[-1]
        if r["value"] is None:return None,"missing-value"
        return dict(r),"selected"
    audit=[];groups=defaultdict(list)
    for j in joint["audit"]:
        anchor=day(j["anchor"])
        periods=[prior_month(anchor,lag+1),prior_month(anchor,lag)]
        row={"anchor":j["anchor"],"end":j["end"],"jointStatus":j["status"],"status":"joint-excluded","nominalPeakSignal":j["nominalPeakSignal"],"laborPeriods":periods,"laborStatus":None,"laborObservations":None,"unemploymentChangePp":None,"unemploymentDirection":None,"rateChangesBp":None,"rateDirections":None,"relativeReturnPct":None,"maxDrawdownPct":None,"recovered":None,"firstRecoveryDate":None}
        audit.append(row)
        if j["status"]!="included":continue
        if month_end(periods[0])<dt.date(1990,1,1):raise ValueError("month scope")
        selected=[select(p,anchor) for p in periods]
        row["laborStatus"]=[x[1] for x in selected]
        if any(x[0] is None for x in selected):
            row["status"]="labor-excluded";continue
        previous,latest=[x[0] for x in selected]
        delta=round(latest["value"]-previous["value"],8)
        direction="up" if delta>flat else "down" if delta< -flat else "flat"
        row.update(status="included",laborObservations=[previous,latest],unemploymentChangePp=delta,unemploymentDirection=direction,rateChangesBp=j["changesBp"],rateDirections=j["directions"],relativeReturnPct=j["relativeReturnPct"],maxDrawdownPct=j["maxDrawdownPct"],recovered=j["recovered"],firstRecoveryDate=j["firstRecoveryDate"])
        key=("peak-signal" if j["nominalPeakSignal"] else "control",direction,*[j["directions"][k] for k in ("nominal10","real10","spread10minus2")])
        groups[key].append(row)
    included=[r for r in audit if r["status"]=="included"]
    def pair_count(rows):return len({tuple(r["laborPeriods"]) for r in rows})
    cohorts=[]
    for k,rows in sorted(groups.items()):
        unique=pair_count(rows)
        cohorts.append({"nominalPeakGroup":k[0],"unemploymentDirection":k[1],"nominalDirection":k[2],"realDirection":k[3],"spreadDirection":k[4],"n":len(rows),"uniqueLaborPeriodPairs":unique,"repeatedLaborPairAnchors":len(rows)-unique,"recovered":sum(r["recovered"] is True for r in rows),"medianRelativeReturnPct":median(r["relativeReturnPct"] for r in rows),"medianMaxDrawdownPct":median(r["maxDrawdownPct"] for r in rows)})
    unique=pair_count(included)
    return {"format":"INVESTLAB_LABOR_TREASURY_SECTOR_RESULT_V1","classification":joint["classification"],"visibility":"private-local-only","definitions":joint["definitions"],"plan":joint["plan"],"rateDefinitions":joint["rateDefinitions"],"unemploymentSeriesId":UNEMPLOYMENT_ID,"monthLag":lag,"flatThresholdPp":flat,"flatThresholdBp":joint["flatThresholdBp"],"plannedCount":len(audit),"includedCount":len(included),"uniqueLaborPeriodPairs":unique,"repeatedLaborPairAnchors":len(included)-unique,"coverage":dict(Counter(r["status"] for r in audit)),"audit":audit,"cohorts":cohorts,"sourceIdentityVerified":False,"sourceRightsVerified":False,"calendarVerified":False,"firstAvailableVerified":False,"independentSampleVerified":False,"matchedControlsVerified":False,"actualPerformanceVerified":False,"causalEffectVerified":False,"modelEligible":False,"alertEligible":False,"sharedPublicationAllowed":False,"requests":0,"databaseWrites":0}
