"""Audit recorded source scope; no raw market data bundled."""
import json,unittest
from pathlib import Path
class RecoveredIndexScopeTests(unittest.TestCase):
    def test_scope_and_cross_register_consistency(self):
        base=Path(__file__).resolve().parents[1]/"docs/phase2"
        def read(n):return json.loads((base/n).read_text(encoding="utf-8"))
        s=read("recovered-index-scope-20261215.json")
        a=read("existing-research-artifact-audit-20261215.json")
        i=read("index-study-readiness-checkpoint-20261215.json")
        v=read("real-data-inventory-20261215.json")
        self.assertEqual(s["artifactSha256"],a["artifact"]["sha256"])
        self.assertEqual(s["artifactId"],i["artifact"]["id"])
        self.assertEqual(sum(s["yearCounts"].values()),s["commonDates"])
        self.assertEqual(s["commonDates"],a["history"]["commonDates"])
        self.assertEqual(s["recent3Years"]["commonDates"],754)
        self.assertEqual(s["calendarComparison"]["expectedSessions"],s["commonDates"])
        self.assertEqual(s["calendarComparison"]["missing"],0)
        self.assertEqual(s["calendarComparison"]["extra"],0)
        self.assertFalse(s["calendarComparison"]["officialExchangeVerified"])
        self.assertTrue(i["artifact"]["contentsVerified"])
        self.assertTrue(v["sourceRun"]["contentsInspected"])
        self.assertTrue(all(x is False or x is None for x in s["gates"].values()))
        self.assertTrue(all(x is False for x in i["gates"].values()))
        self.assertEqual({x["id"] for x in s["requirements"]},{"22-29","23-194","23-198","23-153"})
        self.assertTrue(all(x["missing"] for x in s["requirements"]))
