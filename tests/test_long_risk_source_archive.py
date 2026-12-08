import unittest
import tempfile
from pathlib import Path
from scripts.long_risk_credit_sources import snapshot,SOURCES
from scripts.long_risk_source_archive import save_pair,restore,target
class SourceArchiveTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.a=Path(self.tmp.name)/"a";self.b=Path(self.tmp.name)/"b"
        k="FED_H6_20261124"
        self.obj=snapshot(k,{"FED_M2_SA_BILLIONS":[["2026-10-01",123.0]]},"2026-12-08T00:00:00+00:00")
        self.policy={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{k:{"url":SOURCES[k],"durable_store":True,"approval_ref":"synthetic fixture only"}}}
    def test_pair_and_repeat(self):
        h=save_pair(self.a,self.b,self.obj,self.policy)
        self.assertEqual(save_pair(self.a,self.b,self.obj,self.policy),h)
        self.assertEqual(restore(self.a,self.b,h,self.policy),(self.obj,[]))
    def test_backup_recovery(self):
        h=save_pair(self.a,self.b,self.obj,self.policy)
        target(self.a,h).unlink()
        self.assertEqual(restore(self.a,self.b,h,self.policy),(self.obj,["primary"]))
    def test_corrupt_both(self):
        h=save_pair(self.a,self.b,self.obj,self.policy)
        for root in (self.a,self.b): target(root,h).write_text("{}")
        with self.assertRaises(ValueError): restore(self.a,self.b,h,self.policy)
    def test_revised_not_overwrite(self):
        h=save_pair(self.a,self.b,self.obj,self.policy)
        n=snapshot(self.obj["source"],{"FED_M2_SA_BILLIONS":[["2026-10-01",124.0]]},"2026-12-09T00:00:00+00:00")
        h2=save_pair(self.a,self.b,n,self.policy)
        self.assertNotEqual(h,h2)
        self.assertEqual(restore(self.a,self.b,h,self.policy)[0],self.obj)
    def test_policy_block(self):
        self.policy["sources"][self.obj["source"]]["durable_store"]=False
        with self.assertRaises(ValueError): save_pair(self.a,self.b,self.obj,self.policy)
        self.assertFalse(self.a.exists())
    def test_same_location(self):
        with self.assertRaises(ValueError): save_pair(self.a,self.a,self.obj,self.policy)
