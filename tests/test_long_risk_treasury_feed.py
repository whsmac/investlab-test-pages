import unittest
from datetime import date,datetime,timezone
from scripts.long_risk_treasury_feed import parse_xml,compare,collect
CUT=date(2026,12,8)
ROW='<entry><content><m:properties><d:NEW_DATE>2026-11-02T00:00:00</d:NEW_DATE><d:BC_2YEAR>4.1</d:BC_2YEAR><d:BC_10YEAR>4.3</d:BC_10YEAR></m:properties></content></entry>'
def feed(row=ROW):return '<feed xmlns="http://www.w3.org/2005/Atom" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata" xmlns:d="http://schemas.microsoft.com/ado/2007/08/dataservices">'+row+'</feed>'
class TreasuryFeedTests(unittest.TestCase):
    def test_rates(self):
        x=parse_xml(feed(),CUT);self.assertEqual(x["UST_10Y_MINUS_2Y"],[["2026-11-02",.2]])
        self.assertTrue(all(r["equal"] for r in compare(x,x).values()))
    def test_duplicate(self):
        with self.assertRaises(ValueError):parse_xml(feed(ROW*2),CUT)
    def test_wrong_month(self):
        with self.assertRaises(ValueError):parse_xml(feed(ROW.replace("2026-11","2026-10")),CUT)
    def test_dtd(self):
        with self.assertRaises(ValueError):parse_xml('<!DOCTYPE feed [<!ENTITY x "1">]>'+feed(),CUT)
    def test_ambiguous(self):
        with self.assertRaises(ValueError):parse_xml(feed(ROW.replace("<d:BC_2YEAR>","<d:BC_2YEAR>9</d:BC_2YEAR><d:BC_2YEAR>")),CUT)
    def test_policy(self):
        r=collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda _:self.fail("network"),datetime(2026,12,8,tzinfo=timezone.utc))
        self.assertFalse(r["verified"]);self.assertTrue(all(v["status"]=="policy_blocked" for v in r["sources"].values()))
