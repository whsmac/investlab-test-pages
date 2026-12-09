import unittest
from scripts.long_risk_normalized import normalize,validate,describe,compare_versions,collect,DEL,SLOOS,M2,M2_KEY,SOURCE_KEYS
from scripts.long_risk_archive import digest
def sample(source=DEL):
    return {k:[[f"{y}-{m:02d}-01",float(y-2000)] for y in range(2020,2027) for m in (1,4,7,10) if (y,m)<=(2026,7)] for k in SOURCE_KEYS[source]}
def snap(values=None,source=DEL,ts="2026-12-09T00:00:00+00:00"):
    return normalize(source,values if values is not None else sample(source),ts,"a"*64)
class NormalizedTests(unittest.TestCase):
    def test_exact_contract(self):
        x=snap();self.assertEqual(validate(x),x);self.assertIsNone(x["first_available_at"]);self.assertFalse(x["backtest_eligible"])
        self.assertEqual(len(describe(x)),5)
    def test_missing_extra_series(self):
        v=sample();v.pop(next(iter(v)))
        with self.assertRaises(ValueError):snap(v)
    def test_duplicate_and_range(self):
        v=sample();k=next(iter(v));v[k].append(v[k][-1])
        with self.assertRaises(ValueError):snap(v)
        v=sample();k=next(iter(v));v[k][-1][1]=101
        with self.assertRaises(ValueError):snap(v)
    def test_invalid_period(self):
        v=sample();k=next(iter(v));v[k][0][0]="2020-02-01"
        with self.assertRaises(ValueError):snap(v)
    def test_rehashed_metadata_tamper(self):
        x=snap();k=next(iter(x["series"]));x["series"][k]["unit"]="USD"
        x["content_hash"]=digest({k:v for k,v in x.items() if k!="content_hash"})
        with self.assertRaises(ValueError):validate(x)
    def test_m2_definition_hold(self):
        x=snap({M2_KEY:[["2026-10-01",1234]]},M2)
        self.assertEqual(describe(x)[M2_KEY]["reason"],"definition_comparability_pending")
    def test_stale_and_baseline(self):
        self.assertTrue(all(r["reason"]=="period_label_age_exceeded" for r in describe(snap(ts="2027-01-01T00:00:00+00:00")).values()))
        v={k:[["2026-10-01",1.0]] for k in SOURCE_KEYS[DEL]}
        self.assertTrue(all(r["reason"]=="insufficient_baseline" for r in describe(snap(v)).values()))
    def test_revision_and_absence(self):
        old=snap();v=sample();k=next(iter(v));v[k][0][1]+=1;v[k].pop(1)
        r=compare_versions(old,snap(v,ts="2026-12-10T00:00:00+00:00"))[k]
        self.assertEqual(r["changed"],1);self.assertEqual(r["absent_from_new_version"],1)
    def test_failed_denominator(self):
        r=collect({"format":"INVESTLAB_RISK_SOURCE_POLICY_V1","sources":{}},lambda _:self.fail("network"))
        self.assertEqual(r["tracked"],12);self.assertEqual(r["status_counts"],{"unknown":12})
    def test_sloos_semantics(self):
        x=snap(sample(SLOOS),SLOOS);self.assertEqual(x["document_release_date"],"2026-11-02")
        self.assertTrue(all(v["period_type"]=="survey_quarter_label" for v in x["series"].values()))
