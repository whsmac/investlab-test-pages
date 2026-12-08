import unittest
from datetime import date,timedelta
from scripts.long_risk_forward_eval import evaluate
def fixture():
    days=[(date(2026,1,1)+timedelta(days=i)).isoformat() for i in range(17)]
    prices={d:{"close_units":100,"available_at":d+"T20:00:00+00:00"} for d in days}
    # Six nonoverlapping two-session decisions: TP, FP, FN, TN, unknown, censored.
    decisions=[]
    for j,status in enumerate(("candidate","candidate","outside_tail","outside_tail","unknown","candidate")):
        i=j*3;d=days[i]
        if j in (0,2,4):prices[days[i+1]]["close_units"]=80
        s={"status":status,"observed_at":d,"available_at":d+"T19:00:00+00:00","availability_verified":True}
        decisions.append({"session":d,"decided_at":d+"T21:00:00+00:00","domains":{"credit":s}})
    return {"format":"INVESTLAB_SYNTHETIC_EVAL_V1","synthetic":True,"config":{"horizon_sessions":2,"loss_threshold_bps":1000,"min_candidate_domains":1,"domains":["credit"]},"calendar":days,"prices":prices,"evaluation_as_of":"2026-01-17T23:00:00+00:00","decision_calendar":[r["session"] for r in decisions],"decisions":decisions}
class ForwardTests(unittest.TestCase):
    def test_counts(self):
        r=evaluate(fixture());self.assertEqual(r["counts"],{"TP":1,"FP":1,"FN":1,"TN":1,"unscored_unknown":1,"censored":1});self.assertEqual(r["precision"],.5);self.assertEqual(r["recall"],.5)
    def test_future_signal(self):
        p=fixture();p["decisions"][0]["domains"]["credit"]["available_at"]="2026-01-02T00:00:00+00:00"
        with self.assertRaises(ValueError):evaluate(p)
    def test_unverified(self):
        p=fixture();p["decisions"][0]["domains"]["credit"]["availability_verified"]=False
        with self.assertRaises(ValueError):evaluate(p)
    def test_missing_decision(self):
        p=fixture();p["decisions"].pop()
        with self.assertRaises(ValueError):evaluate(p)
    def test_missing_price_censored(self):
        p=fixture();del p["prices"][p["calendar"][1]];self.assertEqual(evaluate(p)["counts"]["censored"],2)
    def test_no_real_input(self):
        p=fixture();p["synthetic"]=False
        with self.assertRaises(ValueError):evaluate(p)
    def test_unknown_can_still_warn(self):
        p=fixture();p["config"]["domains"].append("rates")
        for r in p["decisions"]:r["domains"]["rates"]={"status":"unknown"}
        self.assertEqual(evaluate(p)["rows"][0]["prediction"],"warning")
        self.assertEqual(evaluate(p)["rows"][2]["prediction"],"unknown")
