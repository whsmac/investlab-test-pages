import unittest,json
from pathlib import Path
from scripts.long_risk_archive import empty,append,daily
from scripts.long_risk_monitor import build_monitor,SIGNAL_IDS
from scripts.long_risk_domain_summary import build,compare,DOMAINS
from scripts.long_risk_schedule_gate import POLICIES
class DomainTests(unittest.TestCase):
    def setUp(self):
        docs=Path(__file__).resolve().parents[1]/"docs"
        self.p={k:json.loads((docs/v).read_text()) for k,v in POLICIES.items()}
        self.plan=json.loads((docs/"long-risk-schedule-policy-20261208.json").read_text())
    def result(self,days):
        a=empty();prior=None
        for i,(t,states) in enumerate(days):
            inp={k:{"status":"unknown","reason":"not available"} for k in SIGNAL_IDS}
            for k,s in states.items():
                if s!="unknown":inp[k]={"status":s,"observed_at":t[:10],"value":10,"percentile":95 if s=="candidate" else 50,"direction":"high","frequency":"daily"}
            prior=build_monitor(inp,t,prior);a,_=append(a,prior,str(i+1),"a"*40)
        d=daily(a);c={"format":"INVESTLAB_RISK_CHECKPOINT_V1","entries":len(a["entries"]),"kst_days":len(d["days"]),"head_run_id":a["entries"][-1]["run_id"],"source_commit":"a"*40,"archive_root":a["entries"][-1]["entry_hash"]}
        return build(a,d,c,self.plan,self.p)
    def test_single_day_and_all_unknown(self):
        r=self.result([("2026-12-07T01:00:00+00:00",{}),("2026-12-07T02:00:00+00:00",{})])
        self.assertEqual(len(r["daily"]),1);self.assertEqual(r["daily"][0]["checks"],2);self.assertIsNone(r["previous_recorded_day"])
        self.assertEqual(sum(x["unknown"] for x in r["domains"]),21);self.assertTrue(all(x["prior_day_comparison"] is None for x in r["domains"]))
        self.assertNotIn("not available",json.dumps(r))
    def test_visibility_not_expansion(self):
        r=self.result([("2026-12-07T01:00:00+00:00",{"BAA10Y":"candidate"}),("2026-12-09T01:00:00+00:00",{"BAMLH0A0HYM2":"candidate"})])
        d=next(x for x in r["domains"] if x["domain"]=="credit_market")
        self.assertEqual(d["prior_day_comparison"]["new_candidate"],0)
        self.assertEqual(d["prior_day_comparison"]["new_visibility"],1);self.assertEqual(d["prior_day_comparison"]["lost_visibility"],1)
        self.assertEqual([x["day_kst"] for x in r["daily"]],["2026-12-07","2026-12-09"])
    def test_family_dedup(self):
        r=self.result([("2026-12-07T01:00:00+00:00",{"NDX_M2_36M":"candidate","SPX_M2_36M":"candidate"})])
        d=next(x for x in r["domains"] if x["domain"]=="valuation")
        self.assertEqual(d["candidate"],2);self.assertEqual(d["candidate_families"],1)
    def test_actual_status_changes_not_unknown(self):
        a={"x":{"status":"candidate"},"y":{"status":"outside_tail"}}
        b={"x":{"status":"outside_tail"},"y":{"status":"candidate"}}
        self.assertEqual(compare(a,b,a.keys()),{"comparable":2,"new_candidate":1,"exited_candidate":1,"new_visibility":0,"lost_visibility":0,"unknown_both":0})
    def test_totals(self):
        r=self.result([("2026-12-07T01:00:00+00:00",{})])
        self.assertEqual(len(r["domains"]),10);self.assertEqual(sum(x["tracked"] for x in r["domains"]),21)
