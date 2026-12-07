"""Retrospective observation-date research, never a historical as-of backtest."""
from bisect import bisect_right, bisect_left
from calendar import monthrange
from datetime import date, timedelta
from statistics import median
import math

LEADS = (0, 1, 3, 6, 12, 24)
THRESHOLDS = (10, 15, 20, 30, 40)
# Direction means candidate stress tail, not validated predictor.
DIRECTIONS = {"M2SL": "low", "CPIAUCSL": "high", "GDP": "low", "CP": "low",
              "WALCL": "low", "FEDFUNDS": "high", "DGS10": "high",
              "T10Y2Y": "low", "DFII10": "high", "BAA10Y": "high",
              "NFCI": "high", "VIXCLS": "high", "DRTSCILM": "high"}
STALE = {"daily": 10, "weekly": 21, "monthly": 62, "quarterly": 125}
MINIMUM = {"daily": 252, "weekly": 52, "monthly": 36, "quarterly": 12}

def shift_month(d, n):
    y, m = divmod(d.year * 12 + d.month - 1 + n, 12)
    return date(y, m + 1, min(d.day, monthrange(y, m+1)[1]))

def previous_month(d):
    return shift_month(d.replace(day=1), -1)

def month_end(d):
    return d.replace(day=monthrange(d.year,d.month)[1])

def pct_rank(v, past):
    return 100 * (sum(x < v for x in past) + .5 * sum(x == v for x in past)) / len(past)

class Series:
    def __init__(self, rows):
        self.dates = [d for d,v in rows]
        self.values = [v for d,v in rows]

    def at(self, anchor, max_age):
        i = bisect_right(self.dates, anchor)-1
        if i < 0 or (anchor-self.dates[i]).days > max_age:
            return None
        return i

    def prior(self, i):
        j = bisect_left(self.dates, shift_month(self.dates[i], -60))
        return self.values[j:i]

    def point(self, anchor, frequency, direction):
        i = self.at(anchor, STALE[frequency])
        if i is None:
            return None
        past = self.prior(i)
        if len(past) < MINIMUM[frequency]:
            return None
        v = self.values[i]
        p = pct_rank(v, past)
        j = self.at(shift_month(self.dates[i], -3), STALE[frequency])
        delta = None if j is None else v-self.values[j]
        return {"observed_at":self.dates[i].isoformat(), "value":round(v,6),
                "percentile":round(p,2), "baseline_count":len(past),
                "change_3m":None if delta is None else round(delta,6),
                "candidate_tail":p>=90 if direction=="high" else p<=10}

def month_closes(rows):
    result = {}
    for d,v in rows:
        result[d.replace(day=1)] = (d,v)
    # first and last partial months are excluded; a later month proves prior month complete
    keys = sorted(result)
    return {k: result[k] for k in keys[1:-1]}

def ratio_series(rows, m2, horizon):
    closes = month_closes(rows)
    values = dict(m2)
    out = []
    for m,(d,v) in sorted(closes.items()):
        old = shift_month(m,-horizon)
        if old in closes and values.get(m,0)>0 and values.get(old,0)>0:
            gap = 100*((v/closes[old][1])/(values[m]/values[old])-1)
            out.append((d,gap))
    return out

def price_features(prices, anchor):
    i = prices.at(anchor, 7)
    if i is None:
        return {}
    d, v = prices.dates[i],prices.values[i]
    out = {"price_observed_at":d.isoformat()}
    for n in (12,36,60):
        j = prices.at(shift_month(d,-n),7)
        if j is not None:
            out["price_return_"+str(n)+"m"] = round(100*(v/prices.values[j]-1),4)
    if i>=199:
        out["ma200_gap"] = round(100*(v/(sum(prices.values[i-199:i+1])/200)-1),4)
    return out

