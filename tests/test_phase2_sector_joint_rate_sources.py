"""Synthetic CSV bytes only; never imply real source authentication."""
import copy
import csv
import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from test_phase2_sector_joint_rates import packet
from phase2_treasury_extension import NOMINAL,NOMINAL_NEW,REAL
from phase2_sector_joint_rate_sources import reconcile,export_reconciliation

def make(p,kind,header=None):
    dates=p["base"]["sessions"]
    hdr=header or (NOMINAL if kind=="nominal" else REAL)
    vals={"2 yr":[x["value"] for x in p["rateSeries"]["nominal2"]["rows"]],
          "10 yr":[x["value"] for x in (p["base"]["driver"] if kind=="nominal" else p["rateSeries"]["real10"]["rows"])]}
    buf=io.StringIO(newline="")
    writer=csv.writer(buf);writer.writerow(hdr)
    for i,date in enumerate(dates):
        y,m,d=date.split("-")
        row=[""]*len(hdr);row[0]=m+"/"+d+"/"+y
        for key in ("2 yr","10 yr") if kind=="nominal" else ("10 yr",):
            value=vals[key][i];row[hdr.index(key)]="N/A" if value is None else value
        writer.writerow(row)
    return buf.getvalue().encode()

def manifest(p,n,r):
    return {"format":"INVESTLAB_JOINT_TREASURY_ORIGINALS_V1","classification":p["classification"],
            "start":p["base"]["sessions"][0],"end":p["base"]["sessions"][-1],
            "nominalSha256":[hashlib.sha256(x).hexdigest() for x in n],
            "realSha256":[hashlib.sha256(x).hexdigest() for x in r]}

class JointRateSourceTests(unittest.TestCase):
    def run_review(self,p,n,r,m=None):
        return reconcile(p,m or manifest(p,n,r),n,r,local_review_confirmed=True)
    def test_exact_original_values_and_derived_analysis(self):
        p=packet();n=[make(p,"nominal"),make(p,"nominal",NOMINAL_NEW)];r=[make(p,"real")]
        result=self.run_review(p,n,r)
        self.assertEqual(result["sourceFiles"]["nominal"]["identicalOverlapRows"],12)
        self.assertEqual(result["rateCoverage"]["real10"]["matchedNonmissing"],12)
        self.assertEqual(result["result"]["audit"][0]["changesBp"]["spread10minus2"],-50)
        self.assertTrue(result["declaredRateValuesReconciled"])
        for k in ("sourceIdentityVerified","calendarVerified","firstAvailableVerified",
                  "sectorOriginalVerified","benchmarkOriginalVerified","actualPerformanceVerified","modelEligible"):
            self.assertFalse(result[k])
    def test_no_cherry_picked_or_mutated_rate_rows(self):
        p=packet();n=[make(p,"nominal")];r=[make(p,"real")]
        for mutate in (lambda q:q["base"]["driver"][2].update(value=4.6),
                       lambda q:q["rateSeries"]["real10"]["rows"].pop(2),
                       lambda q:q["rateSeries"]["nominal2"]["rows"][2].update(value=None)):
            q=copy.deepcopy(p);mutate(q)
            with self.assertRaises(ValueError):self.run_review(q,n,r)
        q=copy.deepcopy(p);q["rateSeries"]["real10"]["rows"][2]["value"]=None
        result=self.run_review(q,n,[make(q,"real")])
        self.assertEqual(result["rateCoverage"]["real10"]["sourceMissing"],1)
        self.assertEqual(result["result"]["audit"][0]["status"],"rate-missing-or-late")
    def test_hash_type_overlap_and_consent(self):
        p=packet();n=[make(p,"nominal")];r=[make(p,"real")];m=manifest(p,n,r)
        with self.assertRaises(ValueError):reconcile(p,m,n,r)
        bad=copy.deepcopy(m);bad["realSha256"][0]="0"*64
        with self.assertRaises(ValueError):self.run_review(p,n,r,bad)
        with self.assertRaises(ValueError):self.run_review(p,r,n)
        q=copy.deepcopy(p);q["base"]["driver"][2]["value"]=4.6
        with self.assertRaises(ValueError):self.run_review(p,n+[make(q,"nominal",NOMINAL_NEW)],r)
    def test_private_file_export_no_overwrite_or_duplicate_json(self):
        p=packet();n=[make(p,"nominal")];r=[make(p,"real")]
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);src=root/"study.json";mf=root/"manifest.json"
            np=root/"nominal.csv";rp=root/"real.csv";out=root/"result.json"
            src.write_text(json.dumps(p));mf.write_text(json.dumps(manifest(p,n,r)))
            np.write_bytes(n[0]);rp.write_bytes(r[0])
            args=(src,mf,[np],[rp],out)
            result=export_reconciliation(*args,local_review_confirmed=True)
            self.assertEqual(json.loads(out.read_text()),result)
            with self.assertRaises(FileExistsError):export_reconciliation(*args,local_review_confirmed=True)
            self.assertEqual(result["packetSha256"],hashlib.sha256(src.read_bytes()).hexdigest())
            src.write_text('{"format":"a","format":"b"}')
            with self.assertRaises(ValueError):
                export_reconciliation(src,mf,[np],[rp],root/"new.json",local_review_confirmed=True)
            self.assertFalse((root/"new.json").exists())
