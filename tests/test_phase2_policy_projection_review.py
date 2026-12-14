import copy,json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_policy_projection_review import review_policy_projections

def fixture():
    def p(d,med,bands):
        return {'releaseDate':d,'targetYear':2024,'medianTenths':med,'participantCount':3,'bands':bands,'sourceUrl':'https://www.federalreserve.gov/monetarypolicy/fomcprojtabltest.htm'}
    return {'format':'INVESTLAB_SEP_POLICY_SAMPLES_V1','historyComplete':False,'firstAvailableVerified':False,'modelEligible':False,
            'projections':[p('2023-12-01',50,[[438,462,1],[488,512,1],[538,562,1]]),p('2024-06-01',45,[[438,462,2],[488,512,1]])],
            'outcomes':[{'targetYear':2024,'effectiveDate':'2024-12-19','reviewedOn':'2025-01-01','lowerHundredths':425,'upperHundredths':450,'statementUrl':'https://www.federalreserve.gov/newsevents/pressreleases/monetarytest.htm','historyUrl':'https://www.federalreserve.gov/monetarypolicy/openmarket.htm'}]}
class PolicyProjectionReviewTests(unittest.TestCase):
    def test_visibility_revision_outcome_and_band_ambiguity(self):
        p=fixture()
        r=review_policy_projections(p,'2024-06-01',local_review_confirmed=True)
        self.assertEqual(len(r['rows']),1);self.assertIsNone(r['rows'][0]['outcome'])
        self.assertEqual(r['rows'][0]['straddlingThresholdBands'],1)
        r=review_policy_projections(p,'2025-01-02',local_review_confirmed=True)
        self.assertEqual(r['rows'][1]['changeFromPriorSuppliedMedianPp'],-0.5)
        self.assertEqual(r['rows'][0]['outcome']['midpointPct'],4.375);self.assertEqual(r['rows'][0]['outcome']['displayComparablePct'],4.4)
        self.assertEqual(r['rows'][0]['medianMinusRoundedActualPp'],0.6);self.assertIsNone(r['meetingProbability']);self.assertFalse(r['modelEligible'])
    def test_reject_bad_counts_scope_and_permission(self):
        p=fixture()
        for change in [lambda x:x['projections'][0].update(participantCount=2),lambda x:x['projections'][0].update(bands=[[438,500,1],[499,512,2]]),lambda x:x['projections'].append(x['projections'][0]),lambda x:x['outcomes'][0].update(reviewedOn='2024-12-30'),lambda x:x.update(modelEligible=True)]:
            q=copy.deepcopy(p);change(q)
            with self.assertRaises(ValueError):review_policy_projections(q,'2025-01-02',local_review_confirmed=True)
        with self.assertRaises(ValueError):review_policy_projections(p,'2025-01-02')
    def test_public_factual_catalog_arithmetic_not_empirical_acceptance(self):
        p=json.loads((Path(__file__).resolve().parents[1]/'docs/phase2/sep-policy-samples-20261215.json').read_text())
        r=review_policy_projections(p,'2026-12-16',local_review_confirmed=True)
        self.assertEqual([x['publishedMedianPct'] for x in r['rows']],[5.1,4.6,5.1])
        self.assertEqual([x['participantCount'] for x in r['rows']],[19,19,19])
        self.assertEqual([x['medianMinusRoundedActualPp'] for x in r['rows']],[0.7,0.2,0.7])
        self.assertFalse(r['firstAvailableVerified']);self.assertIsNone(r['independentSampleCount'])
