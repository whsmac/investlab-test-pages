import sys
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import phase2_fed_feed_history as h

ROUTE="fed-monetary"
NOW="2024-01-02T00:00:00Z"
def rss(title="Fixture"):
    return f"<rss><channel><item><title>{title}</title><link>https://www.federalreserve.gov/fixture.htm</link><pubDate>Mon, 01 Jan 2024 12:00:00 GMT</pubDate></item></channel></rss>".encode()

class HistoryTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.path=self.root/"fed-feed-history.json"
    def runfeed(self, raw=None, route=ROUTE, fetch=None):
        return h.run_once(self.root,route,fetch=fetch or (lambda _:rss() if raw is None else raw),now=lambda:NOW,respect_cadence=False)
    def test_new_repeat_changed_and_empty(self):
        self.assertEqual(self.runfeed()["new"],1)
        self.assertEqual(self.runfeed()["status"],"no-metadata-change")
        self.assertEqual(self.runfeed(rss("Revised title"))["changed"],1)
        self.assertEqual(self.runfeed(b"<rss><channel/></rss>")["status"],"empty-feed")
        self.assertEqual(self.runfeed(rss("Revised title"))["status"],"no-metadata-change")
        self.assertEqual(len(h.load(self.path)["runs"]),5)
    def test_failed_request_preserves_prior(self):
        self.runfeed()
        def fail(_):
            raise urllib.error.HTTPError("https://www.federalreserve.gov/",403,"fixture",{},None)
        self.assertEqual(self.runfeed(fetch=fail)["status"],"access-blocked")
        self.assertEqual(self.runfeed()["status"],"no-metadata-change")
        self.assertEqual(len(h.load(self.path)["runs"]),3)
    def test_route_isolation(self):
        self.runfeed()
        self.assertEqual(self.runfeed(route="fed-speeches")["new"],1)
        self.assertEqual(self.runfeed()["status"],"no-metadata-change")
    def test_corrupt_history_blocks_io(self):
        self.path.write_text("not json")
        with self.assertRaises(ValueError):
            self.runfeed(fetch=lambda _:self.fail("unexpected request"))
        self.assertEqual(self.path.read_text(),"not json")
    def test_lock_and_repository_block_io(self):
        lock=self.root/"fed-feed-history.lock"
        lock.touch()
        with self.assertRaises(FileExistsError):
            self.runfeed(fetch=lambda _:self.fail("unexpected request"))
        lock.unlink()
        (self.root/".git").mkdir()
        with self.assertRaises(ValueError):
            self.runfeed(fetch=lambda _:self.fail("unexpected request"))
    def test_failed_atomic_replace_keeps_prior(self):
        self.runfeed()
        old=self.path.read_bytes()
        with patch.object(h.os,"replace",side_effect=OSError("fixture")):
            with self.assertRaises(OSError):
                self.runfeed(rss("new"))
        self.assertEqual(self.path.read_bytes(),old)
        self.assertFalse((self.root/"fed-feed-history.lock").exists())
    def test_hash_tamper_rejected(self):
        self.runfeed()
        data=h.load(self.path)
        data["runs"][0]["rows"][0]["title"]="tampered"
        with self.assertRaises(ValueError):
            h.validate(data)


    def test_cadence_no_io_and_exact_boundary(self):
        self.runfeed()
        before=self.path.read_bytes()
        result=h.run_once(self.root,ROUTE,fetch=lambda _:self.fail("unexpected request"),
                          now=lambda:"2024-01-02T05:59:59Z")
        self.assertEqual(result["status"],"cooldown")
        self.assertEqual(result["nextEligibleAt"],"2024-01-02T06:00:00Z")
        self.assertEqual(self.path.read_bytes(),before)
        result=h.run_once(self.root,ROUTE,fetch=lambda _:rss(),now=lambda:"2024-01-02T06:00:00Z")
        self.assertEqual(result["status"],"no-metadata-change")
    def test_cross_route_spacing(self):
        self.runfeed()
        blocked=h.run_once(self.root,"fed-speeches",fetch=lambda _:self.fail("unexpected request"),now=lambda:NOW)
        self.assertEqual(blocked["nextEligibleAt"],"2024-01-02T00:01:00Z")
        allowed=h.run_once(self.root,"fed-speeches",fetch=lambda _:rss(),now=lambda:"2024-01-02T00:01:00Z")
        self.assertEqual(allowed["new"],1)
    def test_manual_review_for_blocked_rate_limited_and_format(self):
        for status in h.REVIEW_REQUIRED:
            with self.subTest(status=status):
                history={"runs":[{"route":ROUTE,"at":NOW,"status":status}]}
                gate=h.request_gate(history,ROUTE,"2024-02-01T00:00:00Z")
                self.assertEqual(gate["status"],"manual-review-required")
                self.assertIsNone(gate["nextEligibleAt"])
    def test_manual_review_prevents_network(self):
        self.runfeed(raw=b"bad xml")
        result=h.run_once(self.root,ROUTE,fetch=lambda _:self.fail("unexpected request"),
                          now=lambda:"2024-02-01T00:00:00Z")
        self.assertEqual(result["reason"],"format-review")
        self.assertEqual(result["retainedRuns"],1)
    def test_transient_backoff_cap_and_reset(self):
        run={"route":ROUTE,"at":NOW,"status":"transport-failure"}
        for count,hours in [(1,1),(2,2),(3,4),(9,24)]:
            history={"runs":[run]*count}
            gate=h.request_gate(history,ROUTE,NOW)
            self.assertEqual(h.utc(gate["nextEligibleAt"])-h.utc(NOW),h.dt.timedelta(hours=hours))
        history={"runs":[run,dict(run,status="empty-feed")]}
        self.assertEqual(h.request_gate(history,ROUTE,NOW)["nextEligibleAt"],"2024-01-02T06:00:00Z")
    def test_no_live_bypass(self):
        with self.assertRaises(ValueError):
            h.run_once(self.root,ROUTE,now=lambda:NOW,respect_cadence=False)
        self.assertFalse(self.path.exists())

    def test_status_read_only_and_separate_counts(self):
        self.runfeed()
        before=self.path.read_bytes()
        with patch.object(h,"collect",side_effect=AssertionError("network forbidden")):
            snap=h.status_snapshot(self.root,now=NOW)
        self.assertEqual(snap["format"],"INVESTLAB_FED_STATUS_V1")
        self.assertEqual(snap["sources"][0]["observedDocuments"],1)
        self.assertEqual(snap["sources"][0]["requestState"],"cooldown")
        self.assertEqual(snap["sources"][1]["lastStatus"],"not-checked")
        self.assertFalse(snap["modelEligible"])
        self.assertFalse(snap["independentlyVerified"])
        self.assertEqual(self.path.read_bytes(),before)
        self.assertNotIn("Fixture",str(snap))
    def test_status_empty_and_future_history(self):
        snap=h.status_snapshot(self.root,now=NOW)
        self.assertTrue(all(s["observedDocuments"]==0 for s in snap["sources"]))
        self.assertFalse(self.path.exists())
        self.runfeed()
        with self.assertRaises(ValueError):
            h.status_snapshot(self.root,now="2024-01-01T00:00:00Z")

    def test_status_cli(self):
        import subprocess
        p=subprocess.run([sys.executable,str(Path(h.__file__)),"--directory",str(self.root),"--status"],capture_output=True,text=True)
        self.assertEqual(p.returncode,0,p.stderr)
        self.assertIn("INVESTLAB_FED_STATUS_V1",p.stdout)
        self.assertFalse(self.path.exists())

if __name__=="__main__":
    unittest.main()
