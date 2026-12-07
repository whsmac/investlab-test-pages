"""Research-only risk monitor. Descriptive tails, no risk score or alerts."""
from datetime import date, datetime, timedelta, timezone
from collections import Counter
from scripts.long_risk_comparison import Series, DIRECTIONS, STALE, ratio_series

# Hypotheses, not validated signals. Shared IDs count once across profiles.
PROFILES = {
    "dotcom": ("NDX_M2_36M", "SPX_M2_36M", "CP", "M2SL", "DFII10", "CPIAUCSL",
               "VALUATION", "MARKET_BREADTH", "AI_CAPEX_GUIDANCE", "AI_ORDER_GUIDANCE"),
    "credit": ("BAA10Y", "NFCI", "DRTSCILM", "T10Y2Y", "VIXCLS", "DFII10",
               "M2SL", "BAMLH0A0HYM2", "DELINQUENCY", "PROPERTY", "OFR_FSI",
               "BANK_FUNDING", "PRIVATE_CREDIT")
}
PENDING = {"VALUATION":"valuation coverage not verified", "MARKET_BREADTH":"historical constituents not verified",
           "AI_CAPEX_GUIDANCE":"official event collector not implemented",
           "AI_ORDER_GUIDANCE":"official event collector not implemented",
           "BAMLH0A0HYM2":"restricted source history and distribution pending review",
           "DELINQUENCY":"source registry expansion pending", "PROPERTY":"source registry expansion pending",
           "OFR_FSI":"source coverage pending", "BANK_FUNDING":"source coverage pending",
           "PRIVATE_CREDIT":"public representative data pending"}
SIGNAL_IDS = sorted(set().union(*map(set,PROFILES.values())))
FORMAT = "INVESTLAB_RISK_MONITOR_V1"

def measure(series, anchor, frequency, direction, source_url):
    p = series.point(anchor,frequency,direction)
    if p is None:
        return {"status":"unknown","reason":"missing, stale, or insufficient baseline"}
    return dict(p, status="candidate" if p["candidate_tail"] else "outside_tail",
                direction=direction, frequency=frequency, source_url=source_url,
                evidence_type="latest_vintage_descriptive_only", first_available_at=None,
                published_at=None, alert_eligible=False)

def measurements(macro, prices, catalog, transform, cutoff):
    out={}
    for key in SIGNAL_IDS:
        if key in PENDING:
            out[key]={"status":"unknown","reason":PENDING[key]}
        elif key.endswith("_M2_36M"):
            symbol=key.split("_")[0]
            if symbol not in prices or "M2SL" not in macro:
                out[key]={"status":"unknown","reason":"missing continuous current price or M2 data"}
            else:
                series=Series(ratio_series(prices[symbol],macro["M2SL"],36))
                anchor=cutoff.replace(day=1)-timedelta(days=1)
                out[key]=measure(series,anchor,"monthly","high","https://fred.stlouisfed.org/series/M2SL")
                out[key]["price_source"]="Yahoo Finance unofficial chart endpoint; XNYS validated segment"
        elif key in macro:
            out[key]=measure(Series(transform(macro[key],catalog[key][3])),cutoff,catalog[key][1],
                             DIRECTIONS[key],"https://fred.stlouisfed.org/series/"+key)
        else:
            out[key]={"status":"unknown","reason":"source unavailable"}
    return out

def transition(prior, current, stamp):
    """First observed by this monitor, not original economic release date.
    Unknown readings suspend state, never resolve a candidate."""
    old=prior or {}
    status=current["status"]
    prev=old.get("last_known")
    first=old.get("candidate_first_seen")
    last_known=prev
    last_observed=old.get("last_known_observation")
    if status=="unknown":
        state="unconfirmed" if prev=="candidate" else "unknown"
    elif last_observed and current["observed_at"]<last_observed:
        current={"status":"unknown","reason":"source observation regressed"}
        state="unconfirmed" if prev=="candidate" else "unknown"
    else:
        same_date=last_observed==current["observed_at"]
        if status=="candidate":
            state="first_seen" if prev is None else "new" if prev!="candidate" else "persistent"
            if prev!="candidate":
                first=stamp
        else:
            state="resolved" if prev=="candidate" else "outside_tail"
            first=None
        if same_date:
            state="revised_observation" if prev!=status or old.get("last_known_value")!=current["value"] or old.get("last_known_percentile")!=current["percentile"] else "unchanged_observation"
        last_known=status
        last_observed=current["observed_at"]
    return dict(current, transition=state, last_known=last_known,
                last_known_observation=last_observed,
                last_known_value=current.get("value") if current["status"]!="unknown" else old.get("last_known_value"),
                last_known_percentile=current.get("percentile") if current["status"]!="unknown" else old.get("last_known_percentile"),
                candidate_first_seen=first, checked_at=stamp,
                elapsed_calendar_days=(datetime.fromisoformat(stamp).date()-datetime.fromisoformat(first).date()).days if first else None,
                alert_eligible=False)

def build_monitor(readings, stamp, prior=None):
    now=datetime.fromisoformat(stamp)
    if now.tzinfo is None:
        raise ValueError("timezone required")
    if set(readings)!=set(SIGNAL_IDS):
        raise ValueError("incomplete signal registry")
    if prior is not None:
        if prior.get("format")!=FORMAT or prior.get("actual_alerts_enabled") is not False:
            raise ValueError("invalid prior format")
        if set(prior.get("signals",{}))!=set(SIGNAL_IDS):
            raise ValueError("prior registry mismatch")
        if datetime.fromisoformat(prior["checked_at"])>=now:
            raise ValueError("prior must be earlier")
    signals={k:transition((prior or {}).get("signals",{}).get(k),v,stamp) for k,v in readings.items()}
    def summarize(ids):
        counts=Counter(signals[k]["status"] for k in ids)
        return {"tracked":len(ids),"available":len(ids)-counts["unknown"],"unknown":counts["unknown"],
                "candidate_count":counts["candidate"],"outside_tail":counts["outside_tail"],
                "candidate_ids":[k for k in ids if signals[k]["status"]=="candidate"]}
    return {"format":FORMAT,"checked_at":stamp,"actual_alerts_enabled":False,"backtest_eligible":False,
            "database_writes":0,"signals":signals,
            "profiles":{k:summarize(v) for k,v in PROFILES.items()},
            "unique_summary":summarize(SIGNAL_IDS),
            "prior_checked_at":prior["checked_at"] if prior else None,
            "notes":["Candidate tail uses exploratory direction and trailing baseline, not a validated warning.",
                     "Unknown is not normal; last known candidate may remain unresolved.",
                     "Elapsed days since first seen are not proof of uninterrupted risk.",
                     "No probabilities, composite scores, or trading alerts.",
                     "A same-date revision is distinguished from a new observation."]}

def run_from_data(macro,prices,catalog,transform,cutoff,stamp,prior=None):
    return build_monitor(measurements(macro,prices,catalog,transform,cutoff),stamp,prior)