def interval_summary(episodes, threshold):
    dates = [date.fromisoformat(e["threshold_first_dates"][str(threshold)])
             for e in episodes if str(threshold) in e["threshold_first_dates"]]
    intervals = [(b-a).days/365.2425 for a,b in zip(dates,dates[1:])]
    return {"events":len(dates),"intervals_years":[round(v,3) for v in intervals],
            "median_years":round(median(intervals),3) if intervals else None,
            "within_4_to_5_years":sum(4<=v<=5 for v in intervals),
            "interval_count":len(intervals)}

def control_dates(rows):
    """Quiet forward windows: next 12 months never falls 10% from anchor close.
    Monthly candidates overlap; choose earliest eligible anchor, then >=12 months apart."""
    p = Series(rows)
    last = None
    out = []
    for m,(d,v) in sorted(month_closes(rows).items()):
        if last and d < shift_month(last,12):
            continue
        end = shift_month(d,12)
        if end>p.dates[-1]:
            continue
        i = bisect_right(p.dates,d)
        j = bisect_right(p.dates,end)
        if i>=j or (end-p.dates[j-1]).days>7:
            continue
        if min(p.values[i:j]) > .9*v:
            out.append(d)
            last=d
    return out

def compare_counts(cases, controls):
    result={}
    for lead in LEADS:
        key=str(lead)
        for cohort,label in ((cases,"event"),(controls,"quiet")):
            for c in cohort:
                window=c["windows"].get(key,{})
                for name,p in window.get("signals",{}).items():
                    item=result.setdefault(key,{}).setdefault(name,{"event_n":0,"event_tail":0,"quiet_n":0,"quiet_tail":0})
                    item[label+"_n"]+=1
                    item[label+"_tail"]+=int(p["candidate_tail"])
    return result

def analyze_segment(rows, episodes, macro, catalog, transform):
    prices=Series(rows)
    # HY source has restricted history and redistribution considerations: excluded from detailed report.
    series={k:Series(transform(v,catalog[k][3])) for k,v in macro.items() if k in DIRECTIONS}
    for n in (12,36,60):
        if "M2SL" in macro:
            series["PRICE_M2_"+str(n)+"M"]=Series(ratio_series(rows,macro["M2SL"],n))
    def windows(anchor):
        result={}
        for lead in LEADS:
            d=shift_month(anchor,-lead)
            if d<rows[0][0]:
                continue
            signals={}
            for key,s in series.items():
                ratio=key.startswith("PRICE_M2_")
                # For ratios only completed month prior to anchor. Other series aligned by observation date,
                # NOT release date, and not usable for a real-time prediction.
                lookup=d.replace(day=1)-timedelta(days=1) if ratio else d
                value=s.point(lookup,"monthly" if ratio else catalog[key][1],"high" if ratio else DIRECTIONS[key])
                if value is not None:
                    signals[key]=value
            result[str(lead)]={"anchor":d.isoformat(),"price":price_features(prices,d),"signals":signals}
        return result
    cases=[{"peak_date":e["peak_date"],"trigger_date":e["trigger_date"],
            "max_drawdown_pct":e["max_drawdown_pct"],"threshold_first_dates":e["threshold_first_dates"],
            "right_censored":e["right_censored"],"windows":windows(date.fromisoformat(e["peak_date"]))}
           for e in episodes if "20" in e["threshold_first_dates"]]
    controls=[{"anchor":d.isoformat(),"windows":windows(d)} for d in control_dates(rows)]
    return {"evidence_type":"retrospective_latest_vintage_observation_alignment",
            "backtest_eligible":False,"actual_alerts_enabled":False,
            "cycle":{str(t):interval_summary(episodes,t) for t in THRESHOLDS},
            "major_cases":cases,"quiet_controls":controls,
            "signal_counts":compare_counts(cases,controls),
            "notes":["Peak dates are retrospective labels; lead 0 is not a knowable peak signal.",
                     "Macro observation dates are not release dates; no point-in-time claims.",
                     "Quiet controls are selected retrospectively and not a base-rate estimate.",
                     "Signal tails and counts are exploratory, not probabilities or causal evidence.",
                     "Adjacent episodes and pre-event windows may overlap; not independent samples."]}
