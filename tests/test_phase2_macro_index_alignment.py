import sys,unittest,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from phase2_macro_index_alignment import align,index_dates,review
class TestAlignment(unittest.TestCase):
    def test_exact_date_not_forward_fill(self):
        a={'2026-01-02','2026-01-05','2026-02-02','2026-02-03'}
        b={'2026-01-02','2026-01-06','2026-02-02'}
        x=align(a,a,{'2026-01':None,'2026-02':4},{'NDX':b,'SPX':b})
        self.assertEqual(x['commonDates'],2)
        self.assertEqual(x['yieldOnlyWithinIndexRange'],['2026-01-05'])
        self.assertEqual(x['yieldAfterIndexCutoff'],['2026-02-03'])
        self.assertEqual(x['indexOnlyWithinYieldRange'],['2026-01-06'])
        self.assertEqual(x['numericUnemploymentCommonMonths'],1)
        self.assertTrue(all(not r['lastYieldDateMatched'] for r in x['months']))
        self.assertIsNone(x['actualMarketReturns']);self.assertFalse(x['modelEligible'])
    def test_archive_and_consent(self):
        with self.assertRaises(ValueError):index_dates(b'fake',consent=True)
        with self.assertRaises(ValueError):review(b'',b'',b'',b'')
    def test_recorded_observation_counts(self):
        p=Path(__file__).resolve().parents[1]/'docs/phase2'
        r=json.loads((p/'macro-index-date-alignment-20261215.json').read_text())
        i=json.loads((p/'recovered-index-scope-20261215.json').read_text())
        m=json.loads((p/'macro-upload-review-20261215.json').read_text())
        self.assertEqual(r['indexCommonDates'],i['commonDates']);self.assertEqual(r['yieldCommonDates'],m['pairedYieldDates'])
        self.assertEqual(sum(x['commonDays'] for x in r['months']),231)
        self.assertEqual(r['commonDates']+len(r['yieldOnlyWithinIndexRange'])+len(r['yieldAfterIndexCutoff']),r['yieldCommonDates'])
        self.assertEqual(r['commonDates']+len(r['indexOnlyWithinYieldRange']),r['indexDatesInYieldRange'])
        self.assertEqual(r['numericUnemploymentCommonMonths'],11);self.assertIsNone(r['actualMarketReturns'])
        self.assertFalse(r['firstAvailableVerified']);self.assertFalse(r['modelEligible'])
