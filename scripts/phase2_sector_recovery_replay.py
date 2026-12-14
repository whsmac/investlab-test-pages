"""Private offline replay of an archived sector study result; never publish or activate."""
import argparse
import hashlib
import json
from pathlib import Path

from phase2_sector_recovery_local import (
    MAX_BYTES, KINDS, load_and_review, unique_object, reject_constant,
)

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"), allow_nan=False).encode("utf-8")

def same(a, b):
    return canonical(a) == canonical(b)

def archived_result(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    if not raw or len(raw) > MAX_BYTES:
        raise ValueError("archive byte limit")
    value = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_object,
                       parse_constant=reject_constant)
    if (not isinstance(value, dict)
            or value.get("format") != "INVESTLAB_SECTOR_RECOVERY_LOCAL_RESULT_V1"
            or value.get("visibility") != "private-local-only"
            or value.get("classification") not in KINDS
            or not isinstance(value.get("definitions"), dict)
            or not isinstance(value.get("result"), dict)
            or not isinstance(value["result"].get("plan"), dict)
            or ("sourceReview" in value and not isinstance(value["sourceReview"], dict))):
        raise ValueError("private local archive schema")
    canonical(value)  # Also rejects overflowed floats anywhere in the archive.
    return raw, value

def replay_result(source, archive, *, classification, local_review_confirmed=False,
                  source_manifest=None):
    if local_review_confirmed is not True:
        raise ValueError("explicit local review permission required")
    raw, saved = archived_result(archive)
    fresh = load_and_review(source, classification=classification,
                            local_review_confirmed=True, source_manifest=source_manifest)
    left, right = saved.get("sourceReview"), fresh.get("sourceReview")
    declared_match = (None if left is None and right is None else
                      left is not None and right is not None
                      and same(left.get("declarations"), right.get("declarations")))
    manifest_match = (None if left is None and right is None else
                      left is not None and right is not None
                      and same(left.get("manifestSha256"), right.get("manifestSha256")))
    checks = {
        "classificationMatch": same(saved["classification"], fresh["classification"]),
        "studyMatch": same(saved["result"].get("study"), fresh["result"]["study"]),
        "definitionsMatch": same(saved["definitions"], fresh["definitions"]),
        "planMatch": same(saved["result"]["plan"], fresh["result"]["plan"]),
        "sourceDeclarationsMatch": declared_match,
        "sourceManifestBytesMatch": manifest_match,
        "inputBytesMatch": same(saved.get("inputSha256"), fresh["inputSha256"])
                           and same(saved.get("inputBytes"), fresh["inputBytes"]),
    }
    differences = sorted(k for k in set(saved) | set(fresh)
                         if k not in saved or k not in fresh or not same(saved[k], fresh[k]))
    matches = not differences
    return {
        "format": "INVESTLAB_SECTOR_RECOVERY_REPLAY_V1",
        "classification": classification,
        "visibility": "private-local-only",
        "archivedFileSha256": hashlib.sha256(raw).hexdigest(),
        "recomputedCanonicalSha256": hashlib.sha256(canonical(fresh)).hexdigest(),
        "replayMatched": matches,
        "changedSections": differences,
        "checks": checks,
        "sameDeclaredStudyConditions": all(checks[k] is True for k in
            ("classificationMatch", "studyMatch", "definitionsMatch", "planMatch",
             "sourceDeclarationsMatch")) if declared_match is not None else None,
        "independentReproductionVerified": False,
        "sourceIdentityVerified": False,
        "rightsVerified": False,
        "calendarVerified": False,
        "firstAvailableVerified": False,
        "actualPerformanceVerified": False,
        "matchedControlsVerified": False,
        "modelEligible": False,
        "sharedPublicationAllowed": False,
        "requests": 0,
        "databaseWrites": 0,
    }

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--classification", required=True, choices=KINDS)
    parser.add_argument("--source-manifest", type=Path)
    parser.add_argument("--confirm-local-review", action="store_true")
    args = parser.parse_args(argv)
    try:
        result = replay_result(args.source, args.archive, classification=args.classification,
            local_review_confirmed=args.confirm_local_review, source_manifest=args.source_manifest)
    except (OSError, ValueError, TypeError, KeyError, OverflowError, RecursionError):
        parser.exit(2, "Private replay rejected; check consent, files and schema.\n")
    print(json.dumps(result, ensure_ascii=False, sort_keys=True, allow_nan=False))
    return 0 if result["replayMatched"] else 1

if __name__ == "__main__":
    raise SystemExit(main())
