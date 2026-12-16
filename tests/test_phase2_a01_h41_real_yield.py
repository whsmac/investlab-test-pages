import unittest
from datetime import date,timedelta
from decimal import Decimal
from phase2_a01_h41_components import SERIES,dates
from phase2_a01_h41_real_yield import summarize

class TestH41RealYield(unittest.TestCase):
    def fixture(self):
        ds=dates(date(2024,1,3),date(2024,1,31))
        h={d:{k:Decimal(100+i*i) for k in SERIES} for i,d in enumerate(ds)}
        re={d:-30+i*i for i,d in enumerate(ds)}
        return ds,h,re
    def test_exact_wednesdays_missing_not_replaced_negative_yield_valid(self):
        ds,h,re=self.fixture()
        re[ds[2]]=None;re[ds[2]+timedelta(days=1)]=55
        r=summarize(ds,h,re)
        self.assertEqual(r["realYieldNumericWednesdays"],4)
        self.assertEqual(r["realYieldMissingWednesdays"],1)
        for v in r["comparison"].values():
            self.assertEqual(v["adjacentPairs"],2)
            self.assertEqual(v["excludedAdjacentPairs"],2)
            self.assertEqual(v["pearson"],1.0)
            self.assertEqual(v["directionPartitions"]["up"]["up"],2)
        self.assertFalse(r["modelEligible"])
    def test_missing_component_constant_rate_and_invalid_inputs(self):
        ds,h,re=self.fixture()
        h[ds[2]]["assets"]=None
        re={d:0 for d in ds}
        r=summarize(ds,h,re)["comparison"]
        self.assertEqual(r["assets"]["adjacentPairs"],2)
        self.assertEqual(r["securities"]["adjacentPairs"],4)
        self.assertEqual(r["securities"]["directionPartitions"]["up"]["flat"],4)
        self.assertIsNone(r["securities"]["pearson"])
        with self.assertRaises(ValueError):summarize(ds[:1]+ds[2:],h,re)
        re[ds[0]]=float("nan")
        with self.assertRaises(ValueError):summarize(ds,h,re)
    def test_committed_aggregate_partitions_and_scope(self):
        from pathlib import Path
        import json
        m=json.loads((Path(__file__).resolve().parent.parent/"docs/phase2/a01-h41-real-yield-687-20261216.json").read_text())
        r=m["report"];self.assertEqual(r["plannedWednesdays"],154)
        self.assertEqual(r["realYieldNumericWednesdays"]+r["realYieldMissingWednesdays"],154)
        self.assertEqual(set(r["comparison"]),set(SERIES))
        for v in r["comparison"].values():
            self.assertEqual(v["adjacentPairs"],146)
            self.assertEqual(v["adjacentPairs"]+v["excludedAdjacentPairs"],153)
            self.assertEqual(sum(sum(x.values()) for x in v["directionPartitions"].values()),146)
            self.assertTrue(-1<=v["pearson"]<=1)
        for k in ("sourceIdentityVerified","calendarVerified","firstAvailabilityVerified","causationVerified","actualPredictivePerformance","modelEligible"):
            self.assertFalse(r[k])
        self.assertEqual(len(r["sourceFiles"]),4)
        self.assertTrue(m["independentRecalculation"]["allFourComponentPairsDirectionPartitionsAndPearsonMatched"])
        self.assertTrue(m["approvalHoldsUnchanged"])
if __name__=="__main__":unittest.main()
