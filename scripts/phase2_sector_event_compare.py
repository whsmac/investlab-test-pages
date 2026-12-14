"""Private descriptive event cohort comparison with unique study anchors.

Only one recomputation per call. Event packets must declare the same index
snapshot, and event counts are not independent sample counts.
"""
import argparse
import json
from statistics import median
from pathlib import Path

from phase2_sector_event_link import read_anchors, link_review, require
from phase2_sector_recovery_local import KINDS, load_and_review

SNAPSHOT_KEYS = ("ticker", "source", "calendar", "data_as_of", "first_observation",
                 "last_observation", "observation_count")

def summarize(rows):
    unique = {}
    for row in rows:
        anchor = row["studyAnchor"]
        if anchor is not None:
            if anchor in unique:
                require(unique[anchor]["outcome"] == row["outcome"], "inconsistent study anchor outcome")
            else:
                unique[anchor] = row
    included = [row["outcome"] for row in unique.values() if row["outcome"] is not None]
    recovered = sum(row["recovered"] is True for row in included)
    return {"eventLinks": len(rows), "unmatchedEventLinks": sum(r["studyAnchor"] is None for r in rows),
            "uniqueMatchedAnchors": len(unique), "includedUniqueAnchors": len(included),
            "excludedMatchedAnchors": len(unique) - len(included),
            "duplicateMatchedLinks": sum(r["studyAnchor"] is not None for r in rows) - len(unique),
            "recoveredUniqueAnchors": recovered,
            "descriptiveRecoveryPct": 100 * recovered / len(included) if included else None,
            "medianRelativeReturnPct": median(r["relativeReturnPct"] for r in included) if included else None,
            "medianMaxDrawdownPct": median(r["maxDrawdownPct"] for r in included) if included else None}

def compare_events(source, event_files, *, classification, local_review_confirmed=False,
                   source_manifest=None):
    require(local_review_confirmed is True, "explicit local review permission required")
    require(classification in KINDS, "study classification")
    require(isinstance(event_files, (list, tuple)) and 1 <= len(event_files) <= 3, "one to three event files")
    packets = [read_anchors(path) for path in event_files]
    first = packets[0][1]
    modes = set()
    for _, p in packets:
        require(p["mode"] not in modes, "duplicate event mode")
        modes.add(p["mode"])
        require(all(p[k] == first[k] for k in SNAPSHOT_KEYS), "declared event snapshot mismatch")
    fresh = load_and_review(source, classification=classification, local_review_confirmed=True,
                            source_manifest=source_manifest)
    reports = [link_review(fresh, raw, p, classification=classification)
               for raw, p in packets]
    rows = [row for report in reports for row in report["links"]]
    kinds = sorted({row["kind"] for row in rows})
    groups = {kind: summarize([row for row in rows if row["kind"] == kind]) for kind in kinds}
    memberships = {}
    for row in rows:
        if row["studyAnchor"] is not None:
            memberships.setdefault(row["studyAnchor"], set()).add(row["kind"])
    return {"format": "INVESTLAB_SECTOR_EVENT_COMPARE_LOCAL_V1",
            "visibility": "private-local-only", "classification": classification,
            "ticker": first["ticker"], "study": fresh["result"]["study"],
            "studyInputSha256": fresh["inputSha256"],
            "sourceManifestSha256": fresh.get("sourceReview", {}).get("manifestSha256"),
            "eventFiles": [{"mode": p["mode"], "sha256": report["eventInputSha256"]}
                           for (_, p), report in zip(packets, reports)],
            "overall": summarize(rows), "byKind": groups,
            "anchorsInMultipleKinds": sum(len(kinds) > 1 for kinds in memberships.values()),
            "declaredSnapshotConsistent": True, "sameStudyInput": True,
            "sourceIdentityVerified": False, "sourceRightsVerified": False,
            "calendarVerified": False, "firstAvailableVerified": False,
            "independentSampleVerified": False, "matchedControlsVerified": False,
            "actualPerformanceVerified": False, "causalEffectVerified": False,
            "modelEligible": False, "alertEligible": False, "sharedPublicationAllowed": False,
            "requests": 0, "databaseWrites": 0}

def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("events", nargs="+", type=Path)
    p.add_argument("--classification", choices=KINDS, required=True)
    p.add_argument("--source-manifest", type=Path)
    p.add_argument("--confirm-local-review", action="store_true")
    a = p.parse_args(argv)
    try:
        result = compare_events(a.source, a.events, classification=a.classification,
            local_review_confirmed=a.confirm_local_review, source_manifest=a.source_manifest)
    except (OSError, ValueError, TypeError, KeyError, OverflowError, RecursionError):
        p.exit(2, "Private event comparison rejected; check files and declared conditions.\n")
    print(json.dumps(result, ensure_ascii=False, sort_keys=True, allow_nan=False))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
