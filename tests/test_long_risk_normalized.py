import unittest
from scripts.long_risk_normalized import normalize,validate,describe,compare_versions,collect,DEL,SLOOS,M2,M2_KEY,SOURCE_KEYS,period_reference
from scripts.long_risk_archive import digest
from datetime import date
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
        self.assertTrue(all(r["reason"]=="period_reference_age_exceeded" for r in describe(snap(ts="2027-02-15T00:00:00+00:00")).values()))
        v={k:[["2026-07-01",1.0]] for k in SOURCE_KEYS[DEL]}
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

    def test_closed_quarter_age(self):
        x=snap()
        for r in describe(x).values():
            self.assertEqual(r["age_reference"],"2026-09-30")
            self.assertEqual(r["age_days"],70)
            self.assertNotEqual(r["status"],"unknown")
    def test_incomplete_aggregate_period(self):
        v={k:[["2026-10-01",1.0]] for k in SOURCE_KEYS[DEL]}
        with self.assertRaises(ValueError):snap(v)
        with self.assertRaises(ValueError):snap({M2_KEY:[["2026-12-01",1234]]},M2)
    def test_survey_current_quarter_not_incomplete_aggregate(self):
        v={k:[["2026-10-01",1.0]] for k in SOURCE_KEYS[SLOOS]}
        r=describe(snap(v,SLOOS))
        self.assertTrue(all(x["age_reference_type"]=="survey_label_start" and x["age_reference"]=="2026-10-01" for x in r.values()))
    def test_survey_label_after_document(self):
        v={k:[["2027-01-01",1.0]] for k in SOURCE_KEYS[SLOOS]}
        with self.assertRaises(ValueError):snap(v,SLOOS,ts="2027-02-15T00:00:00+00:00")
    def test_leap_month_reference(self):
        self.assertEqual(period_reference(date(2024,2,1),"month_label"),(date(2024,2,29),"month_end"))
