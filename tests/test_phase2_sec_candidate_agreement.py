import sys,json,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_sec_candidate_agreement import paths_for_slot,describe,review,CIKS
TAG='RevenueFromContractWithCustomerExcludingAssessedTax'
def row(start,end,filed,val,num=1,form='10-Q'):
    return dict(start=start,end=end,filed=filed,val=val,accn=f'0000789019-26-{num:06d}',form=form)
def gaap(rows):return {TAG:{'units':{'USD':rows}}}
class TestAgreement(unittest.TestCase):
    def test_direct_ytd_duplicate_and_conflict(self):
        a=row('2026-04-01','2026-06-30','2026-08-01',30)
        b=row('2026-01-01','2026-06-30','2026-08-01',50)
        c=row('2026-01-01','2026-03-31','2026-05-01',20,2)
        p=paths_for_slot(gaap([a,a,b,c]),[TAG],'2026-06-30',1)
        self.assertEqual(len(p),2);self.assertEqual({x['amount'] for x in p},{30})
        d=row('2026-04-01','2026-06-30','2026-09-01',31,3,'10-Q/A')
        p=paths_for_slot(gaap([a,b,c,d]),[TAG],'2026-06-30',1)
        self.assertEqual({x['amount'] for x in p},{30,31});self.assertTrue(any(x['amendment'] for x in p))
        self.assertEqual(len(paths_for_slot(gaap([b,{**c,'filed':'2026-08-02'}]),[TAG],'2026-06-30',1)),0)
    def test_output_has_counts_not_amounts(self):
        a=row('2026-04-01','2026-06-30','2026-08-01',987654321)
        b=row('2026-04-01','2026-06-30','2026-08-02',987654322,2)
        p={t:{'cik':v,'facts':{'us-gaap':gaap([a,b]) if t=='META' else {}}} for t,v in CIKS.items()}
        x=describe(p,consent=True)
        self.assertEqual(x['totals']['conflictingValues'],1);self.assertEqual(x['totals']['available'],1)
        self.assertEqual(x['conflicts'],[dict(ticker='META',metric='revenue',periodEnd='2026-06-30',distinctValues=2,paths=2)])
        self.assertNotIn('987654321',json.dumps(x));self.assertNotIn(a['accn'],json.dumps(x))
        self.assertFalse(x['valuesSelected']);self.assertFalse(x['modelEligible'])
        with self.assertRaises(ValueError):review(b'bad','0'*64,consent=True)
    def test_actual_record_matches_prior_coverage(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        x=json.loads((p/'sec-candidate-agreement-20261215.json').read_text())
        prior=json.loads((p/'sec-ttm-candidate-continuity-20261215.json').read_text())
        self.assertEqual(x['totals']['available'],prior['captureQuarterCandidates'])
        self.assertEqual(x['totals']['slots'],prior['quarterMetricSlots'])
        self.assertEqual(x['totals']['uniqueValue']+x['totals']['conflictingValues'],78)
        self.assertEqual(x['totals']['multiplePaths'],26);self.assertEqual(x['totals']['distinctAccessions'],27)
        self.assertEqual(x['conflicts'],[dict(ticker='META',metric='revenue',periodEnd='2026-06-30',distinctValues=2,paths=2)])
        self.assertFalse(x['originalFilingsReconciled']);self.assertFalse(x['modelEligible'])
