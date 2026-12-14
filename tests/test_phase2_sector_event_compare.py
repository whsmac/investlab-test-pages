import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_sector_event_compare import compare_events
from test_phase2_sector_recovery_review import fixture

class SectorEventCompareTests(unittest.TestCase):
    def setUp(self):
        self.t=tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.root=Path(self.t.name)
        self.src=self.root/"study.json"
        self.p=fixture()
        self.p["definitions"]["benchmarkId"]="NDX"
        d=self.p["sessions"]
        self.e={"format":"INVESTLAB_EVENT_ANCHORS_V1","ticker":"NDX","mode":"decline",
                "source":"synthetic event source","calendar":"synthetic",
                "data_as_of":d[-1],"first_observation":d[0],"last_observation":d[-1],
                "observation_count":len(d),"calendar_verified":False,
                "first_available_verified":False,"backtest_eligible":False,
                "actual_alerts_enabled":False,"events":[
                    {"id":"a","kind":"decline","observation_date":d[3],"context_cutoff_date":d[3]},
                    {"id":"b","kind":"decline","observation_date":d[4],"context_cutoff_date":d[4]}]}
        self.f=copy.deepcopy(self.e)
        self.f["mode"]="surge"
        self.f["events"]=[{"id":"c","kind":"surge","observation_date":d[3],"context_cutoff_date":d[3]},
                          {"id":"d","kind":"surge","observation_date":d[6],"context_cutoff_date":d[6]}]
    def run_compare(self, packets=None, consent=True):
        self.src.write_text(json.dumps(self.p),encoding="utf-8")
        files=[]
        for i,p in enumerate([self.e,self.f] if packets is None else packets):
            path=self.root/(str(i)+".json")
            path.write_text(json.dumps(p),encoding="utf-8")
            files.append(path)
        return compare_events(self.src,files,classification="synthetic",local_review_confirmed=consent)
    def test_duplicate_anchors_count_once_overall(self):
        r=self.run_compare()
        self.assertEqual(r["overall"]["eventLinks"],4)
        self.assertEqual(r["overall"]["unmatchedEventLinks"],1)
        self.assertEqual(r["overall"]["uniqueMatchedAnchors"],2)
        self.assertEqual(r["overall"]["includedUniqueAnchors"],2)
        self.assertEqual(r["overall"]["duplicateMatchedLinks"],1)
        self.assertEqual(r["anchorsInMultipleKinds"],1)
        self.assertEqual(r["byKind"]["decline"]["includedUniqueAnchors"],1)
        self.assertEqual(r["byKind"]["surge"]["includedUniqueAnchors"],2)
        self.assertFalse(r["independentSampleVerified"])
        self.assertFalse(r["modelEligible"])
    def test_snapshot_mismatch(self):
        for key,value in (("source","other"),("calendar","other"),("ticker","SPX"),
                          ("observation_count",99)):
            p=copy.deepcopy(self.f);p[key]=value
            with self.assertRaises(ValueError):self.run_compare([self.e,p])
    def test_duplicate_mode_and_consent(self):
        with self.assertRaises(ValueError):self.run_compare([self.e,self.e])
        with self.assertRaises(ValueError):self.run_compare(consent=False)
        with self.assertRaises(ValueError):self.run_compare([])
    def test_missing_outcome_not_a_failed_recovery(self):
        self.p["sector"][4]["value"]=None
        r=self.run_compare()
        self.assertEqual(r["overall"]["excludedMatchedAnchors"],1)
        self.assertEqual(r["overall"]["includedUniqueAnchors"],1)
        self.assertEqual(r["overall"]["recoveredUniqueAnchors"],0)
        self.assertEqual(r["overall"]["descriptiveRecoveryPct"],0)
    def test_no_matching_or_complete_data_means_null(self):
        self.e["events"]=self.e["events"][1:]
        r=self.run_compare([self.e])
        self.assertEqual(r["overall"]["includedUniqueAnchors"],0)
        self.assertIsNone(r["overall"]["descriptiveRecoveryPct"])
        self.assertIsNone(r["overall"]["medianRelativeReturnPct"])
    def test_duplicate_kind_anchor_not_double_counted(self):
        row=copy.deepcopy(self.e["events"][0]);row["id"]="extra"
        self.e["events"].append(row)
        r=self.run_compare([self.e])
        self.assertEqual(r["byKind"]["decline"]["eventLinks"],3)
        self.assertEqual(r["byKind"]["decline"]["includedUniqueAnchors"],1)
        self.assertEqual(r["byKind"]["decline"]["duplicateMatchedLinks"],1)
