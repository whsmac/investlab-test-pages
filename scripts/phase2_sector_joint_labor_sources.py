"""Reconcile local Treasury bytes and normalized labor/equity extracts.
Hash and row equality are not proof of publisher authenticity or historical vintage.
"""
import csv
import hashlib
import io
import re
from decimal import Decimal
from urllib.parse import urlsplit
from phase2_sector_joint_labor_comparison import compare_labor_sectors
from phase2_sector_joint_equity_sources import review_all, check_equity
from phase2_sector_joint_rate_sources import MAX_RAW_BYTES
from phase2_sector_recovery_review import day, need
from phase2_sector_joint_labor_rates import month_end

HEADER=["period","edition","value","publishedDate","availableDate","sourceVersion"]

def reconcile_labor_sectors(packet, rate_manifest, equity_manifest, nominal, real, equity_extracts,
                            labor_manifest, labor_extract, extra_manifest, extra_extracts, *,local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review permission required")
    comparison=compare_labor_sectors(packet,local_review_confirmed=True)
    labor=packet["labor"];joint=labor["joint"];classification=joint["classification"]
    base=joint["base"];defs=base["definitions"]
    prior=review_all(joint,rate_manifest,equity_manifest,nominal,real,equity_extracts,local_review_confirmed=True)
    seen=set(rate_manifest["nominalSha256"]+rate_manifest["realSha256"])
    for e in equity_manifest["series"].values():
        digest=e["extractSha256"];need(digest not in seen,"duplicate extract role");seen.add(digest)
    def identity(raw,digest):
        need(isinstance(raw,bytes) and 0<len(raw)<=MAX_RAW_BYTES and isinstance(digest,str)
             and re.fullmatch("[0-9a-f]{64}",digest) and hashlib.sha256(raw).hexdigest()==digest and digest not in seen,"extract hash/role mismatch")
        seen.add(digest)
    m=labor_manifest
    need(isinstance(m,dict) and set(m)=={"format","classification","seriesId","provider","basis","unit","frequency","seasonalAdjustment","start","end","sourceUrl","version","extractSha256"}
         and m["format"]=="INVESTLAB_UNEMPLOYMENT_EDITION_EXTRACT_V1" and m["classification"]==classification,"labor manifest schema")
    u=labor["unemployment"]
    need(all(m[k]==u[k] for k in ("seriesId","provider","basis","unit","frequency","seasonalAdjustment")),"labor identity")
    need(isinstance(m["version"],str) and 0<len(m["version"])<=160 and m["version"].strip()==m["version"],"labor extract version")
    if classification=="synthetic":
        need(m["sourceUrl"] is None,"synthetic publisher declaration")
    else:
        url=m["sourceUrl"];need(isinstance(url,str) and len(url)<=2048 and not any(c.isspace() for c in url),"source URL")
        parsed=urlsplit(url);need(parsed.scheme=="https" and parsed.hostname and not parsed.username and not parsed.password and not parsed.fragment,"source URL declaration")
    identity(labor_extract,m["extractSha256"])
    start,end=month_end(m["start"]),month_end(m["end"]);need(start<=end,"labor scope")
    table=csv.reader(io.StringIO(labor_extract.decode("utf-8-sig"),newline=""),strict=True)
    need(next(table,None)==HEADER,"labor CSV header")
    source={};prev=None
    for i,row in enumerate(table):
        need(i<30000 and len(row)==6,"labor row size/schema")
        p,e,v,pub,av,version=row
        need(start<=month_end(p)<=end and re.fullmatch("[1-9][0-9]{0,3}",e) and 1<=int(e)<=1000,"labor period/edition")
        key=(p,int(e));need(prev is None or prev<key,"labor row order/duplicate");prev=key
        need(day(pub)>month_end(p) and (av=="N/A" or day(av)>=day(pub)),"labor dates")
        need(v=="N/A" or re.fullmatch("[0-9]{1,3}(?:\\.[0-9]{1,12})?",v),"labor decimal")
        val=None if v=="N/A" else Decimal(v)
        need(val is None or 0<=val<=100,"labor value range")
        need(0<len(version)<=160 and version.strip()==version,"labor row version")
        source[key]=(val,pub,None if av=="N/A" else av,version)
    supplied={(r["period"],r["edition"]):(None if r["value"] is None else Decimal(str(r["value"])),r["publishedDate"],r["availableDate"],r["sourceVersion"]) for r in u["rows"]}
    need(bool(source) and source==supplied,"labor value/edition/availability/omission mismatch")
    # Explicit normalized extract declaration for each added sector. Reuse the
    # existing equity checker through the same two-role contract, not its signal engine.
    need(isinstance(extra_manifest,dict) and isinstance(extra_extracts,dict),"extra sector maps")
    ids={s["seriesId"] for s in packet["additionalSectors"]}
    need(set(extra_manifest)==set(extra_extracts)==ids,"extra sector coverage")
    extras={}
    for s in packet["additionalSectors"]:
        sid=s["seriesId"];e=extra_manifest[sid];raw=extra_extracts[sid]
        need(isinstance(e,dict) and e.get("seriesKind")=="sector-equity-index","additional sector declaration")
        identity(raw,e.get("extractSha256"))
        # Adapt only the role label required by the older checker, retaining the
        # actual sector identifier and all value/basis/availability checks.
        adapted={**joint,"base":{**base,"definitions":{**defs,"sectorId":sid},"sector":s["rows"]}}
        manifest={"format":"INVESTLAB_JOINT_EQUITY_EXTRACTS_V1","classification":classification,
                  "series":{"sector":{**e,"seriesKind":"homebuilder-equity-index"},"benchmark":equity_manifest["series"]["benchmark"]}}
        check=check_equity(adapted,manifest,{"sector":raw,"benchmark":equity_extracts["benchmark"]})["sector"]
        check["declaration"]["seriesKind"]="sector-equity-index";extras[sid]=check
    return {"format":"INVESTLAB_LABOR_TREASURY_MULTI_SECTOR_RECONCILIATION_V1","classification":classification,
            "visibility":"private-local-only","rateCoverage":prior["rateReview"]["rateCoverage"],
            "treasurySourceFiles":prior["rateReview"]["sourceFiles"],"baseEquityReview":prior["equityReview"],
            "laborReview":{"declaration":dict(m),"matchedRows":len(source),"matchedMissing":sum(v[0] is None for v in source.values()),"uniquePeriods":len({p for p,e in source})},
            "additionalSectorReview":extras,"localExtractsMatched":True,"comparison":comparison,
            "publisherOriginalVerified":False,"sourceIdentityVerified":False,"historicalVintageVerified":False,
            "firstAvailableVerified":False,"calendarVerified":False,"rightsVerified":False,
            "actualPerformanceVerified":False,"modelEligible":False,"sharedPublicationAllowed":False,"requests":0,"databaseWrites":0}
