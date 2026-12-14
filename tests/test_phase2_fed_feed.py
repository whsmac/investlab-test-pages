import sys
import unittest
import urllib.error
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import phase2_fed_feed as f

NOW = "2024-01-02T00:00:00Z"
ROUTE = "fed-monetary"
def item(title="Synthetic FOMC", link="https://www.federalreserve.gov/newsevents/pressreleases/fixture.htm", pub="Mon, 01 Jan 2024 12:00:00 GMT"):
    return f"<item><title>{title}</title><link>{link}</link><pubDate>{pub}</pubDate><description>not retained</description></item>"
def feed(*items):
    return ("<rss version='2.0'><channel>" + "".join(items) + "</channel></rss>").encode()
def run(raw, known=None):
    return f.collect(ROUTE, known, fetch=lambda _: raw, now=lambda: NOW)

class FeedTests(unittest.TestCase):
    def test_metadata_only_and_exact_duplicates(self):
        r=run(feed(item(), item()))
        self.assertEqual(r["status"], "metadata-changes")
        self.assertEqual(len(r["rows"]), 1)
        x=r["rows"][0]
        self.assertEqual(x["publishedAt"], "2024-01-01T12:00:00Z")
        self.assertFalse(x["firstAvailableVerified"])
        self.assertFalse(x["modelEligible"])
        self.assertNotIn("description", x)
    def test_change_is_not_forecast_revision(self):
        x=run(feed(item()))["rows"][0]
        known={x["documentKey"]: x["versionRef"]}
        self.assertEqual(run(feed(item()), known)["status"], "no-metadata-change")
        self.assertEqual(run(feed(item(title="Corrected metadata")), known)["rows"][0]["status"], "changed-metadata")
        self.assertEqual(run(feed(), known)["status"], "empty-feed")
    def test_xml_and_link_safety(self):
        for raw in [b'<!DOCTYPE rss><rss/>', b'<html/>', feed(item(link="https://example.org/")), feed(item(pub="Wed, 03 Jan 2024 12:00:00 GMT")), feed(item(),item(title="Conflicting")), b'x'*(f.LIMIT+1)]:
            with self.subTest(raw=raw[:80]):
                self.assertEqual(run(raw)["status"], "format-review")
    def test_blocked_and_rate_limited_not_no_new(self):
        for code,status in [(403,"access-blocked"),(429,"rate-limited"),(503,"http-failure")]:
            def fail(_):
                raise urllib.error.HTTPError(f.ROUTES[ROUTE],code,"fixture",{},None)
            self.assertEqual(f.collect(ROUTE,fetch=fail)["status"],status)
    def test_no_io_for_invalid_route_or_prior_map(self):
        def never(_):
            self.fail("network must not run")
        with self.assertRaises(ValueError):
            f.collect("unknown",fetch=never)
        with self.assertRaises(ValueError):
            f.collect(ROUTE,{"bad":"bad"},fetch=never)

if __name__ == "__main__":
    unittest.main()
