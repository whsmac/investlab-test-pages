import json
import os
import sys
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import phase2_sec_history as h
from test_phase2_sec_submissions import raw,fixture,NOW

class HistoryTests(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup)
        self.root=Path(t.name);self.path=self.root/"sec-history.json"
        p=patch.dict(os.environ,{"INVESTLAB_SEC_USER_AGENT":"Fixture contact@example.org"});p.start();self.addCleanup(p.stop)
    def runfeed(self,at=NOW,fetch=None,ticker="TSLA"):
        return h.run_once(self.root,ticker,fetch=fetch or (lambda *_:raw()),clock=lambda:at)
    def test_no_live_activation(self):
        with self.assertRaises(ValueError):h.run_once(self.root,"TSLA")
        self.assertFalse(self.path.exists())
    def test_global_cooldown_and_versions(self):
        self.assertEqual(self.runfeed()["new"],2)
        old=self.path.read_bytes()
        self.assertEqual(self.runfeed(fetch=lambda *_:self.fail("network"),ticker="MSFT")["status"],"cooldown")
        self.assertEqual(self.path.read_bytes(),old)
        self.assertEqual(self.runfeed("2024-01-03T01:00:00Z")["new"],0)
        d=fixture();d["filings"]["recent"]["primaryDocument"][0]="changed.htm"
        self.assertEqual(self.runfeed("2024-01-03T02:00:00Z",lambda *_:raw(d))["changed"],1)
        self.assertEqual(len(h.load(self.path)["runs"]),3)
    def test_missing_not_deleted(self):
        self.runfeed()
        d=fixture()
        for c in d["filings"]["recent"].values():c.pop()
        self.runfeed("2024-01-03T01:00:00Z",lambda *_:raw(d))
        self.assertEqual(len(h.validate(h.load(self.path))["TSLA"]),2)
    def test_hold_global(self):
        def deny(*_):raise urllib.error.HTTPError("https://data.sec.gov",429,"fixture",{},None)
        self.assertEqual(self.runfeed(fetch=deny)["status"],"rate-limited")
        self.assertEqual(self.runfeed("2024-02-03T00:00:00Z",lambda *_:self.fail("network"),"MSFT")["status"],"manual-review-required")
    def test_crash_holds(self):
        with self.assertRaises(RuntimeError):self.runfeed(fetch=lambda *_:(_ for _ in ()).throw(RuntimeError("crash")))
        self.assertEqual(h.load(self.path)["runs"][-1]["status"],"started")
        self.assertEqual(self.runfeed("2024-02-03T00:00:00Z",lambda *_:self.fail("network"))["status"],"manual-review-required")
    def test_tamper_blocks_and_lock(self):
        self.runfeed();data=h.load(self.path);data["runs"][0]["packet"]["rows"][0]["sourceUrl"]="https://example.org/a.htm"
        self.path.write_text(json.dumps(data))
        with self.assertRaises(ValueError):self.runfeed("2024-01-03T01:00:00Z",lambda *_:self.fail("network"))
        (self.root/"sec-history.lock").touch()
        with self.assertRaises(FileExistsError):self.runfeed()
if __name__=="__main__":unittest.main()
