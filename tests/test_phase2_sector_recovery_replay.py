import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_sector_recovery_local import export_result
from phase2_sector_recovery_replay import replay_result
from test_phase2_sector_recovery_review import fixture
from test_phase2_sector_source_declarations import declarations

class SectorReplayTests(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.src = Path(self.t.name) / "source.json"
        self.archive = Path(self.t.name) / "archive.json"
        self.manifest = Path(self.t.name) / "manifest.json"
        self.p = fixture()
        self.src.write_text(json.dumps(self.p), encoding="utf-8")
        self.manifest.write_text(json.dumps(declarations(self.p)), encoding="utf-8")
        self.options = dict(classification="synthetic", local_review_confirmed=True,
                            source_manifest=self.manifest)
        export_result(self.src, self.archive, **self.options)

    def run_replay(self, **overrides):
        return replay_result(self.src, self.archive, **(self.options | overrides))

    def test_exact_replay_is_not_empirical_acceptance(self):
        original = self.archive.read_bytes()
        r = self.run_replay()
        self.assertTrue(r["replayMatched"])
        self.assertTrue(r["sameDeclaredStudyConditions"])
        self.assertEqual(r["changedSections"], [])
        self.assertEqual(r["archivedFileSha256"], hashlib.sha256(original).hexdigest())
        for k in ("independentReproductionVerified", "actualPerformanceVerified",
                  "matchedControlsVerified", "modelEligible", "sharedPublicationAllowed"):
            self.assertFalse(r[k])
        self.assertEqual(r["requests"], 0)
        self.assertEqual(r["databaseWrites"], 0)
        self.assertEqual(self.archive.read_bytes(), original)

    def test_changed_bytes_same_conditions(self):
        self.src.write_text(json.dumps(self.p, indent=2), encoding="utf-8")
        r = self.run_replay()
        self.assertFalse(r["replayMatched"])
        self.assertFalse(r["checks"]["inputBytesMatch"])
        self.assertTrue(r["sameDeclaredStudyConditions"])

    def test_changed_plan_not_comparable(self):
        self.p["plan"]["declineThreshold"] = 9
        self.src.write_text(json.dumps(self.p), encoding="utf-8")
        r = self.run_replay()
        self.assertFalse(r["replayMatched"])
        self.assertFalse(r["checks"]["planMatch"])
        self.assertFalse(r["sameDeclaredStudyConditions"])

    def test_missing_manifest_and_changed_version(self):
        r = self.run_replay(source_manifest=None)
        self.assertFalse(r["replayMatched"])
        self.assertFalse(r["checks"]["sourceDeclarationsMatch"])
        d = declarations(self.p)
        d["series"][0]["version"] = "synthetic-v2"
        self.manifest.write_text(json.dumps(d), encoding="utf-8")
        r = self.run_replay()
        self.assertFalse(r["replayMatched"])
        self.assertFalse(r["checks"]["sourceManifestBytesMatch"])
        self.assertFalse(r["sameDeclaredStudyConditions"])

    def test_tampered_flags_or_number_type_cannot_match(self):
        data = json.loads(self.archive.read_bytes())
        data["modelEligible"] = True
        data["result"]["requests"] = False
        self.archive.write_text(json.dumps(data), encoding="utf-8")
        r = self.run_replay()
        self.assertFalse(r["replayMatched"])
        self.assertIn("modelEligible", r["changedSections"])
        self.assertIn("result", r["changedSections"])
        self.assertFalse(r["modelEligible"])

    def test_invalid_archive_and_consent(self):
        with self.assertRaises(ValueError):
            self.run_replay(local_review_confirmed=False)
        for s in ('{"format":1,"format":2}', '{"a":1e999}', '[]'):
            self.archive.write_text(s, encoding="utf-8")
            with self.assertRaises(ValueError):
                self.run_replay()

    def test_legacy_without_manifest_has_unknown_source_match(self):
        legacy = self.archive.with_name("legacy.json")
        export_result(self.src, legacy, classification="synthetic", local_review_confirmed=True)
        r = replay_result(self.src, legacy, classification="synthetic", local_review_confirmed=True)
        self.assertTrue(r["replayMatched"])
        self.assertIsNone(r["checks"]["sourceDeclarationsMatch"])
        self.assertIsNone(r["sameDeclaredStudyConditions"])
