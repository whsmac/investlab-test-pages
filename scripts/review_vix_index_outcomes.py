"""Retrospective VIX onset versus non-onset index return comparison; no network or model use."""
from datetime import date
from math import isfinite
from statistics import median

def recovery_summary(paths):
    """Recovery to initial close after the first occurrence of the window minimum.
    Non-recovered cases remain censored; median durations are recovered-only.
    """
    declines = [(p, p.index(min(p))) for p in paths if min(p)<0]
    recovered = []
    for p, trough in declines:
        recovery = next((i for i in range(trough+1,len(p)) if p[i]>=0),None)
        if recovery is not None:
            recovered.append((recovery,recovery-trough))
    return {"n":len(paths),"declined":len(declines),
            "no_decline":len(paths)-len(declines),"recovered":len(recovered),
            "unrecovered":len(declines)-len(recovered),
            "median_min_pct":median([min(p) for p in paths]) if paths else None,
            "median_end_pct":median([p[-1] for p in paths]) if paths else None,
            "median_from_onset_recovered_only":median([a for a,b in recovered]) if recovered else None,
            "median_from_trough_recovered_only":median([b for a,b in recovered]) if recovered else None}

def compare_index_outcomes(sessions, vix_closes, index_closes):
    """Inputs are local date->close mappings and ordered candidate exchange dates.
    No forward filling, no claim that the supplied session calendar is verified.
    Non-onset comparison is descriptive, overlapping and not matched/independent.
    Outcome starts at the onset close, not a claim of tradable execution.
    """
    days = list(sessions)
    if not days or any(type(d) is not date or d < date(2000,1,1) for d in days) or any(a>=b for a,b in zip(days,days[1:])):
        raise ValueError("invalid session scope")
    for series in (vix_closes,index_closes):
        if any(not isinstance(v,(int,float)) or isinstance(v,bool) or not isfinite(v) or v<=0 for v in series.values()):
            raise ValueError("invalid close")
    missing_vix = [d for d in days if d not in vix_closes]
    out = {"session_count":len(days), "missing_vix":len(missing_vix),
           "missing_index":sum(d not in index_closes for d in days),
           "calendar_verified":False,"model_eligible":False,"retrospective":True,
           "actual_alerts_enabled":False,"horizons":{}}
    if missing_vix:
        out["status"]="withheld-missing-vix"
        return out
    events={i for i in range(1,len(days)) if vix_closes[days[i-1]]<25<=vix_closes[days[i]]}
    out["onsets"]=len(events)
    def summary(values):
        return {"n":len(values),"median_pct":median(values) if values else None,
                "negative_count":sum(v<0 for v in values)}
    for h in (5,20):
        event,non_event,minimum=[],[],[]
        fast,slow=[],[]
        skipped=0
        # First day has no observed predecessor: do not classify it as non-onset.
        for i in range(1,len(days)-h):
            path=days[i:i+h+1]
            if any(d not in index_closes for d in path):
                skipped+=1
                continue
            p=index_closes[path[0]]
            returns=[100*(index_closes[d]/p-1) for d in path]
            if i in events:
                event.append(returns[-1])
                minimum.append(min(returns))
                (fast if vix_closes[days[i]]-vix_closes[days[i-1]]>=3 else slow).append(returns)
            else:
                non_event.append(returns[-1])
        out["horizons"][str(h)]={"event":summary(event),"non_event":summary(non_event),
          "event_min_from_start":summary(minimum),
          "recovery":{"all":recovery_summary(fast+slow),"jump_ge_3":recovery_summary(fast),"jump_lt_3":recovery_summary(slow)},"excluded_incomplete_index_windows":skipped,
          "event_right_censored":sum(i+h>=len(days) for i in events)}
    out["status"]="descriptive-only"
    return out
