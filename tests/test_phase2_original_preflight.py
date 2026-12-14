import csv, io, json, sys, tempfile, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_original_preflight import preflight, NAMES
from phase2_direct_csv import NOMINAL

class OriginalPreflightTests(unittest.TestCase):
    def test_partial_files_do_not_stop_other_inputs(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            (root/"VIX_History.csv").write_bytes(b"DATE,OPEN,HIGH,LOW,CLOSE\n01/03/2000,10,12,9,11\n01/04/2000,19,12,9,11\n")
            (root/"VXN_History.csv").write_bytes(b"wrong header\n1\n")
            (root/"FRB_H41_1.csv").write_bytes(b"partial\n")
            row=[""]*len(NOMINAL);row[0]="01/03/2000";row[NOMINAL.index("2 yr")]="3.123";row[NOMINAL.index("10 yr")]="4.123"
            buf=io.StringIO(newline="");csv.writer(buf).writerows([NOMINAL,row])
            (root/"par-yield-curve-rates-1990-2023.csv").write_text(buf.getvalue())
            result=preflight(root,"2026-12-15",local_review_confirmed=True)
            self.assertEqual(len(NAMES),12);self.assertEqual(result["readFiles"],4)
            self.assertEqual(result["structurallyReviewedIndicators"],3)
            by={r["indicatorId"]:r for r in result["series"]}
            self.assertEqual(by["I10"]["qualityFlagged"],1)
            self.assertEqual(by["I11"]["status"],"schema-or-coverage-review-failed")
            self.assertEqual(by["I03"]["status"],"required-file-unavailable")
            self.assertEqual(by["I07"]["rows"],1);self.assertEqual(by["I08"]["rows"],1)
            self.assertNotIn("3.123",json.dumps(result));self.assertEqual(result["actualEvaluatedWindows"],0)
            self.assertEqual(result["independentlyVerifiedIndicators"],0);self.assertFalse(result["modelEligible"])
            self.assertTrue(all(not r["rightsVerified"] for r in result["series"]))
            with self.assertRaises(ValueError):preflight(root,"2026-12-15")
    def test_symlink_and_bad_archive_are_separate(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);(root/"other").write_text("secret")
            (root/"VIX_History.csv").symlink_to(root/"other")
            (root/"FRB_H10.zip").write_bytes(b"not zip")
            r=preflight(root,"2026-12-15",local_review_confirmed=True)
            self.assertEqual(next(x for x in r["files"] if x["name"]=="VIX_History.csv")["status"],"blocked-path")
            self.assertEqual(next(x for x in r["series"] if x["indicatorId"]=="I28")["status"],"schema-or-coverage-review-failed")
            self.assertEqual(r["networkRequests"],0)
