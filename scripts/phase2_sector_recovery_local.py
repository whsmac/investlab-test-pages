"""Explicit local-only sector study import and deterministic result export.
No network, DB, credentials, or automatic publication. Input declarations are
not proof of provenance. Output is a private unverified review.
"""
import argparse
import hashlib
import json
from pathlib import Path
from phase2_sector_recovery_review import review
from phase2_sector_source_declarations import validate_manifest

MAX_BYTES = 16 * 1024 * 1024
KINDS = ("synthetic", "user-supplied-unverified")

def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result

def reject_constant(value):
    raise ValueError("nonfinite JSON constant")

def load_and_review(source, *, classification, local_review_confirmed=False, source_manifest=None):
    if local_review_confirmed is not True:
        raise ValueError("explicit local review permission required")
    if classification not in KINDS:
        raise ValueError("unverified or synthetic classification required")
    with Path(source).open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    if not raw or len(raw) > MAX_BYTES:
        raise ValueError("input byte limit")
    packet = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_object,
                        parse_constant=reject_constant)
    if not isinstance(packet, dict):
        raise ValueError("expected JSON object")
    result = review(packet, local_review_confirmed=True)
    output = {"format": "INVESTLAB_SECTOR_RECOVERY_LOCAL_RESULT_V1",
            "classification": classification, "visibility": "private-local-only",
            "inputSha256": hashlib.sha256(raw).hexdigest(), "inputBytes": len(raw),
            "definitions": packet["definitions"], "result": result,
            "actualPerformanceVerified": False, "sourceRightsVerified": False,
            "calendarVerified": False, "firstAvailableVerified": False,
            "modelEligible": False, "sharedPublicationAllowed": False}
    if source_manifest is not None:
        with Path(source_manifest).open("rb") as stream:
            declared_raw = stream.read(MAX_BYTES + 1)
        if not declared_raw or len(declared_raw) > MAX_BYTES:
            raise ValueError("manifest byte limit")
        declaration = json.loads(declared_raw.decode("utf-8-sig"), object_pairs_hook=unique_object,
                                 parse_constant=reject_constant)
        output["sourceReview"] = validate_manifest(packet, declaration, classification, declared_raw)
    return output

def export_result(source, destination, *, classification, local_review_confirmed=False, source_manifest=None):
    source, destination = Path(source), Path(destination)
    if source.resolve() == destination.resolve():
        raise ValueError("input and output must differ")
    result = load_and_review(source, classification=classification,
                             local_review_confirmed=local_review_confirmed, source_manifest=source_manifest)
    encoded = (json.dumps(result, ensure_ascii=False, sort_keys=True,
                          indent=2, allow_nan=False) + "\n").encode("utf-8")
    # Exclusive creation: never replace an existing result or source.
    # Parent directory must exist; no creation of shared storage.
    with destination.open("xb") as stream:
        stream.write(encoded)
    return result

def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--classification", required=True, choices=KINDS)
    parser.add_argument("--confirm-local-review", action="store_true")
    parser.add_argument("--source-manifest", type=Path)
    args = parser.parse_args(argv)
    try:
        export_result(args.source, args.destination,
                      classification=args.classification,
                      local_review_confirmed=args.confirm_local_review, source_manifest=args.source_manifest)
    except (OSError, ValueError, TypeError, KeyError, OverflowError, RecursionError):
        parser.exit(2, "Local review rejected; check schema, consent and paths.\n")
    print("Private local result created; not verified empirical evidence.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
