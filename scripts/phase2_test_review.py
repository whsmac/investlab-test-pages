"""Read local records only. This tool never deploys or changes acceptance."""
import argparse
import csv
import json
import re
from pathlib import Path

BASE = Path(__file__).resolve().parents[1] / "docs" / "phase2"


def evaluate(criteria, completed, core):
    def proven(key):
        entry = criteria[key]
        evidence = entry["evidence"]
        return (entry["status"] == "passed" and isinstance(evidence, list)
                and bool(evidence) and all(isinstance(x, str) and x.strip() for x in evidence))

    checks = {
        "development": completed >= max(400, criteria["minimumDevelopment"]),
        "coreRequests": criteria["coreScope"] == "confirmed" and bool(core) and all(core),
        "coreTests": proven("coreTests"),
        "readOnlyRealData": proven("readOnlyRealData"),
    }
    ready = checks["coreRequests"] and checks["coreTests"] and checks["readOnlyRealData"]
    return {
        "checks": checks,
        "personalTestReady": ready,
        "personalTestNotice": "실사용 테스트 가능 단계에 도달했습니다." if ready else "실사용 테스트 준비 미완료",
        "reviewEligible": ready and checks["development"],
    }


def verify_candidate_results(entry, actions, local):
    """Bind each passed test file to a cited run on the pinned revision."""
    evidence = entry.get("evidence")
    runs = entry.get("results")
    if not isinstance(evidence, list) or not isinstance(runs, list) or not runs:
        raise ValueError("핵심 시험 후보별 실행 결과 누락")
    expected = {"actions": actions, "local": local}
    covered = {key: set() for key in expected}
    for run in runs:
        if (not isinstance(run, dict) or run.get("sha") != entry["candidateSha"]
                or run.get("status") != "passed" or run.get("source") not in ("actions", "local")):
            raise ValueError("핵심 시험 결과의 후보 버전·통과 상태·실행 경로 확인 필요")
        ref = run.get("evidence")
        files = run.get("files")
        if (not isinstance(ref, str) or not ref.strip() or ref not in evidence
                or not isinstance(files, list) or not files
                or not all(isinstance(f, str) and f.strip() for f in files)):
            raise ValueError("핵심 시험 결과 근거 또는 파일 연결 누락")
        covered[run["source"]].update(files)
    if covered != expected:
        raise ValueError("핵심 시험표와 후보별 통과 파일 불일치")


def candidate_scope(entry, items, rows):
    """Check the pinned matrix without attributing later runs to the candidate."""
    sha = entry.get("candidateSha")
    if not isinstance(sha, str) or not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("핵심 시험 후보 SHA 확인 필요")
    expected = set(items)
    seen, actions, local, pending = set(), set(), set(), set()
    for row in rows:
        if len(row) != 6 or row[0] != sha:
            raise ValueError("핵심 시험표 후보 버전 불일치")
        key = tuple(row[1:3])
        if key in seen or key not in expected:
            raise ValueError("핵심 시험표 요청 중복 또는 범위 불일치")
        seen.add(key)
        if not any(cell.strip() for cell in row[3:]):
            raise ValueError("핵심 시험 연결 누락")
        for files, cell in zip((actions, local, pending), row[3:]):
            files.update(cell.split())
    if not seen or seen != expected:
        raise ValueError("핵심 시험표 요청 누락")
    if pending & (actions | local) or (pending and entry["status"] == "passed"):
        raise ValueError("핵심 시험 실행 미확인 파일과 결과 불일치")
    if entry["status"] == "passed":
        verify_candidate_results(entry, actions, local)
    return {"sha": sha, "requests": len(seen), "actionsFiles": len(actions),
            "localFiles": len(local), "testedFiles": len(actions | local),
            "unconfirmedFiles": len(pending), "status": entry["status"]}


def read_candidate(entry, items):
    # A final matrix can be pinned independently of historical partial evidence.
    paths = [entry["matrix"]] if entry.get("matrix") else entry.get("partialEvidence", [])
    matrices = [name for name in paths if name.endswith(".csv")]
    if len(matrices) != 1 or not all((BASE / name).is_file() for name in paths):
        raise ValueError("핵심 시험표 및 후보 근거 확인 필요")
    with (BASE / matrices[0]).open(encoding="utf-8", newline="") as f:
        rows = csv.reader(f)
        if next(rows, [])[:3] != ["후보 SHA", "분야", "요구사항 ID"]:
            raise ValueError("핵심 시험표 머리글 확인 필요")
        return candidate_scope(entry, items, rows)


def report():
    def read(name):
        return json.loads((BASE / name).read_text(encoding="utf-8"))

    criteria = read("test-review-criteria.json")
    ledger = read("completion-first-verified-local-20261215.json")
    verified = {x["id"] for x in ledger["verified"] if x["developmentCompletion"] == "verified"}
    with (BASE / "completion-first-acceleration-queue-20261218.csv").open(encoding="utf-8") as f:
        rows = list(csv.reader(f))[1:]
    queue = {r[1]: r[4] for r in rows}
    with (BASE / "requirements-traceability.csv").open(encoding="utf-8") as f:
        titles = {r[0]: r[2].split(";")[0] for r in list(csv.reader(f))[1:]}
    if (len(rows) != 587 or len(queue) != 587 or set(queue) != set(titles)
            or verified != {k for k, v in queue.items() if v == "P0-verified"}
            or len(verified) != len(ledger["verified"])
            or len(verified) != ledger["counts"]["developmentCompletionVerified"]):
        raise ValueError("요구사항·원장·대기열 불일치")
    items = [(group, key) for group, ids in criteria["coreRequests"].items() for key in ids]
    if len({key for _, key in items}) != len(items):
        raise ValueError("핵심 수정요청 중복")
    core = [key in verified for _, key in items]
    status = evaluate(criteria, len(verified), core)
    status["coreCandidate"] = read_candidate(criteria["coreTests"], items)
    status.update(completed=len(verified), coreCompleted=sum(core), coreTotal=len(items))
    lines = ["# TEST 핵심 수정요청별 개발 상태", "",
             "목록 상태 · " + criteria["coreScope"] + " · 개발 완료 " + str(sum(core)) + "건 / " + str(len(items)) + "건. 운영수용과 배포 승인은 별도다.",
             "", "|분야|ID|수정요청 요약|개발 판정|분류|", "|---|---|---|---|---|"]
    for group, key in items:
        title = titles[key].replace("|", "／").replace("\n", " ")
        state = "완료" if key in verified else "보류" if key in {"23-183","23-184","23-217"} else "미완료"
        lines.append(f"|{group}|{key}|{title}|{state}|{queue[key][:2]}|")
    return status, "\n".join(lines) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh-list", action="store_true")
    args = parser.parse_args()
    status, content = report()
    if args.refresh_list:
        (BASE / "test-core-request-status.md").write_text(content, encoding="utf-8")
    print(json.dumps(status, ensure_ascii=False))
