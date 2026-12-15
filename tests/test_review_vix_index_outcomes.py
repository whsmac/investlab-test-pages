import unittest
from datetime import date,timedelta
from scripts.review_vix_index_outcomes import compare_index_outcomes, recovery_summary

class IndexOutcomeReview(unittest.TestCase):
    def setUp(self):
        self.days=[date(2024,1,1)+timedelta(days=i) for i in range(30)]
        self.v={d:(26 if i in (2,3,28) else 20) for i,d in enumerate(self.days)}
        self.p={d:100+i for i,d in enumerate(self.days)}
    def test_exact_horizon_and_censoring(self):
        r=compare_index_outcomes(self.days,self.v,self.p)
        self.assertEqual(r["onsets"],2)
        self.assertEqual(r["horizons"]["5"]["event"]["n"],1)
        self.assertEqual(r["horizons"]["5"]["non_event"]["n"],23)
        self.assertEqual(r["horizons"]["5"]["event_right_censored"],1)
        self.assertAlmostEqual(r["horizons"]["5"]["event"]["median_pct"],100*(107/102-1))
        self.assertEqual(r["horizons"]["5"]["event_min_from_start"]["median_pct"],0)
        self.assertFalse(r["model_eligible"])
    def test_missing_index_no_fill(self):
        del self.p[self.days[4]]
        r=compare_index_outcomes(self.days,self.v,self.p)
        self.assertEqual(r["horizons"]["5"]["event"]["n"],0)
        self.assertIsNone(r["horizons"]["5"]["event"]["median_pct"])
        self.assertEqual(r["horizons"]["5"]["excluded_incomplete_index_windows"],4)
    def test_missing_vix_withholds(self):
        del self.v[self.days[5]]
        r=compare_index_outcomes(self.days,self.v,self.p)
        self.assertEqual(r["status"],"withheld-missing-vix")
        self.assertEqual(r["horizons"],{})
    def test_invalid(self):
        with self.assertRaises(ValueError):
            compare_index_outcomes(self.days[::-1],self.v,self.p)
        self.p[self.days[1]]=float("nan")
        with self.assertRaises(ValueError):
            compare_index_outcomes(self.days,self.v,self.p)

    def test_recovery_and_censoring(self):
        r=recovery_summary([[0,-2,-3,0,1],[0,-1,0,-4,-2],[0,1,2],[0,-2,-2,0]])
        self.assertEqual((r["n"],r["declined"],r["no_decline"],r["recovered"],r["unrecovered"]),(4,3,1,2,1))
        self.assertEqual(r["median_from_trough_recovered_only"],1.5)
        self.assertEqual(r["median_from_onset_recovered_only"],3)
        self.assertIsNone(recovery_summary([[0,-1]])["median_from_trough_recovered_only"])
        self.assertIsNone(recovery_summary([])["median_min_pct"])

    def test_recovery_cohort_split(self):
        self.v[self.days[8]]=24
        self.v[self.days[9]]=25
        r=compare_index_outcomes(self.days,self.v,self.p)["horizons"]["5"]["recovery"]
        self.assertEqual(r["all"]["n"],2)
        self.assertEqual(r["jump_ge_3"]["n"],1)
        self.assertEqual(r["jump_lt_3"]["n"],1)
        self.assertEqual(r["all"]["no_decline"],2)
