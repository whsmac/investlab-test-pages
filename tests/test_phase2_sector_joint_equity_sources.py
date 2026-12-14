"""Synthetic normalized extracts and Treasury CSV fixtures only."""
import copy
import csv
import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from test_phase2_sector_joint_rates import packet
from test_phase2_sector_joint_rate_sources import make,manifest
from phase2_sector_joint_equity_sources import review_all,export_review

def equity(p):
    raws={};entries={}
    for role in ("sector","benchmark"):
        buf=io.StringIO(newline="");w=csv.writer(buf);w.writerow(["date","value","availableDate"])
        for row in p["base"][role]:
            w.writerow([row["date"],"N/A" if row["value"] is None else row["value"],row["availableDate"]])
        raw=buf.getvalue().encode();raws[role]=raw
        defs=p["base"]["definitions"]
        entries[role]={"seriesId":defs[role+"Id"],"seriesKind":"homebuilder-equity-index" if role=="sector" else "comparison-index",
            "currency":defs["currency"],"returnBasis":defs["returnBasis"],"unit":"index-level",
            "sourceUrl":None,"extractSha256":hashlib.sha256(raw).hexdigest(),"version":"synthetic-v1",
            "availabilityBasis":"declared-release-date","start":p["base"]["sessions"][0],"end":p["base"]["sessions"][-1]}
    return {"format":"INVESTLAB_JOINT_EQUITY_EXTRACTS_V1","classification":p["classification"],"series":entries},raws

class JointEquitySourcesTests(unittest.TestCase):
    def setup_data(self):
        p=packet();n=[make(p,"nominal")];r=[make(p,"real")];m,x=equity(p)
        return p,manifest(p,n,r),m,n,r,x
    def test_combined_reconciliation_and_gates(self):
        a=self.setup_data();out=review_all(*a,local_review_confirmed=True)
        self.assertTrue(out["normalizedExtractsMatched"])
        self.assertEqual(out["equityReview"]["sector"]["coverage"]["matchedNonmissing"],12)
        self.assertEqual(out["rateReview"]["result"]["includedCount"],3)
        for k in ("publisherOriginalVerified","sourceIdentityVerified","firstAvailableVerified","actualPerformanceVerified","modelEligible","sharedPublicationAllowed"):
            self.assertFalse(out[k])
        with self.assertRaises(ValueError):review_all(*a)
    def test_wrong_identity_basis_availability_value_and_omission(self):
        for mutate in (lambda p,m,x:m["series"]["sector"].update(returnBasis="total-return"),
                       lambda p,m,x:m["series"]["benchmark"].update(seriesId="other"),
                       lambda p,m,x:p["base"]["sector"][3].update(value=99),
                       lambda p,m,x:p["base"]["sector"][3].update(availableDate=p["base"]["sessions"][4]),
                       lambda p,m,x:p["base"]["sector"].pop(3),
                       lambda p,m,x:m["series"]["sector"].update(extractSha256="0"*64)):
            a=self.setup_data();mutate(a[0],a[2],a[5])
            with self.assertRaises(ValueError):review_all(*a,local_review_confirmed=True)
    def test_missing_and_late_not_empirical(self):
        p=packet();p["base"]["sector"][4]["value"]=None
        p["base"]["benchmark"][7]["availableDate"]="2024-02-01"
        n=[make(p,"nominal")];r=[make(p,"real")];m,x=equity(p)
        out=review_all(p,manifest(p,n,r),m,n,r,x,local_review_confirmed=True)
        self.assertEqual(out["equityReview"]["sector"]["coverage"]["matchedMissing"],1)
        self.assertEqual(out["rateReview"]["result"]["includedCount"],1)
        self.assertFalse(out["firstAvailableVerified"])
    def test_duplicate_and_disguised_synthetic_publisher(self):
        a=self.setup_data();p,rm,m,n,r,x=a
        rows=x["sector"].splitlines(keepends=True)
        x["sector"]=b"".join(rows[:2]+rows[1:]);m["series"]["sector"]["extractSha256"]=hashlib.sha256(x["sector"]).hexdigest()
        with self.assertRaises(ValueError):review_all(*a,local_review_confirmed=True)
        a=self.setup_data();a[2]["series"]["sector"]["sourceUrl"]="https://example.com"
        with self.assertRaises(ValueError):review_all(*a,local_review_confirmed=True)
    def test_private_export_no_overwrite(self):
        p,rm,m,n,r,x=self.setup_data()
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            files=[root/name for name in ("packet.json","rates.json","equity.json","nominal.csv","real.csv","sector.csv","benchmark.csv","out.json")]
            for path,obj in zip(files[:3],(p,rm,m)):path.write_text(json.dumps(obj))
            for path,data in zip(files[3:7],(n[0],r[0],x["sector"],x["benchmark"])):path.write_bytes(data)
            args=(*files[:3],[files[3]],[files[4]],*files[5:])
            result=export_review(*args,local_review_confirmed=True)
            self.assertEqual(json.loads(files[-1].read_text()),result)
            with self.assertRaises(FileExistsError):export_review(*args,local_review_confirmed=True)
