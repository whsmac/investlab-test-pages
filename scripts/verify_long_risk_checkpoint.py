"""Restore verification only: no network, persistence, database or alert writes."""
import argparse
import json
from pathlib import Path
from scripts.long_risk_archive import validate, daily, read

def verify(archive, daily_report, checkpoint, exact=True):
    validate(archive)
    if checkpoint.get("format") != "INVESTLAB_RISK_CHECKPOINT_V1":
        raise ValueError("checkpoint format")
    n = checkpoint["entries"]
    entries = archive["entries"]
    if type(n) is not int or n < 1 or len(entries) < n or (exact and len(entries) != n):
        raise ValueError("archive length mismatch")
    head = entries[n-1]
    if (head["entry_hash"], head["run_id"], head["source_commit"]) != (
        checkpoint["archive_root"], checkpoint["head_run_id"], checkpoint["source_commit"]
    ):
        raise ValueError("checkpoint lineage mismatch")
    prefix = dict(archive, entries=entries[:n])
    if len(daily(prefix)["days"]) != checkpoint["kst_days"]:
        raise ValueError("checkpoint day count mismatch")
    if daily(archive) != daily_report:
        raise ValueError("daily report mismatch")
    return {"entries": len(entries), "checkpoint_entries": n, "verified": True,
            "actual_alerts_enabled": False, "database_writes": 0}

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--archive", type=Path, required=True)
    p.add_argument("--daily", type=Path, required=True)
    p.add_argument("--checkpoint", type=Path, required=True)
    p.add_argument("--allow-extension", action="store_true")
    a = p.parse_args()
    print(json.dumps(verify(read(a.archive), read(a.daily), read(a.checkpoint),
                           exact=not a.allow_extension), sort_keys=True))

if __name__ == "__main__":
    main()
