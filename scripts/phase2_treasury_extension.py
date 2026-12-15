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
    # Official annual export can spell the 1.5-month tenor in full.
    if kind == 'nominal' and header == NOMINAL[:2] + ['1.5 month'] + NOMINAL[2:]:
        header = NOMINAL_NEW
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


def review_macro_event_windows(policy_packet, release_packet, calendars, cutoff, *, horizons=(1,5,20,60), local_review_confirmed=False):
    """Metadata-only release-to-candidate-close alignment. No price observations.
    Calendar rows are explicitly supplied, not inferred from weekdays or price rows.
    A close exactly at the release instant is ambiguous; never shift that event.
    """
    need(local_review_confirmed is True,'explicit local review required')
    def instant(x):
        need(isinstance(x,str),'instant type')
        t=dt.datetime.fromisoformat(x)
        need(t.tzinfo is not None,'timezone required')
        return t
    def official(url,host,prefix):
        need(isinstance(url,str) and len(url)<=1000,'source URL')
        u=urlparse(url)
        need(u.scheme=='https' and u.netloc==host and u.path.startswith(prefix) and not u.query and not u.fragment,'official source path')
    end=instant(cutoff)
    need(isinstance(horizons,(list,tuple)) and 1<=len(horizons)<=8 and all(type(n) is int and 1<=n<=252 for n in horizons) and list(horizons)==sorted(set(horizons)),'horizons')
    need(isinstance(release_packet,dict) and set(release_packet)=={'format','records','historyComplete','firstAvailableVerified','modelEligible'} and release_packet['format']=='INVESTLAB_MACRO_RELEASE_SAMPLES_V1' and all(release_packet[k] is False for k in ('historyComplete','firstAvailableVerified','modelEligible')),'release packet')
    need(isinstance(release_packet['records'],list) and 0<len(release_packet['records'])<=500,'release count')
    need(isinstance(policy_packet.get('records'),list) and len(policy_packet['records'])<=500,'policy count')
    # Existing validated policy format is reused; no duplicated data collector.
    policy=policy_samples_as_of(policy_packet,cutoff)['records']
    records=[];ids=set();source_keys=set()
    def add(r):
        key=(r['kind'],r['publishedAt'])
        need(r['id'] not in ids and (r['kind'],instant(r['publishedAt'])) not in source_keys,'duplicate release')
        ids.add(r['id']);source_keys.add((r['kind'],instant(r['publishedAt'])));records.append(r)
    for r in policy:
        add({'id':'fomc-'+instant(r['publishedAt']).astimezone(NY).date().isoformat(),'kind':'fomc','publishedAt':r['publishedAt'],'referencePeriod':None,'sourceUrl':r['statementUrl'],'action':r['action'],'changeBp':r['changeBp'],'effectiveDate':r['effectiveDate']})
    future=0
    for r in release_packet['records']:
        need(isinstance(r,dict) and set(r)=={'id','kind','publishedAt','referencePeriod','sourceUrl','action','changeBp','effectiveDate','effectiveDateSource'},'release schema')
        t=instant(r['publishedAt']); d=t.astimezone(NY).date()
        need(dt.date(1990,1,1)<=d and isinstance(r['id'],str) and 0<len(r['id'])<=80 and r['id']==r['id'].strip(),'release id/date')
        if r['kind']=='fomc':
            official(r['sourceUrl'],'www.federalreserve.gov','/newsevents/pressreleases/monetary')
            need(r['referencePeriod'] is None and type(r['changeBp']) is int and ((r['action']=='hike' and r['changeBp']>0) or (r['action']=='cut' and r['changeBp']<0) or (r['action']=='hold' and r['changeBp']==0)),'policy action')
            if r['action']=='hold':
                need(r['effectiveDate'] is None and r['effectiveDateSource'] is None,'hold effective date')
            else:
                official(r['effectiveDateSource'],'www.federalreserve.gov','/newsevents/pressreleases/monetary')
                need(dt.date.fromisoformat(r['effectiveDate'])>=d,'effective date')
        else:
            need(r['kind'] in ('cpi','employment') and all(r[k] is None for k in ('action','changeBp','effectiveDate','effectiveDateSource')),'macro release type')
            official(r['sourceUrl'],'www.bls.gov','/news.release/archives/'+('cpi_' if r['kind']=='cpi' else 'empsit_'))
            from phase2_dated_edition_review import period_end
            need(period_end(r['referencePeriod'],'month')<d,'reference period')
        if t>end:future+=1;continue
        add({k:v for k,v in r.items() if k!='effectiveDateSource'})
    need(isinstance(calendars,dict) and set(calendars)=={'NDX','SPX'},'both index calendars required')
    lanes={}
    for ticker,c in calendars.items():
        need(isinstance(c,dict) and set(c)=={'start','end','sessions','calendarVerified'} and c['calendarVerified'] is False,'calendar candidate schema')
        start,stop=dt.date.fromisoformat(c['start']),dt.date.fromisoformat(c['end'])
        need(dt.date(1990,1,1)<=start<=stop and isinstance(c['sessions'],list) and 1<=len(c['sessions'])<=12000,'calendar scope')
        sessions=[];prev=None
        for row in c['sessions']:
            need(isinstance(row,dict) and set(row)=={'date','openAt','closeAt'},'session schema')
            d=dt.date.fromisoformat(row['date']); op,cl=instant(row['openAt']),instant(row['closeAt'])
            need(start<=d<=stop and d.weekday()<5 and op.astimezone(NY).date()==d and cl.astimezone(NY).date()==d and op<cl and (prev is None or d>prev),'session chronology')
            prev=d;sessions.append((d,op,cl))
        lanes[ticker]=(start,stop,sessions)
    results=[]
    for event in sorted(records,key=lambda r:instant(r['publishedAt'])):
        t=instant(event['publishedAt']);d=t.astimezone(NY).date();windows={}
        for ticker,(start,stop,sessions) in lanes.items():
            out={'status':'outside-candidate-scope','phase':None,'priorCloseDate':None,'firstPostReleaseCloseDate':None,'horizonDates':{str(n):None for n in horizons},'overlappingReleaseIds':[]}
            windows[ticker]=out
            if not start<=d<=stop:continue
            if any(cl==t for _,_,cl in sessions):
                out['status']='release-at-close-ambiguous';continue
            idx=next((i for i,(_,_,cl) in enumerate(sessions) if cl>t),None)
            if idx is None or idx==0:
                out['status']='candidate-boundary-missing';continue
            sd,op,cl=sessions[idx]
            if sd==d:phase='before-open' if t<op else 'during-session'
            elif any(x[0]==d for x in sessions):phase='after-close'
            else:phase='non-session-date'
            out.update({'status':'candidate-only' if cl<=end else 'pending-first-close','phase':phase,'priorCloseDate':sessions[idx-1][0].isoformat(),'firstPostReleaseCloseDate':sd.isoformat() if cl<=end else None})
            for n in horizons:
                if idx+n<len(sessions) and sessions[idx+n][2]<=end:out['horizonDates'][str(n)]=sessions[idx+n][0].isoformat()
            # Overlap is a warning, not a complete competing-event inventory.
            bound=sessions[min(idx+max(horizons),len(sessions)-1)][2]
            out['overlappingReleaseIds']=[x['id'] for x in records if x['id']!=event['id'] and sessions[idx-1][2]<instant(x['publishedAt'])<=bound]
        results.append({**event,'windows':windows})
    return {'format':'INVESTLAB_MACRO_EVENT_WINDOW_REVIEW_V1','cutoff':cutoff,'horizonsAfterFirstClose':list(horizons),'rows':results,'excludedLaterMacroReleases':future,'historyComplete':False,'calendarVerified':False,'firstAvailableVerified':False,'firstAffectedSessionVerified':False,'finalDdayVerified':False,'independentSampleCount':None,'actualReturns':None,'backtestEligible':False,'modelEligible':False,'actualAlertsEnabled':False,'requests':0,'databaseWrites':0}
