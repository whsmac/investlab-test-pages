"""Synthetic local extracts, not actual BLS or Treasury records."""
import copy
import csv
import hashlib
import io
import unittest
from test_phase2_sector_joint_labor_comparison import packet
from test_phase2_sector_joint_rate_sources import make,manifest
from test_phase2_sector_joint_equity_sources import equity
from phase2_sector_joint_labor_sources import reconcile_labor_sectors,HEADER

def encode(header,rows):
    buf=io.StringIO(newline="");w=csv.writer(buf);w.writerow(header);w.writerows(rows);return buf.getvalue().encode()

def fixture():
    p=packet();l=p["labor"];j=l["joint"];n=[make(j,"nominal")];r=[make(j,"real")];em,ex=equity(j)
    u=l["unemployment"];raw=encode(HEADER,[[x[k] if x[k] is not None else "N/A" for k in HEADER] for x in u["rows"]])
    lm={k:v for k,v in u.items() if k!="rows"}
    lm.update(format="INVESTLAB_UNEMPLOYMENT_EDITION_EXTRACT_V1",classification=j["classification"],start="2023-10",end="2023-11",sourceUrl=None,version="synthetic-extract",extractSha256=hashlib.sha256(raw).hexdigest())
    s=p["additionalSectors"][0];sid=s["seriesId"]
    a=encode(["date","value","availableDate"],[[x["date"],x["value"],x["availableDate"]] for x in s["rows"]])
    extra={**em["series"]["sector"],"seriesId":sid,"seriesKind":"sector-equity-index","extractSha256":hashlib.sha256(a).hexdigest()}
    return [p,manifest(j,n,r),em,n,r,ex,lm,raw,{sid:extra},{sid:a}]

class LaborSectorSourceTests(unittest.TestCase):
    def run_review(self,a):return reconcile_labor_sectors(*a,local_review_confirmed=True)
    def test_combined_declared_byte_and_row_match(self):
        x=self.run_review(fixture());self.assertTrue(x["localExtractsMatched"]);self.assertEqual(x["laborReview"]["matchedRows"],2)
        self.assertEqual(x["comparison"]["includedCount"],3)
        self.assertEqual(x["additionalSectorReview"]["synthetic-other-sector"]["coverage"]["matchedNonmissing"],12)
        for k in ("publisherOriginalVerified","historicalVintageVerified","firstAvailableVerified","rightsVerified","actualPerformanceVerified","modelEligible","sharedPublicationAllowed"):self.assertFalse(x[k])
    def test_tamper_omission_and_unit_rejected(self):
        for mutate in (lambda a:a[0]["labor"]["unemployment"]["rows"][0].update(value=8),lambda a:a[0]["labor"]["unemployment"]["rows"].pop(),lambda a:a[0]["labor"]["unemployment"]["rows"][0].update(availableDate="2023-11-04"),lambda a:a[6].update(unit="bp"),lambda a:a[6].update(extractSha256="0"*64),lambda a:a[0]["additionalSectors"][0]["rows"][3].update(value=99),lambda a:a[8]["synthetic-other-sector"].update(returnBasis="total-return"),lambda a:a[9].clear()):
            a=fixture();mutate(a)
            with self.assertRaises(ValueError):self.run_review(a)
    def test_no_synthetic_publisher_or_consent_bypass(self):
        a=fixture()
        with self.assertRaises(ValueError):reconcile_labor_sectors(*a)
        a[6]["sourceUrl"]="https://www.bls.gov"
        with self.assertRaises(ValueError):self.run_review(a)
