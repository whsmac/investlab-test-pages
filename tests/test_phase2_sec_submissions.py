import json
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
import phase2_sec_submissions as s
NOW="2024-01-03T00:00:00Z"

def fixture():
    return {"cik":"0001318605","filings":{"recent":{
        "accessionNumber":["0001318605-24-000001","0001318605-24-000002"],
        "filingDate":["2024-01-02","2024-01-02"],"reportDate":["2023-12-31","2023-12-31"],
        "acceptanceDateTime":["2024-01-02T15:00:00Z","2024-01-02T16:00:00Z"],
        "form":["8-K","8-K/A"],"primaryDocument":["first.htm","amend.htm"]}}}
def raw(d=None):return json.dumps(fixture() if d is None else d).encode()

class SecTests(unittest.TestCase):
    def test_metadata_and_amendment(self):
        r=s.parse_submissions(raw(),"TSLA",NOW)
        self.assertEqual(len(r["rows"]),2)
        self.assertTrue(r["rows"][1]["amendment"])
        self.assertIsNone(r["rows"][1]["amendsAccession"])
        self.assertFalse(r["modelEligible"])
        self.assertFalse(r["rows"][0]["firstAvailableVerified"])
        self.assertIn("/1318605/000131860524000001/first.htm",r["rows"][0]["sourceUrl"])
    def test_invalid_identity_and_columns(self):
        with self.assertRaises(ValueError):s.parse_submissions(raw(),"MSFT",NOW)
        d=fixture();d["filings"]["recent"]["form"].pop()
        with self.assertRaises(ValueError):s.parse_submissions(raw(d),"TSLA",NOW)
    def test_future_and_unsafe_document(self):
        for field,value in [("acceptanceDateTime","2024-01-04T00:00:00Z"),("primaryDocument","../bad.htm")]:
            d=fixture();d["filings"]["recent"][field][0]=value
            with self.assertRaises(ValueError):s.parse_submissions(raw(d),"TSLA",NOW)
    def test_conflicting_accession_and_duplicate_keys(self):
        d=fixture();a=d["filings"]["recent"]["accessionNumber"];a[1]=a[0]
        with self.assertRaises(ValueError):s.parse_submissions(raw(d),"TSLA",NOW)
        with self.assertRaises(ValueError):s.parse_submissions(b'{"cik":1,"cik":2}',"TSLA",NOW)
    def test_non_target_forms_excluded(self):
        d=fixture();d["filings"]["recent"]["form"]=["4","13F-HR"]
        self.assertEqual(s.parse_submissions(raw(d),"TSLA",NOW)["rows"],[])
    def test_versions(self):
        r=s.parse_submissions(raw(),"TSLA",NOW)
        known={x["accession"]:x["versionRef"] for x in r["rows"]}
        self.assertTrue(all(x["status"]=="unchanged-metadata" for x in s.compare_metadata(r,known)))
        d=fixture();d["filings"]["recent"]["primaryDocument"][0]="changed.htm"
        changed=s.parse_submissions(raw(d),"TSLA",NOW)
        self.assertEqual(s.compare_metadata(changed,known)[0]["status"],"changed-metadata")
        self.assertEqual(len(known),2)
        self.assertEqual(s.compare_metadata(r,{})[0]["status"],"new-metadata")
        with self.assertRaises(ValueError):s.compare_metadata(r,{"bad":"bad"})
if __name__=="__main__":unittest.main()
