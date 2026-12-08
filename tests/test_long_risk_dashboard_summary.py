import unittest,json
from pathlib import Path
from scripts.long_risk_archive import empty,append,daily
from scripts.long_risk_monitor import build_monitor,SIGNAL_IDS
from scripts.long_risk_dashboard_summary import build
from scripts.long_risk_schedule_gate import POLICIES
class DashboardTests(unittest.TestCase):
    def setUp(self):
        docs=Path(__file__).resolve().parents[1]/"docs"
        self.p={k:json.loads((docs/v).read_text()) for k,v in POLICIES.items()}
        self.plan=json.loads((docs/"long-risk-schedule-policy-20261208.json").read_text())
        m=build_monitor({k:{"status":"unknown","reason":"private fixture reason"} for k in SIGNAL_IDS},"2026-12-08T00:00:00+00:00")
        self.a,_=append(empty(),m,"1","a"*40);self.d=daily(self.a)
        self.c={"format":"INVESTLAB_RISK_CHECKPOINT_V1","entries":1,"kst_days":1,"head_run_id":"1","source_commit":"a"*40,"archive_root":self.a["entries"][0]["entry_hash"]}
    def test_aggregate_and_unknown(self):
        r=build(self.a,self.d,self.c,self.plan,self.p);self.assertEqual(r["unknown"],21);self.assertEqual(r["candidate"],0);self.assertEqual(r["outside_tail"],0);self.assertFalse(r["storage_verified"]);self.assertNotIn("private fixture reason",json.dumps(r));self.assertNotIn("signals",r)
    def test_checkpoint_required(self):
        self.c["archive_root"]="bad"
        with self.assertRaises(ValueError):build(self.a,self.d,self.c,self.plan,self.p)
    def test_daily_mismatch(self):
        self.d["days"][0]["unknown"]=0
        with self.assertRaises(ValueError):build(self.a,self.d,self.c,self.plan,self.p)
