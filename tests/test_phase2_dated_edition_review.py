import sys,unittest,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_dated_edition_review import compare_editions,review_visible_editions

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
