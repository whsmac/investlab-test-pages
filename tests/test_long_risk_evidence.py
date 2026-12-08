import unittest
from datetime import date
from scripts.long_risk_evidence import group_signals,summarize_evidence,extract_fact,REGISTRY
from scripts.long_risk_monitor import SIGNAL_IDS
D=date(2026,12,8)
class EvidenceTests(unittest.TestCase):
    def setUp(self):
        a="0001769628-26-000465";prefix="https://www.sec.gov/Archives/edgar/data/1769628/"+a.replace("-","")+"/"
        self.r={"id":"one","event_id":"event","issuer":"CRWV","cik":"1769628","accession":a,"form":"10-Q","filed":"2026-11-12","period_end":"2026-09-30","kind":"risk_disclosure","topic":"funding","direction":"unassessed","claim":"fixture","url":prefix+"report.htm","index_url":prefix+a+"-index.htm"}
    def test_registry(self):
        self.assertTrue(set(SIGNAL_IDS)<=set(REGISTRY))
    def test_alias(self):
        r=group_signals({"M2SL":{"status":"candidate"},"FED_M2_SA_BILLIONS":{"status":"candidate"}})
        self.assertEqual(r["candidate_domains"],["liquidity"])
        self.assertEqual(len(r["domains"]["liquidity"]["families"]["money"]["candidate_ids"]),2)
    def test_unknown_not_resolved(self):
        r=group_signals({"M2SL":{"status":"unknown","last_known":"candidate"}})
        self.assertEqual(r["domains"]["liquidity"]["families"]["money"]["status"],"unconfirmed")
    def test_derived_rates(self):
        r=group_signals({k:{"status":"candidate"} for k in ("UST_2Y","UST_10Y","UST_10Y_MINUS_2Y")})
        self.assertEqual(r["candidate_domains"],["rates"])
    def test_event_duplicate(self):
        r=summarize_evidence([self.r,dict(self.r,id="two")],D)
        self.assertEqual(r["distinct_events"],1)
        self.assertEqual(r["explicit_official_cut_records"],0)
    def test_duplicate_id(self):
        with self.assertRaises(ValueError): summarize_evidence([self.r,self.r],D)
    def test_forecast_not_cut(self):
        r=dict(self.r,kind="external_estimate",action="capex_cut",topic="investment",direction="worsening")
        self.assertEqual(summarize_evidence([r],D)["explicit_official_cut_records"],0)
    def test_official_cut(self):
        r=dict(self.r,kind="official_guidance",action="capex_cut",topic="investment",direction="worsening")
        self.assertEqual(summarize_evidence([r],D)["explicit_official_cut_records"],1)
    def test_future(self):
        with self.assertRaises(ValueError): summarize_evidence([dict(self.r,filed="2027-01-01")],D)
    def test_wrong_url(self):
        with self.assertRaises(ValueError): summarize_evidence([dict(self.r,url="https://example.com")],D)
    def test_exact_fact(self):
        tag="PaymentsToAcquirePropertyPlantAndEquipment"
        row={"accn":"a","start":"2026-01-01","end":"2026-09-30","filed":"2026-11-12","form":"10-Q","val":100}
        obj={"facts":{"us-gaap":{tag:{"units":{"USD":[row,dict(row,accn="b",val=999)]}}}}}
        self.assertEqual(extract_fact(obj,tag,"a","2026-01-01","2026-09-30",D)["value"],100)
        self.assertEqual(extract_fact(obj,tag,"a","2026-07-01","2026-09-30",D)["status"],"unknown")
        obj["facts"]["us-gaap"][tag]["units"]["USD"].append(dict(row,val=101))
        self.assertEqual(extract_fact(obj,tag,"a","2026-01-01","2026-09-30",D)["status"],"unknown")
