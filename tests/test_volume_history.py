import unittest,copy
from datetime import date,datetime,timedelta
from scripts.collect_pattern_history import NY
from scripts.review_volume_history import review_volume
class VolumeReview(unittest.TestCase):
    def test_missing_split_and_price_revision(self):
        days=[date(2025,1,1)+timedelta(days=i) for i in range(400)]
        days=[d for d in days if d.weekday()<5]
        ts=[int(datetime.combine(d,datetime.min.time(),NY).timestamp()) for d in days]
        fixed={"rows":[{"date":d.isoformat(),"close":100+i} for i,d in enumerate(days)]}
        r={"meta":{"symbol":"TSLA","currency":"USD","exchangeTimezoneName":"America/New_York"},"timestamp":ts,"indicators":{"quote":[{"close":[x["close"] for x in fixed["rows"]],"volume":[1000]*len(days)}]},"events":{"splits":{"one":{"date":ts[100],"numerator":2,"denominator":1}}}}
        payload={"chart":{"result":[r]}}
        a=review_volume(payload,"TSLA",fixed,days[0],days[-1])
        self.assertEqual(a["status"],"RESEARCH_INPUT_ONLY");self.assertEqual(a["excludedValidSessions"],41);self.assertFalse(a["modelAuthorized"])
        r["indicators"]["quote"][0]["volume"][50]=0
        b=review_volume(payload,"TSLA",fixed,days[0],days[-1]);self.assertEqual(b["missingOrZero"],1);self.assertLess(b["completePrior20Windows"],a["completePrior20Windows"])
        r["indicators"]["quote"][0]["close"][10]*=2
        c=review_volume(payload,"TSLA",fixed,days[0],days[-1]);self.assertEqual(c["closeMismatch"],1);self.assertEqual(c["status"],"BLOCKED")
        r["timestamp"][1]=r["timestamp"][0]
        with self.assertRaisesRegex(ValueError,"duplicate"):review_volume(payload,"TSLA",fixed,days[0],days[-1])
if __name__=="__main__":unittest.main()
