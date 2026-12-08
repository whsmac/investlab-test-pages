import unittest
from datetime import date,datetime,timezone
from scripts.long_risk_vintages import parse_h8,parse_m2,compare_vintages,collect,H8_KEYS
CUT=date(2026,12,8)
H8="<p>Release Date: December 4, 2026</p><h4>Table 2. Assets and Liabilities</h4><p>Seasonally adjusted, billions of dollars.</p><table><tr><th>Nov 04</th><th>Nov 11</th><th>Nov 18</th><th>Nov 25</th></tr>"+''.join("<tr><td>"+str(n)+"</td><td>"+label+"</td>"+"<td>123</td>"*12+"</tr>" for n,(k,label) in H8_KEYS.items())+"</table>"
H6="<p>October 27, 2026</p><table><tr><th>Seasonally adjusted M1 M2 currency in circulation nonborrowed reserves</th></tr><tr><td>Sept. 2026</td><td>18,000</td><td>22,000</td>"+"<td>0</td>"*8+"</tr></table>"
class VintageTests(unittest.TestCase):
    def test_h8(self):
        self.assertEqual(len(parse_h8(H8,CUT)),5)
        self.assertEqual(parse_h8(H8,CUT)["FED_H8_LOANS_SA"][-1],("2026-11-25",123.0))
    def test_h8_wrong_table(self):
        with self.assertRaises(ValueError): parse_h8(H8.replace("Table 2.","Table 3."),CUT)
    def test_h8_order(self):
        with self.assertRaises(ValueError): parse_h8(H8.replace("Nov 04","Nov 25"),CUT)
    def test_m2(self):
        self.assertEqual(parse_m2(H6,"2026-10-27",CUT),{"2026-09-01":22000.0})
    def test_compare(self):
        r=compare_vintages({"a":1,"b":2,"c":3},{"b":3,"c":3,"d":4})
        self.assertEqual((r["revised"],r["unchanged"],r["new_periods"],r["no_longer_listed"]),(1,1,1,1))
    def test_disjoint(self):
        with self.assertRaises(ValueError): compare_vintages({"a":1},{"b":2})
    def test_gate(self):
        r=collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda _:self.fail("network"),datetime(2026,12,8,tzinfo=timezone.utc))
        self.assertTrue(all(x["status"]=="policy_blocked" for x in r["sources"].values()))
