import unittest
from datetime import date
from scripts.long_risk_ai_financials import compare,period,CAPEX,OCF
class FinanceTests(unittest.TestCase):
    def setUp(self):
        self.a={"accession":"a","start":"2026-01-01","end":"2026-09-30"}
        self.b={"accession":"b","start":"2025-01-01","end":"2025-09-30"}
        def rows(x,y):
            return [dict(accn=p["accession"],start=p["start"],end=p["end"],filed=p["end"][:4]+"-11-01",form="10-Q",val=v) for p,v in ((self.a,x),(self.b,y))]
        self.obj={"cik":1769628,"facts":{"us-gaap":{CAPEX:{"units":{"USD":rows(150,100)}},OCF:{"units":{"USD":rows(200,200)}}}}}
        self.d=date(2026,12,8)
    def test_compare(self):
        r=compare(self.obj,"CRWV",self.a,self.b,self.d)
        self.assertEqual(r["capex_yoy_pct"],50);self.assertEqual(r["current"]["capex_over_ocf"],.75)
    def test_period_mismatch(self):
        with self.assertRaises(ValueError): compare(self.obj,"CRWV",self.a,dict(self.b,start="2025-07-01"),self.d)
    def test_wrong_issuer(self):
        with self.assertRaises(ValueError): compare(self.obj,"MSFT",self.a,self.b,self.d)
    def test_missing(self):
        del self.obj["facts"]["us-gaap"][CAPEX]
        self.assertIsNone(compare(self.obj,"CRWV",self.a,self.b,self.d)["capex_yoy_pct"])
    def test_negative_ocf(self):
        self.obj["facts"]["us-gaap"][OCF]["units"]["USD"][0]["val"]=-10
        self.assertIsNone(compare(self.obj,"CRWV",self.a,self.b,self.d)["current"]["capex_over_ocf"])
    def test_future_filing(self):
        r=compare(self.obj,"CRWV",self.a,self.b,date(2026,10,1))
        self.assertIsNone(r["capex_yoy_pct"])
