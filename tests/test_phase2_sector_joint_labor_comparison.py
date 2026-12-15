"""Synthetic common-window sector comparison; no empirical findings."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_sector_joint_labor_comparison import compare_labor_sectors
from test_phase2_sector_joint_labor_rates import packet as labor_packet

def packet():
    p=labor_packet()
    base=p["joint"]["base"]
    rows=[dict(r,value=v) for r,v in zip(base["sector"],[100,100,100,100,101,102,100,103,104,100,97,96])]
    return {"format":"INVESTLAB_LABOR_TREASURY_MULTI_SECTOR_LOCAL_V1","labor":p,
            "additionalSectors":[{"seriesId":"synthetic-other-sector","currency":"USD","returnBasis":"price","rows":rows}]}

class LaborSectorComparisonTests(unittest.TestCase):
    def run_review(self,p):return compare_labor_sectors(p,local_review_confirmed=True)
    def test_equal_windows_and_distinct_path_metrics(self):
        x=self.run_review(packet());self.assertEqual(x["includedCount"],3)
        self.assertEqual(x["overall"]["uniqueLaborPeriodPairs"],1)
        self.assertEqual(x["overall"]["repeatedLaborPairAnchors"],2)
        self.assertEqual({s["n"] for s in x["overall"]["sectorSummaries"].values()},{3})
        a=x["audit"][0]["outcomes"];self.assertAlmostEqual(a[x["baseSectorId"]]["relativeReturnPct"],10)
        self.assertAlmostEqual(a["synthetic-other-sector"]["relativeReturnPct"],2)
        self.assertEqual(sum(g["n"] for g in x["cohorts"]),3)
        self.assertFalse(x["rankingAllowed"]);self.assertFalse(x["actualPerformanceVerified"]);self.assertFalse(x["modelEligible"])
    def test_missing_late_and_no_partial_comparison(self):
        p=packet();p["additionalSectors"][0]["rows"][4]["value"]=None
        p["additionalSectors"][0]["rows"][8]["availableDate"]="2024-02-01"
        x=self.run_review(p);self.assertEqual(x["includedCount"],1)
        self.assertEqual(x["coverage"],{"incomplete-common-window":2,"included":1})
        self.assertIsNone(x["audit"][0]["outcomes"]);self.assertEqual(x["audit"][0]["sectorStatuses"]["synthetic-other-sector"],"missing-or-late")
        self.assertEqual({s["n"] for s in x["overall"]["sectorSummaries"].values()},{1})
    def test_empty_sample_and_excluded_base(self):
        p=packet();p["labor"]["unemployment"]["rows"].pop()
        x=self.run_review(p);self.assertEqual(x["includedCount"],0);self.assertEqual(x["cohorts"],[])
        self.assertTrue(all(s["medianRelativeReturnPct"] is None for s in x["overall"]["sectorSummaries"].values()))
    def test_schema_consent_identity(self):
        with self.assertRaises(ValueError):compare_labor_sectors(packet())
        for mutate in (lambda p:p["additionalSectors"][0].update(returnBasis="total-return"),lambda p:p["additionalSectors"][0].update(currency="KRW"),lambda p:p["additionalSectors"][0].update(seriesId=p["labor"]["joint"]["base"]["definitions"]["benchmarkId"]),lambda p:p["additionalSectors"].append(copy.deepcopy(p["additionalSectors"][0])),lambda p:p["additionalSectors"][0]["rows"].append(copy.deepcopy(p["additionalSectors"][0]["rows"][0]))):
            p=packet();mutate(p)
            with self.assertRaises(ValueError):self.run_review(p)
