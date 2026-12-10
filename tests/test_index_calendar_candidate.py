import unittest
from scripts.generate_index_calendar_candidate import generate

class CalendarCandidate(unittest.TestCase):
    def test_scope_and_known_library_holidays(self):
        x=generate("1990-01-01","2026-12-10")
        dates=x["sessions"]
        self.assertGreater(len(dates),9000)
        self.assertLessEqual(len(dates),12000)
        self.assertEqual(dates,sorted(set(dates)))
        self.assertNotIn("1990-01-01",dates)
        self.assertNotIn("2001-09-11",dates)
        self.assertNotIn("2001-09-14",dates)
        self.assertNotIn("2012-10-29",dates)
        self.assertNotIn("2012-10-30",dates)
        self.assertIn("2012-10-31",dates)
        self.assertFalse(x["calendarVerified"])
    def test_invalid_dates(self):
        for a,b in [("1989-01-01","1990-01-01"),("2020-01-02","2020-01-01"),("20200101","2020-01-02")]:
            with self.assertRaises(ValueError):
                generate(a,b)
