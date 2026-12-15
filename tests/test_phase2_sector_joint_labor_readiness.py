"""Synthetic coverage and boundary accounting; no actual performance."""
import unittest
from test_phase2_sector_joint_labor_sources import fixture
from phase2_sector_joint_labor_readiness import review_study_readiness

def design():
    return {"format":"INVESTLAB_LABOR_SECTOR_READINESS_PLAN_V1","periods":[{"id":"all","start":"2024-01-01","end":"2024-01-31"}],"minUniqueLaborPairsPerGroup":2}

class LaborReadinessTests(unittest.TestCase):
    def run_review(self,d=None,a=None):return review_study_readiness(*(fixture() if a is None else a),design() if d is None else d,local_review_confirmed=True)
    def test_repeated_pairs_and_no_performance_claim(self):
        x=self.run_review();p=x["periods"][0]
        self.assertEqual(p["plannedAnchors"],3);self.assertEqual(p["includedAnchors"],3)
        self.assertEqual(p["uniqueLaborPairs"],1);self.assertEqual(p["repeatedLaborAnchors"],2);self.assertEqual(p["sharedLaborPairsBetweenGroups"],1)
        self.assertFalse(p["declaredMinimumsMet"]);self.assertTrue(x["allPlannedAnchorsAccounted"])
        self.assertNotIn("outcomes",p);self.assertFalse(x["backtestEligible"]);self.assertFalse(x["actualPerformanceVerified"])
    def test_boundaries_and_unassigned_not_silently_dropped(self):
        d=design();d["periods"]=[{"id":"first","start":"2024-01-01","end":"2024-01-05"},{"id":"second","start":"2024-01-08","end":"2024-01-10"}]
        x=self.run_review(d)
        self.assertEqual(x["crossBoundaryAnchors"],["2024-01-04","2024-01-09"])
        self.assertEqual(x["outsidePeriodAnchors"],["2024-01-12"])
        self.assertTrue(x["allPlannedAnchorsAccounted"])
    def test_invalid_design_and_consent(self):
        with self.assertRaises(ValueError):review_study_readiness(*fixture(),design())
        for mutate in (lambda d:d.update(minUniqueLaborPairsPerGroup=0),lambda d:d["periods"][0].update(end="2024-02-01"),lambda d:d["periods"].append({"id":"other","start":"2024-01-30","end":"2024-01-31"})):
            d=design();mutate(d)
            with self.assertRaises(ValueError):self.run_review(d)
