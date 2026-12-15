import unittest
from scripts.audit_phase2_sec_accession_review import review_issuer,review,parse_snapshot,load_private_zip
class TestAccessions(unittest.TestCase):
    def test_reference_shape_and_cutoff(self):
        a='0000000001-24-000001';b='0000000001-24-000002'
        def fact(accn, end='2024-06-30', filed='2024-08-01',form='10-Q'):
            return dict(accn=accn,end=end,filed=filed,form=form,val=123456789)
        p={'cik':1652044,'facts':{'us-gaap':{
            'Revenues':{'units':{'USD':[fact(a),fact(b,end='2024-03-31')]}},
            'RevenueFromContractWithCustomerExcludingAssessedTax':{'units':{'USD':[fact(a,filed='2026-11-25')]}},
            'PaymentsToAcquirePropertyPlantAndEquipment':{'units':{'USD':[fact(a)]}},
        }}}
        ids=[a.replace('-',''),b.replace('-','')]
        group={'ids':ids,'rows':[('2024-06-30','AAM',[ids,[ids[0]],[]])]}
        out,gaps,missing=review_issuer('GOOGL',group,p)
        self.assertEqual((out['headerIds'],out['matchedIds'],out['metricRefs'],out['exactTagAllRefsMatched'],out['missingRefSlots']),(2,2,2,1,1))
        self.assertEqual(gaps,[{'ticker':'GOOGL','metric':'revenue','periodEnd':'2024-06-30','priorStatus':'A','alternativeTags':['Revenues'],'exactTagPartialRef':False}])
        self.assertEqual(missing[0]['metric'],'operatingIncome')
        self.assertNotIn('123456789',str((out,gaps,missing)))
        self.assertNotIn(ids[0],str((out,gaps,missing)))
    def test_pinned_public_snapshot_parses(self):
        from pathlib import Path
        raw=(Path(__file__).resolve().parents[1]/'data/sec-financial-review-20261124.txt').read_bytes()
        groups=parse_snapshot(raw)
        self.assertEqual(sum(len(x['rows']) for x in groups.values()),117)
        self.assertEqual(sum(len(x['ids']) for x in groups.values()),91)
        self.assertEqual(sum(bool(ref) for x in groups.values() for _,_,refs in x['rows'] for ref in refs),349)
        # No original filing body or private archive is accessed by this test.
    def test_fail_closed(self):
        with self.assertRaises(ValueError):review(b'fake',b'fake','0'*64)
        with self.assertRaises(ValueError):parse_snapshot(b'fake')
        with self.assertRaises(ValueError):load_private_zip(b'fake','0'*64)
        with self.assertRaises(ValueError):review_issuer('GOOGL',{'ids':[],'rows':[]},{'cik':1})
if __name__=='__main__':unittest.main()
