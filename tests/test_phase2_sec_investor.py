import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import phase2_sec_investor as s

def table(qty=10,value=100,option=""):
    return f'<informationTable xmlns="{s.NS13}"><infoTable><nameOfIssuer>Fixture</nameOfIssuer><titleOfClass>COM</titleOfClass><cusip>123456789</cusip><value>{value}</value><shrsOrPrnAmt><sshPrnamt>{qty}</sshPrnamt><sshPrnamtType>SH</sshPrnamtType></shrsOrPrnAmt>{option}<investmentDiscretion>SOLE</investmentDiscretion></infoTable></informationTable>'.encode()
def opts(period="2024-03-31",accepted="2024-05-01T12:00:00Z",accession="0000000001-24-000001",form="13F-HR"):
    return dict(cik="0000000001",accession=accession,form=form,period=period,accepted=accepted,as_of="2024-12-01T00:00:00Z")
def form4(code="P",side="A"):
    return f'<ownershipDocument><documentType>4</documentType><periodOfReport>2024-03-31</periodOfReport><issuer><issuerCik>1</issuerCik></issuer><reportingOwner><reportingOwnerId><rptOwnerCik>2</rptOwnerCik><rptOwnerName>Fixture Owner</rptOwnerName></reportingOwnerId></reportingOwner><nonDerivativeTable><nonDerivativeTransaction><securityTitle><value>COM</value></securityTitle><transactionDate><value>2024-03-31</value></transactionDate><transactionCoding><transactionCode>{code}</transactionCode></transactionCoding><transactionAmounts><transactionShares><value>1.5</value></transactionShares><transactionPricePerShare><value>10</value></transactionPricePerShare><transactionAcquiredDisposedCode><value>{side}</value></transactionAcquiredDisposedCode></transactionAmounts></nonDerivativeTransaction></nonDerivativeTable></ownershipDocument>'.encode()
class InvestorTests(unittest.TestCase):
    def test_units_and_limits(self):
        r=s.parse_13f(table(),**opts(),value_unit="USD_THOUSANDS")
        self.assertEqual(r["holdings"][0]["valueUsd"],"100000")
        self.assertFalse(r["modelEligible"])
        with self.assertRaises(ValueError):s.parse_13f(table(),**opts(),value_unit=None)
    def test_quarter_comparison(self):
        a=s.parse_13f(table(),**opts(),value_unit="USD",coverage_confirmed=True)
        b=s.parse_13f(table(10,200),**opts("2024-06-30","2024-08-01T12:00:00Z","0000000001-24-000002"),value_unit="USD",coverage_confirmed=True)
        row=s.compare_13f(a,b,as_of="2024-09-01T00:00:00Z")["rows"][0]
        self.assertEqual(row["quantityChange"],0)
        self.assertEqual(row["valueChangeUsd"],100)
        with self.assertRaises(ValueError):s.compare_13f(a,b,as_of="2024-07-01T00:00:00Z")
        with self.assertRaises(ValueError):s.compare_13f(a,{**b,"form":"13F-HR/A"},as_of="2024-09-01T00:00:00Z")
    def test_options_not_merged(self):
        a=s.parse_13f(table(),**opts(),value_unit="USD",coverage_confirmed=True)
        b=s.parse_13f(table(option="<putCall>Put</putCall>"),**opts("2024-06-30","2024-08-01T12:00:00Z","0000000001-24-000002"),value_unit="USD",coverage_confirmed=True)
        rows=s.compare_13f(a,b,as_of="2024-09-01T00:00:00Z")["rows"]
        self.assertEqual({r["status"] for r in rows},{"newly-reported","no-longer-reported"})
        self.assertTrue(all(r["quantityChange"] is None for r in rows))
    def test_reject_unsafe_xml_and_identity(self):
        with self.assertRaises(ValueError):s.parse_13f(b'<!DOCTYPE a><informationTable/>',**opts(),value_unit="USD")
        with self.assertRaises(ValueError):s.parse_13f(table(),**{**opts(),"as_of":"2024-04-01T00:00:00Z"},value_unit="USD")
    def test_form4_codes_and_fractional(self):
        for code,side,label in [("P","A","purchase-code"),("S","D","sale-code"),("M","A","other-code")]:
            r=s.parse_form4(form4(code,side),**opts(form="4"))
            self.assertEqual(r["transactions"][0]["classification"],label)
            self.assertEqual(r["transactions"][0]["shares"],"1.5")
            self.assertFalse(r["motivationInferred"])
    def test_form4_identity_and_invalid_side(self):
        with self.assertRaises(ValueError):s.parse_form4(form4(),**opts(form="4/A"))
        with self.assertRaises(ValueError):s.parse_form4(form4(side="X"),**opts(form="4"))
if __name__=="__main__":unittest.main()
