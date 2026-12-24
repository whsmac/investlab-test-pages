import copy
import itertools
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from phase2_test_review import BASE, evaluate, report, candidate_scope, read_candidate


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


class CandidateMatrix(unittest.TestCase):
    def setUp(self):
        self.entry = {"candidateSha": "a"*40, "status": "partial"}
        self.items = [("화면", "01"), ("기타", "02")]
        self.rows = [["a"*40, group, key, "one two", "three", ""] for group, key in self.items]

    def test_deduplicate_files_without_promoting_partial_checks(self):
        result = candidate_scope(self.entry, self.items, self.rows)
        self.assertEqual(result["testedFiles"], 3)
        self.assertEqual(result["requests"], 2)
        self.assertEqual(result["status"], "partial")

    def test_wrong_sha_missing_duplicate_unknown_and_empty(self):
        for column, value in [(0, "b"*40), (1, "다른 분야"), (2, "03")]:
            rows = copy.deepcopy(self.rows)
            rows[0][column] = value
            with self.assertRaises(ValueError):
                candidate_scope(self.entry, self.items, rows)
        for rows in [self.rows[:1], self.rows*2, [self.rows[0][:3]+["", "", ""], self.rows[1]]]:
            with self.assertRaises(ValueError):
                candidate_scope(self.entry, self.items, rows)

    def test_unconfirmed_never_counts_as_passed(self):
        self.rows[0][-1] = "pending"
        self.assertEqual(candidate_scope(self.entry, self.items, self.rows)["unconfirmedFiles"], 1)
        with self.assertRaises(ValueError):
            candidate_scope(dict(self.entry, status="passed"), self.items, self.rows)
        self.rows[0][-1] = "one"
        with self.assertRaises(ValueError):
            candidate_scope(self.entry, self.items, self.rows)

    def passed_entry(self):
        return dict(self.entry, status="passed", evidence=["run", "local-record"], results=[
            dict(sha="a"*40, source="actions", status="passed", evidence="run", files=["one", "two"]),
            dict(sha="a"*40, source="local", status="passed", evidence="local-record", files=["three"]),
        ])

    def test_only_same_candidate_and_linked_results_cover_matrix(self):
        entry = self.passed_entry()
        self.assertEqual(candidate_scope(entry, self.items, self.rows)["testedFiles"], 3)
        for field, value in [("sha", "b"*40), ("source", "local"), ("status", "failed"),
                             ("evidence", "unlinked"), ("files", ["one"]), ("files", []),
                             ("files", ["one", "two", "outside"])]:
            with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                changed = copy.deepcopy(entry)
                changed["results"][0][field] = value
                candidate_scope(changed, self.items, self.rows)

    def test_status_alone_and_missing_local_run_cannot_promote_candidate(self):
        entry = self.passed_entry()
        for results in [None, [], entry["results"][:1]]:
            with self.assertRaises(ValueError):
                candidate_scope(dict(entry, results=results), self.items, self.rows)

    def test_missing_matrix(self):
        with self.assertRaises(ValueError):
            read_candidate(self.entry, self.items)


class CandidateDraft(unittest.TestCase):
    def test_no_previous_credit_and_no_lost_pending_files(self):
        from phase2_candidate_draft import draft
        previous = [["a"*40, "화면", "01", "one", "two", "three"]]
        rows = draft("b"*40, [("화면", "01")], previous, {"one", "two", "three"})
        self.assertEqual(rows, [["b"*40, "화면", "01", "", "", "one three two"]])
        self.assertEqual(previous[0][0], "a"*40)

    def test_followup_files_required_in_candidate(self):
        from phase2_candidate_draft import draft
        args = ("b"*40, [("국면", "25-55")], [["a"*40, "국면", "25-55", "one", "", ""]])
        with self.assertRaises(ValueError):
            draft(*args, {"one"})
        files = {"one", "tests/phase2-warning-regime.test.mjs", "tests/warning-review.browser.test.mjs"}
        with self.assertRaisesRegex(ValueError, "warning-window-reference"):
            draft(*args, files)
        files.add("tests/warning-window-reference.test.mjs")
        row, = draft(*args, files)
        self.assertEqual(set(row[-1].split()), files)

    def test_pattern_experiments_require_calculation_and_browser_checks(self):
        from phase2_candidate_draft import ADDITIONS, draft
        args = ("b"*40, [("패턴", "19")], [["a"*40, "패턴", "19", "one", "", ""]])
        files = {"one"} | {f"tests/{name}.test.mjs" for name in ADDITIONS["19"]}
        for name in ("phase2-pattern-experiments", "pattern-advanced-factors.browser"):
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, name):
                draft(*args, files - {f"tests/{name}.test.mjs"})
        row, = draft(*args, files)
        self.assertEqual(row[3:5], ["", ""])
        self.assertEqual(set(row[-1].split()), files)

    def test_no_unpinned_branch_or_short_id(self):
        from phase2_candidate_draft import prepare
        for invalid in ("main", "HEAD", "a"*7, ""):
            with self.assertRaises(ValueError):
                prepare(invalid)


class CandidateProgress(unittest.TestCase):
    def setUp(self):
        self.sha = "a"*40
        self.matrix = [list("abcdef"), [self.sha, "화면", "01", "", "", "shared first"],
                       [self.sha, "화면", "02", "", "", "shared second"]]
        self.run = dict(sha=self.sha, source="actions", status="passed", evidence="job1",
                        files=["shared", "first"])

    def check(self, *runs):
        from phase2_candidate_draft import progress
        return progress(self.sha, self.matrix, list(runs))

    def test_shared_file_credited_once_and_mapped_to_both_requests(self):
        x = self.check(self.run, self.run)
        self.assertEqual(x["summary"]["testedFiles"], 2)
        self.assertEqual(x["pendingRequests"], [{"id": "02", "group": "화면", "files": ["second"]}])
        self.assertEqual(x["matrix"][2][3:], ["shared", "", "second"])
        self.assertEqual(self.matrix[2][3:], ["", "", "shared second"])

    def test_nonpass_wins_in_either_order(self):
        for status in ("skipped", "failed"):
            other = dict(self.run, status=status, files=["shared"], source="local")
            for runs in [(self.run, other), (other, self.run)]:
                x = self.check(*runs)
                self.assertEqual(x["failedOrSkipped"], ["shared"])
                self.assertEqual(len(x["pendingRequests"]), 2)
                self.assertEqual(x["summary"]["testedFiles"], 1)

    def test_no_automatic_promotion_even_with_full_coverage(self):
        x = self.check(self.run, dict(self.run, source="local", files=["second"], evidence="log2"))
        self.assertEqual(x["pendingRequests"], [])
        self.assertEqual(x["summary"]["status"], "partial")
        entry = dict(candidateSha=self.sha, status="passed", results=x["results"], evidence=["job1","log2"])
        self.assertEqual(candidate_scope(entry, [("화면","01"),("화면","02")], x["matrix"][1:])["testedFiles"], 3)

    def test_rejects_wrong_candidate_unlisted_files_or_missing_proof(self):
        for change in [dict(sha="b"*40), dict(files=["unknown"]), dict(files=[]),
                       dict(evidence=" "), dict(source="other"), dict(status="pending")]:
            with self.assertRaises(ValueError):
                self.check(dict(self.run, **change))
        self.matrix[1][3] = "old"
        with self.assertRaises(ValueError):
            self.check()
