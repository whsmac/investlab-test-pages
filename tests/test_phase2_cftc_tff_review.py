import copy,json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_cftc_tff_review import review
def fixture():
    r={'marketCode':'209742','root':'NQ','scope':'futures-only','observationDate':'2024-01-02','scheduledReleaseDate':'2024-01-05','reviewedDate':'2024-01-06','sourceUrl':'https://www.cftc.gov/dea/futures/financial_lf.htm','openInterest':100,'positions':{'dealer':[10,30,5],'asset-manager':[30,10,5],'leveraged-funds':[20,30,0],'other-reportables':[10,0,0],'nonreportable':[20,20]}}
    return {'format':'INVESTLAB_TFF_SOURCE_SAMPLE_V1','records':[r],'firstAvailableVerified':False,'rightsVerified':False,'modelEligible':False,'historyComplete':False}
class CFTCTFFReviewTests(unittest.TestCase):
    def test_reconcile_and_conservative_date(self):
        p=fixture()
        self.assertEqual(review(p,'2024-01-05',local_review_confirmed=True)['candidateRows'],[])
        r=review(p,'2024-01-06',local_review_confirmed=True)
        self.assertEqual(r['candidateRows'][0]['netPositions']['leveraged-funds'],-10)
        self.assertEqual(r['candidateRows'][0]['leveragedNetPctOfOI'],'-10.0000')
        self.assertFalse(r['modelEligible']);self.assertFalse(r['directionInferred'])
    def test_fail_closed(self):
        p=fixture()
        with self.assertRaises(ValueError):review(p,'2024-01-06')
        for k,v in [('marketCode','20974+'),('openInterest',101),('scheduledReleaseDate','2024-01-01'),('sourceUrl','https://example.invalid/')]:
            q=copy.deepcopy(p);q['records'][0][k]=v
            with self.assertRaises(ValueError):review(q,'2024-01-06',local_review_confirmed=True)
        q=copy.deepcopy(p);q['records'].append(q['records'][0])
        with self.assertRaises(ValueError):review(q,'2024-01-06',local_review_confirmed=True)
    def test_actual_sample_catalog_reconciliation_only(self):
        p=json.loads((Path(__file__).resolve().parents[1]/'docs/phase2/cftc-tff-source-sample-20261215.json').read_text())
        r=review(p,'2026-12-15',local_review_confirmed=True)
        self.assertEqual(len(r['candidateRows']),3)
        self.assertTrue(all(x['openInterestReconciled'] for x in r['candidateRows']))
        self.assertFalse(r['firstAvailableVerified']);self.assertFalse(r['backtestEligible'])
