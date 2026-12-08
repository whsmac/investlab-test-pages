import unittest
from scripts.long_risk_m2_reconcile import compare_history,collect
class ReconcileTests(unittest.TestCase):
    def test_rounding(self):
        r=compare_history({"a":10.04,"b":11.2,"c":12.3},{"a":10.0,"b":11.2,"c":12.4})
        self.assertEqual((r["exact_equal"],r["equal_at_0_1_billion"],r["different_at_0_1_billion"]),(1,2,1))
    def test_missing(self):
        r=compare_history({"a":1},{"a":1,"b":2});self.assertEqual(r["release_only"],1)
    def test_disjoint(self):
        with self.assertRaises(ValueError):compare_history({"a":1},{"b":2})
    def test_no_network_without_policy(self):
        r=collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda *_:self.fail("network"))
        self.assertTrue(all(x=="policy_blocked" for x in r["sources"].values()))
