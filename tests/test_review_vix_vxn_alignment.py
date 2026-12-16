import unittest
import tempfile
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path
from scripts.review_vix_vxn_alignment import analyze, compare, fred_closes, ohlc_closes

class VolatilityAlignmentTests(unittest.TestCase):
    def setUp(self):
        self.d=[date(2024,1,2)+timedelta(days=i) for i in (0,1,2,3,6,13)]
        self.vix=dict(zip(self.d,map(Decimal,["19","25","26","23","20","30"])))
        self.vxn={d:Decimal(v) for d,v in zip([self.d[i] for i in (0,1,3,4,5)],["21","26","22","22","29"])}

    def test_common_pairs_cutoffs_secondary_and_skipped_gap(self):
        r=compare(self.vix,self.vxn,{self.d[0]:Decimal("19"),self.d[2]:Decimal("26.01"),self.d[3]:None})
        self.assertEqual((r["common_rows"],r["vix_only_rows"],r["vxn_only_rows"]),(5,1,0))
        self.assertEqual((r["vix_secondary_same_close"],r["vix_secondary_close_mismatches"],r["vix_only_with_secondary_numeric"]),(1,1,1))
        self.assertEqual(r["vix_secondary_max_abs_mismatch_points"],"0.01")
        self.assertEqual((r["eligible_adjacent_common_pairs"],r["skipped_missing_in_one_source"],r["skipped_gap_over_four_days"]),(2,2,1))
        self.assertEqual(r["direction_counts_vix_then_vxn"]["up_up"],1)
        self.assertEqual(r["direction_counts_vix_then_vxn"]["down_flat"],1)
        self.assertEqual(r["descriptive_cutoffs"][0],{"cutoff_points":20,"both_ge":4,"vix_only_ge":0,"vxn_only_ge":1,"neither_ge":0})
        self.assertEqual(r["spread_vxn_minus_vix_points"]["positive"],3)
        self.assertFalse(r["calendar_verified"]); self.assertFalse(r["model_eligible"])

    def test_missing_secondary_and_no_common(self):
        r=compare(self.vix,self.vxn,{})
        self.assertEqual(r["vix_secondary_same_close"],0)
        self.assertIsNone(r["vix_secondary_max_abs_mismatch_points"])
        with self.assertRaises(ValueError):
            compare(self.vix,{date(2024,2,1):Decimal("21")},{})
    
    def test_file_scope_validation_and_decimal_values(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)/"oh.csv"; f=Path(tmp)/"fred.csv"
            p.write_text("DATE,OPEN,HIGH,LOW,CLOSE\n01/02/2024,20,21,19,20.10\n01/03/2024,21,22,20,21.00\n")
            f.write_text("observation_date,VIXCLS\n2024-01-02,20.1\n2024-01-03,\n2024-01-04,.\n")
            with self.assertRaisesRegex(ValueError,"synthetic fixtures only"): analyze(p,p,f,date(2024,1,2),date(2024,1,4))
            r=analyze(p,p,f,date(2024,1,2),date(2024,1,4),synthetic_fixture=True)
            self.assertTrue(r["synthetic"])
            self.assertEqual((r["vix_secondary_same_close"],r["secondary_missing_rows"]),(1,2))
            with self.assertRaises(ValueError): analyze(p,p,f,date(1999,1,1),date(2024,1,4),synthetic_fixture=True)
            p.write_text("DATE,OPEN,HIGH,LOW,CLOSE\n01/06/2024,20,21,19,20.10\n")
            with self.assertRaises(ValueError): ohlc_closes(p,date(2024,1,1),date(2024,1,7))
            for line in ["2024-01-02,NaN","2024-01-02,-3","2024-01-02,20\n2024-01-02,20","2024-01-02,20,unexpected"]:
                f.write_text("observation_date,VIXCLS\n"+line+"\n")
                with self.assertRaises(ValueError): fred_closes(f,date(2024,1,1),date(2024,1,7))

if __name__=="__main__": unittest.main()
