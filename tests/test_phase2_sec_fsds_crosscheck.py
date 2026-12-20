import unittest
from decimal import Decimal
from phase2_sec_fsds_crosscheck import SLOTS, TAG, cf_values, fsds_values, status, research
class TestCrosscheck(unittest.TestCase):
    def setUp(self):
        _, start, end, filed, accession = SLOTS[0]
        self.cf = dict(start=start,end=end,filed=filed,accn=accession,form="10-Q",val=12)
        self.fs = dict(adsh=accession,tag=TAG,ddate=end.replace("-",""),qtrs="1",uom="USD",segments="",coreg="",version="us-gaap/2026",value="12.0")
    def test_agreement(self):
        self.assertEqual(status(cf_values([self.cf],SLOTS[0]),fsds_values([self.fs],SLOTS[0])),"agree")
    def test_filter(self):
        for k,v in [('segments','X'),('coreg','X'),('qtrs','2'),('uom','EUR'),('version','custom/2026'),('adsh','other')]:
            self.assertEqual(fsds_values([dict(self.fs,**{k:v})],SLOTS[0]),set())
        for k,v in [('start','2025-01-01'),('filed','2026-05-01'),('form','10-Q/A'),('accn','other')]:
            self.assertEqual(cf_values([dict(self.cf,**{k:v})],SLOTS[0]),set())
    def test_status(self):
        self.assertEqual(status({1},{2}),"conflict")
        self.assertEqual(status({1},{1,2}),"ambiguous")
        self.assertEqual(status(set(),{1}),"missing")
        self.assertEqual(fsds_values([self.fs,self.fs],SLOTS[0]),{Decimal(12)})
    def test_nonfinite_and_consent(self):
        with self.assertRaises(ValueError):
            fsds_values([dict(self.fs,value="NaN")],SLOTS[0])
        with self.assertRaises(ValueError):
            research(None,None)
if __name__=="__main__":
    unittest.main()
