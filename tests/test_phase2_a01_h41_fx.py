import unittest
from datetime import date,timedelta
from decimal import Decimal
from phase2_a01_h41_components import SERIES,dates
from phase2_a01_h41_fx import summarize

class TestExactWeeklyComparison(unittest.TestCase):
    def fixture(self):
        days=dates(date(2024,1,3),date(2024,2,7))
        h41={d:{key:Decimal(100+i*i) for key in SERIES} for i,d in enumerate(days)}
        dollar={d:100+i*i for i,d in enumerate(days)}
        return days,h41,dollar
    def test_exact_alignment_missing_not_bridged(self):
        days,h41,dollar=self.fixture()
        dollar[days[2]]=None
        dollar[days[2]+timedelta(days=1)]=120
        report=summarize(days,h41,dollar)
        self.assertEqual(report["dollarNumericWednesdays"],5)
        for r in report["comparison"].values():
            self.assertEqual(r["adjacentPairs"],3)
            self.assertEqual(r["excludedAdjacentPairs"],2)
            self.assertEqual(r["sameNonzeroDirection"],3)
        self.assertFalse(report["modelEligible"])
    def test_series_specific_missing_constant_zero_and_schedule(self):
        days,h41,dollar=self.fixture()
        h41[days[1]]["securities"]=None
        for d in days:h41[d]["assets"]=Decimal(100)
        report=summarize(days,h41,dollar)["comparison"]
        self.assertEqual(report["securities"]["adjacentPairs"],3)
        self.assertEqual(report["assets"]["adjacentPairs"],5)
        self.assertEqual(report["assets"]["zeroEither"],5)
        self.assertIsNone(report["assets"]["pearson"])
        with self.assertRaises(ValueError):summarize(days[:2]+days[3:],h41,dollar)
        dollar[days[0]]=0
        with self.assertRaises(ValueError):summarize(days,h41,dollar)
    def test_committed_aggregate_partitions_and_limits(self):
        import json
        from pathlib import Path
        m=json.loads((Path(__file__).resolve().parent.parent/"docs/phase2/a01-h41-broad-dollar-684-20261216.json").read_text())
        r=m["report"]
        self.assertEqual(r["plannedWednesdays"],156)
        self.assertEqual(r["dollarNumericWednesdays"]+r["dollarMissingWednesdays"],156)
        self.assertEqual(set(r["comparison"]),set(SERIES))
        for v in r["comparison"].values():
            self.assertEqual(v["adjacentPairs"]+v["excludedAdjacentPairs"],155)
            self.assertEqual(v["sameNonzeroDirection"]+v["oppositeNonzeroDirection"]+v["zeroEither"],v["adjacentPairs"])
            self.assertEqual(v["adjacentPairs"],148)
            self.assertTrue(-1<=v["pearson"]<=1)
        for k in ["actualSourceAuthenticityVerified","calendarVerified","firstAvailabilityVerified","causationVerified","predictivePerformanceVerified","modelEligible"]:
            self.assertFalse(r[k])
        self.assertEqual([s["filename"] for s in r["sourceFiles"]],["FRB_H41.csv","FRB_H10.zip"])
        self.assertTrue(m["independentRecalculation"]["allFourComponentCountsSignsAndPearsonMatched"])
        self.assertTrue(m["approvalHoldsUnchanged"])
if __name__=="__main__":unittest.main()
