"""Local fixture-tested content-addressed store. No remote storage or production configuration."""
import json
import os
import re
import tempfile
from datetime import datetime,date
from pathlib import Path
from scripts.long_risk_archive import canonical,digest
from scripts.long_risk_credit_sources import verify_snapshot
from scripts.long_risk_quality import policy_gate

def check(obj,policy):
    verify_snapshot(obj)
    key=obj["source"]
    if not policy_gate(policy,"durable_store",[key])["allowed"] or policy["sources"][key].get("url")!=obj["url"]:
        raise ValueError("storage not authorized for source")
    dt=datetime.fromisoformat(obj["retrieved_at"])
    if not isinstance(obj["observations"],dict) or not obj["observations"]: raise ValueError("empty observations")
    for rows in obj["observations"].values():
        prev=None
        if not rows: raise ValueError("empty series")
        for d,v in rows:
            obs=date.fromisoformat(d)
            if obs>dt.date() or (prev and obs<=prev) or type(v) not in (int,float): raise ValueError("invalid observation")
            prev=obs
    return obj["content_hash"]

def target(root,h):
    if not re.fullmatch("[0-9a-f]{64}",h): raise ValueError("invalid hash")
    return root/(h+".json")

def read_copy(root,h,policy):
    p=target(root,h)
    obj=json.loads(p.read_text(encoding="utf-8"))
    if check(obj,policy)!=h: raise ValueError("wrong snapshot hash")
    return obj

def save_copy(root,obj,policy):
    h=check(obj,policy)
    root.mkdir(parents=True,exist_ok=True)
    p=target(root,h)
    payload=canonical(obj)+b"\n"
    fd,tmp=tempfile.mkstemp(dir=root,prefix=".snapshot-")
    try:
        with os.fdopen(fd,"wb") as f:
            f.write(payload); f.flush(); os.fsync(f.fileno())
        try: os.link(tmp,p)
        except FileExistsError:
            if p.read_bytes()!=payload: raise ValueError("existing copy differs")
        if p.read_bytes()!=payload: raise ValueError("stored copy mismatch")
        dfd=os.open(root,os.O_RDONLY)
        try: os.fsync(dfd)
        finally: os.close(dfd)
    finally: os.unlink(tmp)
    return h

def save_pair(primary,backup,obj,policy):
    if primary.resolve()==backup.resolve(): raise ValueError("same storage location")
    h=save_copy(primary,obj,policy)
    save_copy(backup,obj,policy)
    if canonical(read_copy(primary,h,policy))!=canonical(read_copy(backup,h,policy)):
        raise ValueError("replica mismatch")
    return h

def restore(primary,backup,h,policy):
    if primary.resolve()==backup.resolve(): raise ValueError("same storage location")
    good=[]; failures=[]
    for label,root in (("primary",primary),("backup",backup)):
        try: good.append((label,read_copy(root,h,policy)))
        except (OSError,ValueError,TypeError,KeyError): failures.append(label)
    if not good: raise ValueError("no verified copy; never reseed")
    if len(good)==2 and canonical(good[0][1])!=canonical(good[1][1]):
        raise ValueError("replica mismatch")
    return good[0][1],failures
