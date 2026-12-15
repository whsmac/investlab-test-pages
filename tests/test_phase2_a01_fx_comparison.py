import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_a01_fx_comparison import summarize,usd_log_change,CODES,INVERSE

class FxStudy(unittest.TestCase):
    def test_missing_union_and_gap_not_bridged(self):
        dates=["2024-01-29","2024-01-30","2024-01-31","2024-02-01","2024-02-02","2024-02-07","2024-04-30"]
        maps={k:{d:100+i for i,d in enumerate(dates)} for k in CODES}
        maps[CODES[2]][dates[1]]=None
        r=summarize(maps,"2024-01-29","2024-04-30")
        self.assertEqual(r["window"]["plannedUnionDates"],7)
        self.assertEqual(r["window"]["commonNumericDates"],6)
        self.assertEqual(r["adjacentSuppliedObservations"]["pairs"],2)
        self.assertEqual(r["adjacentSuppliedObservations"]["excludedAdjacentPairs"],4)
        self.assertEqual(r["completedMonthEndCommonObservations"]["months"],3)
        self.assertEqual(r["completedMonthEndCommonObservations"]["adjacentMonthPairs"],1)
        self.assertEqual(r["adjacentSuppliedObservations"]["broadVsBilateral"][INVERSE]["oppositeNonzeroDirection"],2)
    def test_quote_orientation_and_incomplete_month(self):
        self.assertLess(usd_log_change(INVERSE,1,1.1),0)
        self.assertGreater(usd_log_change(CODES[2],100,110),0)
        maps={k:{"2024-01-31":100,"2024-02-01":110} for k in CODES}
        r=summarize(maps,"2024-01-31","2024-02-01")
        self.assertEqual(r["completedMonthEndCommonObservations"]["months"],1)
        self.assertAlmostEqual(r["endpointUsdDirectionChangePct"][INVERSE],-9.090909)
        with self.assertRaises(ValueError):
            summarize({CODES[0]:maps[CODES[0]]},"2024-01-31","2024-02-01")

if __name__=="__main__":
    unittest.main()
