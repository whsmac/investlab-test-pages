import json
import unittest
from datetime import date, datetime, timezone
from scripts.long_risk_direct_sources import parse_fed,parse_bls,collect,FED,BLS,SOURCES

FED_FIX='<h1>Delinquency Rates</h1><h2>All Banks, SA</h2><table><tr><th>Real estate loans</th><th>Consumer loans</th><th>Leases</th><th>C&amp;I loans</th><th>Agricultural loans</th><th>Total loans and leases</th></tr><tr><th>Booked in domestic offices</th><th>Credit cards</th><th>Other</th></tr><tr><th>Residential</th><th>Commercial</th><th>Farmland</th></tr><tr><td>2026:3</td>'+''.join(f'<td>{i/10}</td>' for i in range(1,12))+'</tr></table>'
BLS_FIX={"status":"REQUEST_SUCCEEDED","message":[],"Results":{"series":[{"seriesID":"CUSR0000SA0","data":[{"year":"2026","period":"M10","value":"300.1"},{"year":"2026","period":"M09","value":"299.0"}]}]}}
CUT=date(2026,12,8)
class DirectTests(unittest.TestCase):
    def test_fed_mapping(self):
        d=parse_fed(FED_FIX,CUT)
        self.assertEqual(len(d),5)
        self.assertEqual(d["FED_DEL_CRE_SA"],[("2026-07-01",0.3)])
        self.assertEqual(d["FED_DEL_TOTAL_SA"],[("2026-07-01",1.1)])
        self.assertEqual(d["FED_DEL_CARD_SA"],[("2026-07-01",0.6)])
    def test_fed_guard(self):
        for bad in (FED_FIX.replace("All Banks, SA","All Banks, NSA"), FED_FIX.replace("Commercial","Wrong"),
                    FED_FIX.replace("<td>0.3</td>",""),FED_FIX.replace("2026:3","2027:1")):
            with self.assertRaises(ValueError): parse_fed(bad,CUT)
    def test_bls_mapping(self):
        self.assertEqual(parse_bls(json.dumps(BLS_FIX),CUT)["BLS_CPI_SA"][0],("2026-09-01",299.0))
    def test_bls_wrong_series(self):
        with self.assertRaises(ValueError):
            parse_bls(json.dumps(BLS_FIX).replace("CUSR0000SA0","CUUR0000SA0"),CUT)
    def test_bls_warning(self):
        with self.assertRaises(ValueError):
            parse_bls(json.dumps(dict(BLS_FIX,message=["error"])),CUT)
    def test_policy_block_before_request(self):
        policy={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}}
        r=collect(policy,lambda _:self.fail("network must not run"),datetime(2026,12,8,tzinfo=timezone.utc))
        self.assertTrue(all(x["status"]=="policy_blocked" for x in r["sources"].values()))
    def test_collect_metadata_only(self):
        policy={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{k:{"url":v,"auto_collect":True,"approval_ref":"fixture"} for k,v in SOURCES.items()}}
        r=collect(policy,lambda url:FED_FIX if url==FED else json.dumps(BLS_FIX),datetime(2026,12,8,tzinfo=timezone.utc))
        self.assertTrue(all(x["status"]=="ok" for x in r["sources"].values()))
        self.assertNotIn("300.1",json.dumps(r))
        self.assertFalse(r["actual_alerts_enabled"])
    def test_endpoint_mismatch(self):
        policy={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{k:{"url":"https://example.com","auto_collect":True,"approval_ref":"fixture"} for k in SOURCES}}
        r=collect(policy,lambda _:self.fail("network must not run"),datetime(2026,12,8,tzinfo=timezone.utc))
        self.assertTrue(all(x["status"]=="policy_blocked" for x in r["sources"].values()))
