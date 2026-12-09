import csv,io,unittest
from datetime import date,datetime,timezone
from scripts.long_risk_h41_history import parse,collect,SOURCE,URL,SERIES,DESCRIPTION

def fixture(rows,series=SERIES,description=DESCRIPTION,multiplier="1000000"):
    s=io.StringIO();w=csv.writer(s);w.writerows([
        ["Series Description",description,"Unrelated"],["Unit","Currency","Currency"],
        ["Multiplier",multiplier,"1"],["Currency","USD","USD"],
        ["Unique Identifier",series,"Other"],["Time Period",series,"Other"],
        *[[d,v,"1"] for d,v in rows]])
    return s.getvalue()
class H41History(unittest.TestCase):
    def setUp(self):
        self.rows=[("2002-12-18","900000"),("2002-12-25","910000")]
        self.now=datetime(2002,12,26,tzinfo=timezone.utc)
        self.policy={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{SOURCE:{"url":URL,"auto_collect":True,"approval_ref":"fixture only"}}}
    def test_exact_series_and_coverage(self):
        c=parse(fixture(self.rows),self.now.date())
        self.assertEqual(c["count"],2);self.assertTrue(c["full_history_candidate"])
    def test_wrong_definition(self):
        for kw in ({"series":"H41/H41/RESPPA_N.WW"},{"description":"gross assets"},{"multiplier":"1000000000"}):
            with self.subTest(kw=kw),self.assertRaises(ValueError):parse(fixture(self.rows,**kw),self.now.date())
    def test_bad_dates_and_values(self):
        for row in (("2002-12-18","1"),("2002-12-27","1"),("2002-12-24","1"),("2002-12-18","NaN")):
            with self.subTest(row=row),self.assertRaises(ValueError):parse(fixture(self.rows+[row]),self.now.date())
    def test_gap_and_stale(self):
        c=parse(fixture([("2002-12-18","1"),("2003-01-01","2")]),date(2003,1,2))
        self.assertEqual(c["internal_missing_weeks"],1);self.assertFalse(c["full_history_candidate"])
        self.assertFalse(parse(fixture(self.rows),date(2003,2,1))["full_history_candidate"])
    def test_missing_and_partial(self):
        c=parse(fixture([("2002-12-18",""),("2002-12-25","1")]),self.now.date())
        self.assertEqual(c["missing_cells"],1);self.assertFalse(c["full_history_candidate"])
    def test_policy_denial_and_no_value_output(self):
        p={"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}}
        def denied():raise AssertionError("must not fetch")
        self.assertEqual(collect(p,denied,self.now)["status"],"policy_blocked")
        r=collect(self.policy,lambda:fixture(self.rows),self.now)
        self.assertEqual(r["status"],"ok");self.assertFalse(r["backtest_eligible"])
        self.assertNotIn("900000",str(r));self.assertFalse(r["durable_store"])
