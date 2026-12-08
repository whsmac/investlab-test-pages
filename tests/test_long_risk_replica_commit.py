import unittest,tempfile
from pathlib import Path
from unittest.mock import patch
from scripts.long_risk_credit_sources import snapshot,SOURCES
from scripts.long_risk_source_manifest import empty,checkpoint
from scripts.long_risk_replica_commit import commit,recover,manifest_path
class ReplicaTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.a=Path(self.tmp.name)/"a";self.b=Path(self.tmp.name)/"b"
        k="FED_H6_20261124";self.policy={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{k:{"url":SOURCES[k],"durable_store":True,"approval_ref":"synthetic only"}}}
        self.obj=snapshot(k,{"FED_M2_SA_BILLIONS":[["2026-10-01",123.0]]},"2026-12-09T00:00:00+00:00");self.anchor=checkpoint(empty())
    def test_commit_and_anchor(self):
        r=commit(self.a,self.b,self.policy,self.anchor,self.obj);self.assertFalse(r["checkpoint_published"])
        self.assertEqual(recover(self.a,self.b,self.policy,self.anchor)[0],empty())
        self.assertEqual(len(recover(self.a,self.b,self.policy,r["candidate"])[0]["entries"]),1)
    def test_retry(self):
        r=commit(self.a,self.b,self.policy,self.anchor,self.obj)
        self.assertEqual(commit(self.a,self.b,self.policy,self.anchor,self.obj),r)
    def test_degraded_blocks_append(self):
        r=commit(self.a,self.b,self.policy,self.anchor,self.obj);manifest_path(self.a,r["candidate"]["head"]).unlink()
        self.assertEqual(recover(self.a,self.b,self.policy,r["candidate"])[1]["manifest_degraded"],["primary"])
        with self.assertRaises(ValueError):commit(self.a,self.b,self.policy,r["candidate"],self.obj)
    def test_both_manifests_lost(self):
        r=commit(self.a,self.b,self.policy,self.anchor,self.obj)
        for root in (self.a,self.b):manifest_path(root,r["candidate"]["head"]).unlink()
        with self.assertRaises(ValueError):recover(self.a,self.b,self.policy,r["candidate"])
    def test_interrupted_manifest_write(self):
        with patch("scripts.long_risk_replica_commit.exclusive",side_effect=OSError("fixture failure")):
            with self.assertRaises(OSError):commit(self.a,self.b,self.policy,self.anchor,self.obj)
        self.assertEqual(recover(self.a,self.b,self.policy,self.anchor)[0],empty())
        self.assertEqual(commit(self.a,self.b,self.policy,self.anchor,self.obj)["candidate"]["entries"],1)
