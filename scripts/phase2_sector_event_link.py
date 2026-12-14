"""Private descriptive linkage to existing market-event anchor exchange; no publication."""
import argparse
import hashlib
import json
from pathlib import Path

from phase2_sector_recovery_local import (
    MAX_BYTES, KINDS, load_and_review, unique_object, reject_constant,
)
from phase2_sector_recovery_review import day

EVENT_FORMAT = "INVESTLAB_EVENT_ANCHORS_V1"
MODES = {"decline": {"decline"}, "surge": {"surge"},
         "weekly": {"weekly_below", "weekly_above"}}
FIELDS = {"format", "ticker", "mode", "source", "calendar", "data_as_of",
          "first_observation", "last_observation", "observation_count",
          "calendar_verified", "first_available_verified", "backtest_eligible",
          "actual_alerts_enabled", "events"}

def require(ok, reason):
    if not ok:
        raise ValueError(reason)

def read_anchors(path):
    with Path(path).open("rb") as stream:
        raw = stream.read(MAX_BYTES + 1)
    require(0 < len(raw) <= MAX_BYTES, "event file byte limit")
    p = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique_object,
                   parse_constant=reject_constant)
    require(isinstance(p, dict) and set(p) == FIELDS and p["format"] == EVENT_FORMAT,
            "event packet schema")
    require(p["ticker"] in ("NDX", "SPX") and p["mode"] in MODES,
            "event scope")
    require(all(p[k] is False for k in ("calendar_verified", "first_available_verified",
                "backtest_eligible", "actual_alerts_enabled")), "unverified candidate exchange only")
    for k in ("source", "calendar"):
        require(isinstance(p[k], str) and 0 < len(p[k].strip()) <= 1000, "source declaration")
    first, last, as_of = (day(p[k]) for k in
                          ("first_observation", "last_observation", "data_as_of"))
    require(first <= last <= as_of and first.year >= 1990
            and type(p["observation_count"]) is int and 1 <= p["observation_count"] <= 30000,
            "event observation bounds")
    require(isinstance(p["events"], list) and len(p["events"]) <= 5000, "event count")
    ids = set()
    for e in p["events"]:
        require(isinstance(e, dict) and set(e) == {"id", "kind", "observation_date", "context_cutoff_date"},
                "event row schema")
        require(isinstance(e["id"], str) and 0 < len(e["id"]) <= 160
                and e["id"] not in ids and e["kind"] in MODES[p["mode"]], "event identity")
        ids.add(e["id"])
        obs, context = day(e["observation_date"]), day(e["context_cutoff_date"])
        require(first <= obs <= context <= last, "event date bounds")
        require((context > obs) if p["mode"] == "weekly" else (context == obs),
                "event confirmation date rule")
    return raw, p

def link_events(source, event_file, *, classification, local_review_confirmed=False,
                source_manifest=None):
    require(local_review_confirmed is True, "explicit local review permission required")
    require(classification in KINDS, "study classification")
    event_raw, events = read_anchors(event_file)
    fresh = load_and_review(source, classification=classification,
                            local_review_confirmed=True, source_manifest=source_manifest)
    return link_review(fresh, event_raw, events, classification=classification)

def link_review(fresh, event_raw, events, *, classification):
    result = fresh["result"]
    require(fresh["definitions"]["benchmarkId"] == events["ticker"], "benchmark ticker declaration mismatch")
    require(day(events["data_as_of"]) < day(result["plan"]["cutoff"]),
            "event exchange must precede study cutoff")
    lookup = {row["anchor"]: row for row in result["audit"]}
    links = []
    for event in events["events"]:
        context = event["context_cutoff_date"]
        row = lookup.get(context)
        status = "no-exact-context-anchor" if row is None else row["status"]
        links.append({"eventId": event["id"], "kind": event["kind"],
                      "observationDate": event["observation_date"], "contextDate": context,
                      "studyAnchor": context if row is not None else None,
                      "studyStatus": status,
                      "outcome": None if row is None or row["status"] != "included" else {
                          "recovered": row["recovered"], "relativeReturnPct": row["relativeReturnPct"],
                          "maxDrawdownPct": row["maxDrawdownPct"],
                          "firstRecoveryDate": row["firstRecoveryDate"], "end": row["end"]}})
    matched = sum(x["studyAnchor"] is not None for x in links)
    included = sum(x["outcome"] is not None for x in links)
    return {"format": "INVESTLAB_SECTOR_EVENT_LINK_LOCAL_V1",
            "classification": classification, "eventClassification": "unverified-candidate-exchange",
            "visibility": "private-local-only", "ticker": events["ticker"], "study": result["study"],
            "studyInputSha256": fresh["inputSha256"],
            "eventInputSha256": hashlib.sha256(event_raw).hexdigest(),
            "eventCount": len(links), "exactContextMatches": matched,
            "includedEventLinks": included, "unmatchedEventLinks": len(links) - matched,
            "links": links, "sourceIdentityVerified": False, "calendarVerified": False,
            "firstAvailableVerified": False, "independentSampleVerified": False,
            "actualPerformanceVerified": False, "causalEffectVerified": False,
            "modelEligible": False, "alertEligible": False, "sharedPublicationAllowed": False,
            "requests": 0, "databaseWrites": 0}

def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("events", type=Path)
    p.add_argument("--classification", choices=KINDS, required=True)
    p.add_argument("--source-manifest", type=Path)
    p.add_argument("--confirm-local-review", action="store_true")
    a = p.parse_args(argv)
    try:
        result = link_events(a.source, a.events, classification=a.classification,
            local_review_confirmed=a.confirm_local_review, source_manifest=a.source_manifest)
    except (OSError, ValueError, TypeError, KeyError, OverflowError, RecursionError):
        p.exit(2, "Private event linkage rejected; check declared scope and files.\n")
    print(json.dumps(result, ensure_ascii=False, sort_keys=True, allow_nan=False))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
