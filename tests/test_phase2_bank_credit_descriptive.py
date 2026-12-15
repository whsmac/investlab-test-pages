import sys,json,unittest,datetime as dt
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_bank_credit_descriptive import PINS,describe,describe_windows,review,summarize,compare_treasury_credit
class TestCredit(unittest.TestCase):
    def test_missing_quarter_not_imputed(self):
        a={'unit':'percent','period_type':'quarter_label','rows':[['2025-01-01',1],['2025-07-01',2],['2026-01-01',3]]}
        _,r=summarize(a);self.assertIsNone(r['qoq']);self.assertEqual(r['yoy'],2)
        with self.assertRaises(ValueError):summarize({**a,'rows':a['rows']+[a['rows'][-1]]})
        with self.assertRaises(ValueError):review([b'x',b'y'],consent=True)
    def test_synthetic_association_and_gates(self):
        s={}
        for _,_,_,u,p,ids in PINS:
            for k in ids:s[k]={'unit':u,'period_type':p,'rows':[['2025-01-01',1],['2025-04-01',2],['2025-10-01',4],['2026-01-01',6]]}
        r=describe(s,consent=True)
        self.assertEqual(len(r['series']),11);self.assertEqual(len(r['pairs']),6)
        self.assertTrue(all(x['n']==4 and x['changes']==2 and x['level']==1.0 and x['change']==1.0 for x in r['pairs']))
        self.assertIsNone(r['predictiveResults']);self.assertFalse(r['corporateDefaultRateUsed'])
        with self.assertRaises(ValueError):describe(s)
    def test_2000_floor_excludes_earlier_denominator_and_peak(self):
        a={'unit':'percent','period_type':'quarter_label','rows':[['1999-01-01',90],['1999-10-01',80],['2000-01-01',1],['2000-04-01',2]]}
        _,r=summarize(a)
        self.assertEqual(r['rows'],2);self.assertEqual(r['peak'],2)
        _,first=summarize(a,end='2000-01-01')
        self.assertIsNone(first['qoq']);self.assertIsNone(first['yoy'])
        with self.assertRaises(ValueError):summarize(a,start='1999-10-01')
        with self.assertRaises(ValueError):summarize(a,start='2001-01-01',end='2000-01-01')
    def test_recent_window_common_end_and_no_cross_boundary_changes(self):
        s={}
        dates=[dt.date(y,m,1).isoformat() for y in range(2023,2027) for m in (1,4,7,10)]
        for _,_,_,u,p,ids in PINS:
            for k in ids:
                end=15 if u=='percent' else 16
                s[k]={'unit':u,'period_type':p,'rows':[[d,i+1] for i,d in enumerate(dates[:end])]}
        r=describe_windows(s,consent=True)
        self.assertEqual(r['recent']['scope'],{'start':'2023-10-01','end':'2026-07-01','pre2000Used':False})
        self.assertEqual(r['recentQuarterSpan'],12)
        self.assertTrue(all(x['rows']==12 for x in r['recent']['series']))
        self.assertTrue(all(x['n']==12 and x['changes']==11 for x in r['recent']['pairs']))
        self.assertTrue(all(x['n']==15 and x['changes']==14 for x in r['full']['pairs']))
        self.assertIsNone(r['predictiveResults']);self.assertFalse(r['modelEligible'])
        with self.assertRaises(ValueError):describe_windows(s)
    # Legacy persisted summary is preserved as historical evidence; it is not a 2000+ result.
    def test_treasury_credit_common_quarter_comparison(self):
        dates=['1999-12-31','2000-01-03','2000-04-03','2000-07-03','2000-10-02','2001-01-02']
        rows=[(d,4,l) for d,l in zip(dates,[10,1,2,3,4,5])]
        a={'unit':'percent','period_type':'quarter_label','definition':'all_bank_sa_delinquency_v1',
           'rows':[['1999-10-01',90],['2000-01-01',1],['2000-04-01',2],['2000-07-01',3],['2000-10-01',4],['2001-01-01',5]]}
        s={'FED_DEL_CI_SA':a}
        r=compare_treasury_credit(rows,s,consent=True)
        self.assertEqual(r['full']['commonQuarters'],4)
        self.assertEqual(r['full']['changePairs'],3)
        self.assertEqual(r['full']['end'],'2000-10-01')
        self.assertEqual(r['full']['meanSlopeVsDelinquency'],1.0)
        self.assertIsNone(r['full']['changeCorrelation'])
        self.assertEqual(r['recent'],r['full'])
        self.assertFalse(r['quarterCoverageVerified']);self.assertFalse(r['modelEligible'])
        self.assertIsNone(r['predictiveResults'])
        with self.assertRaises(ValueError):compare_treasury_credit(rows,s)
        with self.assertRaises(ValueError):compare_treasury_credit(rows,{'FED_DEL_CARD_SA':a},consent=True)
        with self.assertRaises(ValueError):compare_treasury_credit(rows,{'FED_DEL_CI_SA':{**a,'unit':'net_percent'}},consent=True)
    def test_lag_comparison_fixed_cohort_and_missing_quarter(self):
        dates=[dt.date(y,m,1) for y in range(2023,2027) for m in (1,4,7,10)]
        first_days=[d+dt.timedelta(days=(7-d.weekday())%7) for d in dates]
        rows=[(d.isoformat(),4,3+(i%3)*0.2) for i,d in enumerate(first_days)]
        a={'unit':'percent','period_type':'quarter_label','definition':'all_bank_sa_delinquency_v1',
           'rows':[[d.isoformat(),1+(i%4)*0.1] for i,d in enumerate(dates)]}
        # Use exact decimal text for the synthetic rates, not binary arithmetic artifacts.
        rows=[(d,x,round(y,2)) for d,x,y in rows]
        r=compare_treasury_credit(rows,{'FED_DEL_CI_SA':a},consent=True)
        for name,n in [('full',10),('recent',7)]:
            z=r[name]['lagComparison']
            self.assertEqual(z['baseQuarterCount'],n)
            self.assertEqual([x['lagQuarters'] for x in z['lags']],list(range(5)))
            self.assertTrue(all(x['pairs']==n and x['sameDirection']+x['oppositeDirection']+x['zeroEither']==n for x in z['lags']))
            self.assertFalse(z['bestLagSelected']);self.assertIsNone(z['independentSampleCount']);self.assertIsNone(z['predictiveResults'])
        missing={**a,'rows':[x for x in a['rows'] if x[0]!='2024-07-01']}
        z=compare_treasury_credit(rows,{'FED_DEL_CI_SA':missing},consent=True)['full']['lagComparison']
        self.assertEqual(z['baseQuarterCount'],4)
        self.assertTrue(all(x['pairs']==4 for x in z['lags']))
        short=compare_treasury_credit(rows[:4],{'FED_DEL_CI_SA':a},consent=True)['full']['lagComparison']
        self.assertEqual(short['baseQuarterCount'],0)
        self.assertTrue(all(x['correlation'] is None for x in short['lags']))
    def test_recorded_summary(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        r=json.loads((p/'bank-credit-descriptive-20261215.json').read_text())
        old=json.loads((p/'private-credit-snapshot-reaudit-20261215.json').read_text())
        self.assertEqual(sum(x['rows'] for x in r['series']),old['totals']['creditRows'])
        self.assertEqual(len(r['series']),11);self.assertEqual(len(r['pairs']),6)
        self.assertTrue(all(x['changes']==x['n']-1 and x['last']=='2026-07-01' for x in r['pairs']))
        self.assertFalse(r['surveyReferenceWindowMatched']);self.assertFalse(r['modelEligible'])
