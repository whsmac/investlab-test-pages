import unittest
import json
from datetime import date
from pathlib import Path
from scripts.long_risk_curated_cash import load
from scripts.long_risk_ai_exchange import preview
ROOT=Path(__file__).resolve().parents[1]
D=date(2026,12,8)
class ExchangeTests(unittest.TestCase):
    def setUp(self):
        self.doc=json.loads((ROOT/"docs/long-risk-ai-cash-comparison-20261208.json").read_text())
        self.facts=load(self.doc,D)
        self.packet=json.loads((ROOT/"docs/long-risk-ai-exchange-example.json").read_text())
        self.packet["format"]="INVESTLAB_RESEARCH_EXCHANGE_V2"
        self.packet["claims"][0]["numeric"]["period_start"]="2026-01-01"
    def p(self):return preview(json.dumps(self.packet),self.facts,D)
    def test_real_facts(self):
        self.assertEqual(len(self.facts),4)
        self.assertEqual(self.facts["GOOGL"]["current"]["ocf_less_investment"],-4804)
        self.assertEqual(self.facts["AMZN"]["current"]["ocf_less_investment"],-61829)
        self.assertEqual(self.facts["META"]["current"]["ocf_less_investment"],13818)
        self.assertEqual(self.facts["CRWV"]["current"]["ocf_less_investment"],-17920)
        self.assertFalse(self.facts["CRWV"]["existing_calculator_crosscheck"])
    def test_match_and_review(self):
        r=self.p()
        self.assertEqual([c["status"] for c in r["claims"]],["numeric_match","needs_review"])
        self.assertTrue(all(not c["approved"] and not c["eligible_for_risk_signal"] for c in r["claims"]))
    def test_mismatch(self):
        self.packet["claims"][0]["numeric"]["value"]+=1
        self.assertEqual(self.p()["claims"][0]["status"],"numeric_mismatch")
    def test_scope(self):
        self.packet["claims"][0]["numeric"]["scope"]="cash_ppe_including_internal_software"
        self.assertEqual(self.p()["claims"][0]["status"],"needs_review")
    def test_external_not_actual(self):
        self.packet["claims"][0]["kind"]="external_estimate"
        self.assertEqual(self.p()["claims"][0]["status"],"needs_review")
    def test_wrong_source(self):
        self.packet["claims"][0]["source_urls"]=["https://example.com"]
        self.assertEqual(self.p()["claims"][0]["status"],"needs_review")
    def test_unsafe_url(self):
        self.packet["claims"][0]["source_urls"]=["javascript:alert(1)"]
        with self.assertRaises(ValueError):self.p()
    def test_no_portfolio_fields(self):
        self.packet["portfolio"]={"holdings":[]}
        with self.assertRaises(ValueError):self.p()
    def test_no_approved_fields(self):
        self.packet["claims"][0]["approved"]=True
        with self.assertRaises(ValueError):self.p()
    def test_duplicate(self):
        self.packet["claims"].append(self.packet["claims"][0])
        with self.assertRaises(ValueError):self.p()
    def test_future(self):
        self.packet["claims"][0]["numeric"]["period_end"]="2027-01-01"
        with self.assertRaises(ValueError):self.p()
    def test_duplicate_json_key(self):
        with self.assertRaises(ValueError):preview('{"format":"a","format":"b","claims":[]}',self.facts,D)
    def test_size(self):
        with self.assertRaises(ValueError):preview("x"*65537,self.facts,D)
    def test_curated_future(self):
        with self.assertRaises(ValueError):load(self.doc,date(2026,10,1))
    def test_curated_wrong_period(self):
        self.doc["records"][0]["periods"][1]["start"]="2026-07-01"
        with self.assertRaises(ValueError):load(self.doc,D)

    def test_legacy_period(self):
        self.packet["format"]="INVESTLAB_RESEARCH_EXCHANGE_V1"
        del self.packet["claims"][0]["numeric"]["period_start"]
        self.assertEqual(self.p()["claims"][0]["status"],"legacy_period_unconfirmed")
    def test_quarter(self):
        self.packet["claims"][0]["numeric"]["period_start"]="2026-07-01"
        self.assertEqual(self.p()["claims"][0]["status"],"needs_review")
    def test_period_order(self):
        self.packet["claims"][0]["numeric"]["period_start"]="2026-10-01"
        with self.assertRaises(ValueError):self.p()
