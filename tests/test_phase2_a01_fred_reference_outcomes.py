import unittest
import tempfile
from datetime import date,timedelta
from pathlib import Path
from fractions import Fraction
from phase2_a01_fred_reference_outcomes import read_normalized
from phase2_a01_reference_outcomes import outcome

class FredReferenceTests(unittest.TestCase):
    def read(self,body,start=date(2024,1,1),end=date(2024,1,31)):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"normalized.csv";path.write_text(body)
            return read_normalized(path,start,end)
    def test_preserve_missing_and_exact_prices(self):
        p,c=self.read("date,close\n2024-01-01,100.125\n2024-01-02,\n2024-01-03,.\n2024-01-04,99\n")
        self.assertEqual(p,{date(2024,1,1):Fraction(801,8),date(2024,1,4):Fraction(99)})
        self.assertEqual((c["inputRows"],c["explicitMissingRows"],c["numericRows"]),(4,2,2))
        self.assertFalse(c["calendarVerified"]);self.assertFalse(c["sourceIdentityVerified"])
        self.assertEqual(outcome(p,sorted(p),date(2024,1,1),date(2024,1,2)),("missingEndpoint",None))
    def test_bad_inputs(self):
        for content in ("date,close\n2024-01-01,0\n","date,close\n2024-01-01,1/2\n",
                        "date,close\n2024-01-06,100\n","date,close\n2024-01-01,100\n2024-01-01,101\n",
                        "date,close\n2024-01-02,100\n2024-01-01,101\n","date,close\n2023-12-29,100\n",
                        "date,close\n2024-01-01,\n","date,close\n2024-01-01,100,5\n","DATE,NASDAQ100\n2024-01-01,100\n"):
            with self.subTest(content=content),self.assertRaises(ValueError):self.read(content)

if __name__=="__main__":unittest.main()
