"""Synthetic-only joint monthly unemployment / rate / sector tests."""
import copy
import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"scripts"))
from phase2_sector_joint_labor_rates import labor_rate_review
from test_phase2_sector_joint_rates import packet as rate_packet

def packet():
    def row(p,v,pub):
        return {"period":p,"edition":1,"value":v,"publishedDate":pub,"availableDate":pub,"sourceVersion":"synthetic-v1"}
    return {"format":"INVESTLAB_LABOR_TREASURY_SECTOR_LOCAL_V1","joint":rate_packet(),"monthLag":2,"flatThresholdPp":0.1,
            "unemployment":{"seriesId":"LNS14000000","provider":"BLS","basis":"civilian U-3","unit":"percent-level","seasonalAdjustment":"SA","frequency":"monthly","rows":[row("2023-10",4.0,"2023-11-03"),row("2023-11",4.2,"2023-12-08")]}}

class JointLaborRateTests(unittest.TestCase):
    def run_review(self,p):return labor_rate_review(p,local_review_confirmed=True)
    def test_joint_direction_and_repeat_denominators(self):
        x=self.run_review(packet());self.assertEqual(x["includedCount"],3)
        self.assertEqual(x["uniqueLaborPeriodPairs"],1);self.assertEqual(x["repeatedLaborPairAnchors"],2)
        a=x["audit"][0];self.assertEqual(a["laborPeriods"],["2023-10","2023-11"])
        self.assertEqual(a["unemploymentChangePp"],0.2);self.assertEqual(a["unemploymentDirection"],"up")
        self.assertEqual(a["rateChangesBp"],{"nominal10":-40,"real10":10,"spread10minus2":-50})
        self.assertAlmostEqual(a["relativeReturnPct"],10)
        self.assertEqual(sum(c["n"] for c in x["cohorts"]),3)
        self.assertFalse(x["actualPerformanceVerified"]);self.assertFalse(x["independentSampleVerified"]);self.assertFalse(x["modelEligible"]);self.assertFalse(x["sharedPublicationAllowed"])
    def test_late_revision_and_future_revision(self):
        p=packet();rows=p["unemployment"]["rows"];first=self.run_review(p)["audit"][0]
        rows.append(dict(rows[1],edition=2,value=7,publishedDate="2024-02-02",availableDate="2024-02-02",sourceVersion="future"))
        self.assertEqual(self.run_review(p)["audit"][0],first)
        rows[-1].update(publishedDate="2024-01-02",availableDate="2024-01-05")
        x=self.run_review(p);self.assertEqual(x["audit"][0]["status"],"labor-excluded");self.assertIn("availability-missing-or-late",x["audit"][0]["laborStatus"]);self.assertIsNone(x["audit"][0]["relativeReturnPct"])
        self.assertEqual(x["audit"][1]["unemploymentChangePp"],3)
    def test_no_month_fallback_and_no_invalid_controls(self):
        p=packet();p["unemployment"]["rows"].pop()
        x=self.run_review(p);self.assertEqual(x["includedCount"],0);self.assertEqual(x["coverage"],{"labor-excluded":3});self.assertEqual(x["cohorts"],[])
        p=packet();p["joint"]["rateSeries"]["real10"]["rows"][2]["value"]=None
        self.assertEqual(self.run_review(p)["audit"][0]["status"],"joint-excluded")
    def test_schema_consent_and_bounds(self):
        with self.assertRaises(ValueError):labor_rate_review(packet())
        for mutate in (lambda p:p.update(monthLag=0),lambda p:p["unemployment"].update(seriesId="UNRATE"),lambda p:p["unemployment"].update(seasonalAdjustment="NSA"),lambda p:p["unemployment"]["rows"][0].update(value=101),lambda p:p["unemployment"]["rows"][0].update(publishedDate="2023-10-31"),lambda p:p["unemployment"]["rows"].append(copy.deepcopy(p["unemployment"]["rows"][0]))):
            p=packet();mutate(p)
            with self.assertRaises(ValueError):self.run_review(p)
