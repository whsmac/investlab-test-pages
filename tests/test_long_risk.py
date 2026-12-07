import json
import tempfile
import unittest
from datetime import date, datetime, timezone, timedelta
from pathlib import Path
from scripts.collect_long_risk import parse_fred, snapshot, drawdown_episodes, collect, transform

class LongRiskTests(unittest.TestCase):
    def test_csv_missing_and_negative(self):
        rows, missing = parse_fred("observation_date,T10Y2Y\n2020-01-01,-1.2\n2020-01-02,.\n2020-01-03,0\n", "T10Y2Y", date(2020,1,3))
        self.assertEqual([v for _,v in rows], [-1.2,0])
        self.assertEqual(missing, 1)

    def test_reject_wrong_duplicate_future_and_nonfinite(self):
        for raw in ["DATE,X\n2020-01-01,1\n", "DATE,M2SL\n2020-01-01,1\n2020-01-01,2\n",
                    "DATE,M2SL\n2020-01-02,1\n", "DATE,M2SL\n2020-01-01,nan\n"]:
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                parse_fred(raw,"M2SL",date(2020,1,1))

    def test_yoy_exact_month_no_imputation(self):
        self.assertEqual(transform([(date(2020,1,1),100),(date(2021,2,1),140)],"yoy"),[])
        self.assertAlmostEqual(transform([(date(2020,1,1),100),(date(2021,1,1),110)],"yoy")[0][1],10)

    def test_percentile_excludes_current_and_cannot_alert(self):
        rows = [(date(2020,1,1)+timedelta(days=i),float(i)) for i in range(300)]
        s = snapshot("DGS10",rows,"2021-01-01T00:00:00+00:00")
        self.assertEqual(s["percentile"],100)
        self.assertEqual(s["baseline_count"],299)
        self.assertFalse(s["backtest_eligible"])
        self.assertFalse(s["alert_eligible"])
        self.assertIsNone(s["first_available_at"])

    def test_insufficient(self):
        s=snapshot("NFCI",[(date(2020,1,1),1)],"2020-01-02")
        self.assertEqual(s["status"],"insufficient")
        self.assertNotIn("percentile",s)

    def test_episodes_thresholds_and_rearm(self):
        rows=[(date(2020,1,1)+timedelta(days=i),v) for i,v in enumerate([100,90,80,60,72,80,72,56])]
        a,b=drawdown_episodes(rows)
        self.assertEqual(a["threshold_first_dates"]["10"],"2020-01-02")
        self.assertEqual(a["threshold_first_dates"]["20"],"2020-01-03")
        self.assertEqual(a["threshold_first_dates"]["40"],"2020-01-04")
        self.assertEqual(a["confirmation_date"],"2020-01-05")
        self.assertEqual(a["max_drawdown_pct"],40)
        self.assertTrue(b["right_censored"])
        self.assertEqual(b["max_drawdown_pct"],30)

    def test_bad_price_chronology(self):
        with self.assertRaises(ValueError):
            drawdown_episodes([(date(2020,1,1),100),(date(2020,1,1),90)])

    def test_source_failure_explicit_no_fabrication(self):
        def download(series,cutoff):
            if series != "M2SL": raise OSError("offline")
            return "DATE,M2SL\n2020-01-01,100\n2021-01-01,120\n"
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"report.json"
            result=collect(p,download,datetime(2022,1,1,tzinfo=timezone.utc),False)
            self.assertEqual(result,json.loads(p.read_text()))
            self.assertEqual(result["coverage"]["NFCI"]["status"],"unavailable")
            self.assertEqual(len(result["snapshots"]),1)
            self.assertFalse(result["actual_alerts_enabled"])
            self.assertEqual(result["database_writes"],0)
