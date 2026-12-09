import unittest
from scripts.long_risk_dynamics import analyze_signal
def s(d,p=95,status="candidate",direction="high",value=None,checked=None):
    return {"observed_at":d,"percentile":p,"status":status,"direction":direction,"frequency":"daily",
            "value":p if value is None else value,"checked_at":checked or d+"T20:00:00+00:00"}
class DynamicsTests(unittest.TestCase):
    def test_repeat(self):
        r=analyze_signal([s("2026-12-01"),s("2026-12-01",checked="2026-12-02T20:00:00+00:00")])
        self.assertEqual(r["candidate_distinct_observations"],1);self.assertFalse(r["repeat_confirmed"])
    def test_new(self):
        r=analyze_signal([s("2026-12-01"),s("2026-12-02",97)])
        self.assertTrue(r["repeat_confirmed"]);self.assertEqual(r["direction"],"worsening")
    def test_low_tail(self):
        r=analyze_signal([s("2026-12-01",8,direction="low"),s("2026-12-02",4,direction="low")])
        self.assertEqual(r["stress_percentile_delta"],4)
    def test_revision(self):
        r=analyze_signal([s("2026-12-01"),s("2026-12-02"),s("2026-12-02",96)])
        self.assertEqual(r["latest_transition"],"revision");self.assertEqual(r["candidate_distinct_observations"],1)
    def test_unknown(self):
        r=analyze_signal([s("2026-12-01"),{"status":"unknown"}])
        self.assertEqual(r["latest_transition"],"unconfirmed")
        r=analyze_signal([s("2026-12-01"),{"status":"unknown"},s("2026-12-03")])
        self.assertFalse(r["repeat_confirmed"])
    def test_gap(self):
        r=analyze_signal([s("2026-11-01"),s("2026-12-02")])
        self.assertEqual(r["latest_transition"],"observation_or_check_gap")
    def test_repeat_does_not_hide_gap(self):
        r=analyze_signal([s("2026-11-01"),s("2026-11-01",checked="2026-11-20T20:00:00+00:00"),s("2026-11-02",checked="2026-11-21T20:00:00+00:00")])
        self.assertFalse(r["repeat_confirmed"])
    def test_outside(self):
        r=analyze_signal([s("2026-12-01"),s("2026-12-02",50,"outside_tail")])
        self.assertEqual(r["candidate_distinct_observations"],0);self.assertEqual(r["direction"],"easing")

    def test_expired_repeat(self):
        r=analyze_signal([s("2026-12-01"),s("2026-12-02",97),s("2026-12-02",97,checked="2026-12-13T20:00:00+00:00")])
        self.assertEqual(r["latest_transition"],"repeat_confirmation_expired")
        self.assertEqual(r["candidate_distinct_observations"],0);self.assertFalse(r["repeat_confirmed"]);self.assertEqual(r["direction"],"insufficient")
    def test_revision_does_not_refresh_expiry(self):
        r=analyze_signal([s("2026-12-01"),s("2026-12-01",96,checked="2026-12-08T20:00:00+00:00"),s("2026-12-01",96,checked="2026-12-12T20:00:00+00:00")])
        self.assertEqual(r["latest_transition"],"repeat_confirmation_expired")
    def test_unknown_does_not_refresh_expiry(self):
        r=analyze_signal([s("2026-12-01"),{"status":"unknown"},s("2026-12-01",checked="2026-12-12T20:00:00+00:00")])
        self.assertEqual(r["latest_transition"],"repeat_confirmation_expired")
    def test_exact_limit_and_new_period(self):
        a=[s("2026-12-01"),s("2026-12-02",97),s("2026-12-02",97,checked="2026-12-12T20:00:00+00:00")]
        self.assertTrue(analyze_signal(a)["repeat_confirmed"])
        a.append(s("2026-12-02",97,checked="2026-12-13T20:00:00+00:00"))
        a.append(s("2026-12-14"))
        r=analyze_signal(a);self.assertEqual(r["candidate_distinct_observations"],1);self.assertEqual(r["direction"],"insufficient")
