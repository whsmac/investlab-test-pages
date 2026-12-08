"""Independent append-only snapshot index prototype, checked against trusted prefix checkpoint."""
from scripts.long_risk_archive import digest,stamp
from scripts.long_risk_source_archive import check,restore
import re
FORMAT="INVESTLAB_SOURCE_MANIFEST_V1"
ROOT="0"*64

def empty():
    return {"format":FORMAT,"entries":[]}

def validate(m,checkpoint=None):
    if set(m)!={"format","entries"} or m["format"]!=FORMAT or not isinstance(m["entries"],list):
        raise ValueError("manifest format")
    head=ROOT; seen=set();last=None
    for i,e in enumerate(m["entries"],1):
        if set(e)!={"seq","source","retrieved_at","snapshot_hash","previous","hash"} or type(e["seq"]) is not int or e["seq"]!=i or e["previous"]!=head:
            raise ValueError("manifest lineage")
        h=e["snapshot_hash"]
        if not isinstance(h,str) or not re.fullmatch("[0-9a-f]{64}",h) or h in seen or not isinstance(e["source"],str) or not e["source"]:
            raise ValueError("manifest duplicate or identity")
        dt=stamp(e["retrieved_at"])
        if last is not None and dt<last: raise ValueError("manifest time regression")
        if digest({k:v for k,v in e.items() if k!="hash"})!=e["hash"]: raise ValueError("manifest hash mismatch")
        seen.add(h);head=e["hash"];last=dt
    if checkpoint is not None:
        n=checkpoint["entries"]
        if type(n) is not int or n<0 or n>len(m["entries"]): raise ValueError("manifest truncated")
        if (m["entries"][n-1]["hash"] if n else ROOT)!=checkpoint["head"]: raise ValueError("manifest checkpoint mismatch")
    return head

def checkpoint(m):
    return {"entries":len(m["entries"]),"head":validate(m)}

def append(m,obj,policy,prior_checkpoint):
    head=validate(m,prior_checkpoint)
    h=check(obj,policy)
    for e in m["entries"]:
        if e["snapshot_hash"]==h: return m
    e={"seq":len(m["entries"])+1,"source":obj["source"],"retrieved_at":obj["retrieved_at"],"snapshot_hash":h,"previous":head}
    result={"format":FORMAT,"entries":[*m["entries"],dict(e,hash=digest(e))]}
    validate(result,prior_checkpoint)
    return result

def verify_recovery(m,primary,backup,policy,prior_checkpoint):
    validate(m,prior_checkpoint)
    degraded=[]
    for e in m["entries"]:
        obj,failures=restore(primary,backup,e["snapshot_hash"],policy)
        if obj["source"]!=e["source"] or obj["retrieved_at"]!=e["retrieved_at"]: raise ValueError("manifest snapshot mismatch")
        if failures: degraded.append({"seq":e["seq"],"missing_or_corrupt":failures})
    return {"entries":len(m["entries"]),"degraded":degraded,"verified":True}
