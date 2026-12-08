"""Synthetic-only forward outcome evaluation prototype. No real market data or alerts."""
from datetime import date,timedelta
from fractions import Fraction
from collections import Counter
from scripts.long_risk_archive import stamp
def evaluate(packet):
    if packet.get("format")!="INVESTLAB_SYNTHETIC_EVAL_V1" or packet.get("synthetic") is not True:raise ValueError("synthetic fixture required")
    cfg=packet["config"]; horizon=cfg["horizon_sessions"];threshold=cfg["loss_threshold_bps"];minimum=cfg["min_candidate_domains"]
    if type(horizon) is not int or not 1<=horizon<=252 or type(threshold) is not int or not 1<=threshold<=10000 or type(minimum) is not int or not 1<=minimum<=20:raise ValueError("evaluation config")
    calendar=packet["calendar"];prices=packet["prices"];cutoff=stamp(packet["evaluation_as_of"])
    if not calendar or calendar!=sorted(set(calendar)):raise ValueError("calendar order")
    dates=[date.fromisoformat(d) for d in calendar]
    if any((b-a).days>7 for a,b in zip(dates,dates[1:])):raise ValueError("synthetic calendar gap")
    pos={d:i for i,d in enumerate(calendar)}
    if set(prices)-set(calendar):raise ValueError("unexpected price date")
    for d,p in prices.items():
        if type(p["close_units"]) is not int or p["close_units"]<=0 or stamp(p["available_at"]).date()<date.fromisoformat(d) or stamp(p["available_at"])>cutoff:raise ValueError("invalid price")
    decisions=packet["decisions"];seen=set();rows=[]
    # Predeclared non-overlapping decision horizons prevent overlap inflation.
    expected=packet["decision_calendar"]
    if expected!=sorted(set(expected)) or [r["session"] for r in decisions]!=expected:raise ValueError("missing or extra decision")
    previous=-horizon-1
    for r in decisions:
        d=r["session"];i=pos[d];t=stamp(r["decided_at"])
        if i-previous<=horizon or t.date()!=date.fromisoformat(d) or t>cutoff:raise ValueError("overlap or decision timing")
        previous=i
        if d not in prices or stamp(prices[d]["available_at"])>t:raise ValueError("decision close unavailable")
        signals=r["domains"]
        if set(signals)!=set(cfg["domains"]) or not signals or len(cfg["domains"])!=len(set(cfg["domains"])):raise ValueError("domain coverage")
        candidates=0;unknown=0
        for s in signals.values():
            if s["status"] not in ("candidate","outside_tail","unknown"):raise ValueError("signal status")
            if s["status"]=="unknown":unknown+=1;continue
            if s.get("availability_verified") is not True or stamp(s["available_at"])>t or date.fromisoformat(s["observed_at"])>t.date() or stamp(s["available_at"]).date()<date.fromisoformat(s["observed_at"]):raise ValueError("lookahead or unverified availability")
            candidates+=s["status"]=="candidate"
        prediction="warning" if candidates>=minimum else "unknown" if candidates+unknown>=minimum else "no_warning"
        future=calendar[i+1:i+1+horizon]
        if len(future)!=horizon or any(x not in prices for x in future):
            outcome="censored";loss=None
        else:
            if any(stamp(prices[x]["available_at"])<=t for x in future):raise ValueError("future outcome known too early")
            base=prices[d]["close_units"];loss=Fraction((base-min(prices[x]["close_units"] for x in future))*10000,base)
            outcome="event" if loss>=threshold else "no_event"
        cls="censored" if outcome=="censored" else "unscored_unknown" if prediction=="unknown" else {("warning","event"):"TP",("warning","no_event"):"FP",("no_warning","event"):"FN",("no_warning","no_event"):"TN"}[(prediction,outcome)]
        rows.append({"session":d,"prediction":prediction,"outcome":outcome,"class":cls,"forward_loss_bps":float(loss) if loss is not None else None})
    c=Counter(r["class"] for r in rows);counts={k:c[k] for k in ("TP","FP","FN","TN","unscored_unknown","censored")}
    def ratio(a,b):return a/b if b else None
    return {"format":"INVESTLAB_SYNTHETIC_EVAL_RESULT_V1","synthetic":True,"counts":counts,
            "precision":ratio(c["TP"],c["TP"]+c["FP"]),"recall":ratio(c["TP"],c["TP"]+c["FN"]),
            "false_positive_rate":ratio(c["FP"],c["FP"]+c["TN"]),"scored_coverage":ratio(sum(c[k] for k in ("TP","FP","FN","TN")),len(rows)),
            "rows":rows,"actual_alerts_enabled":False,"backtest_eligible":False,
            "note":"Synthetic unit-test only; event is future close decline relative to decision close, not peak-to-trough drawdown. Unknown and censored reported separately."}
