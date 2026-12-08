import unittest
from datetime import date
from scripts.long_risk_quality import diagnose_signal, policy_gate, source_error

class QualityTests(unittest.TestCase):
    def setUp(self):
        self.anchor = date(2026,12,7)
        self.signal = {"status":"unknown", "last_known":"candidate"}
        self.report = {"coverage":{"DFII10":{"status":"ok","last":"2026-12-04"}},
                       "indices":{}}
        self.snap = {}
    def quality(self, key="DFII10"):
        return diagnose_signal(key,self.signal,self.report,self.snap,self.anchor)
    def test_pending(self):
        self.assertEqual(self.quality("BAMLH0A0HYM2")["quality"],"source_rights_pending")
        self.assertEqual(self.quality("VALUATION")["quality"],"not_implemented")
    def test_error_types(self):
        for reason, expected in (("HTTP Error 429","rate_limited"),("skipped after source rate limit","skipped_rate_limit"),
                                 ("HTTP Error 403","access_denied"),("timed out","timeout"),
                                 ("unexpected CSV header","invalid_source_data"),("no numeric observations","no_numeric_data"),
                                 ("urlopen error","transport_error"),("other","source_failure_unclassified")):
            self.assertEqual(source_error(reason),expected)
    def test_stale_preserves_candidate(self):
        self.report["coverage"]["DFII10"]["last"]="2026-11-01"
        q=self.quality()
        self.assertEqual(q["quality"],"stale_observation")
        self.assertEqual(q["risk_status"],"unknown")
        self.assertTrue(q["last_known_candidate"])
    def test_recent_known_not_release_verified(self):
        self.signal.update(status="candidate",observed_at="2026-12-04")
        q=self.quality()
        self.assertEqual(q["quality"],"within_age_limit")
        self.assertEqual(q["publication_status"],"unverified")
    def test_baseline(self):
        self.snap["DFII10"]={"status":"insufficient","baseline_count":10}
        self.assertEqual(self.quality()["quality"],"insufficient_baseline")
    def test_regression(self):
        self.signal["reason"]="source observation regressed"
        self.assertEqual(self.quality()["quality"],"observation_regressed")
    def test_missing_unresolved(self):
        self.assertEqual(self.quality()["quality"],"missing_reason_unresolved")
    def test_ratio_unavailable(self):
        self.report["coverage"]["M2SL"]={"status":"ok"}
        self.assertEqual(self.quality("NDX_M2_36M")["quality"],"index_unavailable")
    def test_policy_fail_closed(self):
        p={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{"A":{"auto_collect":True},"B":{"auto_collect":True,"approval_ref":"review-1"}}}
        self.assertFalse(policy_gate(p,"auto_collect",["A","B","C"])["allowed"])
        self.assertTrue(policy_gate(p,"auto_collect",["B"])["allowed"])
        self.assertFalse(policy_gate(p,"public_publish",["B"])["allowed"])
        with self.assertRaises(ValueError): policy_gate(p,"auto_collect",[])
