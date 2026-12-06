import unittest
from datetime import date,datetime,timedelta
from scripts.collect_pattern_history import validate_chart,calendar_sessions,NY
class CalendarValidation(unittest.TestCase):
    def test_weekend_and_holiday_bounds(self):
        self.assertEqual(calendar_sessions(date(2025,7,4),date(2025,7,6)),set())
        self.assertEqual(calendar_sessions(date(2025,7,3),date(2025,7,6)),{date(2025,7,3)})
    def test_missing_duplicate_and_basis(self):
        days=[date(2025,1,1)+timedelta(days=i) for i in range(150)]
        days=[d for d in days if d.weekday()<5]
        payload={"chart":{"result":[{"meta":{"symbol":"^NDX","currency":"USD","exchangeTimezoneName":"America/New_York","firstTradeDate":int(datetime(1985,1,1,tzinfo=NY).timestamp())},"timestamp":[int(datetime.combine(d,datetime.min.time(),NY).timestamp()) for d in days],"indicators":{"quote":[{"close":[100+i for i in range(len(days))]}]}}]}}
        r=validate_chart(payload,"NDX",days[0],days[-1],set(days))
        self.assertEqual(r["priceBasis"],"index_close")
        self.assertEqual(r["count"],len(days))
        payload["chart"]["result"][0]["indicators"]["quote"][0]["close"][5]=None
        with self.assertRaisesRegex(ValueError,"calendar mismatch"):validate_chart(payload,"NDX",days[0],days[-1],set(days))
if __name__=="__main__":unittest.main()
