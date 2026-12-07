import unittest
from copy import deepcopy
from scripts.long_risk_archive import append,empty,validate,daily,summarize
from scripts.long_risk_monitor import build_monitor,SIGNAL_IDS

A="2026-12-07T10:00:00+00:00"
B="2026-12-07T12:00:00+00:00"
C="2026-12-08T00:00:00+00:00"
SHA="a"*40
def reading(d="2026-12-06",v=2,p=95):
    return {"status":"candidate","observed_at":d,"value":v,"percentile":p}
def monitor(t,prior=None,r=None):
    inp={k:{"status":"unknown","reason":"unavailable"} for k in SIGNAL_IDS}
    inp["DFII10"]=r if r is not None else reading()
    return build_monitor(inp,t,prior)

class ArchiveTests(unittest.TestCase):
    def test_append_and_kst_daily(self):
        m=monitor(A)
        a,_=append(empty(),m,"1",SHA)
        n=monitor(B,m)
        a,_=append(a,n,"2",SHA)
        a,_=append(a,monitor(C,n),"3",SHA)
        self.assertEqual(len(a["entries"]),3)
        self.assertEqual([x["checks"] for x in daily(a)["days"]],[2,1])
        self.assertEqual(a["entries"][1]["previous_hash"],a["entries"][0]["entry_hash"])
    def test_idempotent_and_conflict(self):
        m=monitor(A)
        a,_=append(empty(),m,"1",SHA)
        b,added=append(a,m,"1",SHA)
        self.assertFalse(added)
        self.assertEqual(a,b)
        with self.assertRaises(ValueError): append(a,monitor(B,m),"1",SHA)
    def test_tamper_and_lineage(self):
        m=monitor(A)
        a,_=append(empty(),m,"1",SHA)
        b=deepcopy(a)
        b["entries"][0]["monitor"]["signals"]["DFII10"]["value"]=9
        with self.assertRaises(ValueError): validate(b)
        with self.assertRaises(ValueError): append(a,monitor(B),"2",SHA)
    def test_new_observation_change_and_revision(self):
        m=monitor(A)
        n=monitor(B,m,reading("2026-12-07",3,97))
        c=summarize(n,m)["changes"]["DFII10"]
        self.assertEqual((c["observation_change"],c["percentile_change"],c["observation_gap_days"]),(1,2,1))
        x=monitor(B,m,reading(v=4))
        self.assertIsNone(summarize(x,m)["changes"]["DFII10"]["observation_change"])
    def test_unknown_interrupt(self):
        m=monitor(A)
        n=monitor(B,m,{"status":"unknown","reason":"offline"})
        o=monitor(C,n,reading("2026-12-07",3,96))
        s=summarize(o,n)["changes"]["DFII10"]
        self.assertTrue(s["interrupted"])
        self.assertIsNone(s["observation_change"])
        self.assertEqual(o["signals"]["DFII10"]["candidate_first_seen"],A)
    def test_reject_unsafe(self):
        m=monitor(A)
        m["actual_alerts_enabled"]=True
        with self.assertRaises(ValueError): append(empty(),m,"1",SHA)
