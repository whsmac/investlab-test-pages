import tempfile
import unittest
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

from phase2_a01_event_followup_audit import audit, read_rows, groups, recovery, event_anchors

D=Decimal
ROOT=Path(__file__).resolve().parents[1]

class ExistingEventFollowupAuditTest(unittest.TestCase):
    def test_exact_recovery_and_no_recovery(self):
        for prices,status,first in [
            (["100","101","99"],"no-threshold-decline",None),
            (["100","97","99.999999999"],"not-recovered",None),
            (["100","90","100","99"],"recovered-then-below",2),
            (["100","90","100","95","101"],"recovered-at-end",2),
        ]:
            with self.subTest(prices=prices):
                self.assertEqual(recovery(list(map(D,prices))),{"status":status,"firstRecoveryIndex":first})

    def test_exact_engine_synthetic_windows_and_missing_boundaries(self):
        dates=[date(2024,1,1)+timedelta(days=i) for i in range(40)]
        dates=[d for d in dates if d.weekday()<5]
        prices=[D(x) for x in [100,101,102,103,104,110,90,95,100,98,101,101,105,109,99,100,102,103,104,105,106,107,108,109,110,111,112,113,114,115]]
        rows=list(zip(dates,prices,strict=True))
        rows[10]=(rows[10][0],None)
        # Force a second split across a >7 calendar-day gap.
        rows=rows[:20]+[(d+timedelta(days=14),v) for d,v in rows[20:]]
        report=audit(rows,"NDX",rows[0][0],rows[-1][0],ROOT)
        self.assertEqual(report["numeric_observations"],len(rows)-1)
        self.assertEqual(report["horizon_checks"],6*(len(rows)-1))
        self.assertEqual(report["completed_window_checks"]+report["incomplete_window_checks"],report["horizon_checks"])
        self.assertGreater(report["completed_window_checks"],0)
        self.assertGreater(report["incomplete_window_checks"],0)
        self.assertFalse(report["predictive_validated"])
        self.assertEqual(len(groups(rows)),3)
        self.assertTrue(event_anchors(groups(rows)[0],"NDX"))

    def test_source_header_and_missing_rows(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"synthetic.csv"
            start,end=date(2024,1,1),date(2024,1,31)
            p.write_text("observation_date,NASDAQ100\n2023-12-29,100\n2024-01-01,100\n2024-01-02,.\n2024-01-03,103\n",encoding="utf-8")
            self.assertEqual(read_rows(p,"NDX",start,end),[(date(2024,1,1),D("100")),(date(2024,1,2),None),(date(2024,1,3),D("103"))])
            for suffix in ("2024-01-03,104\n","2024-01-06,104\n","2024-01-04,0\n"):
                original=p.read_text()
                p.write_text(original+suffix)
                with self.assertRaises(ValueError):read_rows(p,"NDX",start,end)
                p.write_text(original)
            with self.assertRaises(ValueError):read_rows(p,"SPX",start,end)
