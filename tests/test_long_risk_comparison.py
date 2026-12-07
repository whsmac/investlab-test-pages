import unittest
from datetime import date,timedelta
from scripts.long_risk_comparison import shift_month,Series,ratio_series,control_dates,interval_summary,compare_counts,analyze_segment

class ComparisonTests(unittest.TestCase):
    def test_month_shift(self):
        self.assertEqual(shift_month(date(2024,3,31),-1),date(2024,2,29))
    def test_stale_and_future(self):
        s=Series([(date(2020,1,1),1),(date(2020,2,1),2)])
        self.assertIsNone(s.at(date(2019,12,31),62))
        self.assertEqual(s.at(date(2020,1,15),62),0)
        self.assertIsNone(s.at(date(2020,1,15),7))
    def test_rank_excludes_current_future(self):
        rows=[(date(2000,1,1)+timedelta(days=i),float(i)) for i in range(400)]
        p=Series(rows).point(rows[300][0],"daily","high")
        self.assertEqual(p["baseline_count"],300)
        self.assertEqual(p["percentile"],100)
    def test_ratio_exact_month_and_no_last_partial(self):
        rows=[(shift_month(date(2000,1,1),i),100+i*10) for i in range(16)]
        m2=[(d,100+i*5) for i,(d,v) in enumerate(rows)]
        ratios=ratio_series(rows,m2,12)
        self.assertEqual(len(ratios),2)
        self.assertEqual(ratios[0][0],date(2001,2,1))
        self.assertAlmostEqual(ratios[0][1],100*((230/110)/(165/105)-1))
        self.assertEqual(ratio_series(rows,[],12),[])
    def test_controls_mature_and_spaced(self):
        rows=[(date(2000,1,1)+timedelta(days=i),100+i/100) for i in range(1000)]
        result=control_dates(rows)
        self.assertTrue(result)
        self.assertTrue(all(shift_month(a,12)<=b for a,b in zip(result,result[1:])))
        self.assertTrue(all(shift_month(a,12)<=rows[-1][0] for a in result))
    def test_cycle_denominators(self):
        e=[{"threshold_first_dates":{"20":d}} for d in ["2000-01-01","2004-07-01","2007-01-01"]]
        r=interval_summary(e,20)
        self.assertEqual((r["events"],r["interval_count"],r["within_4_to_5_years"]),(3,2,1))
    def test_missing_not_normal(self):
        c=[{"windows":{"0":{"signals":{"x":{"candidate_tail":True}}}}}, {"windows":{"0":{"signals":{}}}}]
        q=[{"windows":{"0":{"signals":{"x":{"candidate_tail":False}}}}}]
        self.assertEqual(compare_counts(c,q)["0"]["x"],{"event_n":1,"event_tail":1,"quiet_n":1,"quiet_tail":0})
    def test_integration_no_eligibility(self):
        rows=[(date(2000,1,1)+timedelta(days=i),100+i/100) for i in range(1000)]
        r=analyze_segment(rows,[],{}, {},lambda x,y:x)
        self.assertFalse(r["backtest_eligible"])
        self.assertFalse(r["actual_alerts_enabled"])
        self.assertEqual(r["cycle"]["20"]["events"],0)
        self.assertTrue(r["quiet_controls"])
