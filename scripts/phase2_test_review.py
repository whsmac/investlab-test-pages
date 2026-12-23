"""Read local records only. This tool never deploys or changes acceptance."""
import argparse
import csv
import json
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
