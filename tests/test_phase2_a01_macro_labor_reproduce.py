import csv
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_a01_macro_labor_reproduce import analyze, months, shift

class MacroLaborStudy(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.m2, self.ip, self.labor = [root/x for x in ("m2.csv","ip.csv","labor.json")]
        ds = list(months("2023-01","2026-10"))
        with self.m2.open("w",newline="") as f:
            w = csv.writer(f)
            w.writerows([["Series Description","M2; Seasonally adjusted"],["Unit:","Currency"],
                ["Multiplier:","1e+09"],["Currency:","USD"],["Unique Identifier:","H6/H6_M2/M2.M"],
                ["Time Period","M2.M"]])
            w.writerows((d,100+i) for i,d in enumerate(ds))
        with self.ip.open("w",newline="") as f:
            w = csv.writer(f)
            w.writerow(["Descriptions:","Unit:","Multiplier:","Currency:","Unique Identifier:","Series Name:",*ds])
            w.writerow(["Total index; s.a. IP","Index:_2022_100","1","NA","G17/IP_MARKET_GROUPS/IP.B50001.S","IP.B50001.S",*[200+i for i in range(len(ds))]])
        self.labor.write_text(json.dumps({"status":"REQUEST_SUCCEEDED","Results":{"series":[{"seriesID":"LNS14000000","data":[
            {"year":d[:4],"period":"M"+d[5:],"value":"-" if d=="2025-10" else str(round(3+i/20,1))}
            for i,d in enumerate(months("2024-01","2026-10"))]}]}}))
    def tearDown(self):
        self.tmp.cleanup()
    def test_exact_months_and_no_gap_bridge(self):
        r=analyze(self.m2,self.ip,self.labor)
        self.assertEqual(r["range"]["completeLevels"],33)
        self.assertEqual(r["monthly"]["count"],31)
        self.assertEqual(r["monthly"]["missingMonths"],["2024-01","2025-10","2025-11"])
        self.assertEqual(r["annual"]["count"],20)
        self.assertIsNone(r["last"]["unemploymentYoY"])
        self.assertEqual(sum(r["monthly"]["signCombinations"].values()),31)
    def test_reject_duplicate_and_wrong_unit(self):
        content=self.m2.read_text()
        self.m2.write_text(content+"2026-10,150\n")
        with self.assertRaisesRegex(ValueError,"duplicate"):
            analyze(self.m2,self.ip,self.labor)
        self.m2.write_text(content.replace("1e+09","1e+06"))
        with self.assertRaisesRegex(ValueError,"unit"):
            analyze(self.m2,self.ip,self.labor)

if __name__ == "__main__":
    unittest.main()
