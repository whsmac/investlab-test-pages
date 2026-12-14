import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_sector_event_link import link_events
from test_phase2_sector_recovery_review import fixture

class SectorEventLinkTests(unittest.TestCase):
    def setUp(self):
        self.t=tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.src=Path(self.t.name)/"study.json"
        self.evt=Path(self.t.name)/"events.json"
        self.p=fixture()
        self.p["definitions"]["benchmarkId"]="NDX"
        d=self.p["sessions"]
        self.e={"format":"INVESTLAB_EVENT_ANCHORS_V1","ticker":"NDX","mode":"decline",
                "source":"synthetic event source","calendar":"synthetic",
                "data_as_of":d[-1],"first_observation":d[0],"last_observation":d[-1],
                "observation_count":len(d),"calendar_verified":False,
                "first_available_verified":False,"backtest_eligible":False,
                "actual_alerts_enabled":False,"events":[
                    {"id":"event-1","kind":"decline","observation_date":d[3],"context_cutoff_date":d[3]},
                    {"id":"event-2","kind":"decline","observation_date":d[4],"context_cutoff_date":d[4]}]}
    def run_link(self, consent=True):
        self.src.write_text(json.dumps(self.p),encoding="utf-8")
        self.evt.write_text(json.dumps(self.e),encoding="utf-8")
        return link_events(self.src,self.evt,classification="synthetic",local_review_confirmed=consent)
    def test_exact_context_not_nearest(self):
        r=self.run_link()
        self.assertEqual(r["exactContextMatches"],1)
        self.assertEqual(r["includedEventLinks"],1)
        self.assertEqual(r["links"][1]["studyStatus"],"no-exact-context-anchor")
        self.assertIsNone(r["links"][1]["outcome"])
        for k in ("modelEligible","alertEligible","causalEffectVerified","actualPerformanceVerified","sharedPublicationAllowed"):
            self.assertFalse(r[k])
    def test_weekly_confirmation_not_observation(self):
        d=self.p["sessions"]
        self.e["mode"]="weekly"
        self.e["events"]=[{"id":"weekly","kind":"weekly_below",
                           "observation_date":d[3],"context_cutoff_date":d[6]}]
        r=self.run_link()
        self.assertEqual(r["links"][0]["studyAnchor"],d[6])
        self.assertFalse(r["links"][0]["outcome"]["recovered"])
    def test_wrong_ticker_and_future_rejected(self):
        self.e["ticker"]="SPX"
        with self.assertRaises(ValueError):self.run_link()
        self.e["ticker"]="NDX"
        self.e["data_as_of"]=self.p["plan"]["cutoff"]
        with self.assertRaises(ValueError):self.run_link()
    def test_missing_outcome_stays_missing(self):
        self.p["sector"][4]["value"]=None
        r=self.run_link()
        self.assertEqual(r["exactContextMatches"],1)
        self.assertEqual(r["includedEventLinks"],0)
        self.assertIsNone(r["links"][0]["outcome"])
    def test_permission_and_invalid_event(self):
        with self.assertRaises(ValueError):self.run_link(False)
        saved=copy.deepcopy(self.e)
        for key,value in (("actual_alerts_enabled",True),("backtest_eligible",True),("mode","unknown")):
            self.e=copy.deepcopy(saved);self.e[key]=value
            with self.assertRaises(ValueError):self.run_link()
        self.e=copy.deepcopy(saved);self.e["events"].append(copy.deepcopy(self.e["events"][0]))
        with self.assertRaises(ValueError):self.run_link()
