"""Read-only dynamics sidecar. Research descriptors, no calibrated risk or alerts."""
import argparse
import json
from collections import Counter
from datetime import date
from pathlib import Path
from scripts.long_risk_archive import validate,stamp,read
from scripts.long_risk_monitor import SIGNAL_IDS
from scripts.long_risk_comparison import STALE
from scripts.long_risk_evidence import REGISTRY,group_signals

def analyze_signal(checks):
    last=None; count=0; run_first=None; delta=None; direction="insufficient"
    transition="unknown"; previous_known_candidate=False
    period=None; period_first_check=None
    for s in checks:
        status=s["status"]
        if status=="unknown":
            transition="unconfirmed" if previous_known_candidate else "unknown"
            last=None; count=0; run_first=None; delta=None; direction="insufficient"
            continue
        d=date.fromisoformat(s["observed_at"])
        orient=s.get("direction")
        freq=s.get("frequency")
        p=s["percentile"]
        if orient not in ("high","low") or freq not in STALE:
            last=None; count=0; run_first=None; delta=None; direction="insufficient"
            transition="metadata_unverified"; previous_known_candidate=status=="candidate"
            continue
        stress=p if orient=="high" else 100-p
        previous_known_candidate=status=="candidate"
        current=(d,s["value"],p,orient,freq,status,stress,stamp(s["checked_at"]))
        # Same observed period cannot refresh the persistence evidence, even after a revision or an unknown check.
        if period!=d:
            period=d; period_first_check=current[7]
        if (current[7]-period_first_check).total_seconds()>STALE[freq]*86400:
            last=None;count=0;run_first=None;delta=None;direction="insufficient"
            transition="repeat_confirmation_expired"
            continue
        if last is None:
            count=int(status=="candidate");run_first=d if count else None
            transition="first_or_after_gap";delta=None;direction="insufficient"
        elif d==last[0]:
            # Same period revision cannot confirm persistence; break the run if changed.
            if current[1:7]!=last[1:7]:
                count=int(status=="candidate");run_first=d if count else None
                transition="revision";delta=None;direction="insufficient"
            else:
                transition="repeat"
        elif (d<last[0] or orient!=last[3] or freq!=last[4] or
              (d-last[0]).days>STALE[freq] or (current[7]-last[7]).total_seconds()>STALE[freq]*86400):
            count=int(status=="candidate");run_first=d if count else None
            transition="observation_or_check_gap";delta=None;direction="insufficient"
        else:
            delta=round(stress-last[6],4)
            direction="worsening" if delta>0 else "easing" if delta<0 else "unchanged"
            transition="new_observation"
            if status=="candidate":
                count=count+1 if last[5]=="candidate" and count else 1
                if count==1:run_first=d
            else:count=0;run_first=None
        # Repeats do not move the time of the last distinct observation forward.
        if transition!="repeat": last=current
    return {"latest_transition":transition,"direction":direction,"stress_percentile_delta":delta,
            "candidate_distinct_observations":count,
            "repeat_confirmed":count>=2,
            "candidate_observation_span_days":(last[0]-run_first).days if last and run_first else None,
            "note":"Distinct observed periods only; repeated-period confirmation expires after the exploratory frequency-specific check interval. Historical status is unchanged. Percentile drift can reflect a moving baseline."}

def analyze(archive):
    validate(archive)
    entries=archive["entries"]
    if not entries:raise ValueError("empty archive")
    checks=[e["monitor"] for e in entries]
    signals={k:analyze_signal([m["signals"][k] for m in checks]) for k in SIGNAL_IDS}
    latest=checks[-1]["signals"]
    current=group_signals(latest)
    prior=group_signals(checks[-2]["signals"]) if len(checks)>1 else None
    def domains_with(predicate):
        return sorted({REGISTRY[k][0] for k,s in signals.items() if latest[k]["status"]=="candidate" and predicate(s)})
    new=[]; newly_visible=[]; unconfirmed=[]
    if prior:
        for d in current["candidate_domains"]:
            if d not in prior["candidate_domains"]:
                if prior["domains"][d]["unknown_present"]:newly_visible.append(d)
                else:new.append(d)
        unconfirmed=sorted(d for d in prior["candidate_domains"] if d not in current["candidate_domains"] and current["domains"][d]["unknown_present"])
    return {"format":"INVESTLAB_RISK_DYNAMICS_V1","checks":len(entries),
            "kst_days":len({e["day_kst"] for e in entries}),"signals":signals,
            "candidate_domains":current["candidate_domains"],"repeat_confirmed_domains":domains_with(lambda s:s["repeat_confirmed"]),
            "worsening_candidate_domains":domains_with(lambda s:s["direction"]=="worsening" and s["latest_transition"]=="new_observation"),
            "new_candidate_domains_without_unknown_prior":sorted(new),"newly_visible_domains":sorted(newly_visible),
            "lost_visibility_domains":unconfirmed,"actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0,
            "note":"Coverage changes are not expansion or resolution; domain grouping does not establish statistical independence."}

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--archive",type=Path,required=True)
    a=p.parse_args();r=analyze(read(a.archive))
    # No raw observations or source values in CI.
    print(json.dumps({"checks":r["checks"],"kst_days":r["kst_days"],
      "transitions":dict(Counter(s["latest_transition"] for s in r["signals"].values())),
      "repeat_confirmed_signals":sum(s["repeat_confirmed"] for s in r["signals"].values()),
      "direction_counts":dict(Counter(s["direction"] for s in r["signals"].values())),
      "candidate_domain_count":len(r["candidate_domains"]),
      "repeat_confirmed_domain_count":len(r["repeat_confirmed_domains"]),
      "worsening_candidate_domain_count":len(r["worsening_candidate_domains"]),
      "actual_alerts_enabled":False,"database_writes":0},sort_keys=True))
