"""Offline reconciliation of the four existing, bounded 845 CFTC observations.
Reuse the 844 archive quality proof by exact file hash; do not fetch or publish values.
This is descriptive coverage, not actual institutional cash flow, PIT, or model input.
"""
import argparse
import json
from pathlib import Path
from phase2_us_direct_offline import CODES, digest, no_model, require

DATES = ("2026-12-14", "2026-12-16")
SCHEDULE = {"2026-12-14": "2026-12-16", "2026-12-16": "2026-12-18"}
KEYS = {"observationDate", "contractCode", "scope", "category", "openInterest", "long", "short",
        "source", "scheduledReleaseDate", "publishedAt", "verifiedAvailableAt", "retrievedDate",
        "actualTimelineEligible", "modelEligible", "revisionStatus"}
SCOPE = "futures-only"
CATEGORY = "asset-manager-institutional"

def strict_json(path, limit):
    require(path.is_file() and path.stat().st_size <= limit, "invalid JSON size")
    def pairs(items):
        d = {}
        for k, v in items:
            require(k not in d, "duplicate JSON key")
            d[k] = v
        return d
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=pairs)

def reconcile(archive, packet, inventory, approval):
    prior = inventory["tff"]
    require(approval["format"] == "INVESTLAB_US_FIVE_ONE_TIME_APPROVAL_V1" and
            approval["state"] == "consumed-closed-no-reuse" and approval["oneTimeOnly"] is True and
            approval["futureCollectionAuthorized"] is False, "closed one-time scope required")
    scopes = [s for s in approval["scope"] if s["id"] == "A05-845-CFTC"]
    require(len(scopes) == 1, "exact CFTC scope required")
    scope = scopes[0]
    require(scope["scope"] == SCOPE and scope["category"] == CATEGORY and
            set(scope["contractCodes"]) == set(CODES) and scope["observationDates"] == list(DATES) and
            scope["newRowCount"] == 4 and scope["actualNumericRows"] == 4 and
            scope["actualFirstAvailableVerified"] is False and scope["actualReleaseTimeVerified"] is False and
            scope["modelEligible"] is False, "approval scope mismatch")
    require(prior["source"] == "CFTC public TFF Futures Only" and prior["descriptiveOnly"] is True and
            prior["sourceBytesIndependentlyAuthenticated"] is False and prior["actualReleaseTimeVerified"] is False and
            prior["firstAvailableVerified"] is False and prior["modelEligible"] is False and
            prior["rawValuesExported"] is False, "prior evidence boundary mismatch")
    require(archive.is_file() and archive.stat().st_size <= 64*1024*1024 and
            archive.name == prior["sourceFile"] and digest(archive) == prior["sha256"],
            "archive evidence hash mismatch; fresh local review required")
    require(packet.is_file() and packet.stat().st_size <= 131072 and
            digest(packet) == scope["privateDataHash"], "845 private packet hash mismatch")
    old = {x["contractCode"]: x for x in prior["contracts"]}
    require(len(old) == len(prior["contracts"]) == 2 and set(old) == set(CODES), "prior exact contracts required")
    for code, x in old.items():
        require(x["last"] == "2026-12-08" and x["postTransitionRows"] == 0 and
                x["scope"] == SCOPE and x["category"] == CATEGORY and x["root"] == CODES[code][0] and
                all(type(x[k]) is int and x[k] > 0 for k in ("rows","recentRows")) and
                x["rows"] >= x["recentRows"], "prior coverage boundary mismatch")
    raw = strict_json(packet, 131072)
    require(type(raw) is dict and set(raw) == {"format","rows"} and
            raw["format"] == "A05-20261220-CFTC-PRIVATE-PARTIAL" and
            type(raw["rows"]) is list and len(raw["rows"]) == 4, "bounded packet format")
    seen = {}
    for r in raw["rows"]:
        require(type(r) is dict and set(r) == KEYS, "packet row schema")
        d, code = r["observationDate"], r["contractCode"]
        require(d in DATES and code in CODES and (code,d) not in seen and
                r["scope"] == SCOPE and r["category"] == CATEGORY, "date/contract/scope mismatch")
        require(r["source"] in scope["sourcePages"] and
                r["source"] == scope["sourcePages"][DATES.index(d)] and r["retrievedDate"] == approval["asOf"] and
                r["scheduledReleaseDate"] == SCHEDULE[d] and
                r["publishedAt"] is None and r["verifiedAvailableAt"] is None and
                r["actualTimelineEligible"] is False and r["modelEligible"] is False and
                r["revisionStatus"] == "unknown", "unverified disclosure or source mismatch")
        oi, long, short = (r[k] for k in ("openInterest","long","short"))
        require(all(type(v) is int and 0 <= v <= 10**12 for v in (oi,long,short)) and
                long <= oi and short <= oi, "invalid contracts")
        net = long-short
        seen[code,d] = (net, net/oi if oi>0 else None)
    require(set(seen) == {(code,d) for code in CODES for d in DATES}, "missing exact pair")
    contracts=[]
    for code,x in old.items():
        a,b=(seen[code,d] for d in DATES)
        # Counts only: never export source holdings, net positions, ratios or changes.
        contracts.append({"root":x["root"],"contractCode":code,"scope":SCOPE,"category":CATEGORY,
                          "reusedPriorRows":x["rows"],"newDistinctRows":2,"combinedDescriptiveRows":x["rows"]+2,
                          "combinedRecentRows":x["recentRows"]+2,"lastObservation":DATES[-1],
                          "newNetComputable":2,"newRatioComputable":sum(v[1] is not None for v in (a,b)),
                          "newInRegimePairsComputable":1,"crossRegimePairsUsed":0,
                          "actualPublicationVerifiedRows":0})
    return {"format":"INVESTLAB_CFTC_TRANSITION_OFFLINE_AUDIT_V1","archiveHashMatched":True,"packetHashMatched":True,
            "archiveEvidenceReused":True,"archiveRowsReread":False,"approvalState":approval["state"],
            "observationDates":list(DATES),"scheduledDatesOnly":[SCHEDULE[d] for d in DATES],
            "contracts":contracts,"totalNewRows":4,"descriptiveOnly":True,"cashInstitutionalNetFlow":None,
            "rawOrDerivedValuesExported":False,"actualPointInTimeResearch":False,**no_model()}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("archive","packet","inventory","approval"):
        p.add_argument("--"+k,required=True,type=Path)
    p.add_argument("--existing-approved-offline",action="store_true")
    args=p.parse_args()
    require(args.existing_approved_offline,"existing approved personal offline research only")
    print(json.dumps(reconcile(args.archive,args.packet,strict_json(args.inventory,100000),strict_json(args.approval,100000)),ensure_ascii=False,indent=2))
if __name__ == "__main__":
    main()
