"""Research-only evidence separation and correlated risk grouping; no composite alert."""
import argparse
import json
import math
import re
from collections import defaultdict,Counter
from datetime import date
from pathlib import Path
from scripts.long_risk_monitor import SIGNAL_IDS
# Families are conservative hypothesis groups, not statistically proven independence.
REGISTRY = {
 "NDX_M2_36M":("valuation","price_money_gap"),"SPX_M2_36M":("valuation","price_money_gap"),
 "CP":("real_economy","profits"),"M2SL":("liquidity","money"),"DFII10":("rates","real_yields"),
 "CPIAUCSL":("real_economy","inflation"),"VALUATION":("valuation","price_money_gap"),
 "MARKET_BREADTH":("market","breadth"),"AI_CAPEX_GUIDANCE":("ai_industry","investment"),
 "AI_ORDER_GUIDANCE":("ai_industry","orders"),"BAA10Y":("credit_market","credit_spreads"),
 "NFCI":("financial_conditions","conditions"),"DRTSCILM":("credit_supply","lending_standards"),
 "T10Y2Y":("rates","term_structure"),"VIXCLS":("market","volatility"),
 "BAMLH0A0HYM2":("credit_market","credit_spreads"),"DELINQUENCY":("credit_impairment","delinquency"),
 "PROPERTY":("credit_impairment","property"),"OFR_FSI":("financial_conditions","conditions"),
 "BANK_FUNDING":("credit_supply","bank_funding"),"PRIVATE_CREDIT":("credit_market","private_credit"),
 "FED_M2_SA_BILLIONS":("liquidity","money"),"FED_TOTAL_ASSETS_CONSOLIDATED_MILLIONS":("liquidity","central_bank_assets"),
 "BLS_CPI_SA":("real_economy","inflation"),
 **{k:("rates","term_structure") for k in ("UST_2Y","UST_10Y","UST_10Y_MINUS_2Y")},
 **{k:("credit_impairment","delinquency") for k in ("FED_DEL_TOTAL_SA","FED_DEL_CRE_SA","FED_DEL_RES_SA","FED_DEL_CARD_SA","FED_DEL_CI_SA")},
 **{k:("credit_supply","lending_standards") for k in ("FED_SLOOS_CI_LARGE_TIGHTEN","FED_SLOOS_CI_SMALL_TIGHTEN")},
 **{k:("credit_supply","lending_cost") for k in ("FED_SLOOS_CI_LARGE_SPREAD","FED_SLOOS_CI_SMALL_SPREAD")},
 **{k:("credit_supply","loan_demand") for k in ("FED_SLOOS_CI_LARGE_DEMAND","FED_SLOOS_CI_SMALL_DEMAND")},
 **{k:("credit_supply","loan_balance") for k in ("FED_H8_LOANS_SA","FED_H8_CI_SA","FED_H8_CRE_SA")},
 **{k:("credit_supply","bank_funding") for k in ("FED_H8_DEPOSITS_SA","FED_H8_BORROWINGS_SA")},
}
KINDS={"reported_actual","official_guidance","confirmed_event","risk_disclosure","external_estimate","unverified_claim"}
TOPICS={"investment","funding","orders","execution","power"}
ISSUERS={"CRWV":"1769628","NBIS":"1513845","MSFT":"789019","GOOGL":"1652044","AMZN":"1018724","META":"1326801"}
OFFICIAL=KINDS-{"external_estimate","unverified_claim"}

def validate_record(r,as_of):
    if r["issuer"] not in ISSUERS or ISSUERS[r["issuer"]]!=r["cik"] or r["kind"] not in KINDS or r["topic"] not in TOPICS:
        raise ValueError("evidence identity")
    if not r["id"] or not r["event_id"] or not r["claim"] or r["direction"] not in ("unassessed","worsening","improving","mixed"):
        raise ValueError("evidence fields")
    filed=date.fromisoformat(r["filed"]); period=date.fromisoformat(r["period_end"])
    if filed>as_of or period>filed: raise ValueError("evidence date")
    if r["kind"] in OFFICIAL:
        if r["form"] not in ("10-K","10-Q","8-K","20-F","6-K") or not re.fullmatch(r"\d{10}-\d{2}-\d{6}",r["accession"]):
            raise ValueError("filing metadata")
        prefix="https://www.sec.gov/Archives/edgar/data/"+r["cik"]+"/"+r["accession"].replace("-","")+"/"
        if not r["url"].startswith(prefix) or r["index_url"]!=prefix+r["accession"]+"-index.htm":
            raise ValueError("filing source mismatch")
    return True

