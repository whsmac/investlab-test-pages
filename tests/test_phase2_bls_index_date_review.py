import json,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from phase2_bls_index_date_review import review
class BLSIndexReview(unittest.TestCase):
    def test_observed_direction_and_synthetic_dates(self):
        p=json.loads((ROOT/'docs/phase2/bls-archive-vintage-review-20261215.json').read_text())
        expected=json.loads((ROOT/'docs/phase2/bls-index-date-and-direction-review-20261215.json').read_text())
        dates=['2024-02-01','2024-02-02','2024-02-05','2024-02-06','2024-02-07','2024-02-08','2024-02-09']
        r=review(p,dates)
        self.assertEqual(r['direction'],expected['direction'])
        self.assertEqual(r['gates'],expected['gates'])
        self.assertEqual(r['coverage']['sameDate'],1)
        self.assertEqual(r['coverage']['followingFive'],1)
        self.assertEqual(r['coverage']['priorObservation'],34)
        self.assertEqual(len(r['coverage']['exceptions']),33)
        self.assertEqual(expected['coverage']['sameDate'],33)
        self.assertEqual(expected['coverage']['followingFive'],33)
        self.assertEqual(expected['indexArchive']['commonDates'],5032)
    def test_missing_month_not_bridged(self):
        p=json.loads((ROOT/'docs/phase2/bls-archive-vintage-review-20261215.json').read_text())
        r=review(p,['2024-02-02'])
        self.assertEqual(r['direction']['pairs'],32)
        self.assertNotIn('2025-11',[x['month'] for x in r['direction']['differences']])
if __name__=='__main__':unittest.main()
