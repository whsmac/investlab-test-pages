import unittest,tempfile
from datetime import date,timedelta
from fractions import Fraction as F
from pathlib import Path
from phase2_a01_cross_domain_persistence import HORIZONS,SERIES,CATEGORIES,summarize
from phase2_a01_reference_outcomes import read_prices,outcome,summarize_outcomes

class ReferenceOutcomesTests(unittest.TestCase):
    def test_exact_path_and_missing_controls(self):
        start=date(2024,1,3); end=start+timedelta(days=7)
        p={start:F(100),start+timedelta(days=1):F(120),start+timedelta(days=2):F(90),end:F(102)}
        self.assertEqual(outcome(p,sorted(p),start,end),("complete",(F(1,50),-F(1,4))))
        self.assertEqual(outcome(p,sorted(p),start,end+timedelta(days=1)),("notMatured",None))
        self.assertEqual(outcome(p,sorted(p),start+timedelta(days=3),end),("missingEndpoint",None))
        gap={start:F(100),end+timedelta(days=1):F(90)}
        self.assertEqual(outcome(gap,sorted(gap),start,max(gap)),("largeGap",None))
    def test_four_categories_partition_and_701_match(self):
        days=[date(2024,1,3)+timedelta(weeks=i) for i in range(40)]
        h={d:dict(zip(SERIES,[100-i,100-i,100,100])) for i,d in enumerate(days)}
        real={d:(i%8+1) for i,d in enumerate(days)}
        dollar={d:100+i%8 for i,d in enumerate(days)}
        del dollar[days[10]]
        p={days[0]+timedelta(days=i):F(100+i%20) for i in range(7*44) if (days[0]+timedelta(days=i)).weekday()<5}
        del p[days[20]]
        out=summarize_outcomes(days,h,real,dollar,p); prior=summarize(days,h,real,dollar)
        for w in HORIZONS:
            v=out["horizons"][str(w)]; old=prior["horizons"][str(w)]
            self.assertEqual({k:v["groups"][k]["macroEndpoints"] for k in CATEGORIES},old["categoryCounts"])
            self.assertEqual(v["excluded"]["missingMacro"],old["excludedMissingWindows"])
            self.assertEqual(v["completedOutcomes"]+sum(v["excluded"].values()),v["possibleMacroWindows"])
            self.assertGreater(v["completedOutcomes"],0)
        self.assertFalse(out["actualPredictivePerformance"])
        self.assertFalse(out["firstAvailabilityVerified"])
        self.assertFalse(out["modelEligible"])
    def test_explicit_weekend_exclusion_and_no_implicit_shift(self):
        with tempfile.TemporaryDirectory() as folder:
            p=Path(folder)/"fixture.csv";p.write_text("date,close\n2024-01-03,100\n2024-01-07,99\n2024-01-08,102\n")
            with self.assertRaises(ValueError):read_prices(p)
            self.assertEqual(len(read_prices(p,[date(2024,1,7)])),2)
            with self.assertRaises(ValueError):read_prices(p,[date(2024,1,3),date(2024,1,7)])
            with self.assertRaises(ValueError):read_prices(p,[date(2024,1,14)])
            p.write_text("date,close\n2024-01-03,100\n2024-01-03,102\n")
            with self.assertRaises(ValueError):read_prices(p)
if __name__=="__main__":unittest.main()
