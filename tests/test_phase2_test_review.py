import copy
import itertools
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_test_review import BASE, evaluate, report


class TestReview(unittest.TestCase):
    def setUp(self):
        self.criteria = json.loads((BASE / "test-review-criteria.json").read_text())

    def test_all_sixteen_combinations(self):
        for count, core, tests, real in itertools.product([False, True], repeat=4):
            c = copy.deepcopy(self.criteria)
            c["coreScope"] = "confirmed"
            for key, passed in [("coreTests", tests), ("readOnlyRealData", real)]:
                c[key] = {"status": "passed" if passed else "held", "evidence": ["fixture"]}
            result = evaluate(c, 400 if count else 399, [True, core])
            ready = all([core, tests, real])
            self.assertEqual(result["personalTestReady"], ready)
            self.assertEqual("도달했습니다" in result["personalTestNotice"], ready)
            self.assertEqual(result["reviewEligible"], all([count, core, tests, real]))
            self.assertNotIn("deploymentApproved", result)
            self.assertNotIn("mainMergeApproved", result)

    def test_no_evidence_or_unconfirmed_list(self):
        c = self.criteria
        c["coreScope"] = "confirmed"
        c["coreTests"] = {"status": "passed", "evidence": []}
        c["readOnlyRealData"] = {"status": "passed", "evidence": ["fixture"]}
        self.assertFalse(evaluate(c, 587, [True])["personalTestReady"])
        c["coreTests"]["evidence"] = ["fixture"]
        self.assertFalse(evaluate(c, 587, [])["personalTestReady"])
        c["coreScope"] = "provisional"
        self.assertFalse(evaluate(c, 587, [True])["personalTestReady"])

    def test_snapshot_matches_ledger(self):
        _, content = report()
        self.assertEqual((BASE / "test-core-request-status.md").read_text(), content)
