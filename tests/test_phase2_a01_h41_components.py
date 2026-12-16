import csv
import tempfile
import unittest
from pathlib import Path
from datetime import date,timedelta
from scripts.phase2_a01_h41_components import SERIES,HEADER,analyze,read_h41

class H41ComponentTest(unittest.TestCase):
    start=date(2024,1,3)
    end=date(2024,2,7)
    def write(self,p,skip=None,missing=None,wrong=None,dup=False):
        keys=list(SERIES)
        cols=[SERIES[k] for k in keys]
        header=[
          [HEADER[0],*[v[1] for v in cols]],[HEADER[1],*["Currency"]*4],
          [HEADER[2],*["1000000"]*4],[HEADER[3],*["USD"]*4],
          [HEADER[4],*["H41/H41/"+v[0] for v in cols]],[HEADER[5],*[v[0] for v in cols]]
        ]
        if wrong: header[wrong[0]][wrong[1]]=wrong[2]
        with p.open("w",newline="") as f:
            w=csv.writer(f);w.writerows(header)
            for i in range(6):
                if i==skip: continue
                row=[(self.start+timedelta(weeks=i)).isoformat(),100+i,80+i,20+i,40-i]
                if i==missing: row[3]="ND"
                w.writerow(row)
                if dup and i==2: w.writerow(row)
    def test_complete_and_exact_horizons(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"fixture.csv";self.write(p)
            r=analyze(p,self.start,self.end)
            self.assertEqual((r["planned_wednesdays"],r["complete_weeks"]),(6,6))
            self.assertEqual(r["whole_period_delta_usd_millions"],{"assets":"5","securities":"5","treasury_general_account":"5","reverse_repo_total":"-5"})
            self.assertEqual(r["horizons_weeks"]["1"]["eligible_windows"],5)
            self.assertEqual(r["horizons_weeks"]["4"]["eligible_windows"],2)
            self.assertEqual(r["horizons_weeks"]["4"]["joint_sign_combinations_in_series_order"],{"+++-":2})
            self.assertEqual(r["horizons_weeks"]["4"]["last_window_start"],"2024-01-10")
            self.assertIsNone(r["horizons_weeks"]["13"]["last_endpoint_delta_usd_millions"])
            self.assertFalse(r["model_eligible"])
    def test_missing_and_date_gaps_not_bridged(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"fixture.csv"
            for opts in [{"skip":2},{"missing":2}]:
                self.write(p,**opts);r=analyze(p,self.start,self.end)
                self.assertEqual(r["complete_weeks"],5)
                self.assertEqual(r["horizons_weeks"]["1"]["eligible_windows"],3)
                self.assertEqual(r["horizons_weeks"]["4"]["eligible_windows"],0)
                self.assertIsNone(r["whole_period_delta_usd_millions"])
                self.assertIsNone(r["annual"]["2024"]["delta_usd_millions"])
    def test_metadata_duplicates_and_scope(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"fixture.csv"
            for wrong in [(2,1,"1000"),(4,2,"other"),(0,3,"wrong name")]:
                self.write(p,wrong=wrong)
                with self.assertRaises(ValueError): read_h41(p,self.start,self.end)
            self.write(p,dup=True)
            with self.assertRaises(ValueError): read_h41(p,self.start,self.end)
            self.write(p)
            with self.assertRaises(ValueError): read_h41(p,date(1999,12,29),self.end)
            with self.assertRaises(ValueError): read_h41(p,date(2024,1,2),self.end)
if __name__=="__main__": unittest.main()
