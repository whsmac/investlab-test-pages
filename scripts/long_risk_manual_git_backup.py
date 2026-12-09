"""Manual, portable Git repository backup. No scheduled job, credentials or DB writes."""
import argparse, hashlib, json, os, re, subprocess, tempfile, uuid
from datetime import datetime, timezone
from pathlib import Path
REMOTE="https://github.com/whsmac/investlab-research-data.git"
FORMAT="INVESTLAB_GIT_BACKUP_V1"
HEX=re.compile(r"[0-9a-f]{64}")
OID=re.compile(r"[0-9a-f]{40}|[0-9a-f]{64}")
def git(*args):
    # No shell and no credential/remote stderr in reports.
    p=subprocess.run(["git",*map(str,args)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,
                     text=True,timeout=300,check=False)
    if p.returncode:raise ValueError("Git operation failed: "+str(args[0]))
    return p.stdout.strip()
def sha(path):
    h=hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""):h.update(chunk)
    return h.hexdigest()
def json_bytes(obj):
    return (json.dumps(obj,sort_keys=True,ensure_ascii=False,separators=(",",":"))+"\n").encode()
def refs(repo):
    raw=git("-C",repo,"for-each-ref","--format=%(refname) %(objectname)")
    result={}
    for line in raw.splitlines():
        name,oid=line.split(" ",1)
        if not name.startswith("refs/") or not OID.fullmatch(oid) or name in result:
            raise ValueError("invalid Git reference")
        result[name]=oid
    if not result:raise ValueError("empty repository")
    return result
def head(repo):
    name=git("-C",repo,"symbolic-ref","HEAD")
    if not name.startswith("refs/heads/") or name not in refs(repo):raise ValueError("invalid default branch")
    return name
def read_manifest(folder,expected=None):
    p=Path(folder)/"manifest.json"
    if p.is_symlink() or p.stat().st_size>4_000_000:raise ValueError("invalid manifest")
    if expected is not None and (not HEX.fullmatch(expected) or sha(p)!=expected):
        raise ValueError("trusted checkpoint mismatch")
    m=json.loads(p.read_text(encoding="utf-8"))
    if set(m)!={"format","repository","captured_at","bundle_sha256","refs","head"} or m["format"]!=FORMAT or m["repository"]!=REMOTE:
        raise ValueError("backup identity")
    if not HEX.fullmatch(m["bundle_sha256"]) or not isinstance(m["refs"],dict) or not m["refs"]:
        raise ValueError("invalid manifest fields")
    if m["head"] not in m["refs"] or not m["head"].startswith("refs/heads/"):raise ValueError("invalid HEAD")
    for k,v in m["refs"].items():
        if not k.startswith("refs/") or not OID.fullmatch(v):raise ValueError("invalid manifest ref")
    dt=datetime.fromisoformat(m["captured_at"])
    if dt.tzinfo is None:raise ValueError("missing capture timezone")
    return m
def restore(folder,destination,expected=None):
    folder=Path(folder).resolve();destination=Path(destination).absolute()
    if destination.exists() or destination.is_symlink():raise ValueError("restore target already exists")
    m=read_manifest(folder,expected);b=folder/"research-data.bundle"
    if b.is_symlink() or sha(b)!=m["bundle_sha256"]:raise ValueError("bundle hash mismatch")
    # Restore only in a temporary directory; never push to a server.
    with tempfile.TemporaryDirectory(dir=destination.parent,prefix=".restore-") as tmp:
        candidate=Path(tmp)/"repo.git"
        git("clone","--mirror",b,candidate)
        git("-C",candidate,"symbolic-ref","HEAD",m["head"])
        git("-C",candidate,"fsck","--full","--strict")
        if refs(candidate)!=m["refs"] or head(candidate)!=m["head"]:raise ValueError("restored reference mismatch")
        git("-C",candidate,"remote","remove","origin")
        if refs(candidate)!=m["refs"]:raise ValueError("remote removal altered refs")
        if destination.exists() or destination.is_symlink():raise ValueError("restore target already exists")
        candidate.rename(destination)
    return {"refs":len(m["refs"]),"head":m["head"],"trusted_checkpoint_verified":expected is not None}
def verify(folder,expected=None):
    with tempfile.TemporaryDirectory(prefix="investlab-verify-") as tmp:
        return restore(folder,Path(tmp)/"verify.git",expected)
def create(destination,source=REMOTE):
    # source injection exists only for offline integration tests; CLI always fixed REMOTE.
    root=Path(destination).expanduser().resolve();root.mkdir(parents=True,exist_ok=True)
    now=datetime.now(timezone.utc);name="investlab-"+now.strftime("%Y%m%dT%H%M%SZ")+"-"+uuid.uuid4().hex[:8]
    final=root/name
    with tempfile.TemporaryDirectory(dir=root,prefix=".backup-") as tmp:
        temp=Path(tmp);repo=temp/"mirror.git";out=temp/"package";out.mkdir(mode=0o700)
        git("clone","--mirror","--no-local",source,repo)
        git("-C",repo,"fsck","--full","--strict")
        snapshot=refs(repo);default=head(repo)
        b=out/"research-data.bundle"
        git("-C",repo,"bundle","create",b,"--all")
        m={"format":FORMAT,"repository":REMOTE,"captured_at":now.isoformat(),
           "bundle_sha256":sha(b),"refs":snapshot,"head":default}
        (out/"manifest.json").write_bytes(json_bytes(m))
        checkpoint=sha(out/"manifest.json")
        verify(out,checkpoint)
        if final.exists():raise ValueError("backup destination collision")
        out.rename(final)
    return {"backup_directory":str(final),"manifest_sha256":checkpoint,"refs":len(snapshot),
            "captured_at":now.isoformat(),"restore_verified":True,
            "independent_checkpoint_saved":False}
def main():
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest="cmd",required=True)
    c=sub.add_parser("create");c.add_argument("destination",type=Path)
    v=sub.add_parser("verify");v.add_argument("backup",type=Path);v.add_argument("--expected-sha256",required=True)
    s=sub.add_parser("restore");s.add_argument("backup",type=Path);s.add_argument("destination",type=Path);s.add_argument("--expected-sha256",required=True)
    a=p.parse_args()
    try:
        result=create(a.destination) if a.cmd=="create" else verify(a.backup,a.expected_sha256) if a.cmd=="verify" else restore(a.backup,a.destination,a.expected_sha256)
        print(json.dumps(result,ensure_ascii=False,sort_keys=True))
    except (ValueError,OSError,TypeError,KeyError,subprocess.TimeoutExpired):
        raise SystemExit("Backup or recovery failed; no healthy backup claim. Check authentication, target path and trusted hash.") from None
if __name__=="__main__":main()
