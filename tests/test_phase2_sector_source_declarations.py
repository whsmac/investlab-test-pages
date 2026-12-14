import copy
import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_sector_recovery_local import load_and_review, export_result
from test_phase2_sector_recovery_review import fixture

def declarations(p, classification="synthetic"):
    d=p["definitions"]
    kinds=("broad-dollar-index","em-equity-index","comparison-index")
    if p["study"]=="yield-homebuilders":
        kinds=("nominal-treasury-yield","homebuilder-equity-index","comparison-index")
    rows=[]
    for i, role in enumerate(("driver","sector","benchmark")):
        rows.append(dict(role=role,seriesId=d[role+"Id"],seriesKind=kinds[i],
                         unit=d["driverUnit"] if i==0 else "index-level",
                         currency=None if i==0 else d["currency"],returnBasis=None if i==0 else d["returnBasis"],
                         sourceUrl=None if classification=="synthetic" else "https://example.invalid/series",
                         sourceSha256=None if classification=="synthetic" else "a"*64,
                         version="synthetic-v1",availabilityBasis="declared-observation-date",
                         observedFrom=p[role][0]["date"],observedTo=p[role][-1]["date"]))
    return dict(format="INVESTLAB_SECTOR_SOURCE_DECLARATIONS_V1",classification=classification,series=rows)

class SectorSourceTests(unittest.TestCase):
    def setUp(self):
        self.t=tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.src=Path(self.t.name)/"source.json"
        self.man=Path(self.t.name)/"manifest.json"
        self.dest=Path(self.t.name)/"result.json"
    def run_review(self,p,m,classification="synthetic"):
        self.src.write_text(json.dumps(p),encoding="utf-8")
        self.man.write_text(json.dumps(m),encoding="utf-8")
        return load_and_review(self.src,classification=classification,local_review_confirmed=True,source_manifest=self.man)
    def test_declarations_and_private_export(self):
        p=fixture();m=declarations(p)
        result=self.run_review(p,m)
        s=result["sourceReview"]
        self.assertTrue(s["declarationConsistencyChecked"])
        self.assertEqual(s["manifestSha256"],hashlib.sha256(self.man.read_bytes()).hexdigest())
        for k in ("sourceIdentityVerified","originalHashVerified","calendarVerified","firstAvailableVerified",
                  "rightsVerified","actualPerformanceVerified","modelEligible","sharedPublicationAllowed"):
            self.assertFalse(s[k])
        out=export_result(self.src,self.dest,classification="synthetic",local_review_confirmed=True,source_manifest=self.man)
        self.assertEqual(out,result)
        self.assertEqual(json.loads(self.dest.read_bytes()),result)
    def test_real_yield_not_nominal(self):
        p=fixture();p["study"]="yield-homebuilders";p["definitions"]["driverUnit"]="percent-level"
        m=declarations(p);m["series"][0]["seriesKind"]="real-treasury-yield"
        with self.assertRaises(ValueError):self.run_review(p,m)
        m["series"][0]["seriesKind"]="nominal-treasury-yield"
        self.assertTrue(self.run_review(p,m)["sourceReview"]["declarationConsistencyChecked"])
    def test_mismatch_rejected(self):
        p=fixture()
        for key,value in (("seriesId","wrong"),("returnBasis","total-return"),("observedTo","2024-02-01"),
                          ("currency","EUR"),("role","driver"),("sourceSha256","a"*64)):
            m=declarations(p);m["series"][1][key]=value
            with self.subTest(key=key),self.assertRaises(ValueError):self.run_review(p,m)
    def test_declared_original_not_authenticated(self):
        p=fixture();m=declarations(p,"user-supplied-unverified")
        result=self.run_review(p,m,"user-supplied-unverified")
        self.assertFalse(result["sourceReview"]["originalHashVerified"])
        m["series"][0]["sourceUrl"]="http://example.invalid/"
        with self.assertRaises(ValueError):self.run_review(p,m,"user-supplied-unverified")
        m=declarations(p,"user-supplied-unverified")
        with self.assertRaises(ValueError):self.run_review(p,m,"synthetic")
    def test_manifest_duplicate_and_legacy(self):
        p=fixture();self.run_review(p,declarations(p))
        self.man.write_text('{"format":1,"format":2}',encoding="utf-8")
        with self.assertRaises(ValueError):
            export_result(self.src,self.dest,classification="synthetic",local_review_confirmed=True,source_manifest=self.man)
        self.assertFalse(self.dest.exists())
        legacy=load_and_review(self.src,classification="synthetic",local_review_confirmed=True)
        self.assertNotIn("sourceReview",legacy)
