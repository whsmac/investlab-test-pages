"""Offline comparable-period cash investment research; no forecasts or trading advice."""
from datetime import date
from calendar import monthrange
from scripts.long_risk_evidence import extract_fact,ISSUERS
CAPEX="PaymentsToAcquirePropertyPlantAndEquipment"
OCF="NetCashProvidedByUsedInOperatingActivities"

def prior_year(d):
    return d.replace(year=d.year-1,day=min(d.day,monthrange(d.year-1,d.month)[1]))

def period(obj,issuer,accession,start,end,as_of):
    if issuer not in ISSUERS or str(obj.get("cik","")).lstrip("0")!=ISSUERS[issuer]:
        raise ValueError("issuer mismatch")
    a,b=date.fromisoformat(start),date.fromisoformat(end)
    if a>b or b>as_of: raise ValueError("invalid period")
    facts={k:extract_fact(obj,tag,accession,start,end,as_of) for k,tag in (("cash_capex",CAPEX),("operating_cashflow",OCF))}
    for f in facts.values():
        if f["status"]=="observed" and date.fromisoformat(f["filed"])<b:raise ValueError("filing precedes period end")
    values={k:f["value"] if f["status"]=="observed" else None for k,f in facts.items()}
    c,o=values["cash_capex"],values["operating_cashflow"]
    if c is not None and c<0:raise ValueError("negative payment concept")
    return {"issuer":issuer,"accession":accession,"start":start,"end":end,"unit":"USD",
            "facts":facts,**values,"capex_over_ocf":round(c/o,6) if c is not None and o is not None and o>0 else None,
            "ocf_less_cash_capex":o-c if c is not None and o is not None else None,
            "scope":"cash PP&E payments only; excludes noncash leases, acquisitions and other investment categories"}

def compare(obj,issuer,current,previous,as_of):
    if (prior_year(date.fromisoformat(current["start"])).isoformat()!=previous["start"] or
        prior_year(date.fromisoformat(current["end"])).isoformat()!=previous["end"]):
        raise ValueError("non-comparable periods; no implicit quarter conversion")
    a=period(obj,issuer,as_of=as_of,**current);b=period(obj,issuer,as_of=as_of,**previous)
    def change(key):
        x,y=a[key],b[key]
        return round(100*(x-y)/y,4) if x is not None and y is not None and y>0 else None
    return {"current":a,"previous":b,"capex_yoy_pct":change("cash_capex"),"ocf_yoy_pct":change("operating_cashflow"),
            "actual_alerts_enabled":False,"backtest_eligible":False,
            "note":"Cash investment changes do not establish AI-only CAPEX, guidance cuts, cancellations or distress. Missing/negative base remains unscored."}
