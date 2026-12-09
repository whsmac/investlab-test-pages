"""Local synthetic-only V2 replica and checkpoint transaction prototype.
No live collector, remote storage, or production activation.
"""
import json,os,re,sqlite3,tempfile
from pathlib import Path
from contextlib import closing
from scripts.long_risk_archive import canonical,digest,stamp
from scripts.long_risk_normalized import validate as validate_snapshot,ROUTES
from scripts.long_risk_quality import policy_gate

FORMAT="INVESTLAB_OFFICIAL_MANIFEST_V2"
ROOT="0"*64
HEX=re.compile(r"[0-9a-f]{64}")
def hexhash(x):
    if not isinstance(x,str) or not HEX.fullmatch(x):raise ValueError("invalid hash")
    return x
def empty():return {"format":FORMAT,"entries":[]}
def verify(m):
    if set(m)!={"format","entries"} or m["format"]!=FORMAT or not isinstance(m["entries"],list):raise ValueError("manifest format")
    head=ROOT;seen=set();last=None
    for i,e in enumerate(m["entries"],1):
        if set(e)!={"seq","source","retrieved_at","snapshot_hash","previous","hash"} or type(e["seq"]) is not int or e["seq"]!=i or e["previous"]!=head or e["source"] not in ROUTES:raise ValueError("manifest lineage")
        h=hexhash(e["snapshot_hash"]);dt=stamp(e["retrieved_at"])
        if h in seen or (last is not None and dt<last):raise ValueError("duplicate or time regression")
        if digest({k:v for k,v in e.items() if k!="hash"})!=hexhash(e["hash"]):raise ValueError("manifest hash")
        seen.add(h);last=dt;head=e["hash"]
    return (len(m["entries"]),head)
def anchor_valid(anchor):
    if not isinstance(anchor,tuple) or len(anchor)!=2 or type(anchor[0]) is not int or anchor[0]<0:raise ValueError("invalid checkpoint")
    hexhash(anchor[1])
    if (anchor[0]==0)!=(anchor[1]==ROOT):raise ValueError("invalid checkpoint root")
    return anchor
def check(obj,policy):
    # Current implementation is deliberately restricted to explicitly marked synthetic fixtures.
    if policy.get("fixture_only") is not True:raise ValueError("only synthetic fixture storage implemented")
    validate_snapshot(obj);k=obj["source"]
    if not policy_gate(policy,"durable_store",[k])["allowed"] or policy["sources"][k].get("url")!=obj["url"]:raise ValueError("storage policy denied")
    return hexhash(obj["content_hash"])
def locations(a,b,authority):
    roots=[Path(a).resolve(),Path(b).resolve(),Path(authority).resolve()]
    for i,x in enumerate(roots):
        for y in roots[i+1:]:
            if x==y or x in y.parents or y in x.parents:raise ValueError("overlapping storage locations")
    return roots
def fsync_dir(p):
    fd=os.open(p,os.O_RDONLY)
    try:os.fsync(fd)
    finally:os.close(fd)
def immutable(path,obj):
    path.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
    payload=canonical(obj)+b"\n"
    fd,tmp=tempfile.mkstemp(dir=path.parent,prefix=".pending-")
    try:
        with os.fdopen(fd,"wb") as f:f.write(payload);f.flush();os.fsync(f.fileno())
        try:os.link(tmp,path)
        except FileExistsError:
            if path.read_bytes()!=payload:raise ValueError("immutable collision")
        if path.read_bytes()!=payload:raise ValueError("immutable verification failed")
        fsync_dir(path.parent)
    finally:os.unlink(tmp)
def read_json(path):
    raw=path.read_bytes()
    if len(raw)>16_000_000:raise ValueError("fixture file size")
    def pairs(rows):
        out={}
        for k,v in rows:
            if k in out:raise ValueError("duplicate JSON key")
            out[k]=v
        return out
    def invalid(x):raise ValueError("nonfinite JSON")
    return json.loads(raw,object_pairs_hook=pairs,parse_constant=invalid)
