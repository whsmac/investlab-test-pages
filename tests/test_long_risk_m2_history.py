import unittest
from datetime import date
from scripts.long_risk_m2_history import parse,collect
RAW="""Series Description,M2; Seasonally adjusted
Unit:,Currency
Multiplier:,1000000000
Currency:,USD
Unique Identifier:,H6/H6_M2/M2.M
Time Period,M2.M
1959-01,100
1959-02,101
1959-03,102
"""
class M2Tests(unittest.TestCase):
    def test_metadata_and_coverage(self):
        v,m=parse(RAW,date(2026,12,9));self.assertEqual(len(v),3);self.assertEqual(m["internal_missing_months"],0)
    def test_missing(self):
        _,m=parse(RAW.replace("1959-02,101","1959-02,NA"),date(2026,12,9));self.assertEqual(m["internal_missing_months"],1)
    def test_wrong_id(self):
        with self.assertRaises(ValueError):parse(RAW.replace("M2.M","M2_N.M"),date(2026,12,9))
    def test_wrong_multiplier(self):
        with self.assertRaises(ValueError):parse(RAW.replace("1000000000","1000000"),date(2026,12,9))
    def test_duplicate(self):
        with self.assertRaises(ValueError):parse(RAW+"1959-01,100\n",date(2026,12,9))
    def test_policy(self):
        self.assertEqual(collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda:self.fail("network"))["status"],"policy_blocked")
