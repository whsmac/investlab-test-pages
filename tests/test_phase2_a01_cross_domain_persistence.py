import unittest
from datetime import date
from decimal import Decimal
from pathlib import Path
import json
from phase2_a01_h41_components import SERIES,dates
from phase2_a01_cross_domain_persistence import summarize,CATEGORIES,KEYS

class TestCrossDomainPersistence(unittest.TestCase):
    def fixture(self):
        ds=dates(date(2024,1,3),date(2024,4,10))
        h={d:{k:Decimal(100-i) if k in ("assets","securities") else Decimal(100+i) for k in SERIES} for i,d in enumerate(ds)}
        real={d:-50+i for i,d in enumerate(ds)}
        dollar={d:100+i for i,d in enumerate(ds)}
        return ds,h,real,dollar
    def test_all_complete_three_horizons_and_distinct_components(self):
        ds,h,real,fx=self.fixture()
        result=summarize(ds,h,real,fx)
        for w,s in result["horizons"].items():
            eligible=len(ds)-int(w)
            self.assertEqual(s["categoryCounts"],dict.fromkeys(CATEGORIES,0)|{"both":eligible})
            self.assertEqual(s["bothRunCount"],1)
            self.assertEqual(s["longestBothRunEndpoints"],eligible)
            self.assertEqual(s["lastEndpointBothRunLength"],eligible)
            self.assertEqual(s["conditionalBothOtherDirections"]["treasury_general_account"]["up"],eligible)
            self.assertEqual(s["conditionalBothOtherDirections"]["reverse_repo_total"]["up"],eligible)
        self.assertFalse(result["modelEligible"])
    def test_missing_interior_breaks_run_and_excludes_full_windows(self):
        ds,h,real,fx=self.fixture()
        real[ds[6]]=None
        r=summarize(ds,h,real,fx)
        self.assertEqual(r["completeWednesdays"],len(ds)-1)
        s=r["horizons"]["1"]
        self.assertEqual(s["eligibleWindows"],len(ds)-3)
        self.assertEqual(s["bothRunCount"],2)
        self.assertEqual(s["longestBothRunEndpoints"],len(ds)-8)
        self.assertEqual(r["horizons"]["4"]["excludedMissingWindows"],5)
        self.assertEqual(r["horizons"]["13"]["eligibleWindows"],0)
        self.assertIsNone(r["horizons"]["13"]["lastEndpointState"])
        del real[ds[-1]]
        self.assertIsNone(summarize(ds,h,real,fx)["horizons"]["1"]["lastEndpointState"])
    def test_exclusive_partitions_and_invalid_levels(self):
        ds,h,real,fx=self.fixture()
        # No single tie or opposing direction is counted as "both".
        h[ds[1]]["assets"]=h[ds[0]]["assets"]
        real[ds[2]]=real[ds[1]]-1
        r=summarize(ds,h,real,fx)["horizons"]["1"]
        self.assertEqual(sum(r["categoryCounts"].values()),r["eligibleWindows"])
        self.assertGreaterEqual(r["categoryCounts"]["yieldDollarOnly"],1)
        self.assertGreaterEqual(r["categoryCounts"]["balanceSheetOnly"],1)
        fx[ds[0]]=0
        with self.assertRaises(ValueError):summarize(ds,h,real,fx)
        with self.assertRaises(ValueError):summarize(ds[:2]+ds[3:],h,real,fx)
    def test_committed_aggregate_report_is_bounded_and_reconciled(self):
        p=Path(__file__).resolve().parents[1]/"docs/phase2/a01-cross-domain-persistence-701-20261217.json"
        meta=json.loads(p.read_text());r=meta["report"]
        self.assertEqual(r["plannedWednesdays"],153)
        self.assertEqual(r["completeWednesdays"],149)
        for n,v in r["horizons"].items():
            self.assertEqual(v["possibleWindows"],153-int(n))
            self.assertEqual(v["eligibleWindows"]+v["excludedMissingWindows"],v["possibleWindows"])
            self.assertEqual(sum(v["categoryCounts"].values()),v["eligibleWindows"])
            self.assertEqual(set(v["directionCounts"]),set(KEYS))
            for counts in v["directionCounts"].values():self.assertEqual(sum(counts.values()),v["eligibleWindows"])
            for counts in v["conditionalBothOtherDirections"].values():self.assertEqual(sum(counts.values()),v["categoryCounts"]["both"])
            self.assertTrue(v["runPartitionReconciled"])
        self.assertEqual(meta["independentRawInputReconciliation"],{"matched":33,"total":33})
        self.assertTrue(meta["approvalHoldsUnchanged"])
        for k in ("modelEligible","calendarVerified","firstAvailabilityVerified","sourceIdentityVerified","causationVerified","actualPredictivePerformance"):self.assertFalse(r[k])
if __name__=="__main__":unittest.main()
