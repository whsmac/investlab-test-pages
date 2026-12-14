import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_sector_recovery_local import export_result, load_and_review
from test_phase2_sector_recovery_review import fixture

class LocalSectorExportTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.source = Path(self.tmp.name) / "input.json"
        self.dest = Path(self.tmp.name) / "output.json"
        self.source.write_text(json.dumps(fixture()), encoding="utf-8")

    def test_deterministic_private_output(self):
        options = dict(classification="synthetic", local_review_confirmed=True)
        a = export_result(self.source, self.dest, **options)
        b = Path(self.tmp.name) / "second.json"
        export_result(self.source, b, **options)
        self.assertEqual(self.dest.read_bytes(), b.read_bytes())
        self.assertEqual(a["inputSha256"], hashlib.sha256(self.source.read_bytes()).hexdigest())
        self.assertEqual(a["result"]["includedCount"], 3)
        self.assertEqual(a["visibility"], "private-local-only")
        for key in ("actualPerformanceVerified", "modelEligible", "sharedPublicationAllowed"):
            self.assertFalse(a[key])
        self.assertNotIn("driver", a)
        self.assertEqual(a["result"]["requests"], 0)
        self.assertEqual(a["result"]["databaseWrites"], 0)

    def test_permission_classification_and_no_overwrite(self):
        for kwargs in ({}, {"classification": "actual", "local_review_confirmed": True}):
            with self.assertRaises((TypeError, ValueError)):
                export_result(self.source, self.dest, **kwargs)
        self.assertFalse(self.dest.exists())
        options = dict(classification="user-supplied-unverified", local_review_confirmed=True)
        original = self.source.read_bytes()
        with self.assertRaises(ValueError):
            export_result(self.source, self.source, **options)
        self.assertEqual(original, self.source.read_bytes())
        self.dest.write_bytes(b"existing")
        with self.assertRaises(FileExistsError):
            export_result(self.source, self.dest, **options)
        self.assertEqual(self.dest.read_bytes(), b"existing")

    def test_duplicate_keys_nonfinite_and_invalid_packet(self):
        options = dict(classification="synthetic", local_review_confirmed=True)
        for data in ('{"format":1,"format":2}', '{"a":NaN}', '[]'):
            self.source.write_text(data, encoding="utf-8")
            with self.assertRaises(ValueError):
                load_and_review(self.source, **options)
        self.assertFalse(self.dest.exists())
