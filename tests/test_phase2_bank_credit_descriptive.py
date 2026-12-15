import sys,json,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_bank_credit_descriptive import PINS,describe,review,summarize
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
    def test_recorded_summary(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        r=json.loads((p/'bank-credit-descriptive-20261215.json').read_text())
        old=json.loads((p/'private-credit-snapshot-reaudit-20261215.json').read_text())
        self.assertEqual(sum(x['rows'] for x in r['series']),old['totals']['creditRows'])
        self.assertEqual(len(r['series']),11);self.assertEqual(len(r['pairs']),6)
        self.assertTrue(all(x['changes']==x['n']-1 and x['last']=='2026-07-01' for x in r['pairs']))
        self.assertFalse(r['surveyReferenceWindowMatched']);self.assertFalse(r['modelEligible'])
