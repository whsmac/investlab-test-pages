import sys,json,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_sec_ttm_continuity import candidate,issuer,review
def fact(start,end,filed,**kw):
    return dict(start=start,end=end,filed=filed,form='10-Q',accn='0000789019-26-000001',val=100,**kw)
class TestContinuity(unittest.TestCase):
    def test_ytd_requires_prior_in_same_tag_and_available_by_current(self):
        a=fact('2026-01-01','2026-06-30','2026-08-01')
        b=fact('2026-01-01','2026-03-31','2026-05-01')
        self.assertFalse(candidate([a],'2026-06-30',1))
        self.assertTrue(candidate([a,b],'2026-06-30',1,90))
        self.assertFalse(candidate([a,{**b,'filed':'2026-08-02'}],'2026-06-30',1))
        self.assertFalse(candidate([a,{**b,'start':'2025-01-01'}],'2026-06-30',1))
    def test_microsoft_fiscal_year_and_cutoff(self):
        a=fact('2025-07-01','2026-06-30','2026-08-01')
        b=fact('2025-07-01','2026-03-31','2026-05-01')
        self.assertTrue(candidate([a,b],'2026-06-30',7,90))
        self.assertFalse(candidate([a,b],'2026-06-30',1))
        self.assertFalse(candidate([fact('2026-07-01','2026-09-30','2026-12-09')],'2026-09-30',7))
        with self.assertRaises(ValueError):review(b'bad','0'*64,consent=True)
    def test_no_mixed_tag_continuity(self):
        a=[fact('2025-10-01','2025-12-31','2026-02-01'),fact('2026-01-01','2026-03-31','2026-05-01')]
        b=[fact('2026-04-01','2026-06-30','2026-08-01'),fact('2026-07-01','2026-09-30','2026-11-01')]
        p={'cik':789019,'facts':{'us-gaap':{'RevenueFromContractWithCustomerExcludingAssessedTax':{'units':{'USD':a}},'SalesRevenueNet':{'units':{'USD':b}}}}}
        r=issuer('MSFT',p)['revenue'];self.assertTrue(all(r['capture']));self.assertFalse(r['sameTagCapture'])
    def test_recorded_consistency(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        x=json.loads((p/'sec-ttm-candidate-continuity-20261215.json').read_text())
        metrics=['revenue','operatingIncome','capex','ocf','interest']
        c=[r[k] for r in x['issuers'] for k in metrics]
        self.assertEqual(sum(sum(v['capture']) for v in c),78);self.assertEqual(sum(v['sameTagCapture'] for v in c),18)
        self.assertEqual(x['captureQuarterCandidates'],78);self.assertEqual(x['sameTagCaptureCombinations'],18)
        self.assertEqual(x['capexAndOcfContinuity'],['MSFT','GOOGL','META','TSLA'])
        self.assertFalse(x['ttmComputed']);self.assertFalse(x['modelEligible'])
