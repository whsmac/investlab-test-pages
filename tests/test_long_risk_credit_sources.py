import unittest
from datetime import date,datetime,timezone
from scripts.long_risk_credit_sources import parse_sloos,parse_h6,parse_treasury,snapshot,verify_snapshot,collect

CUT=date(2026,12,8)
SLOOS="<table><tr><th>tightening standards for C&amp;I loans</th><th>increasing spreads</th><th>reporting stronger demand for C&amp;I loans</th></tr><tr><th>Large and medium</th><th>Small</th></tr><tr><td>2026:4</td><td>1</td><td>2</td><td>-3</td><td>4</td><td>n.a.</td><td>-6</td></tr><tr><td>2026:3</td><td>2</td><td>3</td><td>4</td><td>5</td><td>6</td><td>7</td></tr></table>"
H6="<p>November 24, 2026</p><table><tr><th>Seasonally adjusted M1 M2 currency in circulation nonborrowed reserves</th></tr><tr><td>Oct. 2026</td><td>18,000</td><td>22,000</td>"+ "<td>0</td>"*8 +"</tr></table>"
UST="Date,2 Yr,10 Yr\n01/02/2024,4.1,3.8\n01/03/2024,,4.0\n"
class CreditTests(unittest.TestCase):
    def test_sloos(self):
        d=parse_sloos(SLOOS,CUT)
        self.assertEqual(len(d),6)
        self.assertEqual(d["FED_SLOOS_CI_LARGE_TIGHTEN"][-1],("2026-10-01",1))
        self.assertEqual(len(d["FED_SLOOS_CI_LARGE_DEMAND"]),1)
    def test_sloos_wrong_table(self):
        with self.assertRaises(ValueError): parse_sloos(SLOOS.replace("tightening standards","unrelated"),CUT)
    def test_h6(self):
        self.assertEqual(parse_h6(H6,CUT)["FED_M2_SA_BILLIONS"],[("2026-10-01",22000)])
    def test_h6_wrong_release(self):
        with self.assertRaises(ValueError): parse_h6(H6.replace("November 24","November 25"),CUT)
    def test_treasury_same_day(self):
        d=parse_treasury(UST,CUT)
        self.assertEqual(d["UST_10Y_MINUS_2Y"],[("2024-01-02",-0.3)])
        self.assertEqual(len(d["UST_10Y"]),2)
    def test_duplicate(self):
        with self.assertRaises(ValueError): parse_treasury(UST+"01/02/2024,2,3\n",CUT)
    def test_hash(self):
        s=snapshot("FED_SLOOS_202610",parse_sloos(SLOOS,CUT),"2026-12-08T00:00:00+00:00")
        self.assertTrue(verify_snapshot(s))
        s["observations"]["FED_SLOOS_CI_LARGE_TIGHTEN"][0]=("2026-07-01",999)
        with self.assertRaises(ValueError): verify_snapshot(s)
    def test_no_future_release(self):
        with self.assertRaises(ValueError): snapshot("FED_H6_20261124",{},"2026-11-01T00:00:00+00:00")
    def test_policy(self):
        p={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}}
        r=collect(p,lambda _:self.fail("network forbidden"),datetime(2026,12,8,tzinfo=timezone.utc))
        self.assertTrue(all(v["status"]=="policy_blocked" for v in r["sources"].values()))

    def test_treasury_two_digit_year(self):
        self.assertEqual(parse_treasury("Date,2 Yr,10 Yr\n01/02/90,8,9\n",CUT)["UST_10Y_MINUS_2Y"],[("1990-01-02",1)])
    def test_treasury_out_of_range(self):
        with self.assertRaises(ValueError): parse_treasury("Date,2 Yr,10 Yr\n01/02/2025,4,5\n",CUT)
