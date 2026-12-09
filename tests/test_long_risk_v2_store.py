import unittest,tempfile,json,sqlite3
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest.mock import patch
from scripts.long_risk_normalized import normalize,M2,M2_KEY,ROUTES
from scripts.long_risk_v2_store import initialize,append,read_anchor,recover,ROOT,manifest_path,snapshot_path,immutable
class StoreTests(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);root=Path(t.name)
        self.a=root/"primary";self.b=root/"backup";self.auth=root/"authority"/"checkpoint.sqlite"
        initialize(self.auth)
        self.p={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","fixture_only":True,"sources":{M2:{"url":ROUTES[M2],"durable_store":True,"approval_ref":"synthetic fixture only"}}}
        self.x=self.sample(100,9);self.y=self.sample(101,10)
    def sample(self,v,d):return normalize(M2,{M2_KEY:[["2026-10-01",v]]},f"2026-12-{d:02d}T00:00:00+00:00","a"*64)
    def add(self,obj,prior=(0,ROOT)):return append(self.a,self.b,self.auth,self.p,prior,obj)
    def test_commit_and_versions(self):
        a=self.add(self.x)["checkpoint"];b=self.add(self.y,a)["checkpoint"]
        self.assertEqual(read_anchor(self.auth),b);self.assertEqual(b[0],2)
        m,h=recover(self.a,self.b,self.p,b);self.assertFalse(any(h.values()))
        self.assertEqual([e["snapshot_hash"] for e in m["entries"]],[self.x["content_hash"],self.y["content_hash"]])
        self.assertEqual(recover(self.a,self.b,self.p,a)[0]["entries"],m["entries"][:1])
    def test_duplicate_and_stale_cas(self):
        a=self.add(self.x)["checkpoint"];self.assertFalse(self.add(self.x,a)["added"])
        with self.assertRaisesRegex(ValueError,"stale checkpoint"):self.add(self.y)
        self.assertEqual(read_anchor(self.auth),a)
    def test_concurrent_writers(self):
        gate=Barrier(2)
        def work(obj):
            gate.wait()
            try:return self.add(obj)["added"]
            except ValueError as e:return str(e)
        with ThreadPoolExecutor(max_workers=2) as e:
            a,b=list(e.map(work,[self.x,self.y]))
        self.assertEqual([a,b].count(True),1);self.assertIn("stale checkpoint; reload before retry",[a,b]);self.assertEqual(read_anchor(self.auth)[0],1)
    def test_interrupted_second_copy(self):
        old=self.add(self.x)["checkpoint"]
        def broken(p,o):
            if p.parent==self.b:raise OSError("fixture failure")
            return immutable(p,o)
        with patch("scripts.long_risk_v2_store.immutable",side_effect=broken):
            with self.assertRaises(OSError):self.add(self.y,old)
        self.assertEqual(read_anchor(self.auth),old);self.assertEqual(self.add(self.y,old)["checkpoint"][0],2)
    def test_manifest_degraded(self):
        old=self.add(self.x)["checkpoint"];manifest_path(self.a,old[1]).unlink()
        self.assertEqual(recover(self.a,self.b,self.p,old)[1]["manifest_degraded"],["primary"])
        with self.assertRaisesRegex(ValueError,"degraded"):self.add(self.y,old)
    def test_both_snapshots_lost(self):
        old=self.add(self.x)["checkpoint"]
        for r in (self.a,self.b):snapshot_path(r,self.x["content_hash"]).unlink()
        with self.assertRaisesRegex(ValueError,"both copies"):recover(self.a,self.b,self.p,old)
        self.assertEqual(read_anchor(self.auth),old)
    def test_corrupt_snapshot(self):
        old=self.add(self.x)["checkpoint"];snapshot_path(self.a,self.x["content_hash"]).write_text("{}")
        self.assertEqual(recover(self.a,self.b,self.p,old)[1]["snapshot_degraded"][0]["copies"],["primary"])
        with self.assertRaises(ValueError):self.add(self.y,old)
    def test_missing_checkpoint_no_reseed(self):
        self.auth.unlink()
        with self.assertRaises(sqlite3.OperationalError):self.add(self.x)
        self.assertFalse(self.auth.exists())
    def test_genesis_cannot_overwrite(self):
        self.add(self.x)
        with self.assertRaises(FileExistsError):initialize(self.auth)
    def test_actual_policy_blocked(self):
        p=json.loads((Path(__file__).resolve().parents[1]/"docs/long-risk-normalized-policy-20261209.json").read_text())
        with self.assertRaisesRegex(ValueError,"synthetic fixture"):append(self.a,self.b,self.auth,p,(0,ROOT),self.x)
        self.assertFalse(self.a.exists())
    def test_overlapping_locations(self):
        with self.assertRaises(ValueError):append(self.a,self.a/"backup",self.auth,self.p,(0,ROOT),self.x)
    def test_timestamp_regression(self):
        a=self.add(self.y)["checkpoint"]
        with self.assertRaisesRegex(ValueError,"time regression"):self.add(self.x,a)
        self.assertEqual(read_anchor(self.auth),a)
    def test_policy_revocation(self):
        a=self.add(self.x)["checkpoint"];self.p["sources"][M2]["durable_store"]=False
        with self.assertRaises(ValueError):recover(self.a,self.b,self.p,a)
