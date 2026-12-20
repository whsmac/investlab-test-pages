"""Offline META direct-quarter revenue crosscheck; never emits financial amounts."""
import argparse
import csv
import hashlib
import io
import json
from decimal import Decimal, InvalidOperation
from pathlib import Path
from zipfile import ZipFile

TAG = "RevenueFromContractWithCustomerExcludingAssessedTax"
CIK = "1326801"
SLOTS = (
    ("2026q2", "2026-01-01", "2026-03-31", "2026-04-30", "0001628280-26-028526"),
    ("2026q3", "2026-04-01", "2026-06-30", "2026-07-30", "0001628280-26-050705"),
)
HASHES = {
    "2026q2": "d7c815395cd420cfbe09b29dbae73a45406c5d0652d5ae1859ae11ea2e22df77",
    "2026q3": "b6ebdc56b78526a6423f5b99f6e355afcb0510e7264324300ee5f0d3bd1bad21",
    "companyfacts": "c61586df791c7c6f959314ca5235c53c14c974c22198cac611582d9f19b8ccc5",
}
META_HASH = "f8e539cea9d363752df2f9bb33078c19ae897ff7f34d49fe4d9a732d032b94f7"

def verify(path, digest):
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise ValueError("archive hash mismatch")

def amount(value):
    try:
        d = Decimal(str(value))
        if d.is_finite():
            return d
    except InvalidOperation:
        pass
    raise ValueError("invalid numeric candidate")

def cf_values(rows, slot):
    _, start, end, filed, accession = slot
    return {amount(r["val"]) for r in rows if
            (r.get("start"), r.get("end"), r.get("filed"), r.get("accn"), r.get("form"))
            == (start, end, filed, accession, "10-Q")}

def fsds_values(rows, slot):
    _, _, end, _, accession = slot
    return {amount(r["value"]) for r in rows if
            (r["adsh"], r["tag"], r["ddate"], r["qtrs"], r["uom"])
            == (accession, TAG, end.replace("-", ""), "1", "USD")
            and r["version"].startswith("us-gaap/")
            and r["segments"] == "" and r["coreg"] == ""}

def status(a, b):
    if not a or not b:
        return "missing"
    if len(a) != 1 or len(b) != 1:
        return "ambiguous"
    return "agree" if a == b else "conflict"

def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8"), delimiter="\t")

def research(companyfacts, folder, consent=False):
    if consent is not True:
        raise ValueError("A-01 local research consent required")
    verify(companyfacts, HASHES["companyfacts"])
    with ZipFile(companyfacts) as z:
        raw = z.read("META.json")
    if hashlib.sha256(raw).hexdigest() != META_HASH:
        raise ValueError("META member hash mismatch")
    cf = json.loads(raw)
    if str(cf["cik"]).lstrip("0") != CIK:
        raise ValueError("issuer mismatch")
    facts = cf["facts"]["us-gaap"][TAG]["units"]["USD"]
    results = []
    for slot in SLOTS:
        archive, _, end, filed, acc = slot
        p = folder / (archive + ".zip")
        verify(p, HASHES[archive])
        with ZipFile(p) as z:
            sub = [r for r in rows(z, "sub.txt") if r["adsh"] == acc]
            if len(sub) != 1 or (sub[0]["cik"].lstrip("0"), sub[0]["form"], sub[0]["period"], sub[0]["filed"]) != (CIK, "10-Q", end.replace("-", ""), filed.replace("-", "")):
                raise ValueError("submission identity mismatch")
            b = fsds_values(rows(z, "num.txt"), slot)
        a = cf_values(facts, slot)
        results.append({"periodEnd": end, "accession": acc, "status": status(a,b),
                        "companyfactsDistinct": len(a), "fsdsDistinct": len(b)})
    return {"classification":"stored-SEC-dataset-crosscheck-only", "results":results,
            "originalFilingsReconciled":False,"firstAvailableVerified":False,
            "modelEligible":False,"databaseWrites":0}

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("companyfacts",type=Path)
    p.add_argument("fsds_folder",type=Path)
    p.add_argument("--a01-local",action="store_true")
    a=p.parse_args()
    print(json.dumps(research(a.companyfacts,a.fsds_folder,a.a01_local),indent=2))
