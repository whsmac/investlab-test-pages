import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_a01_dual_date_precedence import compare,day,read_spx_dates

class DualDateTests(unittest.TestCase):
    def test_rtf_first_and_last_data_and_weekend_quarantine(self):
        source="{\\rtf1\n{\\fonttbl;}\nATE,SPX\\\n07/05/2024,10.00\\\n07/07/2024,11.0\\\n07/08/2024,12.00}"
        states,q=read_spx_dates(source,day("2024-07-05"),day("2024-07-08"))
        self.assertEqual(states,{day("2024-07-05"):True,day("2024-07-08"):True})
        self.assertEqual(q,1)
        for bad in [source.replace("07/07/2024,11.0","07/05/2024,11.0"),source.replace("11.0","bad"),source.replace("12.00","0")]:
            with self.assertRaises(ValueError):
                read_spx_dates(bad,day("2024-07-05"),day("2024-07-08"))

    def test_distinct_checkpoints_and_missing_are_not_same_session(self):
        a,b=day("2024-07-01"),day("2024-07-05")
        n={a:True,day("2024-07-02"):True,day("2024-07-03"):False,b:True}
        s={a:True,day("2024-07-03"):True,b:True}
        cp={"format":"INVESTLAB_INDEX_SOURCE_CALENDAR_EVIDENCE_V1","calendarVerified":False,"checkpoints":[{"exchange":"NASDAQ","date":"2024-07-03","expected":"closed"},{"exchange":"NYSE","date":"2024-07-02","expected":"closed"}]}
        result=compare(n,s,[day("2024-07-04")],cp,a,b)
        self.assertEqual(result["crossIndexObservationPresence"],{"NDX-only":1,"SPX-only":1,"both":2,"neither":1})
        self.assertEqual(result["NDX"]["dateClasses"]["declared-closure"],1)
        self.assertEqual(result["SPX"]["dateClasses"]["declared-closure"],1)
        self.assertEqual(result["NDX"]["eventDateClasses"],{"absent-weekday":1})
        self.assertFalse(result["modelEligible"])

if __name__=="__main__":
    unittest.main()
