"""D1 local original-publisher CSV review. Never infer historical availability or use rights."""
import argparse
import calendar
import csv
import datetime as dt
import hashlib
import io
import json
import math
import re
from pathlib import Path

START = "2000-01-01"
# Native source units retained; multiplier recorded separately. Not FRED values.
PROFILES = {
    "I01": ("fed-column", ("FRB_H6.csv",), "H6/H6_M2/M2.M", "M2; Seasonally adjusted", "Currency", 1e9, "USD", "month"),
    "I02": ("fed-column", ("FRB_H41.csv",), "H41/H41/RESPPMA_N.WW", "Assets: Total Assets: Total assets (Less eliminations from consolidation): Wednesday level", "Currency", 1e6, "USD", "day"),
    "I03": ("fed-column", ("FRB_H41_1.csv", "FRB_H41_2.csv"), "H41/H41/RESH4R_N.WW", "Liabilities and Capital: Other Factors Draining Reserve Balances: Reserve balances with Federal Reserve Banks: Wednesday level", "Currency", 1e6, "USD", "day"),
    "I05": ("fed-column", ("FRB_H41.csv",), "H41/H41/RESPPLLDT_N.WW", "Liabilities and Capital: Liabilities: Deposits with F.R. Banks, other than reserve balances: U.S. Treasury, General Account: Wednesday level", "Currency", 1e6, "USD", "day"),
    "I07": ("treasury", ("par-yield-curve-rates-1990-2023.csv",), "2 yr", "Nominal Treasury par yield", "Percent", 1, "NA", "day"),
    "I08": ("treasury", ("par-yield-curve-rates-1990-2023.csv",), "10 yr", "Nominal Treasury par yield", "Percent", 1, "NA", "day"),
    "I09": ("treasury-real", ("par-real-yield-curve-rates-2003-2023.csv",), "10 yr", "Real Treasury par yield", "Percent", 1, "NA", "day"),
    "I20": ("fed-row", ("FRB_G17.csv",), "G17/IP_MARKET_GROUPS/IP.B50001.S", "Total index; s.a. IP", "Index:_2022_100", 1, "NA", "month"),
    "I32": ("fed-column", ("FRB_H8 (1).csv",), "H8/H8/B1058NCBA", "Deposits, all commercial banks, seasonally adjusted", "Currency", 1e6, "USD", "day"),
}
NOMINAL = ['date', '1 mo', '2 mo', '3 mo', '4 mo', '6 mo', '1 yr', '2 yr', '3 yr', '5 yr', '7 yr', '10 yr', '20 yr', '30 yr']
REAL = ['date', '5 yr', '7 yr', '10 yr', '20 yr', '30 yr']


def need(condition, message):
    if not condition:
        raise ValueError(message)


def number(value):
    value = value.strip()
    if value in ('', '.'):
        return None
    need(re.fullmatch(r'[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?', value), 'invalid number')
    n = float(value)
    need(math.isfinite(n), 'nonfinite number')
    return n


def observation(label, cadence, treasury=False):
    if cadence == 'month':
        need(re.fullmatch(r'\d{4}-\d{2}', label), 'invalid month')
        y, m = map(int, label.split('-'))
        return dt.date(y, m, calendar.monthrange(y, m)[1]).isoformat()
    if treasury:
        need(re.fullmatch(r'\d{2}/\d{2}/\d{4}', label), 'invalid Treasury date')
        return dt.datetime.strptime(label, '%m/%d/%Y').date().isoformat()
    d = dt.date.fromisoformat(label).isoformat()
    need(d == label, 'invalid date')
    return d


