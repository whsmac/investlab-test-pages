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
        return h.run_once(self.root,route,fetch=fetch or (lambda _:rss() if raw is None else raw),now=lambda:NOW)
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

if __name__=="__main__":
    unittest.main()
