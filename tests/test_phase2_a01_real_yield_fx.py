"""Synthetic-only CI for the existing local research alignment method."""
import math
import json
import unittest
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_a01_real_yield_fx import summarize

class RealYieldFXTests(unittest.TestCase):
    def test_union_exact_missing_gap_and_signs(self):
        dates=["2024-01-02","2024-01-03","2024-01-04","2024-01-05","2024-01-08","2024-01-12","2024-01-15","2024-01-16"]
        r=dict(zip(dates,[150,151,152,151,150,149,149,150]))
        f=dict(zip(dates,[100,101,None,102,101,103,102,104]))
        original=(r.copy(),f.copy())
        x=summarize(r,f)
        self.assertEqual((x["unionDates"],x["commonNumeric"],x["pairs"],x["excludedMissingPairs"],x["excludedGapPairs"]),(8,7,4,2,1))
        self.assertEqual(x["jointSigns"],{"up":{"up":2,"flat":0,"down":0},"flat":{"up":0,"flat":0,"down":1},"down":{"up":0,"flat":0,"down":1}})
        self.assertAlmostEqual(x["medianDollarLogChangePct"]["flat"],100*math.log(102/103),places=5)
        self.assertEqual((r,f),original)
        self.assertFalse(x["actualPredictivePerformance"])
    def test_missing_date_scope_constant_and_no_interpolation(self):
        real={"1999-12-31":150,"2024-01-02":150,"2024-01-03":150,"2024-01-04":150,"2024-01-05":150,"2024-01-06":150}
        fx={"2024-01-02":100,"2024-01-04":101,"2024-01-05":101,"2024-01-06":101}
        x=summarize(real,fx,"2024-01-02","2024-01-05")
        self.assertEqual((x["unionDates"],x["commonNumeric"],x["pairs"],x["excludedMissingPairs"]),(4,3,1,2))
        self.assertEqual(x["jointSigns"]["flat"]["flat"],1)
        self.assertIsNone(x["pearson"])
        self.assertIsNone(x["medianDollarLogChangePct"]["up"])
        self.assertIsNone(x["medianDollarLogChangePct"]["down"])
    def test_recorded_aggregate_accounting_and_gates_only(self):
        p=Path(__file__).resolve().parents[1]/"docs/phase2/a01-real-yield-broad-dollar-680-20261216.json"
        d=json.loads(p.read_text(encoding="utf-8"));r=d["results"]
        self.assertEqual(r["unionDates"]-1,r["pairs"]+r["excludedMissingPairs"]+r["excludedGapPairs"])
        self.assertEqual(r["pairs"],sum(sum(v.values()) for v in r["jointSigns"].values()))
        self.assertEqual(len(d["sourceFiles"]),4)
        self.assertFalse(d["gates"]["newExternalCollection"]);self.assertFalse(d["gates"]["rawPublished"])
        self.assertFalse(d["gates"]["actualModelUse"]);self.assertEqual(d["gates"]["databaseWrites"],0)
        self.assertFalse(d["gates"]["empiricalCompletionCredit"]);self.assertFalse(r["sourceIdentityIndependentlyVerified"])
    def test_units_and_invalids(self):
        for bad in (0,float("nan"),float("inf"),True):
            with self.assertRaises((ValueError,TypeError)):
                summarize({"2024-01-02":150},{"2024-01-02":bad})
        with self.assertRaises((ValueError,TypeError)):
            summarize({"2024-01-02":150},{"2024-01-03":101})
        with self.assertRaises((ValueError,TypeError)):
            summarize({"2024-01-02":150},{"2024-01-02":101},"1999-12-31","2024-01-02")

if __name__ == "__main__":
    unittest.main()
