"""Synthetic-fixture preparation for VIX/VXN OHLC and secondary close alignment.
Actual source rights remain unresolved; do not pass actual history files.
Only aggregate synthetic output; no fetch, operational risk threshold, model or alert.
"""
import argparse
import csv
import json
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from statistics import median
from scripts.review_vix_intraday_persistence import review, THRESHOLDS

def positive_decimal(raw):
    try:
        value = Decimal(raw)
    except (InvalidOperation, TypeError):
        raise ValueError("invalid volatility value") from None
    if not value.is_finite() or value <= 0:
        raise ValueError("nonpositive or nonfinite volatility")
    return value

def ohlc_closes(path, start, end):
    # Reuse existing strict OHLC scope/order/positivity/bounds gate for each input.
    if review(path, start, end)["status"] != "descriptive-only":
        raise ValueError("invalid or empty OHLC scope")
    out = {}
    with open(path, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            d = datetime.strptime(row["DATE"], "%m/%d/%Y").date()
            if start <= d <= end:
                if d.weekday() >= 5 or None in row:
                    raise ValueError("weekend or unexpected OHLC field")
                out[d] = positive_decimal(row["CLOSE"])
    return out

def fred_closes(path, start, end):
    rows, previous = {}, None
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != ["observation_date", "VIXCLS"]:
            raise ValueError("unexpected secondary close header")
        for row in reader:
            d = date.fromisoformat(row["observation_date"])
            if previous is not None and d <= previous:
                raise ValueError("duplicate or out-of-order secondary date")
            previous = d
            if start <= d <= end:
                if None in row or row["VIXCLS"] is None:
                    raise ValueError("unexpected secondary field")
                raw = row["VIXCLS"].strip()
                rows[d] = None if raw in ("", ".") else positive_decimal(raw)
    return rows

def direction(delta):
    return "up" if delta > 0 else "down" if delta < 0 else "flat"

def compare(vix, vxn, secondary):
    common = set(vix) & set(vxn)
    union = sorted(set(vix) | set(vxn))
    if not common:
        raise ValueError("no coincident volatility observations")
    spread = [vxn[d] - vix[d] for d in sorted(common)]
    groups = {a+"_"+b:0 for a in ("up","down","flat") for b in ("up","down","flat")}
    skipped_missing, skipped_gap = 0, 0
    # Never bridge a date supplied by only one source, nor a gap >4 calendar days.
    for previous, current in zip(union, union[1:]):
        if previous not in common or current not in common:
            skipped_missing += 1
        elif (current-previous).days > 4:
            skipped_gap += 1
        else:
            groups[direction(vix[current]-vix[previous])+"_"+direction(vxn[current]-vxn[previous])] += 1
    numeric = {d:v for d,v in secondary.items() if v is not None}
    matched = set(vix) & set(numeric)
    differences = [abs(vix[d]-numeric[d]) for d in matched if vix[d]!=numeric[d]]
    vix_only = set(vix)-set(vxn)
    # Cohorts use prior VIX study thresholds solely as common descriptive cutoffs.
    thresholds=[]
    for t in THRESHOLDS:
        thresholds.append({
            "cutoff_points":t, "both_ge":sum(vix[d]>=t and vxn[d]>=t for d in common),
            "vix_only_ge":sum(vix[d]>=t>vxn[d] for d in common),
            "vxn_only_ge":sum(vxn[d]>=t>vix[d] for d in common),
            "neither_ge":sum(vix[d]<t and vxn[d]<t for d in common)})
    return {
        "vix_rows":len(vix), "vxn_rows":len(vxn), "common_rows":len(common),
        "common_first":min(common).isoformat(), "common_last":max(common).isoformat(),
        "vix_only_rows":len(vix_only), "vxn_only_rows":len(set(vxn)-set(vix)),
        "secondary_supplied_rows":len(secondary), "secondary_missing_rows":len(secondary)-len(numeric),
        "secondary_numeric_rows":len(numeric), "vix_secondary_numeric_match_dates":len(matched),
        "vix_secondary_same_close":len(matched)-len(differences), "vix_secondary_close_mismatches":len(differences),
        "vix_secondary_max_abs_mismatch_points":str(max(differences)) if differences else None,
        "vix_numeric_without_secondary":len(set(vix)-set(numeric)), "secondary_numeric_without_vix":len(set(numeric)-set(vix)),
        "vix_only_with_secondary_numeric":len(vix_only&set(numeric)),
        "spread_vxn_minus_vix_points":{"positive":sum(x>0 for x in spread),"negative":sum(x<0 for x in spread),"zero":sum(x==0 for x in spread),
            "median":str(median(spread)), "min":str(min(spread)), "max":str(max(spread))},
        "adjacent_union_pairs":max(0,len(union)-1), "eligible_adjacent_common_pairs":sum(groups.values()),
        "skipped_missing_in_one_source":skipped_missing, "skipped_gap_over_four_days":skipped_gap,
        "direction_counts_vix_then_vxn":groups, "descriptive_cutoffs":thresholds,
        "calendar_verified":False, "source_rights_independently_verified":False,
        "retrospective":True,"model_eligible":False,"actual_alerts_enabled":False,
    }

def analyze(vix_path,vxn_path,secondary_path,start,end,*,synthetic_fixture=False):
    if synthetic_fixture is not True:
        raise ValueError('actual volatility-source analysis is not authorized; synthetic fixtures only')
    if not date(2000,1,1)<=start<=end:
        raise ValueError("research scope must start in 2000 or later")
    return {"synthetic":True,"source_scope":"synthetic-fixture-only","requested_start":start.isoformat(),"requested_end":end.isoformat(),**compare(
        ohlc_closes(vix_path,start,end),ohlc_closes(vxn_path,start,end),
        fred_closes(secondary_path,start,end))}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for name in ("vix","vxn","secondary"):
        p.add_argument(name)
    p.add_argument("--start",required=True,type=date.fromisoformat)
    p.add_argument("--end",required=True,type=date.fromisoformat)
    p.add_argument("--synthetic-fixture",action="store_true",required=True,help="Confirm all inputs are synthetic fixtures, not actual market history")
    a=p.parse_args()
    print(json.dumps(analyze(a.vix,a.vxn,a.secondary,a.start,a.end,synthetic_fixture=a.synthetic_fixture),indent=2))
