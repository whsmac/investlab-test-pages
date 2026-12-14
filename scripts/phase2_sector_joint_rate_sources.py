"""Private local Treasury CSV reconciliation for joint sector research.
Reuse the reviewed Treasury parser; never infer publication/availability dates.
No network, DB, publication, or model authorization.
"""
import argparse
import hashlib
import json
import os
import re
from pathlib import Path
from phase2_treasury_extension import parse_treasury_candidate
from phase2_sector_joint_rates import joint_review
from phase2_sector_recovery_review import day, need
from phase2_sector_recovery_local import MAX_BYTES, unique_object, reject_constant

MAX_RAW_BYTES = 8_000_000

def read_bytes(path, limit):
    with Path(path).open("rb") as stream:
        raw = stream.read(limit + 1)
    need(0 < len(raw) <= limit, "local file size")
    return raw

def decode(raw):
    return json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_object,
                      parse_constant=reject_constant)

def reconcile(packet, manifest, nominal_files, real_files, *, local_review_confirmed=False):
    need(local_review_confirmed is True, "explicit local review permission required")
    need(isinstance(manifest,dict) and set(manifest)=={
        "format","classification","start","end","nominalSha256","realSha256"}
        and manifest["format"]=="INVESTLAB_JOINT_TREASURY_ORIGINALS_V1"
        and manifest["classification"]==packet.get("classification"), "manifest schema/classification")
    result=joint_review(packet,local_review_confirmed=True)
    dates=packet["base"]["sessions"]
    start,end=manifest["start"],manifest["end"]
    need(day(start)<=day(dates[0])<=day(dates[-1])<=day(end), "source scope")
    seen=set()
    metadata={}
    def merged(kind, files, expected):
        need(isinstance(files,(list,tuple)) and 1<=len(files)<=40
             and isinstance(expected,list) and len(expected)==len(files), "source file count")
        records={}
        overlaps=0
        hashes=[]
        for raw,digest in zip(files,expected):
            need(isinstance(raw,bytes) and 0<len(raw)<=MAX_RAW_BYTES
                 and isinstance(digest,str) and re.fullmatch("[0-9a-f]{64}",digest)
                 and hashlib.sha256(raw).hexdigest()==digest and digest not in seen,
                 "source bytes/hash or duplicate mismatch")
            seen.add(digest);hashes.append(digest)
            for date,values in parse_treasury_candidate(raw,kind,start,end).items():
                need(day(date).weekday()<5,"weekend source date")
                if date in records:
                    need(records[date]==values,"overlapping source conflict")
                    overlaps+=1
                else:records[date]=values
        metadata[kind]={"sha256":hashes,"sourceRows":len(records),
                        "identicalOverlapRows":overlaps,"first":min(records),"last":max(records)}
        return records
    nominal=merged("nominal",nominal_files,manifest["nominalSha256"])
    real=merged("real",real_files,manifest["realSha256"])
    roles={"nominal10":(packet["base"]["driver"],nominal,1),
           "nominal2":(packet["rateSeries"]["nominal2"]["rows"],nominal,0),
           "real10":(packet["rateSeries"]["real10"]["rows"],real,0)}
    coverage={}
    for role,(rows,originals,column) in roles.items():
        supplied={r["date"]:r["value"] for r in rows}
        counts={"matchedNonmissing":0,"sourceMissing":0,"sourceDateAbsent":0}
        for date in dates:
            original=originals.get(date)
            value=original[column] if original is not None else None
            need(supplied.get(date)==value,"source value or omitted observation mismatch: "+role+" "+date)
            if original is None:counts["sourceDateAbsent"]+=1
            elif value is None:counts["sourceMissing"]+=1
            else:counts["matchedNonmissing"]+=1
        coverage[role]=counts
    return {"format":"INVESTLAB_JOINT_TREASURY_RECONCILIATION_V1",
            "classification":packet["classification"],"visibility":"private-local-only",
            "sourceFiles":metadata,"rateCoverage":coverage,"suppliedSessionCount":len(dates),
            "declaredRateValuesReconciled":True,"sourceHashesMatched":True,
            "sourceIdentityVerified":False,"calendarVerified":False,"firstAvailableVerified":False,
            "sectorOriginalVerified":False,"benchmarkOriginalVerified":False,
            "sourceRightsVerified":False,"actualPerformanceVerified":False,
            "modelEligible":False,"sharedPublicationAllowed":False,"requests":0,"databaseWrites":0,
            "result":result}

def export_reconciliation(source, manifest, nominal_paths, real_paths, destination, *,
                          local_review_confirmed=False):
    need(local_review_confirmed is True,"explicit local review permission required")
    target=Path(destination)
    need(target.suffix.lower()==".json","JSON output required")
    need(1<=len(nominal_paths)<=40 and 1<=len(real_paths)<=40,"source file count")
    packet_raw=read_bytes(source,MAX_BYTES)
    manifest_raw=read_bytes(manifest,MAX_BYTES)
    output=reconcile(decode(packet_raw),decode(manifest_raw),
                     [read_bytes(p,MAX_RAW_BYTES) for p in nominal_paths],
                     [read_bytes(p,MAX_RAW_BYTES) for p in real_paths],
                     local_review_confirmed=True)
    output["packetSha256"]=hashlib.sha256(packet_raw).hexdigest()
    output["manifestSha256"]=hashlib.sha256(manifest_raw).hexdigest()
    encoded=(json.dumps(output,ensure_ascii=False,sort_keys=True,allow_nan=False,indent=2)+"\n").encode("utf-8")
    need(len(encoded)<=MAX_BYTES,"output size")
    fd=os.open(target,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
    with os.fdopen(fd,"wb") as stream:stream.write(encoded)
    return output

def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("manifest",type=Path)
    parser.add_argument("destination",type=Path)
    parser.add_argument("--nominal",nargs="+",required=True,type=Path)
    parser.add_argument("--real",nargs="+",required=True,type=Path)
    parser.add_argument("--confirm-local-review",action="store_true")
    args=parser.parse_args(argv)
    try:
        export_reconciliation(args.source,args.manifest,args.nominal,args.real,args.destination,
                              local_review_confirmed=args.confirm_local_review)
    except (OSError,ValueError,TypeError,KeyError,OverflowError,RecursionError):
        parser.exit(2,"Private reconciliation rejected; check consent, schema, hashes, and source observations.\n")
    print("Private local rate reconciliation created; no empirical acceptance.")
    return 0

if __name__=="__main__":
    raise SystemExit(main())
