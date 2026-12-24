"""Prepare an unexecuted test matrix for a commit present in the local clone."""
import csv
import json
import re
import subprocess
import sys

from phase2_test_review import BASE, candidate_scope

# Additional coverage since the historical 2866 matrix. Retain previous mappings.
ADDITIONS = {
    "10": ["phase2-chart-coverage", "phase2-regime-direction.browser"],
    "14": ["overview-risk-review", "overview-risk-review.browser"],
    "15": ["fixed-review-read", "market-inflection-history", "market-overview.browser", "model-review.browser", "macro-research.browser", "index-operations", "index-forward-protocol", "pattern-research.browser"],
    "16": ["phase2-forecast-paired", "forecast-view.browser", "phase2-derivative-evidence", "pattern-research.browser"],
    "19": ["phase2-pattern-experiments", "pattern-advanced-factors.browser", "phase2-pattern-performance", "forecast-view.browser", "forecast-knowledge-case", "pattern-reopen-context", "shared-hypothesis-history-review", "shared-hypothesis-verification-review", "shared-knowledge-demo.browser"],
    "23-84": ["shared-knowledge-demo.browser", "shared-hypothesis-contribution", "phase2-research-adoption-ledger", "phase2-signal-holdout-contribution", "phase2-warning-review", "warning-review.browser"],
    "20-5": ["phase2-pattern-replay"],
    "23-45": ["phase2-move-cluster-audit"],
    "25-50": ["shared-event-research-candidates", "common-alert-review", "institution-publication-events.browser"],
    "25-53": ["phase2-warning-review", "shared-directional-forecast-candidate", "shared-directional-tracking", "shared-directional-rule-review", "warning-review.browser"],
    "25-54": ["phase2-warning-review", "shared-directional-forecast-candidate", "shared-directional-tracking", "shared-directional-rule-review", "warning-review.browser"],
    "25-55": ["warning-window-reference", "phase2-warning-regime", "warning-review.browser"],
    "27-29": ["phase2-institution-original-list.browser", "phase2-institution-collection-privacy.browser"],
}


def draft(sha, items, previous, available):
    rows = []
    for row in previous:
        files = set(" ".join(row[3:]).split())
        files.update(f"tests/{name}.test.mjs" for name in ADDITIONS.get(row[2], []))
        missing = files - available
        if missing:
            raise ValueError("후보에 시험 파일 없음 · " + ", ".join(sorted(missing)))
        rows.append([sha, row[1], row[2], "", "", " ".join(sorted(files))])
    candidate_scope({"candidateSha": sha, "status": "partial"}, items, rows)
    return rows


def prepare(sha):
    if not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("후보 커밋 전체 SHA 필요")
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=BASE.parents[1], text=True)

    if git("cat-file", "-t", sha).strip() != "commit":
        raise ValueError("커밋만 지정 가능")
    available = set(git("ls-tree", "-r", "--name-only", sha, "--", "tests").splitlines())
    criteria = json.loads((BASE / "test-review-criteria.json").read_text(encoding="utf-8"))
    items = [(group, key) for group, ids in criteria["coreRequests"].items() for key in ids]
    entry = criteria["coreTests"]
    paths = [entry["matrix"]] if entry.get("matrix") else entry["partialEvidence"]
    matrix, = [name for name in paths if name.endswith(".csv")]
    with (BASE / matrix).open(encoding="utf-8", newline="") as stream:
        header, *previous = csv.reader(stream)
    if header[:3] != ["후보 SHA", "분야", "요구사항 ID"] or len(header) != 6:
        raise ValueError("기존 시험표 머리글 확인 필요")
    candidate_scope(entry, items, previous)
    return [header, *draft(sha, items, previous, available)]


def progress(sha, matrix, runs):
    """Reconcile cited file results against a fresh draft, without granting approval."""
    header, *rows = matrix
    items = [tuple(r[1:3]) for r in rows]
    partial = {"candidateSha": sha, "status": "partial"}
    candidate_scope(partial, items, rows)
    if any(r[3].strip() or r[4].strip() for r in rows):
        raise ValueError("새 후보의 미실행 시험표 필요")
    scope = {name for r in rows for name in r[5].split()}
    passed = {"actions": set(), "local": set()}
    blocked = set()
    if not isinstance(runs, list):
        raise ValueError("실행 결과 목록 필요")
    for r in runs:
        if (not isinstance(r, dict) or r.get("sha") != sha
                or r.get("source") not in ("actions", "local")
                or r.get("status") not in ("passed", "failed", "skipped")
                or not isinstance(r.get("evidence"), str) or not r["evidence"].strip()):
            raise ValueError("후보 SHA·실행 경로·상태·근거 확인 필요")
        files = r.get("files")
        if (not isinstance(files, list) or not files
                or not all(isinstance(f, str) and f in scope for f in files)):
            raise ValueError("후보 시험표 범위에 있는 파일만 지정하세요")
        target = passed[r["source"]] if r["status"] == "passed" else blocked
        target.update(files)
    # A contradictory record is unresolved, regardless of input ordering.
    for group in passed.values():
        group.difference_update(blocked)
    remaining = scope - passed["actions"] - passed["local"]
    linked, pending = [], []
    for row in rows:
        files = set(row[5].split())
        linked.append(row[:3] + [" ".join(sorted(files & group)) for group in
                                 (passed["actions"], passed["local"], remaining)])
        if files & remaining:
            pending.append({"group": row[1], "id": row[2], "files": sorted(files & remaining)})
    counts = candidate_scope(partial, items, linked)
    return {"summary": counts, "pendingRequests": pending, "failedOrSkipped": sorted(blocked),
            "matrix": [header, *linked], "results": runs}


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="후보 시험표 초안과 동일 커밋 실행 근거 대조")
    parser.add_argument("sha")
    parser.add_argument("--results", type=argparse.FileType("r", encoding="utf-8"),
                        help="실행 결과 JSON 배열을 대조하고 미확인 요구사항을 표시")
    args = parser.parse_args()
    matrix = prepare(args.sha)
    if args.results is None:
        csv.writer(sys.stdout, lineterminator="\n").writerows(matrix)
    else:
        with args.results as stream:
            print(json.dumps(progress(args.sha, matrix, json.load(stream)), ensure_ascii=False))
