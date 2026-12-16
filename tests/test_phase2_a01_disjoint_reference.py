import unittest
from datetime import date,timedelta
from fractions import Fraction
from phase2_a01_cross_domain_persistence import SERIES,HORIZONS,CATEGORIES
from phase2_a01_reference_outcomes import summarize_outcomes
from phase2_a01_disjoint_reference import summarize_disjoint

class DisjointTest(unittest.TestCase):
    def inputs(self):
        start=date(2024,1,3)
        days=[start+timedelta(weeks=i) for i in range(80)]
        h41={d:{k:100-i if k in ("assets","securities") else 10 for k in SERIES} for i,d in enumerate(days)}
        real={d:i for i,d in enumerate(days)}
        dollar={d:100+i for i,d in enumerate(days)}
        prices={start+timedelta(days=i):Fraction(100+i) for i in range(7*100) if (start+timedelta(days=i)).weekday()<5}
        return days,h41,real,dollar,prices
    def test_disjoint_partition_and_705_parity(self):
        x=self.inputs();r=summarize_disjoint(*x);base=summarize_outcomes(*x)
        self.assertFalse(r["phasesPooled"]);self.assertFalse(r["statisticalIndependenceVerified"])
        for w in HORIZONS:
            h=r["horizons"][str(w)];s=2*w+1
            self.assertEqual(h["strideWeeks"],s);self.assertEqual(h["primaryOffset"],0)
            self.assertEqual(len(h["phases"]),s)
            for p in h["phases"]:
                expected=list(range(w+p["offset"],len(x[0]),s))
                self.assertEqual(p["planned"],len(expected))
                self.assertEqual(p["groups"]["both"]["completed"],len(expected))
                self.assertTrue(all(a+w<b-w for a,b in zip(expected,expected[1:])))
            self.assertEqual(sum(p["completed"] for p in h["phases"]),base["horizons"][str(w)]["completedOutcomes"])
    def test_missing_and_maturity_do_not_shift_phase(self):
        x=list(self.inputs());day=x[0][5];x[2].pop(day);x[4].pop(x[0][3]);last=x[0][-1];x[4]={d:p for d,p in x[4].items() if d<=last}
        r=summarize_disjoint(*x);base=summarize_outcomes(*x)
        for w in HORIZONS:
            phases=r["horizons"][str(w)]["phases"];b=base["horizons"][str(w)]
            self.assertEqual(sum(p["completed"] for p in phases),b["completedOutcomes"])
            for k,n in b["excluded"].items():self.assertEqual(sum(p["excluded"][k] for p in phases),n)
            for k in CATEGORIES:self.assertEqual(sum(p["groups"][k]["completed"] for p in phases),b["groups"][k]["completed"])
            for p in phases:self.assertEqual(p["planned"],len(range(w+p["offset"],len(x[0]),2*w+1)))
    def test_invalid(self):
        x=self.inputs()
        with self.assertRaises(ValueError):summarize_disjoint(*x[:-1],{})
        with self.assertRaises(ValueError):summarize_disjoint(x[0][:-2]+x[0][-1:],*x[1:])

if __name__=="__main__":unittest.main()
