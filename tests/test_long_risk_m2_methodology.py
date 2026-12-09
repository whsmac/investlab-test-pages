import unittest
from scripts.long_risk_m2_methodology import yoy,current_growth,compare,collect
from scripts.long_risk_normalized import normalize,M2,M2_KEY
def snap(rows,t="2026-12-09T00:00:00+00:00"):return normalize(M2,{M2_KEY:rows},t,"a"*64)
class MethodologyTests(unittest.TestCase):
    def test_exact_year(self):
        g=yoy([["2025-01-01",100],["2026-01-01",110],["2026-02-01",120]])
        self.assertEqual(list(g),["2026-01-01"]);self.assertAlmostEqual(g["2026-01-01"],10)
    def test_duplicate_rejected(self):
        with self.assertRaises(ValueError):yoy([["2025-01-01",100],["2025-01-01",101]])
    def test_invalid_values(self):
        for v in (True,0,float("nan"),float("inf")):
            with self.assertRaises(ValueError):yoy([["2025-01-01",v]])
    def test_same_snapshot(self):
        rows=[[f"{y}-{m:02d}-01",100+(y-2020)*12+m] for y in range(2020,2027) for m in range(1,13) if (y,m)<=(2026,10)]
        r=current_growth(snap(rows));self.assertTrue(r["eligible_for_descriptive_research"]);self.assertFalse(r["backtest_eligible"]);self.assertEqual(r["growth_months"],len(rows)-12)
    def test_no_cross_vintage_fill(self):
        r=current_growth(snap([["2025-09-01",100],["2026-10-01",110]]))
        self.assertEqual(r["reason"],"missing_exact_year_ago")
    def test_before_change_rejected(self):
        with self.assertRaises(ValueError):current_growth(snap([["2026-05-01",100]],"2026-06-23T00:00:00+00:00"))
    def test_compare_growth_changes(self):
        a={"2025-01-01":100,"2026-01-01":110};b={"2025-01-01":101,"2026-01-01":110}
        r=compare(a,b);self.assertEqual(r["changed_level_months"],1);self.assertEqual(r["changed_yoy_months"],1)
    def test_policy_denies(self):
        r=collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda k:self.fail("network"))
        self.assertTrue(all(x=="policy_blocked" for x in r["sources"].values()))
