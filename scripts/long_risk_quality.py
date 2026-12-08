"""Read-only diagnostics for existing research snapshots. No live requests or risk scores."""
import argparse
import json
from collections import Counter
from datetime import date
from pathlib import Path
from scripts.collect_long_risk import CATALOG
from scripts.long_risk_monitor import SIGNAL_IDS, PENDING
from scripts.long_risk_comparison import STALE, MINIMUM
from scripts.long_risk_archive import validate, read

OPERATIONS = ("auto_collect", "durable_store", "public_publish", "external_ai")

def policy_gate(policy, operation, source_ids):
    if operation not in OPERATIONS or policy.get("format") != "INVESTLAB_RISK_SOURCE_POLICY_V1":
        raise ValueError("invalid source policy or operation")
    if not source_ids:
        raise ValueError("empty source selection")
    sources = policy["sources"]
    blocked = sorted({k for k in source_ids if k not in sources
                      or sources[k].get(operation) is not True
                      or not sources[k].get("approval_ref")})
    return {"operation": operation, "allowed": not blocked, "blocked": blocked}

def source_error(reason):
    reason = str(reason or "").lower()
    if "skipped after" in reason and "rate limit" in reason:
        return "skipped_rate_limit"
    if "429" in reason or "rate limit" in reason:
        return "rate_limited"
    if "401" in reason or "403" in reason or "unauthorized" in reason or "forbidden" in reason:
        return "access_denied"
    if "timed out" in reason or "timeout" in reason:
        return "timeout"
    if "http error" in reason or "urlopen error" in reason or "connection" in reason:
        return "transport_error"
    if "no numeric" in reason:
        return "no_numeric_data"
    if any(x in reason for x in ("header", "malformed", "duplicate", "nonfinite", "future", "decode", "could not convert")):
        return "invalid_source_data"
    return "source_failure_unclassified"

def age_days(value, anchor):
    if not value:
        return None
    return (anchor - date.fromisoformat(value)).days

def diagnose_signal(key, signal, report, snapshots, anchor):
    # Never reinterpret the risk status, even when current data is missing.
    result = {"risk_status": signal["status"], "age_days": None,
              "publication_status": "unverified", "last_known_candidate": signal.get("last_known") == "candidate"}
    if key in PENDING:
        return dict(result, quality="source_rights_pending" if key == "BAMLH0A0HYM2" else "not_implemented")
    ratio = key.endswith("_M2_36M")
    source = "M2SL" if ratio else key
    coverage = report["coverage"].get(source)
    if not coverage:
        return dict(result, quality="coverage_missing")
    if coverage.get("status") != "ok":
        return dict(result, quality=source_error(coverage.get("reason")))
    if ratio:
        index = report.get("indices", {}).get(key.split("_")[0], {})
        if not index or index.get("status") == "unavailable":
            return dict(result, quality="index_unavailable")
        if not any(s.get("last") == index.get("requested_to") and s.get("last")
                   for s in index.get("segments", [])):
            return dict(result, quality="current_index_segment_missing")
        # The ratio uses completed months and a separate transformation.
        # A missing ratio's exact cause cannot be recovered from this snapshot.
        if signal["status"] == "unknown":
            return dict(result, quality="ratio_input_or_baseline_unverified")
        frequency = "monthly"
        lookup = anchor.replace(day=1)
        from datetime import timedelta
        lookup -= timedelta(days=1)
        observed = signal.get("observed_at")
    else:
        frequency = CATALOG[key][1]
        lookup = anchor
        snap = snapshots.get(source, {})
        observed = signal.get("observed_at") or snap.get("observed_at") or coverage.get("last")
    age = age_days(observed, lookup)
    result.update(age_days=age, frequency=frequency, max_age_days=STALE[frequency])
    if age is None:
        return dict(result, quality="observation_date_missing")
    if age < 0:
        return dict(result, quality="future_observation")
    if age > STALE[frequency]:
        return dict(result, quality="stale_observation")
    if signal["status"] != "unknown":
        return dict(result, quality="within_age_limit")
    if "regressed" in str(signal.get("reason", "")):
        return dict(result, quality="observation_regressed")
    snap = snapshots.get(source, {})
    if snap.get("status") == "insufficient":
        if snap.get("missing_reason") == "missing exact year-ago observation":
            return dict(result, quality="transformation_missing")
        if snap.get("baseline_count", MINIMUM[frequency]) < MINIMUM[frequency]:
            return dict(result, quality="insufficient_baseline")
    return dict(result, quality="missing_reason_unresolved")

def diagnose(archive, report):
    validate(archive)
    if not archive["entries"]:
        raise ValueError("empty archive")
    m = archive["entries"][-1]["monitor"]
    if (report.get("format") != "INVESTLAB_LONG_RISK_RESEARCH_V1"
        or report.get("actual_alerts_enabled") is not False
        or report.get("backtest_eligible") is not False
        or report.get("database_writes") != 0
        or m["checked_at"] != report.get("retrieved_at")):
        raise ValueError("report/monitor mismatch or unsafe report")
    anchor = date.fromisoformat(report["cutoff_observation_date"])
    snapshots = {x["series_id"]: x for x in report["snapshots"]}
    result = {k: diagnose_signal(k, m["signals"][k], report, snapshots, anchor) for k in SIGNAL_IDS}
    return {"format": "INVESTLAB_RISK_QUALITY_V1", "signals": result,
            "counts": dict(sorted(Counter(x["quality"] for x in result.values()).items())),
            "actual_alerts_enabled": False, "backtest_eligible": False, "database_writes": 0,
            "note": "Age limits are exploratory calendar-day limits, not verified publication schedules. Unknown never means resolved."}

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--archive", type=Path, required=True)
    p.add_argument("--report", type=Path, required=True)
    p.add_argument("--policy", type=Path, required=True)
    a = p.parse_args()
    quality = diagnose(read(a.archive), read(a.report))
    policy = read(a.policy)
    gates = {op: policy_gate(policy, op, [*CATALOG, "NDX", "SPX"])["allowed"] for op in OPERATIONS}
    # Only diagnostics counts and gate booleans are logged; no underlying measurements or archive copied.
    print(json.dumps({"quality_counts": quality["counts"], "gates": gates,
                      "actual_alerts_enabled": False, "database_writes": 0}, sort_keys=True))

if __name__ == "__main__":
    main()
