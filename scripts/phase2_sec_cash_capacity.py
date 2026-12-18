"""A-01 offline cash capacity from stored SEC candidate facts; no network or publication."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
from audit_phase2_sec_accession_review import CIKS, load_private_zip, read_bounded, require
from phase2_sec_candidate_agreement import paths_for_slot
from phase2_sec_ttm_continuity import CUTOFF

QUARTERS = tuple(f'{y}-{d}' for y in range(2023, 2027)
                 for d in ('03-31', '06-30', '09-30', '12-31')
                 if '2023-12-31' <= f'{y}-{d}' <= '2026-09-30')
METRICS = {'revenue': 'RevenueFromContractWithCustomerExcludingAssessedTax',
           'operatingIncome': 'OperatingIncomeLoss',
           'cashPpe': 'PaymentsToAcquirePropertyPlantAndEquipment',
           'operatingCash': 'NetCashProvidedByUsedInOperatingActivities'}
STATES = ('agreed', 'no-candidate', 'conflicting', 'invalid-sign')


def quarter_value(gaap, metric, end, fiscal_start):
    require(metric in METRICS and end in QUARTERS and fiscal_start in (1, 7), 'quarter scope')
    paths = paths_for_slot(gaap, (METRICS[metric],), end, fiscal_start)
    values = {p['amount'] for p in paths}
    if not values:
        return None, 'no-candidate'
    if len(values) != 1:
        return None, 'conflicting'
    v = next(iter(values))
    if not math.isfinite(v) or (metric in ('cashPpe', 'revenue') and v < 0):
        return None, 'invalid-sign'
    return v, 'agreed'


def window_metrics(values):
    require(set(values) == set(METRICS) and all(len(x) == 4 for x in values.values()), 'four exact quarters required')
    sums = {k: sum(nums) if all(v is not None for v in nums) else None for k, nums in values.items()}
    c, o, rev, op = (sums[k] for k in ('cashPpe', 'operatingCash', 'revenue', 'operatingIncome'))
    return {**sums, 'cashAfterPpe': None if c is None or o is None else o-c,
            'cashPpeToOcfPct': 100*c/o if c is not None and o is not None and o > 0 else None,
            'operatingMarginPct': 100*op/rev if op is not None and rev is not None and rev > 0 else None}


def direction(a, b):
    return 'unknown' if a is None or b is None else 'up' if b > a else 'down' if b < a else 'unchanged'


def analyze(payloads, *, consent=False):
    require(consent is True and set(payloads) == set(CIKS), 'explicit local review and exact issuer set')
    issuers = []
    for ticker in CIKS:
        p = payloads[ticker]
        require(str(p['cik']).lstrip('0') == CIKS[ticker], 'issuer identity')
        gaap = p['facts']['us-gaap']
        records = {k: [quarter_value(gaap, k, end, 7 if ticker == 'MSFT' else 1)
                       for end in QUARTERS] for k in METRICS}
        windows = []
        for start in (0, 4, 8):
            local = {k: [v for v, _ in nums[start:start+4]] for k, nums in records.items()}
            windows.append({'firstQuarterEnd': QUARTERS[start], 'lastQuarterEnd': QUARTERS[start+3],
                            **window_metrics(local)})
        issuers.append({'ticker': ticker, 'quarterStatus': {k: [s for _, s in nums] for k, nums in records.items()},
                        'windows': windows})
    return {'format': 'INVESTLAB_SEC_CASH_CAPACITY_PRIVATE_V1', 'classification': 'stored-user-archive-unverified',
            'captureCutoffExclusive': CUTOFF, 'quarters': list(QUARTERS), 'issuers': issuers,
            'sourceVerified': False, 'firstAvailableVerified': False, 'filingsReconciled': False,
            'aiSpecificCapexVerified': False, 'aiRoiComputed': False, 'publicationAllowed': False,
            'modelEligible': False, 'databaseWrites': 0, 'newExternalRequests': 0}


def metadata(private, archive_sha256):
    """Only eligibility counts; never emit issuer monetary values, ratios, source rows or directions."""
    rows = private['issuers']
    keys = ('revenue', 'operatingIncome', 'cashPpe', 'operatingCash', 'cashAfterPpe',
            'cashPpeToOcfPct', 'operatingMarginPct')
    windows = []
    for i in range(3):
        w = [r['windows'][i] for r in rows]
        windows.append({'firstQuarterEnd': w[0]['firstQuarterEnd'], 'lastQuarterEnd': w[0]['lastQuarterEnd'],
                        'eligibleIssuerCounts': {k: sum(x[k] is not None for x in w) for k in keys}})
    return {'format': 'INVESTLAB_SEC_CASH_CAPACITY_AUDIT_V1', 'classification': private['classification'],
            'archiveSha256': archive_sha256, 'captureCutoffExclusive': CUTOFF, 'quarters': list(QUARTERS),
            'issuerCount': len(rows), 'metricCount': len(METRICS), 'quarterMetricSlots': len(rows)*len(QUARTERS)*len(METRICS),
            'quarterStatusCounts': {s: sum(v == s for r in rows for vals in r['quarterStatus'].values() for v in vals) for s in STATES},
            'windows': windows, 'comparableLatestTwoWindows': {k: sum(direction(r['windows'][1][k], r['windows'][2][k]) != 'unknown' for r in rows) for k in keys},
            'privateArithmeticPerformed': True, 'issuerAmountsOrRatiosPublished': False,
            'sourceVerified': False, 'firstAvailableVerified': False, 'filingsReconciled': False,
            'aiSpecificCapexVerified': False, 'aiRoiComputed': False, 'modelEligible': False,
            'databaseWrites': 0, 'newExternalRequests': 0}


def review(raw, expected_sha256, *, consent=False):
    require(consent is True, 'explicit offline research consent')
    private = analyze(load_private_zip(raw, expected_sha256), consent=True)
    return private, metadata(private, hashlib.sha256(raw).hexdigest())


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--local-private-zip', required=True)
    p.add_argument('--expected-sha256', required=True)
    p.add_argument('--confirm-local-review', action='store_true')
    p.add_argument('--private-output', help='Optional new local-only file; never publish')
    a = p.parse_args()
    if not a.confirm_local_review:
        p.error('explicit local review consent required')
    private, audit = review(read_bounded(a.local_private_zip, 25_000_000), a.expected_sha256, consent=True)
    if a.private_output:
        fd = os.open(Path(a.private_output), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, 'w', encoding='utf-8') as out:
            json.dump(private, out, ensure_ascii=False, allow_nan=False, indent=2)
            out.write('\n')
    print(json.dumps(audit, ensure_ascii=False, allow_nan=False))


if __name__ == '__main__':
    main()