def parse(raw, profile):
    kind, _, code, desc, unit, multiplier, currency, cadence = profile
    need(len(raw) <= 8_000_000, 'file too large')
    rows = list(csv.reader(io.StringIO(raw.decode('utf-8-sig'), newline=''), strict=True))
    need(2 <= len(rows) <= 30_006 and len(rows[0]) <= 1000, 'row or column limit')
    need(all(len(r) == len(rows[0]) for r in rows), 'ragged CSV')
    if kind == 'fed-column':
        need(len(rows) > 6 and [r[0].strip() for r in rows[:6]] == ['Series Description', 'Unit:', 'Multiplier:', 'Currency:', 'Unique Identifier:', 'Time Period'], 'Fed metadata headers')
        need(rows[4].count(code) == 1, 'missing or duplicate Fed identifier')
        j = rows[4].index(code)
        need(rows[0][j] == desc and rows[1][j] == unit and number(rows[2][j]) == multiplier and rows[3][j] == currency and rows[5][j] == code.split('/')[-1], 'Fed definition/unit mismatch')
        cells = [(r[0], r[j]) for r in rows[6:]]
    elif kind == 'fed-row':
        need(rows[0][:6] == ['Descriptions:', 'Unit:', 'Multiplier:', 'Currency:', 'Unique Identifier:', 'Series Name:'], 'Fed transposed metadata')
        matches = [r for r in rows[1:] if r[4] == code]
        need(len(matches) == 1, 'missing or duplicate Fed identifier')
        r = matches[0]
        need(r[0] == desc and r[1] == unit and number(r[2]) == multiplier and r[3] == currency and r[5] == code.split('/')[-1], 'Fed definition/unit mismatch')
        cells = list(zip(rows[0][6:], r[6:]))
    else:
        need(rows[0] == (NOMINAL if kind == 'treasury' else REAL), 'Treasury archive header mismatch')
        j = rows[0].index(code)
        cells = [(r[0], r[j]) for r in rows[1:]]
    result, last = [], ''
    for label, value in cells:
        date = observation(label, cadence, kind.startswith('treasury'))
        need(date > last, 'duplicate or out-of-order observation')
        last = date
        result.append((date, label, number(value)))
    need(result, 'no observations')
    return result


def audit(root, through):
    through = observation(through, 'day')
    need(through >= START, 'invalid research cutoff')
    output = []
    for indicator, profile in PROFILES.items():
        kind, names, code, desc, unit, multiplier, currency, cadence = profile
        files, combined = [], {}
        for name in names:
            raw = (root / name).read_bytes()
            records = parse(raw, profile)
            digest = hashlib.sha256(raw).hexdigest()
            files.append({'file': name, 'sha256': digest, 'rows': len(records)})
            for date, label, value in records:
                need(date <= through, 'observation after cutoff')
                if date in combined:
                    need(combined[date][:2] == (label, value), 'overlapping source value conflict')
                    combined[date][2].append(digest)
                else:
                    combined[date] = [label, value, [digest]]
        dates = sorted(d for d in combined if d >= START)
        need(dates, 'no research-period observations')
        source = ('US-Treasury:' if kind.startswith('treasury') else 'Federal-Reserve:') + kind + ':' + code
        packet = [{'seriesId': indicator, 'sourceId': source, 'observationDate': d, 'sourcePeriod': combined[d][0], 'value': combined[d][1], 'unit': unit, 'multiplier': multiplier, 'currency': currency, 'versionId': '+'.join(sorted(combined[d][2])), 'evidenceRef': 'sha256:' + '+'.join(sorted(combined[d][2])), 'publishedAt': None, 'availableAt': None, 'firstAvailableVerified': False, 'rightsVerified': False, 'modelEligible': False} for d in dates]
        output.append({'indicatorId': indicator, 'sourceId': source, 'definition': desc, 'unit': unit, 'multiplier': multiplier, 'currency': currency, 'periodConvention': 'month-end label only' if cadence == 'month' else 'original date', 'files': files, 'originalUniqueRows': len(combined), 'excludedBefore2000': len(combined)-len(dates), 'first': dates[0], 'last': dates[-1], 'rows': len(dates), 'missing': sum(r['value'] is None for r in packet), 'rightsVerified': False, 'vintageVerified': False, 'modelEligible': False, 'packet': packet})
    return output


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('root', type=Path)
    p.add_argument('--through', required=True)
    args = p.parse_args()
    # Only schema/coverage metadata leaves the process. No raw values or public export.
    reports = [{k: v for k, v in x.items() if k != 'packet'} for x in audit(args.root, args.through)]
    print(json.dumps(reports, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