def manifest_path(root,h):return root/("manifest-"+hexhash(h)+".json")
def snapshot_path(root,h):return root/("snapshot-"+hexhash(h)+".json")
def initialize(authority):
    """Explicit genesis only; never silently recreate a missing checkpoint."""
    p=Path(authority);p.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
    fd=os.open(p,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    with closing(sqlite3.connect(p)) as db:
        db.execute("PRAGMA synchronous=FULL")
        db.execute("CREATE TABLE checkpoint (id INTEGER PRIMARY KEY CHECK(id=1), n INTEGER NOT NULL CHECK(n>=0), head TEXT NOT NULL)")
        db.execute("INSERT INTO checkpoint VALUES (1,0,?)",(ROOT,));db.commit()
    fsync_dir(p.parent)
def connect(authority):
    p=Path(authority).resolve()
    db=sqlite3.connect(p.as_uri()+"?mode=rw",uri=True,timeout=15,isolation_level=None)
    db.execute("PRAGMA synchronous=FULL")
    return db
def current(db):
    rows=db.execute("SELECT id,n,head FROM checkpoint").fetchall()
    if len(rows)!=1 or rows[0][0]!=1:raise ValueError("checkpoint unavailable")
    return anchor_valid(tuple(rows[0][1:]))
def read_anchor(authority):
    with closing(connect(authority)) as db:return current(db)
def choose(copies,loader):
    good=[];bad=[]
    for label,path in copies:
        try:good.append(loader(path))
        except (OSError,ValueError,TypeError,KeyError,OverflowError):bad.append(label)
    if not good:raise ValueError("both copies unavailable; never reseed")
    if any(canonical(x)!=canonical(good[0]) for x in good):raise ValueError("replica disagreement")
    return good[0],bad
def recover(a,b,policy,anchor):
    anchor_valid(anchor);a,b=Path(a).resolve(),Path(b).resolve()
    if a==b or a in b.parents or b in a.parents:raise ValueError("overlapping replicas")
    if policy.get("fixture_only") is not True:raise ValueError("only synthetic fixture storage implemented")
    if anchor==(0,ROOT):return empty(),{"manifest_degraded":[],"snapshot_degraded":[]}
    def manifest(root):
        m=read_json(manifest_path(root,anchor[1]))
        if verify(m)!=anchor:raise ValueError("anchor mismatch")
        return m
    roots=[("primary",a),("backup",b)]
    m,bad=choose(roots,manifest);degraded=[]
    for e in m["entries"]:
        def load(root):
            obj=read_json(snapshot_path(root,e["snapshot_hash"]))
            if check(obj,policy)!=e["snapshot_hash"] or obj["source"]!=e["source"] or obj["retrieved_at"]!=e["retrieved_at"]:raise ValueError("snapshot mismatch")
            return obj
        _,failures=choose(roots,load)
        if failures:degraded.append({"seq":e["seq"],"copies":failures})
    return m,{"manifest_degraded":bad,"snapshot_degraded":degraded}
def append(a,b,authority,policy,expected,obj):
    a,b,authority=locations(a,b,authority);anchor_valid(expected)
    h=check(obj,policy)
    with closing(connect(authority)) as db:
        db.execute("BEGIN IMMEDIATE")
        try:
            prior=current(db)
            if prior!=expected:raise ValueError("stale checkpoint; reload before retry")
            m,health=recover(a,b,policy,prior)
            if any(health.values()):raise ValueError("degraded replicas; manual recovery required")
            if any(e["snapshot_hash"]==h for e in m["entries"]):
                db.commit();return {"checkpoint":prior,"added":False}
            e={"seq":prior[0]+1,"source":obj["source"],"retrieved_at":obj["retrieved_at"],"snapshot_hash":h,"previous":prior[1]}
            nxt={"format":FORMAT,"entries":[*m["entries"],dict(e,hash=digest(e))]}
            candidate=verify(nxt)
            # Two immutable snapshot copies, then two immutable manifest copies, then readback.
            for root in (a,b):immutable(snapshot_path(root,h),obj)
            for root in (a,b):immutable(manifest_path(root,candidate[1]),nxt)
            _,health=recover(a,b,policy,candidate)
            if any(health.values()):raise ValueError("candidate degraded")
            updated=db.execute("UPDATE checkpoint SET n=?,head=? WHERE id=1 AND n=? AND head=?",(*candidate,*prior))
            if updated.rowcount!=1:raise ValueError("checkpoint CAS failed")
            db.commit()
            return {"checkpoint":candidate,"added":True}
        except BaseException:
            if db.in_transaction:db.rollback()
            raise
