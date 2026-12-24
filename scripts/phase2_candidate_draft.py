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
    "15": ["fixed-review-read", "market-inflection-history", "market-overview.browser", "model-review.browser"],
    "16": ["phase2-forecast-paired", "forecast-view.browser", "phase2-derivative-evidence", "pattern-research.browser"],
    "19": ["phase2-pattern-experiments", "pattern-advanced-factors.browser", "phase2-pattern-performance", "forecast-view.browser", "forecast-knowledge-case", "pattern-reopen-context", "shared-hypothesis-history-review", "shared-hypothesis-verification-review", "shared-knowledge-demo.browser"],
    "23-84": ["shared-knowledge-demo.browser", "shared-hypothesis-contribution"],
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


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("사용법 · python scripts/phase2_candidate_draft.py <후보 전체 SHA>")
    csv.writer(sys.stdout, lineterminator="\n").writerows(prepare(sys.argv[1]))
