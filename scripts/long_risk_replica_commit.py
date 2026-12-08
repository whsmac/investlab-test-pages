"""Local POSIX transaction prototype: snapshots before immutable manifest before external checkpoint.
No live data, remote service, auto-repair, or checkpoint publishing.
"""
import fcntl,json,os,tempfile
from pathlib import Path
from scripts.long_risk_archive import canonical,digest
from scripts.long_risk_source_archive import save_pair
from scripts.long_risk_source_manifest import append,checkpoint,validate,verify_recovery,empty
def manifest_path(root,head):
    if not isinstance(head,str) or len(head)!=64 or any(c not in "0123456789abcdef" for c in head):raise ValueError("manifest head")
    return root/("manifest-"+head+".json")
def exclusive(root,m):
    root.mkdir(parents=True,exist_ok=True)
    p=manifest_path(root,validate(m));payload=canonical(m)+b"\n"
    fd,tmp=tempfile.mkstemp(dir=root,prefix=".manifest-")
    try:
        with os.fdopen(fd,"wb") as f:f.write(payload);f.flush();os.fsync(f.fileno())
        try:os.link(tmp,p)
        except FileExistsError:
            if p.read_bytes()!=payload:raise ValueError("manifest collision")
        dfd=os.open(root,os.O_RDONLY)
        try:os.fsync(dfd)
        finally:os.close(dfd)
    finally:os.unlink(tmp)
def load(root,anchor):
    if anchor==checkpoint(empty()):return empty()
    m=json.loads(manifest_path(root,anchor["head"]).read_text())
    if checkpoint(m)!=anchor:raise ValueError("manifest anchor mismatch")
    return m
def recover(a,b,policy,anchor):
    if a.resolve()==b.resolve():raise ValueError("same location")
    good=[];bad=[]
    for label,r in (("primary",a),("backup",b)):
        try:good.append(load(r,anchor))
        except (OSError,ValueError,TypeError,KeyError):bad.append(label)
    if not good:raise ValueError("anchored manifest unavailable; never reseed")
    if any(canonical(m)!=canonical(good[0]) for m in good):raise ValueError("manifest replicas differ")
    check=verify_recovery(good[0],a,b,policy,anchor)
    return good[0],{"manifest_degraded":bad,"snapshot_degraded":check["degraded"]}
def commit(a,b,policy,anchor,obj):
    # Local writer lock only; external checkpoint owner must perform compare-and-swap.
    if a.resolve()==b.resolve():raise ValueError("same location")
    a.mkdir(parents=True,exist_ok=True)
    with (a/".writer.lock").open("a") as lock:
        fcntl.flock(lock,fcntl.LOCK_EX)
        old,health=recover(a,b,policy,anchor)
        if any(health.values()):raise ValueError("replicas degraded; repair before append")
        candidate=append(old,obj,policy,anchor)
        save_pair(a,b,obj,policy)
        exclusive(a,candidate);exclusive(b,candidate)
        new=checkpoint(candidate)
        _,health=recover(a,b,policy,new)
        if any(health.values()):raise ValueError("new generation not fully recoverable")
        return {"prior":anchor,"candidate":new,"checkpoint_published":False}
