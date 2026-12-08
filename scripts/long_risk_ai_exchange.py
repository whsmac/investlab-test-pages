"""Untrusted user-AI claim import preview. No network, execution, storage or portfolio access."""
import json
import re
from datetime import date
from urllib.parse import urlsplit
from scripts.long_risk_archive import digest

FORMAT="INVESTLAB_RESEARCH_EXCHANGE_V1"
FORMAT_V2="INVESTLAB_RESEARCH_EXCHANGE_V2"
MAX_BYTES=65536
KINDS={"reported_actual","official_guidance","confirmed_event","risk_disclosure","external_estimate","unverified_claim"}
METRICS={"cash_investment","operating_cashflow"}
def short(s,n):
    if not isinstance(s,str) or not s.strip() or len(s)>n or any(ord(c)<32 for c in s):raise ValueError("invalid text")
    return s
def source_url(s):
    short(s,2048)
    if re.search(r"\s|\\\\",s) or not s.startswith("https://"):
        raise ValueError("invalid source URL")
    u=urlsplit(s)
    if u.scheme!="https" or not u.hostname or u.username or u.password or u.port not in (None,443):
        raise ValueError("invalid source URL")
    # Stored only as inert untrusted text; never fetched or executed here.
    return s
def unique_pairs(pairs):
    out={}
    for k,v in pairs:
        if k in out:raise ValueError("duplicate JSON key")
        out[k]=v
    return out
def reject_constant(_):
    raise ValueError("invalid JSON constant")

def iso(s):
    if not isinstance(s,str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}",s):raise ValueError("invalid date")
    return date.fromisoformat(s)

def check_depth(obj,depth=0):
    if depth>12:raise ValueError("JSON depth limit")
    if isinstance(obj,dict):
        for v in obj.values():check_depth(v,depth+1)
    elif isinstance(obj,list):
        for v in obj:check_depth(v,depth+1)

def preview(raw,facts,as_of):
    if not isinstance(raw,str) or len(raw.encode("utf-8"))>MAX_BYTES:raise ValueError("payload limit")
    try:
        obj=json.loads(raw,object_pairs_hook=unique_pairs,parse_constant=reject_constant)
    except RecursionError as e:raise ValueError("JSON depth limit") from e
    check_depth(obj)
    if not isinstance(obj,dict) or set(obj)!={"format","claims"} or obj["format"] not in (FORMAT,FORMAT_V2) or not isinstance(obj["claims"],list) or not 1<=len(obj["claims"])<=30:
        raise ValueError("exchange format")
    v2=obj["format"]==FORMAT_V2
    seen=set();rows=[]
    for c in obj["claims"]:
        required={"id","issuer","kind","claim","source_urls"}
        if not isinstance(c,dict) or not required<=set(c) or set(c)-required-{"numeric"}:raise ValueError("claim fields")
        cid=short(c["id"],64)
        if not re.fullmatch("[A-Za-z0-9_-]+",cid) or cid in seen:raise ValueError("claim ID")
        seen.add(cid);issuer=short(c["issuer"],16)
        if not re.fullmatch("[A-Z0-9.:-]+",issuer) or c["kind"] not in KINDS:raise ValueError("claim identity")
        short(c["claim"],2000)
        if not isinstance(c["source_urls"],list) or len(c["source_urls"])>5:raise ValueError("source list")
        for u in c["source_urls"]:source_url(u)
        status="needs_review";ref=None
        if "numeric" in c:
            n=c["numeric"]
            if not isinstance(n,dict) or set(n)!=({"metric","period_end","unit","value","scope"}|({"period_start"} if v2 else set())) or n["metric"] not in METRICS or n["unit"]!="USD_millions" or type(n["value"]) is not int or abs(n["value"])>10**12 or n["scope"] not in ("cash_ppe","cash_ppe_including_internal_software"):
                raise ValueError("numeric claim fields")
            d=iso(n["period_end"])
            if v2 and iso(n["period_start"])>d:raise ValueError("period order")
            if d>as_of:raise ValueError("future observation")
            f=facts.get(issuer)
            period={"2025-09-30":"previous","2026-09-30":"current"}.get(n["period_end"])
            if c["kind"]=="reported_actual" and f and period and date.fromisoformat(f["filed"])<=as_of and f["scope"]==n["scope"] and f["source_url"] in c["source_urls"] and (not v2 or n["period_start"]==n["period_end"][:4]+"-01-01"):
                status=("numeric_match" if f[period][n["metric"]]==n["value"] else "numeric_mismatch") if v2 else "legacy_period_unconfirmed"
                ref={"accession":f["accession"],"source_url":f["source_url"],"reviewed_value":f[period][n["metric"]],"metric":n["metric"],"period_start":n["period_end"][:4]+"-01-01","period_end":n["period_end"],"unit":n["unit"],"scope":n["scope"]}
        # Even numeric_match does not verify the narrative or its causal conclusion.
        rows.append({"id":cid,"issuer":issuer,"asserted_kind":c["kind"],"status":status,"local_reference":ref,
                     "claim_hash":digest(c),"approved":False,"eligible_for_risk_signal":False})
    return {"format":"INVESTLAB_RESEARCH_IMPORT_PREVIEW_V1","claims":rows,
            "actual_alerts_enabled":False,"database_writes":0,"portfolio_writes":0,
            "note":"Untrusted assertions; only exact numeric agreement with a curated record is checked. All narrative and source authenticity require review."}
