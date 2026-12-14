import sys,unittest,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_dated_edition_review import compare_editions,review_visible_editions,review_edition_study_readiness

def edition(date,rows,**kwargs):
    return {'seriesId':'SYNTHETIC','definitionId':'same-definition','unit':'USD billions','cadence':'month','releaseDate':date,'rows':rows,**kwargs}
class DatedEditionReviewTests(unittest.TestCase):
    def test_revision_rolling_window_and_missing_are_distinct(self):
        a=edition('2024-05-01',[['2024-01','1'],['2024-02','2.00'],['2024-03','3'],['2024-04',None]])
        b=edition('2024-06-01',[['2024-02','2'],['2024-03','3.25'],['2024-04','4'],['2024-05','5']])
        r=compare_editions(a,b,local_review_confirmed=True)
        self.assertEqual((r['overlap'],r['numericChanged'],r['numericUnchanged'],r['missingStatusChanged'],r['notRepeated'],r['newlyListed']),(3,1,1,1,1,1))
        self.assertFalse(r['modelEligible']);self.assertNotIn('3.25',json.dumps(r))
    def test_quarter_same_day_not_visible_and_no_promotion(self):
        a=edition('2024-11-27',[['2024Q3','100']],cadence='quarter')
        b=edition('2024-12-19',[['2024Q3','101']],cadence='quarter')
        r=review_visible_editions([b,a],'2024-12-19',local_review_confirmed=True)
        self.assertEqual(r['earlierDatedCandidates'],[{'releaseDate':'2024-11-27','rowCount':1}])
        self.assertEqual(r['excludedSameOrLaterDate'],1);self.assertFalse(r['firstAvailableVerified']);self.assertFalse(r['backtestEligible'])
    def test_reject_changed_units_future_period_duplicates_and_no_permission(self):
        a=edition('2024-05-01',[['2024-03','3']]);b=edition('2024-06-01',[['2024-03','4']])
        with self.assertRaises(ValueError):compare_editions(a,b)
        for bad in [dict(b,unit='millions'),dict(b,rows=[['2024-07','1']]),dict(b,rows=[['2024-03','1'],['2024-03','2']]),dict(b,rows=[['2024-03','NaN']]),dict(b,releaseDate=a['releaseDate'])]:
            with self.assertRaises(ValueError):compare_editions(a,bad,local_review_confirmed=True)
        with self.assertRaises(ValueError):review_visible_editions([a,a],'2024-06-01',local_review_confirmed=True)

    def test_study_readiness_excludes_same_day_and_distinguishes_rolling_omission(self):
        a=edition('2024-04-01',[['2024-01','123.456'],['2024-02','2']])
        b=edition('2024-05-01',[['2024-02',None],['2024-03','3']])
        c=edition('2024-06-01',[['2024-04','4']])
        scope={'id':'past','cutoffDate':'2024-06-01','expectedPeriods':['2024-01','2024-02','2024-03','2024-04','2024-05']}
        r=review_edition_study_readiness([c,b,a],[scope],local_review_confirmed=True)
        v=r['studies'][0];self.assertEqual(v['counts'],{'numeric-candidate':2,'explicit-missing':1,'later-edition-only':1,'not-listed':1})
        self.assertEqual(v['olderEditionCandidateCount'],1);self.assertEqual(v['periods'][0]['editionDate'],'2024-04-01')
        self.assertEqual(v['periods'][1]['editionDate'],'2024-05-01');self.assertEqual(v['excludedSameOrLaterDate'],1)
        self.assertFalse(v['allPeriodsNumericCandidates']);self.assertFalse(r['backtestEligible']);self.assertFalse(r['firstAvailableVerified'])
        self.assertNotIn('123.456',json.dumps(r))
    def test_study_readiness_scope_and_identity_guards(self):
        a=edition('2024-04-01',[['2024Q1','100']],cadence='quarter')
        b=edition('2024-07-01',[['2024Q2','200']],cadence='quarter')
        s={'id':'q','cutoffDate':'2024-07-02','expectedPeriods':['2024Q1','2024Q2']}
        r=review_edition_study_readiness([b,a],[s],local_review_confirmed=True)
        self.assertTrue(r['studies'][0]['allPeriodsNumericCandidates']);self.assertFalse(r['modelEligible'])
        for bad in [dict(s,expectedPeriods=['2024Q2','2024Q1']),dict(s,expectedPeriods=['2024Q3']),dict(s,expectedPeriods=['2024Q1','2024Q1'])]:
            with self.assertRaises(ValueError):review_edition_study_readiness([a,b],[bad],local_review_confirmed=True)
        with self.assertRaises(ValueError):review_edition_study_readiness([a,b],[s,s],local_review_confirmed=True)
        with self.assertRaises(ValueError):review_edition_study_readiness([a,dict(b,unit='other')],[s],local_review_confirmed=True)
        with self.assertRaises(ValueError):review_edition_study_readiness([a,b],[s])
