#!/usr/bin/env python3
"""A-01 offline, retrospective descriptive comparison. No network or model use."""
import argparse
import csv
import json
import math
from collections import Counter
from pathlib import Path
from statistics import correlation

START, END = "2024-01", "2026-10"
def shift(month, n):
    y, m = map(int, month.split("-"))
    a = y * 12 + m - 1 + n
    return f"{a // 12:04d}-{a % 12 + 1:02d}"
def months(first, last):
    while first <= last:
        yield first
        first = shift(first, 1)
def numeric(s):
    if s in ("", "-", None):
        return None
    v = float(s)
    if not math.isfinite(v):
        raise ValueError("nonfinite input")
    return v
def exact_map(rows, expected):
    out = {}
    allowed = set(expected)
    for k, v in rows:
        if k not in allowed:
            continue
        if k in out:
            raise ValueError("duplicate month: " + k)
        out[k] = numeric(v)
    return out
def read_m2(path, expected):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        header = [next(reader) for _ in range(6)]
        i = header[5].index("M2.M")
        if (header[4][i], header[0][i], header[2][i], header[3][i]) != (
            "H6/H6_M2/M2.M", "M2; Seasonally adjusted", "1e+09", "USD"):
            raise ValueError("M2 series or unit")
        return exact_map(((r[0], r[i]) for r in reader if r and r[0] in expected), expected)
def read_ip(path, expected):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        header = next(reader)
        matches = [r for r in reader if len(r) >= 6 and r[4] == "G17/IP_MARKET_GROUPS/IP.B50001.S"]
        if len(matches) != 1:
            raise ValueError("IP series")
        r = matches[0]
        if (r[0], r[1], r[2], r[5]) != ("Total index; s.a. IP", "Index:_2022_100", "1", "IP.B50001.S") or len(r) != len(header):
            raise ValueError("IP unit or shape")
        return exact_map(zip(header[6:], r[6:]), expected)
def read_labor(path, expected):
    data = json.loads(Path(path).read_text(encoding="utf-8-sig"))
    if data["status"] != "REQUEST_SUCCEEDED":
        raise ValueError("BLS status")
    matches = [s for s in data["Results"]["series"] if s["seriesID"] == "LNS14000000"]
    if len(matches) != 1:
        raise ValueError("BLS series")
    return exact_map(((r["year"] + "-" + r["period"][1:], r["value"]) for r in matches[0]["data"] if r["period"] in {f"M{i:02d}" for i in range(1,13)}), expected)
def yoy(data, month):
    a, b = data.get(month), data.get(shift(month, -12))
    if a is None or b is None or a <= 0 or b <= 0:
        raise ValueError("missing or invalid positive macro level: " + month)
    return 100 * (a / b - 1)
def diff(data, month, n):
    a, b = data.get(month), data.get(shift(month, -n))
    return None if a is None or b is None else round(a - b, 1)
def sign(x):
    return "+" if x > 0 else "-" if x < 0 else "0"
def corr(a, b):
    try:
        return round(correlation(a, b), 6)
    except (ValueError, ZeroDivisionError):
        return None
def summarize(obs, key):
    good = [x for x in obs if x[key] is not None]
    return {
        "count": len(good), "first": good[0]["month"] if good else None,
        "last": good[-1]["month"] if good else None,
        "missingMonths": [x["month"] for x in obs if x[key] is None],
        "m2YoYvsUnemploymentChangePearson": corr([x["m2YoY"] for x in good], [x[key] for x in good]),
        "ipYoYvsUnemploymentChangePearson": corr([x["ipYoY"] for x in good], [x[key] for x in good]),
        "signCombinations": dict(Counter(sign(x["m2YoY"])+sign(x["ipYoY"])+sign(x[key]) for x in good)),
        "positiveM2AndIPWithUnemploymentRise": sum(x["m2YoY"] > 0 and x["ipYoY"] > 0 and x[key] > 0 for x in good),
        "negativeIPWithUnemploymentRise": sum(x["ipYoY"] < 0 and x[key] > 0 for x in good)
    }
def analyze(m2_path, ip_path, labor_path):
    expected = set(months(shift(START, -12), END))
    m2, ip, labor = read_m2(m2_path, expected), read_ip(ip_path, expected), read_labor(labor_path, expected)
    if any(v is not None and not 0 <= v <= 100 for v in labor.values()):
        raise ValueError("BLS percent range")
    obs = [{"month": k, "m2YoY": yoy(m2,k), "ipYoY": yoy(ip,k),
            "unemployment": labor.get(k), "unemploymentMoM": diff(labor,k,1),
            "unemploymentYoY": diff(labor,k,12)} for k in months(START, END)]
    return {
        "range": {"first": START,"last": END,"months":len(obs),
                  "completeLevels":sum(x["unemployment"] is not None for x in obs),
                  "missingUnemployment":[x["month"] for x in obs if x["unemployment"] is None]},
        "monthly": summarize(obs,"unemploymentMoM"), "annual": summarize(obs,"unemploymentYoY"),
        "last": obs[-1]
    }
if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for name in ("m2", "industrial_production", "unemployment"):
        p.add_argument(name)
    args = p.parse_args()
    print(json.dumps(analyze(args.m2,args.industrial_production,args.unemployment),indent=2,allow_nan=False))
