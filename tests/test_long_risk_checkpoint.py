import unittest
from copy import deepcopy
from scripts.long_risk_archive import append, empty, daily
from scripts.verify_long_risk_checkpoint import verify
from scripts.long_risk_monitor import build_monitor, SIGNAL_IDS

SHA = "a" * 40
def make_archive():
    readings = {k: {"status": "unknown", "reason": "fixture"} for k in SIGNAL_IDS}
    a = empty()
    prior = None
    for i in range(1, 4):
        m = build_monitor(readings, f"2026-12-0{i}T10:00:00+00:00", prior)
        a, _ = append(a, m, str(i), SHA)
        prior = m
    return a

def checkpoint(a, n):
    e = a["entries"][n-1]
    return {"format": "INVESTLAB_RISK_CHECKPOINT_V1", "entries": n,
            "kst_days": n, "archive_root": e["entry_hash"],
            "head_run_id": e["run_id"], "source_commit": SHA}

class CheckpointTests(unittest.TestCase):
    def test_exact(self):
        a = make_archive()
        self.assertTrue(verify(a, daily(a), checkpoint(a, 3))["verified"])
    def test_extension_requires_opt_in(self):
        a = make_archive()
        c = checkpoint(a, 2)
        with self.assertRaises(ValueError):
            verify(a, daily(a), c)
        self.assertTrue(verify(a, daily(a), c, exact=False)["verified"])
    def test_truncated(self):
        a = make_archive()
        c = checkpoint(a, 3)
        a["entries"].pop()
        with self.assertRaises(ValueError):
            verify(a, daily(a), c, exact=False)
    def test_checkpoint_mismatch(self):
        a = make_archive()
        c = checkpoint(a, 3)
        for key, value in (("archive_root", "0"*64), ("head_run_id", "9"),
                           ("source_commit", "b"*40), ("kst_days", 2)):
            with self.subTest(key=key), self.assertRaises(ValueError):
                verify(a, daily(a), dict(c, **{key: value}))
    def test_daily_mismatch(self):
        a = make_archive()
        d = daily(a)
        d["days"][0]["checks"] = 9
        with self.assertRaises(ValueError):
            verify(a, d, checkpoint(a, 3))
    def test_tamper(self):
        a = make_archive()
        c = checkpoint(a, 3)
        d = daily(a)
        a["entries"][0]["monitor"]["signals"][SIGNAL_IDS[0]]["reason"] = "changed"
        with self.assertRaises(ValueError):
            verify(a, d, c)
