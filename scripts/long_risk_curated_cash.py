"""Manually reviewed filing table adapter, independent of live companyfacts."""
import argparse
import json
import re
from datetime import date
from pathlib import Path
from scripts.long_risk_evidence import ISSUERS
from scripts.long_risk_ai_financials import compare,CAPEX,OCF

def load(doc,as_of):
    if doc.get("format")!="INVESTLAB_CURATED_CASH_FACTS_V1" or date.fromisoformat(doc["reviewed_on"])>as_of:
        raise ValueError("dataset unavailable at cutoff")
    out={}
    for r in doc["records"]:
        i=r["issuer"];acc=r["accession"];cik=r["cik"]
        if i in out or ISSUERS.get(i)!=cik or not re.fullmatch(r"\d{10}-\d{2}-\d{6}",acc) or r["form"]!="10-Q":
            raise ValueError("filing identity")
        prefix="https://www.sec.gov/Archives/edgar/data/"+cik+"/"+acc.replace("-","")+"/"
        if not re.fullmatch(re.escape(prefix)+r"[A-Za-z0-9_.-]+\.htm",r["source_url"]) or r["index_url"]!=prefix+acc+"-index.htm":
            raise ValueError("filing URL")
        if r["unit"]!="USD_millions" or r["statement"]!="consolidated_cash_flows" or r["scope"] not in ("cash_ppe","cash_ppe_including_internal_software"):
            raise ValueError("scope or unit")
        if date.fromisoformat(r["filed"])>as_of: raise ValueError("future filing")
        ps=r["periods"]
        if len(ps)!=2 or [(p["start"],p["end"]) for p in ps]!=[("2025-01-01","2025-09-30"),("2026-01-01","2026-09-30")]:
            raise ValueError("period mismatch")
        for p in ps:
            if date.fromisoformat(p["end"])>date.fromisoformat(r["filed"]) or type(p["cash_investment"]) is not int or p["cash_investment"]<0 or type(p["operating_cashflow"]) is not int:
                raise ValueError("invalid financial fact")
        old,new=ps
        def metrics(p):
            c,o=p["cash_investment"],p["operating_cashflow"]
            return {"cash_investment":c,"operating_cashflow":o,"investment_over_ocf_pct":round(100*c/o,4) if o>0 else None,"ocf_less_investment":o-c}
        result={"issuer":i,"scope":r["scope"],"unit":r["unit"],"accession":acc,"filed":r["filed"],
                "source_url":r["source_url"],"previous":metrics(old),"current":metrics(new),
                "investment_yoy_pct":round(100*(new["cash_investment"]-old["cash_investment"])/old["cash_investment"],4) if old["cash_investment"]>0 else None,
                "ocf_yoy_pct":round(100*(new["operating_cashflow"]-old["operating_cashflow"])/old["operating_cashflow"],4) if old["operating_cashflow"]>0 else None,
                "comparative_vintage":"2026 filing comparative; not first available in 2025"}
        if r["scope"]=="cash_ppe":
            # Bridge only the manually normalized exact-scope facts to the existing calculator.
            # This synthetic adapter object is NOT a real companyfacts API response.
            def rows(key):
                return [{"accn":acc,"form":"10-Q","filed":r["filed"],"start":p["start"],"end":p["end"],"val":p[key]*1000000} for p in ps]
            obj={"cik":cik,"facts":{"us-gaap":{CAPEX:{"units":{"USD":rows("cash_investment")}},OCF:{"units":{"USD":rows("operating_cashflow")}}}}}
            def args(p):return {"accession":acc,"start":p["start"],"end":p["end"]}
            verified=compare(obj,i,args(new),args(old),as_of)
            if verified["capex_yoy_pct"]!=result["investment_yoy_pct"] or verified["current"]["ocf_less_cash_capex"]!=result["current"]["ocf_less_investment"]*1000000:
                raise ValueError("calculator mismatch")
            result["existing_calculator_crosscheck"]=True
        else:result["existing_calculator_crosscheck"]=False
        out[i]=result
    if not out:raise ValueError("empty dataset")
    return out

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--facts",type=Path,required=True);p.add_argument("--as-of",required=True)
    a=p.parse_args();r=load(json.loads(a.facts.read_text()),date.fromisoformat(a.as_of))
    print(json.dumps({"companies":r,"actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0},sort_keys=True))
