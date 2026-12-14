"""Synthetic joint rate tests; no original or empirical performance claim."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_sector_joint_rates import joint_review,NOMINAL_ID,RATE_ROLES
from test_phase2_sector_recovery_review import fixture

def packet():
    b=fixture()
    b["study"]="yield-homebuilders"
    b["definitions"].update(driverId=NOMINAL_ID,driverUnit="percent-level")
    b["plan"]["declineThreshold"]=25
    for row,value in zip(b["driver"],[5,4.9,4.5,5,4.9,4.8,5,4.9,4.5,5,5,5]):
        row["value"]=value
    def series(role,values):
        return {"seriesId":RATE_ROLES[role],"unit":"percent-level","rows":[
            {"date":d,"availableDate":d,"value":v} for d,v in zip(b["sessions"],values)]}
    return {"format":"INVESTLAB_JOINT_TREASURY_SECTOR_LOCAL_V1","classification":"synthetic",
            "base":b,"flatThresholdBp":1,
            "rateSeries":{"real10":series("real10",[1,1.1,1.2]*4),
                          "nominal2":series("nominal2",[4,4.1,4.2]*4)}}

class JointTreasurySectorTests(unittest.TestCase):
    def test_joint_changes_and_cohort_denominators(self):
        p=packet();r=joint_review(p,local_review_confirmed=True)
        self.assertEqual(r["plannedCount"],3)
        self.assertEqual(r["includedCount"],3)
        row=r["audit"][0]
        self.assertEqual(row["changesBp"],{"nominal10":-40,"real10":10,"spread10minus2":-50})
        self.assertEqual(row["directions"],{"nominal10":"down","real10":"up","spread10minus2":"down"})
        self.assertTrue(row["nominalPeakSignal"])
        self.assertEqual(row["rateDates"],p["base"]["sessions"][1:3])
        self.assertAlmostEqual(row["relativeReturnPct"],10)
        self.assertEqual(sum(x["n"] for x in r["cohorts"]),3)
        self.assertEqual({x["nominalPeakGroup"]:x["n"] for x in r["cohorts"]},{"peak-signal":2,"control":1})
        self.assertFalse(r["modelEligible"]);self.assertFalse(r["actualPerformanceVerified"])
        self.assertFalse(r["sharedPublicationAllowed"]);self.assertEqual(r["databaseWrites"],0)
    def test_late_missing_and_incomplete_do_not_enter_control(self):
        p=packet()
        p["rateSeries"]["real10"]["rows"][2]["availableDate"]=p["base"]["sessions"][3]
        p["rateSeries"]["nominal2"]["rows"][5]["value"]=None
        p["base"]["plan"]["cutoff"]=p["base"]["sessions"][11]
        r=joint_review(p,local_review_confirmed=True)
        self.assertEqual(r["coverage"],{"rate-missing-or-late":2,"base-excluded":1})
        self.assertEqual(r["includedCount"],0);self.assertEqual(r["cohorts"],[])
        self.assertTrue(all(x["relativeReturnPct"] is None for x in r["audit"]))
    def test_explicit_consent_schema_identity_and_duplicate(self):
        p=packet()
        with self.assertRaises(ValueError):joint_review(p)
        for mutate in (lambda q:q.update(classification="verified"),
            lambda q:q["base"]["definitions"].update(driverId=RATE_ROLES["real10"]),
            lambda q:q["rateSeries"]["real10"].update(seriesId=RATE_ROLES["nominal2"]),
            lambda q:q["rateSeries"]["nominal2"].update(unit="bp"),
            lambda q:q["rateSeries"]["real10"]["rows"].append(q["rateSeries"]["real10"]["rows"][0]),
            lambda q:q.update(flatThresholdBp=-1)):
            q=copy.deepcopy(p);mutate(q)
            with self.assertRaises(ValueError):joint_review(q,local_review_confirmed=True)
    def test_flat_boundary_and_no_future_rate_peeking(self):
        p=packet();p["flatThresholdBp"]=40
        r=joint_review(p,local_review_confirmed=True)
        self.assertEqual(r["audit"][0]["directions"],{"nominal10":"flat","real10":"flat","spread10minus2":"down"})
        p["rateSeries"]["real10"]["rows"][3]["value"]=99
        self.assertEqual(joint_review(p,local_review_confirmed=True)["audit"][0],r["audit"][0])
