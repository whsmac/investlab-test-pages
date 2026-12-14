"""Reconcile locally supplied normalized equity extracts, not publisher authentication.
Combines 154 rate-byte check with exact outcome value and declared availability checks.
No remote acquisition, conversion of price basis, or investment/model decision.
"""
import argparse
import csv
import hashlib
import io
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit
from phase2_direct_csv import number as csv_number
from phase2_sector_recovery_review import day, need, number
from phase2_sector_joint_rate_sources import reconcile, read_bytes, decode, MAX_RAW_BYTES
from phase2_sector_recovery_local import MAX_BYTES

HEADER=["date","value","availableDate"]
ROLES=("sector","benchmark")

def check_equity(packet, manifest, extracts):
    need(isinstance(manifest,dict) and set(manifest)=={"format","classification","series"}
         and manifest["format"]=="INVESTLAB_JOINT_EQUITY_EXTRACTS_V1"
         and manifest["classification"]==packet["classification"], "equity manifest schema/classification")
    need(isinstance(manifest["series"],dict) and set(manifest["series"])==set(ROLES)
         and isinstance(extracts,dict) and set(extracts)==set(ROLES), "equity roles")
    dates=packet["base"]["sessions"]
    defs=packet["base"]["definitions"]
    result={}
    for role in ROLES:
        e=manifest["series"][role];raw=extracts[role]
        need(isinstance(e,dict) and set(e)=={"seriesId","seriesKind","currency","returnBasis","unit",
            "sourceUrl","extractSha256","version","availabilityBasis","start","end"}, "equity declaration")
        need(e["seriesId"]==defs[role+"Id"] and e["seriesKind"]==
             ("homebuilder-equity-index" if role=="sector" else "comparison-index")
             and e["currency"]==defs["currency"] and e["returnBasis"]==defs["returnBasis"]
             and e["unit"]=="index-level", "equity identity/basis mismatch")
        need(isinstance(e["version"],str) and 0<len(e["version"].strip())<=150
             and len(e["version"])<=150 and e["availabilityBasis"] in
             ("declared-observation-date","declared-release-date"), "declared version/availability")
        if packet["classification"]=="synthetic":
            need(e["sourceUrl"] is None,"synthetic must not claim publisher")
        else:
            u=e["sourceUrl"]
            need(isinstance(u,str) and 0<len(u)<=2048 and not any(c.isspace() for c in u),"source URL")
            p=urlsplit(u)
            need(p.scheme=="https" and bool(p.hostname) and p.username is None
                 and p.password is None and not p.fragment,"source URL declaration")
        need(isinstance(raw,bytes) and 0<len(raw)<=MAX_RAW_BYTES and
             isinstance(e["extractSha256"],str) and re.fullmatch("[0-9a-f]{64}",e["extractSha256"])
             and hashlib.sha256(raw).hexdigest()==e["extractSha256"], "extract hash mismatch")
        need(day(e["start"])<=day(dates[0])<=day(dates[-1])<=day(e["end"]), "equity scope")
        table=csv.reader(io.StringIO(raw.decode("utf-8-sig"),newline=""),strict=True)
        need(next(table,None)==HEADER,"normalized equity CSV header")
        original={};prev=None
        for i,row in enumerate(table):
            need(i<30000 and len(row)==3,"equity row count/schema")
            d,val,available=row
            obs,avail=day(d),day(available)
            need(day(e["start"])<=obs<=day(e["end"]) and obs.weekday()<5 and avail>=obs
                 and (prev is None or prev<obs),"equity observation chronology")
            prev=obs
            value=None if val=="N/A" else csv_number(val)
            need(value is None or (number(value) and value>0),"positive equity index")
            original[d]=(value,available)
        need(bool(original),"empty equity extract")
        supplied={r["date"]:(r["value"],r["availableDate"]) for r in packet["base"][role]}
        counts={"matchedNonmissing":0,"matchedMissing":0,"sourceDateAbsent":0}
        for d in dates:
            if d not in original:
                need(d not in supplied,"fabricated equity observation: "+role+" "+d)
                counts["sourceDateAbsent"]+=1
            else:
                need(supplied.get(d)==original[d],"equity value/availability/omission mismatch: "+role+" "+d)
                counts["matchedMissing" if original[d][0] is None else "matchedNonmissing"]+=1
        result[role]={"declaration":dict(e),"sourceRows":len(original),"coverage":counts}
    need(result["sector"]["declaration"]["extractSha256"]!=result["benchmark"]["declaration"]["extractSha256"],
         "same extract cannot represent distinct series")
    return result

def review_all(packet,rate_manifest,equity_manifest,nominal,real,extracts,*,local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review permission required")
    rates=reconcile(packet,rate_manifest,nominal,real,local_review_confirmed=True)
    equities=check_equity(packet,equity_manifest,extracts)
    return {"format":"INVESTLAB_JOINT_TREASURY_EQUITY_RECONCILIATION_V1",
            "classification":packet["classification"],"visibility":"private-local-only",
            "rateReview":rates,"equityReview":equities,"normalizedExtractsMatched":True,
            "declaredEquityAvailabilityMatched":True,"publisherOriginalVerified":False,
            "sourceIdentityVerified":False,"firstAvailableVerified":False,"calendarVerified":False,
            "rightsVerified":False,"actualPerformanceVerified":False,"modelEligible":False,
            "sharedPublicationAllowed":False,"requests":0,"databaseWrites":0}

def export_review(source,rate_manifest,equity_manifest,nominal,real,sector,benchmark,destination,
                  *,local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review permission required")
    need(1<=len(nominal)<=40 and 1<=len(real)<=40,"rate file count")
    target=Path(destination);need(target.suffix.lower()==".json","JSON output required")
    raws=[read_bytes(p,MAX_BYTES) for p in (source,rate_manifest,equity_manifest)]
    output=review_all(*(decode(x) for x in raws),[read_bytes(p,MAX_RAW_BYTES) for p in nominal],
        [read_bytes(p,MAX_RAW_BYTES) for p in real],
        {"sector":read_bytes(sector,MAX_RAW_BYTES),"benchmark":read_bytes(benchmark,MAX_RAW_BYTES)},
        local_review_confirmed=True)
    output["inputHashes"]={k:hashlib.sha256(v).hexdigest() for k,v in
                           zip(("packet","rateManifest","equityManifest"),raws)}
    data=(json.dumps(output,ensure_ascii=False,sort_keys=True,allow_nan=False,indent=2)+"\n").encode("utf-8")
    need(len(data)<=MAX_BYTES,"output size")
    fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,"wb") as stream:stream.write(data)
    return output

def main(argv=None):
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("source","rate_manifest","equity_manifest","destination"):p.add_argument(name,type=Path)
    for name in ("nominal","real"):p.add_argument("--"+name,nargs="+",type=Path,required=True)
    for name in ("sector","benchmark"):p.add_argument("--"+name,type=Path,required=True)
    p.add_argument("--confirm-local-review",action="store_true")
    a=p.parse_args(argv)
    try:
        export_review(a.source,a.rate_manifest,a.equity_manifest,a.nominal,a.real,a.sector,a.benchmark,
                      a.destination,local_review_confirmed=a.confirm_local_review)
    except (OSError,ValueError,TypeError,KeyError,OverflowError,RecursionError,csv.Error):
        p.exit(2,"Private reconciliation rejected; check consent, definitions, hashes and observations.\n")
    print("Private local rate and equity extract reconciliation created; no empirical acceptance.")
    return 0

if __name__=="__main__":
    raise SystemExit(main())
