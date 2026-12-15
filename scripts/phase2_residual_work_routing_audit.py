"""Check routing against the frozen requirement registry; no network or writes."""
import csv
import hashlib
import json
from pathlib import Path

def audit(root):
    root = Path(root)
    doc = root / "docs/phase2"
    route = json.loads((doc / "residual-work-routing-20261215.json").read_text())
    plan = json.loads((doc / "residual-priority-checkpoint-20261215.json").read_text())
    with (doc / "requirements-traceability.csv").open(newline="", encoding="utf-8") as f:
        rows = list(csv.reader(f))[1:]
    assert len(rows) == 587 and all(len(x) == 14 for x in rows)
    by = {x[0]: x for x in rows}
    assert len(by) == 587
    assert {s: sum(x[7] == s for x in rows) for s in ["부분 구현","미확인","대체됨"]} == {"부분 구현":535,"미확인":51,"대체됨":1}
    assert all(x[13] != "완료" for x in rows)
    expected = {i["id"]: g["id"] for g in plan["groups"] for i in g["items"]}
    actual = {i["id"]: i["group"] for i in route["items"]}
    assert len(route["items"]) == len(actual) == 51
    assert actual == expected and set(actual) == {x[0] for x in rows if x[7] == "미확인"}
    counts = {}
    for i in route["items"]:
        row = by[i["id"]]
        refs = list(dict.fromkeys(x.strip() for x in row[6].split(";") if x.strip().startswith(("src/","scripts/","tests/","supabase/"))))
        assert i["recordedCodeRefs"] == refs and i["remaining"] == row[12]
        assert i["locatedRefs"] == [x for x in refs if x in route["locatedBlobRefs"]]
        assert i["actualComplete"] is False and i["status"] == "미확인"
        counts[i["route"]] = counts.get(i["route"],0) + 1
    assert counts == route["routeCounts"]
    assert len(route["locatedBlobRefs"]) == 20
    for path, sha in route["locatedBlobRefs"].items():
        raw = (root / path).read_bytes()
        assert hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest() == sha
    idx = json.loads((doc / "recovered-index-scope-20261215.json").read_text())
    official = json.loads((doc / "official-acquisition-result-20261215.json").read_text())
    assert route["sourceGates"]["indexCommonDates"] == idx["commonDates"] == 5032
    assert route["sourceGates"]["officialOriginalFilesAcquired"] == official["originalFilesAcquired"] == 0
    assert all(route[k] is False for k in ("actualCompletionVerified","modelEligible","operationsAuthorized"))
    assert route["operationalDeferred"] == plan["operationalDeferred"] == 57
    return counts

if __name__ == "__main__":
    print(json.dumps(audit(Path(__file__).resolve().parents[1]), ensure_ascii=False))
