"""Validate declared study source identity, without authenticating publishers."""
import hashlib
import re
from urllib.parse import urlsplit
from phase2_sector_recovery_review import day

KINDS = {
    "dollar-em": ("broad-dollar-index", "em-equity-index"),
    "yield-homebuilders": ("nominal-treasury-yield", "homebuilder-equity-index"),
    "oil-consumer": ("wti-spot", "consumer-equity-index"),
    "credit-breadth": ("credit-spread", "market-breadth-positive-index"),
}
ROLES = ("driver", "sector", "benchmark")
FIELDS = {"role", "seriesId", "seriesKind", "unit", "currency", "returnBasis",
          "sourceUrl", "sourceSha256", "version", "availabilityBasis",
          "observedFrom", "observedTo"}

def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def short_text(v):
    return isinstance(v, str) and bool(v.strip()) and len(v) <= 150 and not any(ord(c) < 32 for c in v)

def validate_manifest(packet, manifest, classification, raw):
    require(classification in ("synthetic", "user-supplied-unverified"), "classification")
    require(isinstance(manifest, dict) and set(manifest) == {"format", "classification", "series"}
            and manifest["format"] == "INVESTLAB_SECTOR_SOURCE_DECLARATIONS_V1"
            and manifest["classification"] == classification, "source manifest schema")
    entries = manifest["series"]
    require(isinstance(entries, list) and len(entries) == 3, "three declared roles required")
    defs = packet["definitions"]
    kinds = KINDS[packet["study"]] + ("comparison-index",)
    by_role = {}
    for e in entries:
        require(isinstance(e, dict) and set(e) == FIELDS, "source entry schema")
        role = e["role"]
        require(isinstance(role, str) and role in ROLES and role not in by_role, "unique role")
        require(e["seriesId"] == defs[role + "Id"], "series identity mismatch")
        require(e["seriesKind"] == kinds[ROLES.index(role)], "study series kind mismatch")
        if role == "driver":
            require(e["unit"] == defs["driverUnit"] and e["returnBasis"] is None
                    and e["currency"] == ("USD" if packet["study"] == "oil-consumer" else None),
                    "driver definition mismatch")
        else:
            require(e["unit"] == "index-level" and e["returnBasis"] == defs["returnBasis"]
                    and e["currency"] == defs["currency"], "outcome definition mismatch")
        require(short_text(e["version"]), "version required")
        require(e["availabilityBasis"] in ("declared-observation-date", "declared-release-date", "unknown"),
                "availability basis")
        dates = sorted(row["date"] for row in packet[role])
        require(bool(dates), "source range requires observations")
        require(day(e["observedFrom"]) <= day(e["observedTo"])
                and e["observedFrom"] == dates[0] and e["observedTo"] == dates[-1], "supplied observation bounds mismatch")
        if classification == "synthetic":
            require(e["sourceUrl"] is None and e["sourceSha256"] is None, "synthetic has no claimed original")
        else:
            url = e["sourceUrl"]
            require(isinstance(url, str) and len(url) <= 2048 and not any(c.isspace() for c in url), "source URL")
            parsed = urlsplit(url)
            require(parsed.scheme == "https" and bool(parsed.hostname) and parsed.username is None
                    and parsed.password is None and not parsed.fragment, "HTTPS publisher declaration required")
            require(isinstance(e["sourceSha256"], str) and re.fullmatch(r"[0-9a-f]{64}", e["sourceSha256"]),
                    "declared original SHA256 required")
        by_role[role] = dict(e)
    return {"format": manifest["format"], "manifestSha256": hashlib.sha256(raw).hexdigest(),
            "classification": classification, "declarations": [by_role[role] for role in ROLES],
            "declarationConsistencyChecked": True, "sourceIdentityVerified": False,
            "originalHashVerified": False, "calendarVerified": False, "firstAvailableVerified": False,
            "rightsVerified": False, "actualPerformanceVerified": False, "modelEligible": False,
            "sharedPublicationAllowed": False}
