import unittest
from scripts.long_risk_h41_dated import parse,CASES,collect
CASE=CASES["H41_20080925"]
RAW="""<html>Release Date: September 25, 2008
<pre>For release on June 30, 2011
The Board's statistical release for September 25, 2008, overstated a value.
4. Consolidated Statement of Condition of All Federal Reserve Banks
Millions of dollars
Eliminations Change since
from Wednesday Wednesday Wednesday
Assets, liabilities, and capital consolidation Sep 24, 2008 Sep 17, 2008 Sep 26, 2007
Assets
Total assets (474) 1,213,912 + 218,342 + 320,221
Liabilities
</pre><pre>Total assets 1,214,386 66,222 571,760</pre></html>"""
class DatedTests(unittest.TestCase):
    def test_match_and_correction(self):
        r=parse(RAW,CASE);self.assertTrue(r["reference_match"]);self.assertTrue(r["later_correction_detected"]);self.assertFalse(r["first_available_verified"])
    def test_not_gross(self):
        with self.assertRaises(ValueError):parse(RAW.replace("1,213,912","1,214,386"),CASE)
    def test_date(self):
        with self.assertRaises(ValueError):parse(RAW.replace("Sep 24, 2008","Sep 25, 2008"),CASE)
    def test_policy(self):
        r=collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda _:self.fail("network"))
        self.assertTrue(all(x["status"]=="policy_blocked" for x in r["sources"].values()))
