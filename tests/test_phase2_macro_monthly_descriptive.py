import sys,unittest,json
from pathlib import Path
from decimal import Decimal
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_macro_monthly_descriptive import review_months
class TestMonthly(unittest.TestCase):
    def test_synthetic_two_methods_and_no_prediction(self):
        n={};r={};u={}
        for i in range(1,12):
            m=f'2026-{i:02d}';d=m+'-02';u[m]=i
            n[d]={'2 yr':Decimal(i),'10 yr':Decimal(i+1)};r[d]={'10 yr':Decimal(i-1)}
        x=review_months(n,r,u,consent=True)
        self.assertEqual(x['levelPairs'],11);self.assertEqual(x['changePairs'],10)
        self.assertEqual(x['correlations']['mean']['levels']['nominal2'],1.0)
        self.assertIsNone(x['correlations']['mean']['changes']['nominal2'])
        self.assertIsNone(x['predictiveResults']);self.assertFalse(x['marketReturnsUsed'])
        del u['2026-04']
        with self.assertRaises(ValueError):review_months(n,r,u,consent=True)
        with self.assertRaises(ValueError):review_months(n,r,u)
    def test_recorded_summary(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        x=json.loads((p/'macro-monthly-descriptive-20261215.json').read_text())
        self.assertEqual(sum(m['days'] for m in x['months']),228)
        self.assertEqual(x['levelPairs'],11);self.assertEqual(x['changePairs'],10)
        self.assertEqual(x['correlations']['mean']['levels']['real10'],-0.881268)
        self.assertEqual(x['correlations']['last']['changes']['real10'],0.024565)
        self.assertFalse(x['modelEligible']);self.assertIsNone(x['predictiveResults'])
