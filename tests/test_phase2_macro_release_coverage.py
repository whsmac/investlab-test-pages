import sys,json,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_macro_release_coverage import review_dates
ROOT=Path(__file__).resolve().parents[1]/'docs/phase2'
def load(n):return json.loads((ROOT/(n+'-20261215.json')).read_text())
class TestReleaseCoverage(unittest.TestCase):
    def test_release_date_not_reference_month_or_current_vintage(self):
        c=load('macro-release-samples')
        dates=['2024-08-30','2024-09-05','2024-09-06','2024-09-09','2024-09-10','2024-09-11','2024-09-12','2024-09-13']
        u={'2024-08':4.2,'2025-10':None,'2026-01':4.3}
        r=review_dates(u,{'2025-10':['9'],'2026-01':['12']},{'2026-01-02'},dict(NDX=dates,SPX=dates),c,consent=True)
        self.assertEqual(r['counts']['releaseMetadataMatched'],1)
        x=r['rows'][0]['reviewedReleaseMetadata']
        self.assertEqual(x['priorIndexDate'],'2024-09-05')
        self.assertEqual(x['nextIndexDateAfterReleaseDate'],'2024-09-09')
        self.assertEqual(len(x['indexDateCandidatesThroughNextFive']),6)
        self.assertFalse(x['yieldObservationOnReleaseDate'])
        self.assertEqual(r['rows'][1]['status'],'missing-current-observation')
        self.assertEqual(r['rows'][2]['status'],'release-metadata-not-available')
        self.assertTrue(all(not x['historicalValueEligible'] and x['firstAvailableAt'] is None for x in r['rows']))
        self.assertIsNone(r['actualMarketReturns']);self.assertFalse(r['modelEligible'])
        early=review_dates(u,{},set(),dict(NDX=dates,SPX=dates),c,consent=True,as_of='2024-09-06T08:29:59-04:00')
        self.assertEqual(early['counts']['releaseMetadataMatched'],0)
        with self.assertRaises(ValueError):review_dates(u,{},set(),dict(NDX=dates,SPX=dates),c)
    def test_recorded_coverage(self):
        r=load('macro-release-coverage');a=load('macro-index-date-alignment');m=load('macro-upload-review')
        self.assertEqual(r['counts'],dict(months=35,numeric=34,missing=1,releaseMetadataMatched=1,verifiedFirstReleaseValues=0,eligibleHistoricalValues=0,dailyYieldDatesWithoutVerifiedFirstAvailability=a['yieldCommonDates']))
        self.assertEqual(r['missingMonths'],m['unemploymentMissingMonths'])
        self.assertEqual(r['revisionFootnoteMonths'],['2026-01'])
        self.assertEqual(r['matchedRelease']['referenceMonth'],'2024-08')
        self.assertEqual(r['matchedRelease']['priorIndexDate'],'2024-09-05')
        self.assertIsNone(r['actualMarketReturns']);self.assertFalse(r['firstAvailableVerified'])
