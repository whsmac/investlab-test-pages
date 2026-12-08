import unittest
import tempfile
from pathlib import Path
from scripts.long_risk_credit_sources import snapshot,SOURCES
from scripts.long_risk_source_archive import save_pair,target
from scripts.long_risk_source_manifest import empty,append,checkpoint,validate,verify_recovery
class ManifestTests(unittest.TestCase):
    def setUp(self):
        k="FED_H6_20261124"
        self.policy={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{k:{"url":SOURCES[k],"durable_store":True,"approval_ref":"fixture"}}}
        self.obj=snapshot(k,{"FED_M2_SA_BILLIONS":[["2026-10-01",123.0]]},"2026-12-08T00:00:00+00:00")
        self.m=append(empty(),self.obj,self.policy,checkpoint(empty()))
    def test_duplicate(self):
        self.assertEqual(append(self.m,self.obj,self.policy,checkpoint(self.m)),self.m)
    def test_truncated(self):
        with self.assertRaises(ValueError): validate(empty(),checkpoint(self.m))
    def test_rewritten(self):
        self.m["entries"][0]["source"]="fake"
        with self.assertRaises(ValueError): validate(self.m)
    def test_extension(self):
        n=snapshot(self.obj["source"],{"FED_M2_SA_BILLIONS":[["2026-10-01",124.0]]},"2026-12-09T00:00:00+00:00")
        self.assertEqual(len(append(self.m,n,self.policy,checkpoint(self.m))["entries"]),2)
    def test_recovery(self):
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/"a",Path(d)/"b"
            h=save_pair(a,b,self.obj,self.policy)
            self.assertEqual(verify_recovery(self.m,a,b,self.policy,checkpoint(self.m))["degraded"],[])
            target(a,h).unlink()
            self.assertEqual(len(verify_recovery(self.m,a,b,self.policy,checkpoint(self.m))["degraded"]),1)
            target(b,h).unlink()
            with self.assertRaises(ValueError): verify_recovery(self.m,a,b,self.policy,checkpoint(self.m))
