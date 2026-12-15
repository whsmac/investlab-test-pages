import datetime as dt,json,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
from phase2_bls_calendar_review import review
class CalendarReview(unittest.TestCase):
    def test_schedule_and_synthetic_mismatch(self):
        p=json.loads((ROOT/'docs/phase2/bls-bounded-calendar-rights-review-20261215.json').read_text());c=p['calendar']
        a=dt.date(2024,2,1);b=dt.date(2026,12,4)
        dates={(a+dt.timedelta(days=i)).isoformat() for i in range((b-a).days+1) if (a+dt.timedelta(days=i)).weekday()<5}-set(c['closures'])
        r=review(p,{'NDX':dates,'SPX':dates})
        for k in ('days','weekdays','weekends','expected','years','series'):self.assertEqual(r[k],c[k])
        r=review(p,{'NDX':dates-{'2024-02-01'}|{'2025-01-09'},'SPX':dates})
        self.assertEqual(r['series']['NDX']['missing'],['2024-02-01'])
        self.assertEqual(r['series']['NDX']['extra'],['2025-01-09'])
        self.assertEqual(r['series']['SPX']['missing'],[])
        self.assertIn('2026-04-03',c['closures'])
        self.assertEqual(len(c['earlyCloses']),7)
        self.assertFalse(p['rights']['exactArchiveLicenseVerified'])
        self.assertFalse(p['gates']['modelEligible'])
        self.assertIsNone(p['gates']['actualMarketReturns'])
        self.assertEqual(p['scope']['newPriceRequests'],0)
if __name__=='__main__':unittest.main()
