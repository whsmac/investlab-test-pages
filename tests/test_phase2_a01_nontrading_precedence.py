import datetime as dt
import io
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_a01_nontrading_precedence import audit, day, read_ndx, read_checkpoints, read_event_dates

class PrecedenceTests(unittest.TestCase):
    def test_distinguish_weekend_closure_unknown_and_boundaries(self):
        a,b=day("2024-07-01"),day("2024-07-10")
        states={day(d):v for d,v in [("2024-07-01",True),("2024-07-02",True),("2024-07-03",True),("2024-07-04",False),("2024-07-05",True),("2024-07-08",True),("2024-07-09",False)]}
        events=[day(d) for d in ["2024-07-02","2024-07-04","2024-07-07","2024-07-09","2024-07-10","2024-07-11"]]
        out=audit(states,{day("2024-07-04"):"closed"},events,a,b)
        self.assertEqual(out["dateClasses"],{"absent-weekday":1,"declared-closure":1,"explicit-missing":1,"observed":5,"weekend":2})
        self.assertEqual(out["nonobservationBrackets"],{"absent-weekday:boundary":1,"declared-closure:bounded":1,"explicit-missing:boundary":1,"weekend:bounded":2})
        self.assertEqual(out["eventDateClasses"],{k:1 for k in ["absent-weekday","declared-closure","explicit-missing","observed","outside-study","weekend"]})
        self.assertEqual(out["strictDateReconciliations"],10)
        self.assertFalse(out["calendarVerified"]);self.assertFalse(out["modelEligible"])
        self.assertNotIn("2024-07",str(out))

    def test_missing_between_prices_is_not_a_verified_closure(self):
        a,b=day("2025-01-03"),day("2025-01-07")
        out=audit({a:True,b:True,day("2025-01-06"):False},{},[],a,b)
        self.assertEqual(out["nonobservationBrackets"],{"explicit-missing:unresolved-gap":1,"weekend:unresolved-gap":2})
        conflict=audit({a:True,b:True},{a:"closed"},[],a,b)
        self.assertEqual(conflict["dateClasses"]["checkpoint-conflict"],1)

    def test_wide_gap_and_floor(self):
        a,b=day("2024-01-02"),day("2024-01-15")
        out=audit({a:True,b:True},{},[],a,b)
        self.assertTrue(all(x.endswith(":wide-gap") for x in out["nonobservationBrackets"]))
        with self.assertRaises(ValueError):
            audit({a:True},{},[],day("1999-01-01"),a)

    def test_input_parser_rejects_duplicate_weekend_and_bad_value(self):
        a,b=day("2024-07-01"),day("2024-07-10")
        head="observation_date,NASDAQ100\n"
        for rows in ["2024-07-01,100\n2024-07-01,101\n","2024-07-06,100\n","2024-07-01,NaN\n","2024-07-02,-1\n","2024-07-01,100\n2024-07-02,abc\n"]:
            with self.subTest(rows=rows),self.assertRaises(ValueError):
                read_ndx(io.StringIO(head+rows),a,b)
        actual=read_ndx(io.StringIO(head+"1990-01-01,50\n2024-07-01,100\n2024-07-02,.\n2024-07-03,\n2024-07-11,105\n"),a,b)
        self.assertEqual(actual,{day("2024-07-01"):True,day("2024-07-02"):False,day("2024-07-03"):False})

    def test_exchange_and_ny_date_are_not_conflated(self):
        p={"format":"INVESTLAB_INDEX_SOURCE_CALENDAR_EVIDENCE_V1","calendarVerified":False,"checkpoints":[{"exchange":"NYSE","date":"2024-07-04","expected":"closed"},{"exchange":"NASDAQ","date":"2024-07-05","expected":"closed"}]}
        self.assertEqual(read_checkpoints(p),{day("2024-07-05"):"closed"})
        policy={"format":"INVESTLAB_FOMC_SOURCE_SAMPLES_V1","historyComplete":False,"firstAvailableIndependentlyVerified":False,"modelEligible":False,"records":[{"publishedAt":"2024-07-06T01:00:00+00:00"}]}
        macro={"format":"INVESTLAB_MACRO_RELEASE_SAMPLES_V1","historyComplete":False,"firstAvailableVerified":False,"modelEligible":False,"records":[]}
        self.assertEqual(read_event_dates(policy,macro),[day("2024-07-05")])
        with self.assertRaises(ValueError):
            read_event_dates(dict(policy,modelEligible=True),macro)

if __name__=="__main__":
    unittest.main()