def summarize_evidence(records,as_of):
    seen=set();events=defaultdict(list)
    for r in records:
        validate_record(r,as_of)
        if r["id"] in seen: raise ValueError("duplicate evidence id")
        seen.add(r["id"]);events[(r["issuer"],r["event_id"])].append(r)
    official_events=sum(any(r["kind"] in OFFICIAL for r in rs) for rs in events.values())
    confirmed_cuts=sum(any(r["kind"] in {"official_guidance","confirmed_event"} and r.get("action")=="capex_cut" and r["direction"]=="worsening" and r["topic"]=="investment" for r in rs) for rs in events.values())
    return {"records":len(records),"distinct_events":len(events),"official_events":official_events,
            "by_kind":dict(Counter(r["kind"] for r in records)),
            "issuers":sorted({r["issuer"] for r in records}),"explicit_official_cut_records":confirmed_cuts,
            "unassessed":sum(r["direction"]=="unassessed" for r in records),
            "actual_alerts_enabled":False,"backtest_eligible":False,
            "note":"Manual source classification, not automatic verification or proof of market risk. A disclosed risk is not an actual adverse event."}

def group_signals(readings):
    if not set(SIGNAL_IDS)<=set(REGISTRY): raise ValueError("registry incomplete")
    if set(readings)-set(REGISTRY): raise ValueError("unregistered signal")
    groups=defaultdict(lambda:defaultdict(list))
    for k,(domain,family) in REGISTRY.items():
        s=readings.get(k,{"status":"unknown"})
        if s["status"] not in ("candidate","outside_tail","unknown"): raise ValueError("signal status")
        groups[domain][family].append((k,s))
    result={}
    for domain,families in groups.items():
        f={}
        for family,rows in families.items():
            candidates=[k for k,s in rows if s["status"]=="candidate"]
            unknown=[k for k,s in rows if s["status"]=="unknown"]
            suspended=[k for k,s in rows if s["status"]=="unknown" and s.get("last_known")=="candidate"]
            f[family]={"candidate_ids":candidates,"unknown_ids":unknown,"suspended_ids":suspended,
                       "known_count":len(rows)-len(unknown),"status":"candidate" if candidates else "unconfirmed" if suspended else "unknown" if unknown else "outside_tail"}
        result[domain]={"families":f,"candidate_present":any(x["status"]=="candidate" for x in f.values()),
                        "unknown_present":any(x["unknown_ids"] for x in f.values())}
    return {"domains":result,"candidate_domains":sorted(k for k,v in result.items() if v["candidate_present"]),
            "actual_alerts_enabled":False,"backtest_eligible":False,
            "note":"Domain presence is descriptive, not independent probability or composite score."}

def extract_fact(obj,tag,accession,start,end,as_of):
    """Offline SEC companyfacts adapter. Exact filing and period; no fallbacks, no network."""
    if tag not in {"PaymentsToAcquirePropertyPlantAndEquipment","NetCashProvidedByUsedInOperatingActivities","InterestExpense","CashAndCashEquivalentsAtCarryingValue","LongTermDebtCurrent","LongTermDebtNoncurrent"}:
        raise ValueError("unreviewed concept")
    rows=obj.get("facts",{}).get("us-gaap",{}).get(tag,{}).get("units",{}).get("USD",[])
    matches=[r for r in rows if r.get("accn")==accession and r.get("start")==start and r.get("end")==end and r.get("form") in ("10-Q","10-K","20-F","6-K") and date.fromisoformat(r["filed"])<=as_of]
    vals={r["val"] for r in matches if type(r.get("val")) in (int,float) and math.isfinite(r["val"])}
    if not matches: return {"status":"unknown","reason":"exact filing/period unavailable"}
    if len(vals)!=1 or any(type(r.get("val")) not in (int,float) or not math.isfinite(r["val"]) for r in matches): return {"status":"unknown","reason":"ambiguous or invalid value"}
    return {"status":"observed","value":vals.pop(),"unit":"USD","accession":accession,"start":start,"end":end,"filed":max(r["filed"] for r in matches)}

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--evidence",type=Path,required=True)
    a=p.parse_args();obj=json.loads(a.evidence.read_text())
    if obj["format"]!="INVESTLAB_AI_EVIDENCE_V1": raise ValueError("format")
    print(json.dumps(summarize_evidence(obj["records"],date.fromisoformat(obj["reviewed_on"])),sort_keys=True))
