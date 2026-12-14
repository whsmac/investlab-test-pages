"""Study-specific declaration and calculation regression, synthetic only."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_sector_recovery_local import load_and_review
from phase2_sector_source_declarations import KINDS
from test_phase2_sector_recovery_review import fixture

class SectorRequirementAuditTests(unittest.TestCase):
    def test_each_study_has_distinct_declarations_and_unverified_result(self):
        cases = [
            ("dollar-em", "index-points", None, [100,99,90], 5),
            ("yield-homebuilders", "percent-level", None, [5,4.9,4.5], 25),
            ("oil-consumer", "USD-per-barrel", "USD", [100,99,90], 5),
            ("credit-breadth", "percent-level", None, [5,4.9,4.5], 25),
        ]
        with tempfile.TemporaryDirectory() as d:
            src, manifest = Path(d)/"study.json", Path(d)/"manifest.json"
            for study, unit, currency, pattern, threshold in cases:
                with self.subTest(study=study):
                    p=fixture()
                    p["study"]=study
                    p["definitions"]["driverUnit"]=unit
                    p["plan"]["declineThreshold"]=threshold
                    for i,r in enumerate(p["driver"]):r["value"]=pattern[i%3]
                    kinds=KINDS[study]+("comparison-index",)
                    rows=[]
                    for i,role in enumerate(("driver","sector","benchmark")):
                        rows.append(dict(role=role,seriesId=p["definitions"][role+"Id"],
                          seriesKind=kinds[i],unit=unit if i==0 else "index-level",
                          currency=currency if i==0 else "USD",returnBasis=None if i==0 else "price",
                          sourceUrl=None,sourceSha256=None,version="synthetic-v1",
                          availabilityBasis="declared-observation-date",
                          observedFrom=p[role][0]["date"],observedTo=p[role][-1]["date"]))
                    m=dict(format="INVESTLAB_SECTOR_SOURCE_DECLARATIONS_V1",
                           classification="synthetic",series=rows)
                    src.write_text(json.dumps(p),encoding="utf-8")
                    manifest.write_text(json.dumps(m),encoding="utf-8")
                    opts=dict(classification="synthetic",local_review_confirmed=True,source_manifest=manifest)
                    r=load_and_review(src,**opts)
                    self.assertEqual(r["result"]["study"],study)
                    self.assertTrue(r["result"]["audit"][0]["signal"])
                    self.assertEqual(r["result"]["includedCount"],3)
                    self.assertFalse(r["sourceReview"]["sourceIdentityVerified"])
                    self.assertFalse(r["actualPerformanceVerified"])
                    self.assertFalse(r["modelEligible"])
                    m["series"][0]["seriesKind"]="real-treasury-yield" if study=="yield-homebuilders" else "different-unapproved-series"
                    manifest.write_text(json.dumps(m),encoding="utf-8")
                    with self.assertRaises(ValueError):load_and_review(src,**opts)

    def test_gap_register_never_claims_actual_results_or_manual_request(self):
        root=Path(__file__).resolve().parents[1]
        g=json.loads((root/"docs/phase2/sector-requirement-gap-audit-20261215.json").read_text(encoding="utf-8"))
        self.assertEqual({x["id"] for x in g["requirements"]},{"23-152","23-153","23-154","23-155"})
        for x in g["requirements"]:
            for key in ("actualInputVerified","calendarVerified","firstAvailableVerified","rightsVerified","modelEligible","manualRequestNow"):
                self.assertFalse(x[key])
            self.assertIsNone(x["empiricalResults"])
        self.assertFalse(g["automaticCollectionActivated"])
        self.assertFalse(g["actualCompletionVerified"])
