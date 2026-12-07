import unittest
from scripts.long_risk_monitor import build_monitor,SIGNAL_IDS,transition,measurements,PROFILES
from datetime import date

A="2026-12-01T12:00:00+00:00"
B="2026-12-02T12:00:00+00:00"
C="2026-12-03T12:00:00+00:00"
def reading(status="candidate",d="2026-11-30",v=3,p=95):
    return {"status":status,"observed_at":d,"value":v,"percentile":p}
def inputs(**overrides):
    return {k:overrides.get(k,{"status":"unknown","reason":"unavailable"}) for k in SIGNAL_IDS}

class MonitorTests(unittest.TestCase):
    def test_first_and_persistence(self):
        a=transition(None,reading(),A)
        b=transition(a,reading(d="2026-12-01"),B)
        self.assertEqual(a["transition"],"first_seen")
        self.assertEqual(b["transition"],"persistent")
        self.assertEqual(b["candidate_first_seen"],A)
        self.assertEqual(b["elapsed_calendar_days"],1)
    def test_same_date_revision(self):
        a=transition(None,reading(),A)
        b=transition(a,reading(v=4),B)
        self.assertEqual(b["transition"],"revised_observation")
        self.assertEqual(transition(a,reading(),B)["transition"],"unchanged_observation")
    def test_unknown_not_resolution(self):
        a=transition(None,reading(),A)
        b=transition(a,{"status":"unknown"},B)
        self.assertEqual(b["transition"],"unconfirmed")
        self.assertEqual(b["last_known"],"candidate")
        c=transition(b,reading("outside_tail","2026-12-02",1,40),C)
        self.assertEqual(c["transition"],"resolved")
        self.assertIsNone(c["candidate_first_seen"])
    def test_reappears(self):
        a=transition(None,reading("outside_tail",p=40),A)
        b=transition(a,reading(d="2026-12-01"),B)
        self.assertEqual(b["transition"],"new")
    def test_regressed_observation(self):
        a=transition(None,reading(),A)
        b=transition(a,reading(d="2026-11-29"),B)
        self.assertEqual(b["status"],"unknown")
        self.assertEqual(b["last_known_observation"],"2026-11-30")
    def test_shared_no_double_count(self):
        r=build_monitor(inputs(M2SL=reading()),A)
        self.assertEqual(r["profiles"]["dotcom"]["candidate_count"],1)
        self.assertEqual(r["profiles"]["credit"]["candidate_count"],1)
        self.assertEqual(r["unique_summary"]["candidate_count"],1)
        self.assertFalse(r["actual_alerts_enabled"])
    def test_prior_guard(self):
        r=build_monitor(inputs(),A)
        with self.assertRaises(ValueError): build_monitor(inputs(),A,r)
        with self.assertRaises(ValueError): build_monitor({},B)
        self.assertEqual(build_monitor(inputs(),B,r)["prior_checked_at"],A)
    def test_missing_and_pending_explicit(self):
        r=measurements({}, {}, {}, lambda x,y:x,date(2026,12,1))
        self.assertEqual(set(r),set(SIGNAL_IDS))
        self.assertTrue(all(x["status"]=="unknown" for x in r.values()))
        self.assertIn("not implemented",r["AI_CAPEX_GUIDANCE"]["reason"])
