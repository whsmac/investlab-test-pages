import tempfile
import unittest
from datetime import date
from pathlib import Path
from scripts.review_vix_intraday_persistence import review

class VixIntradayTest(unittest.TestCase):
    def run_rows(self, rows, start=date(2024, 1, 1), end=date(2024, 1, 9)):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "synthetic.csv"
            p.write_text("DATE,OPEN,HIGH,LOW,CLOSE\n" + "\n".join(rows) + "\n")
            return review(p, start, end)

    def test_threshold_and_censoring(self):
        rows = [f"01/{i:02}/2024,{c},{h},{c},{c}" for i,(c,h) in enumerate(
            [(25,25),(19,26),(25,26),(25,25),(25,26),(19,25),(25,25),(25,25),(25,25)],1)]
        result = self.run_rows(rows)
        t = result["thresholds"][1]
        self.assertEqual((t["high_days"],t["close_days"],t["high_only_days"]),(9,7,2))
        self.assertEqual(t["complete_close_episodes"],1)
        self.assertEqual(t["complete_episodes_at_least_3_observations"],1)
        self.assertEqual(t["complete_episodes_at_least_5_observations"],0)
        self.assertEqual(t["max_complete_observations"],3)
        self.assertTrue(t["left_censored"])
        self.assertEqual(t["right_censored_observations"],3)
        self.assertFalse(result["calendar_verified"])
        self.assertFalse(result["model_eligible"])

    def test_invalid_scope_withheld(self):
        result = self.run_rows(["01/01/2024,20,19,18,20"])
        self.assertEqual(result["invalid_dates"],["2024-01-01"])
        self.assertEqual(result["thresholds"],[])
        self.assertEqual(result["status"],"withheld-invalid-or-empty-scope")

    def test_duplicate_and_scope_floor(self):
        with self.assertRaises(ValueError):
            self.run_rows(["01/01/2024,20,21,19,20"] * 2)
        with self.assertRaises(ValueError):
            self.run_rows([],start=date(1999,1,1))

    def test_outside_scope_not_counted(self):
        result = self.run_rows(["12/31/1999,100,100,100,100","01/01/2024,20,21,19,20"])
        self.assertEqual(result["valid_rows"],1)
        self.assertTrue(result["thresholds"][0]["left_censored"])
        self.assertEqual(result["thresholds"][0]["right_censored_observations"],1)
        self.assertIsNone(result["thresholds"][0]["max_complete_observations"])
