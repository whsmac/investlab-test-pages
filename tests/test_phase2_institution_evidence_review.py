import copy,json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_institution_evidence_review import review
def fixture():
    a={'id':'f1','providerId':'goldman-sachs','department':'Goldman Sachs Research','ticker':'SPX','targetYear':2024,'targetPrecision':'year-end','unit':'index_points','scenario':'central','value':100,'publicArticleDate':'2024-04-29','quotedReferenceDate':'2024-04-24','sourceUrl':'https://www.goldmansachs.com/insights/articles/fixture','documentKind':'publisher-public-summary'}
    b=dict(a,id='f2',value=110,publicArticleDate='2024-05-28',quotedReferenceDate='2024-05-26')
    c={'id':'q1','filer':'Synthetic manager','cik':'0000000001','accession':'0000000001-24-000001','form':'13F-HR','periodEnd':'2024-03-31','filingDate':'2024-05-15','acceptedTimeDisplayed':'2024-05-15 16:00:00','sourceIndexUrl':'https://www.sec.gov/Archives/edgar/data/1/000000000124000001/0000000001-24-000001-index.html','valueUnitRule':'USD','holdingsRead':False}
    return {'format':'INVESTLAB_INSTITUTION_EVIDENCE_SAMPLES_V1','forecasts':[a,b],'filings':[c],'historyComplete':False,'firstAvailableVerified':False,'rightsVerified':False,'modelEligible':False}
class InstitutionEvidenceReviewTests(unittest.TestCase):
    def test_date_only_visibility_and_revision(self):
        p=fixture()
        a=review(p,'2024-05-28',local_review_confirmed=True)
        self.assertEqual(a['visibleForecastIds'],['f1']);self.assertEqual(a['observedRevisions'],[])
        b=review(p,'2024-05-29',local_review_confirmed=True)
        self.assertEqual(b['observedRevisions'][0]['pointsChange'],'10')
        self.assertEqual(b['observedRevisions'][0]['targetChangePct'],'10.0000')
        self.assertEqual(b['visibleFilingMetadata'][0]['reportLagCalendarDays'],45)
        self.assertEqual(b['forecastActionPairs'],[]);self.assertFalse(b['tradeInference'])
    def test_scope_unit_and_identity_fail_closed(self):
        p=fixture()
        with self.assertRaises(ValueError):review(p,'2024-06-01')
        for key,val in [('valueUnitRule','USD_THOUSANDS'),('sourceIndexUrl','https://example.invalid/'),('holdingsRead',True)]:
            q=copy.deepcopy(p);q['filings'][0][key]=val
            with self.assertRaises(ValueError):review(q,'2024-06-01',local_review_confirmed=True)
        q=copy.deepcopy(p);q['forecasts'][1]['scenario']='alternative'
        self.assertEqual(review(q,'2024-06-01',local_review_confirmed=True)['observedRevisions'],[])
    def test_ambiguous_same_day_and_catalog_metadata(self):
        p=fixture();p['forecasts'].append(dict(p['forecasts'][1],id='f3'))
        self.assertEqual(review(p,'2024-06-01',local_review_confirmed=True)['observedRevisions'],[])
        c=json.loads((Path(__file__).resolve().parents[1]/'docs/phase2/institution-evidence-samples-20261215.json').read_text())
        self.assertEqual(len(c['forecasts']),2);self.assertEqual(len(c['filings']),2)
        self.assertFalse(c['modelEligible']);self.assertTrue(all(not f['holdingsRead'] for f in c['filings']))
