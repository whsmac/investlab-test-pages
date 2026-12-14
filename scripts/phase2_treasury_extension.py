"""Read-only Treasury archive/annual CSV candidate review, and dated policy samples.
No network, writes, source authenticity or first-availability attestation.
"""
import csv
import datetime as dt
import hashlib
import io
from zoneinfo import ZoneInfo
from urllib.parse import urlparse
from phase2_direct_csv import NOMINAL, REAL, need, number, observation

NOMINAL_NEW = NOMINAL[:2] + ['1.5 mo'] + NOMINAL[2:]
NY = ZoneInfo('America/New_York')

def parse_treasury_candidate(raw, kind, start, end):
    need(kind in ('nominal', 'real'), 'curve type')
    need(isinstance(raw, bytes) and 0 < len(raw) <= 8_000_000, 'file size')
    start, end = observation(start, 'day'), observation(end, 'day')
    need('1990-01-01' <= start <= end, 'scope')
    rows = list(csv.reader(io.StringIO(raw.decode('utf-8-sig'), newline=''), strict=True))
    need(2 <= len(rows) <= 30006, 'row count')
    header = [x.strip().lower() for x in rows[0]]
    need(header in ([NOMINAL, NOMINAL_NEW] if kind == 'nominal' else [REAL]), 'unrecognized candidate header')
    targets = ['2 yr', '10 yr'] if kind == 'nominal' else ['10 yr']
    out, prev = {}, None
    for row in rows[1:]:
        need(len(row) == len(header), 'ragged row')
        date = observation(row[0], 'day', True)
        need(prev is None or prev < date, 'duplicate or unordered date')
        prev = date
        vals = [None if row[header.index(t)].strip().upper() == 'N/A' else number(row[header.index(t)]) for t in targets]
        need(start <= date <= end, 'date outside declared source range')
        if kind == 'nominal':
            need(all(v is None or v >= 0 for v in vals), 'negative nominal rate')
        out[date] = tuple(vals)
    return out

def review_treasury_candidates(files, kind, start, end, *, local_review_confirmed=False):
    need(local_review_confirmed is True, 'explicit local review required')
    need(isinstance(files, (list, tuple)) and 0 < len(files) <= 40, 'file count')
    merged, hashes, identical = {}, [], 0
    for raw in files:
        records = parse_treasury_candidate(raw, kind, start, end)
        hashes.append(hashlib.sha256(raw).hexdigest())
        for date, values in records.items():
            if date in merged:
                need(merged[date] == values, 'overlapping source conflict')
                identical += 1
            else:
                merged[date] = values
    years = {}
    for date, values in sorted(merged.items()):
        y = years.setdefault(date[:4], {'rows': 0, 'missingBySeries': [0]*len(values)})
        y['rows'] += 1
        for i, value in enumerate(values):
            y['missingBySeries'][i] += value is None
    return {'kind':kind,'first':min(merged),'last':max(merged),'uniqueRows':len(merged),
            'identicalOverlapRows':identical,'sha256':hashes,'years':years,
            'sourceIdentityVerified':False,'calendarVerified':False,'rightsVerified':False,
            'firstAvailableVerified':False,'modelEligible':False,'requests':0,'databaseWrites':0}

def policy_samples_as_of(packet, cutoff):
    need(packet.get('format') == 'INVESTLAB_FOMC_SOURCE_SAMPLES_V1' and packet.get('historyComplete') is False, 'sample format')
    need(all(packet.get(k) is False for k in ('firstAvailableIndependentlyVerified','calendarVerified','modelEligible')), 'sample gates')
    def instant(s):
        t = dt.datetime.fromisoformat(s)
        need(t.tzinfo is not None, 'timezone required')
        return t
    end = instant(cutoff)
    result, seen = [], set()
    for r in packet['records']:
        need(set(r) == {'publishedAt','effectiveDate','action','lowerPct','upperPct','changeBp','statementUrl','effectiveDateSource'}, 'record schema')
        t = instant(r['publishedAt'])
        need(t not in seen, 'duplicate publication instant')
        seen.add(t)
        low, high, bp = r['lowerPct'],r['upperPct'],r['changeBp']
        need(type(low) in (int,float) and type(high) in (int,float) and 0 <= low <= high <= 30 and type(bp) is int, 'rate range')
        need((r['action']=='hike' and bp>0) or (r['action']=='cut' and bp<0) or (r['action']=='hold' and bp==0), 'action/change mismatch')
        def official(u):
            x=urlparse(u)
            return x.scheme=='https' and x.netloc=='www.federalreserve.gov' and not x.query and not x.fragment
        need(official(r['statementUrl']), 'official URL')
        eff=r['effectiveDate']
        if eff is not None:
            need(observation(eff,'day') >= t.astimezone(NY).date().isoformat() and official(r['effectiveDateSource']), 'effective date evidence')
        else:
            need(r['effectiveDateSource'] is None,'unexpected effective date source')
        if t <= end:
            # A published decision may have a future scheduled effective day. Do not label it effective yet.
            result.append({**r,'effectiveByCutoff':None if eff is None else eff <= end.astimezone(NY).date().isoformat()})
    return {'records':sorted(result,key=lambda r:instant(r['publishedAt'])),'historyComplete':False,'modelEligible':False,
            'calendarVerified':False,'firstAvailableIndependentlyVerified':False}
