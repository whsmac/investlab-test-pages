import unittest
from datetime import date,datetime,timezone
from scripts.long_risk_liquidity_sources import parse_rates,parse_h41,collect
C=date(2026,12,8)
H="<p>Release Date: December 03, 2026</p><table><tr><th>Assets, liabilities, and capital</th><th>Eliminations from consolidation</th><th>Wednesday Dec 2, 2026</th><th>change</th><th>change</th></tr><tr><td>Total assets</td><td>(0)</td><td>6,000,000</td><td>10</td><td>20</td></tr></table>"
class LiquidityTests(unittest.TestCase):
    def test_rate_spread(self):
        r=parse_rates("Date,2 Yr,10 Yr\n01/02/26,4,3\n01/05/26,,4\n",2026,C)
        self.assertEqual(r["UST_10Y_MINUS_2Y"],[["2026-01-02",-1]])
    def test_wrong_year(self):
        with self.assertRaises(ValueError): parse_rates("Date,2 Yr,10 Yr\n01/02/25,4,3\n",2026,C)
    def test_asset(self):
        self.assertEqual(parse_h41(H,C)["FED_TOTAL_ASSETS_CONSOLIDATED_MILLIONS"],[["2026-12-02",6000000]])
    def test_release(self):
        with self.assertRaises(ValueError): parse_h41(H.replace("December 03","December 04"),C)
    def test_ambiguous(self):
        with self.assertRaises(ValueError): parse_h41(H+H,C)
    def test_gate(self):
        r=collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda _:self.fail("network"),datetime(2026,12,8,tzinfo=timezone.utc))
        self.assertTrue(all(x["status"]=="policy_blocked" for x in r["sources"].values()))
