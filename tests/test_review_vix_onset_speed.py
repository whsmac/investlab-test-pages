import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from scripts.review_vix_onset_speed import analyze, compare

class VixOnsetSpeedTest(unittest.TestCase):
    def setUp(self):
        self.days = [date(2024,1,1)+timedelta(days=i) for i in range(10)]
        self.rows = list(zip(self.days, [20,25,26,25,20,23,25,24,20,26]))

    def test_onsets_persistence_and_censoring(self):
        r = compare(self.rows)
        self.assertEqual(r["jump_ge_3"], {"onsets":2,"eligible":1,"persistent_3":1,"right_censored":1})
        self.assertEqual(r["jump_lt_3"], {"onsets":1,"eligible":1,"persistent_3":0,"right_censored":0})

    def test_alignment_and_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/"fixture.csv"
            p.write_text("DATE,OPEN,HIGH,LOW,CLOSE\n"+"\n".join(f"{d:%m/%d/%Y},{c},{c},{c},{c}" for d,c in self.rows)+"\n")
            r = analyze(p,self.days[0],self.days[-1],self.days[1:])
            self.assertEqual((r["raw_count"],r["aligned_count"],r["extra_count"],r["missing_count"]),(10,9,1,0))
            self.assertEqual(r["aligned"]["jump_ge_3"]["onsets"],1)
            self.assertFalse(r["model_eligible"])
            r = analyze(p,self.days[0],self.days[-1]+timedelta(days=1),self.days+[self.days[-1]+timedelta(days=1)])
            self.assertEqual(r["missing_count"],1)
            self.assertIsNone(r["aligned"])
