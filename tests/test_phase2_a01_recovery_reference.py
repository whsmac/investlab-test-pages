import unittest
from datetime import date,timedelta
from fractions import Fraction
from phase2_a01_cross_domain_persistence import SERIES,KEYS
from phase2_a01_recovery_reference import drawdown_recoveries,preceding_reference,summarize

class RecoveryTest(unittest.TestCase):
    def test_exact_episodes_and_censoring(self):
        days=[date(2024,1,1)+timedelta(days=i) for i in range(9)]
        prices=dict(zip(days,map(Fraction,[100,90,89,100,110,104,103,110,99])))
        primary=drawdown_recoveries(prices,10);sensitivity=drawdown_recoveries(prices,5)
        self.assertEqual([(x["trigger"],x["trough"],x["recovery"],x["boundary"]) for x in primary],[(days[1],days[2],days[3],True),(days[8],days[8],None,False)])
        self.assertEqual(len(sensitivity),3);self.assertEqual(sensitivity[1]["recovery"],days[7])
        with self.assertRaises(ValueError):drawdown_recoveries(prices,7)
        with self.assertRaises(ValueError):drawdown_recoveries({days[0]:Fraction(0)},10)
    def test_strict_wednesday_and_missing(self):
        first=date(2024,1,3);last=first+timedelta(weeks=8)
        end=first+timedelta(weeks=5);directions={k:"up" for k in KEYS}
        v=preceding_reference(end+timedelta(weeks=1),first,last,{end:(directions,"neither")})
        self.assertEqual(v["referenceEnd"],end.isoformat());self.assertEqual(v["lagCalendarDays"],7)
        self.assertEqual(preceding_reference(end+timedelta(days=1),first,last,{end:(None,None)})["status"],"missingMacro")
        self.assertEqual(preceding_reference(first+timedelta(days=2),first,last,{})["status"],"outsideMacroCoverage")
        self.assertEqual(preceding_reference(None,first,last,{})["status"],"unrecovered")
    def test_full_pairs_no_future_or_imputation(self):
        first=date(2024,1,3);days=[first+timedelta(weeks=i) for i in range(20)]
        h={d:{k:100-i if k in ("assets","securities") else 100 for k in SERIES} for i,d in enumerate(days)}
        real={d:i for i,d in enumerate(days)};dollar={d:100+i for i,d in enumerate(days)}
        prices={days[0]:Fraction(90),days[6]:Fraction(100),days[7]:Fraction(90),days[8]:Fraction(80),
                days[10]:Fraction(100),days[12]:Fraction(110),days[13]:Fraction(99)}
        r=summarize(days,h,real,dollar,prices,first)
        self.assertFalse(r["modelEligible"]);self.assertFalse(r["firstAvailabilityVerified"])
        main=r["thresholds"]["10"];self.assertEqual(main["recentEpisodeCount"],2);self.assertEqual(main["pairedCompleteCount"],1)
        self.assertEqual(main["directionPairs"]["assets"]["down"]["down"],1)
        self.assertEqual(main["recoveryStatusCounts"],{"complete":1,"unrecovered":1})
        real.pop(days[8]);v=summarize(days,h,real,dollar,prices,first)["thresholds"]["10"]
        self.assertEqual(v["pairedCompleteCount"],0);self.assertEqual(v["recoveryStatusCounts"]["missingMacro"],1)

if __name__=="__main__":unittest.main()
