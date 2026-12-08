import unittest,json
from pathlib import Path
from scripts.long_risk_schedule_gate import readiness,POLICIES
class ScheduleTests(unittest.TestCase):
    def setUp(self):
        root=Path(__file__).resolve().parents[1]/"docs"
        self.plan=json.loads((root/"long-risk-schedule-policy-20261208.json").read_text())
        self.policies={k:json.loads((root/v).read_text()) for k,v in POLICIES.items()}
    def test_current_blocked(self):
        r=readiness(self.plan,self.policies);self.assertEqual(r["ready_count"],0);self.assertEqual(len(r["sources"]),7)
    def test_smoke_not_schedule(self):
        r=readiness(self.plan,self.policies);self.assertIn("durable_store_blocked",r["sources"]["FED_H6_20261124"]["blockers"])
        self.assertIn("recurring_access_not_approved",r["sources"]["FED_H6_20261124"]["blockers"])
    def test_same_backup(self):
        self.plan["storage"]={"primary_ref":"same","backup_ref":"same","independent_recovery_verified":True,"checkpoint_ref":"fixture"}
        self.assertIn("durable_storage_unverified",readiness(self.plan,self.policies)["global_blockers"])
    def test_duplicate(self):
        self.plan["sources"].append(self.plan["sources"][0])
        with self.assertRaises(ValueError):readiness(self.plan,self.policies)
    def test_hypothetical_ready(self):
        self.plan["mode"]="approved";self.plan["approval_ref"]="fixture"
        self.plan["storage"]={"primary_ref":"a","backup_ref":"b","independent_recovery_verified":True,"checkpoint_ref":"fixture"}
        s=self.plan["sources"][0];self.plan["sources"]=[s];s.update(schedule_approved=True,approval_ref="fixture",release_calendar_verified=True,endpoint_strategy="verified_release_discovery")
        self.policies["credit"]["sources"][s["id"]]["durable_store"]=True
        self.assertTrue(readiness(self.plan,self.policies)["all_ready"])
        s["endpoint_strategy"]="dated_fixed"
        self.assertFalse(readiness(self.plan,self.policies)["all_ready"])
