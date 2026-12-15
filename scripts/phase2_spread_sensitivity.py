"""Descriptive observed Treasury runs and candidate date coverage; no market returns."""
import calendar,datetime as dt
from bisect import bisect_left
from itertools import combinations
from phase2_nominal_spread_observed import bp,describe,load_rows,scoped_rows,SCOPE_START
from phase2_macro_upload_review import require
from phase2_macro_index_alignment import index_dates,day
THRESHOLDS=(0,-5,-10,-25,-50)
DURATIONS=(1,5,20,60)
HORIZONS=(1,3,6,12)
TYPES=('short-fall','long-rise','both','other')
def direction(ds,dl):
    return 'both' if ds<0 and dl>0 else 'short-fall' if ds<0 and dl<=0 else 'long-rise' if dl>0 and ds>=0 else 'other'
def runs(rows,threshold):
    out=[];start=None
    for i,(d,s,l) in enumerate(rows):
        if l-s<threshold:
            if start is None:start=i
        elif start is not None:
            a,ps,pl=rows[start];b,es,el=rows[i-1]
            out.append({'first':a,'last':b,'exit':d,'n':i-start,'exitDayType':direction(s-es,l-el),'episodeType':direction(s-ps,l-pl)})
            start=None
    if start is not None:
        out.append({'first':rows[start][0],'last':rows[-1][0],'exit':None,'n':len(rows)-start,'exitDayType':None,'episodeType':None})
    return out
def add_months(s,n):
    d=dt.date.fromisoformat(s);y,m=divmod(d.year*12+d.month-1+n,12);m+=1
    return dt.date(y,m,min(d.day,calendar.monthrange(y,m)[1])).isoformat()
def coverage(events,idx):
    dates=sorted(set(idx['NDX'])&set(idx['SPX']))
    require(bool(dates) and all(day(d)==d for d in dates),'index coverage')
    result=[]
    for n in DURATIONS:
        e=[r for r in events if r['n']>=n and r['exit'] is not None]
        matched=[r['exit'] for r in e if r['exit'] in dates]
        bounds={};overlaps={}
        for m in HORIZONS:
            windows=[]
            for d in matched:
                i=bisect_left(dates,add_months(d,m))
                if i<len(dates):windows.append((d,dates[i]))
            bounds[str(m)]=len(windows)
            overlaps[str(m)]=sum(b<=z for (a,z),(b,w) in combinations(windows,2))
        result.append({'minimumObservedDays':n,'completedRuns':len(e),'exactExitDateMatches':len(matched),'candidateHorizonCounts':bounds,'overlappingWindowPairs':overlaps})
    return result
def review_rows(rows,idx,*,consent=False,start=SCOPE_START,end=None):
    require(consent is True,'consent')
    rows=scoped_rows(rows,start=start,end=end)
    baseline=describe(rows,consent=True,start=start,end=end)
    values=[(d,bp(s),bp(l)) for d,s,l in rows]
    events=runs(values,0)
    require(len(events)==baseline['episodeCount'],'base consistency')
    eligible=[e for e in events if not (baseline['leftBoundaryInverted'] and e['first']==rows[0][0])]
    def count_types(key):
        return {k:sum(r[key]==k for r in events) for k in TYPES}
    sensitivities=[]
    for t in THRESHOLDS:
        rr=runs(values,t)
        sensitivities.append({'strictBelowBp':t,'runs':len(rr),'days':sum(x['n'] for x in rr),'longest':max((x['n'] for x in rr),default=0),'min5':sum(x['n']>=5 for x in rr),'min20':sum(x['n']>=20 for x in rr),'min60':sum(x['n']>=60 for x in rr)})
    return {'format':'INVESTLAB_SPREAD_SENSITIVITY_V1','classification':'observed-row-and-date-coverage-only','scope':baseline['scope'],'leftBoundaryInverted':baseline['leftBoundaryInverted'],'excludedLeftBoundaryRunCount':len(events)-len(eligible),'dates':len(rows),'first':rows[0][0],'last':rows[-1][0],'sensitivity':sensitivities,'exits':{'completed':sum(x['exit'] is not None for x in events),'day':count_types('exitDayType'),'whole':count_types('episodeType')},'dateCoverage':coverage(eligible,idx),'officialCalendarVerified':False,'firstAvailableVerified':False,'sourceRightsVerified':False,'actualMarketReturns':None,'independentSampleCount':None,'predictiveResults':None,'modelEligible':False,'newProviderRequests':0,'databaseWrites':0}
def review(raw_snapshots,nominal_raw,index_raw,*,consent=False):
    require(consent is True,'consent')
    return review_rows(load_rows(raw_snapshots,nominal_raw,consent=True),index_dates(index_raw,consent=True),consent=True)

def review_exit_yield_paths(rows,*,consent=False,start=SCOPE_START,end=None):
    """Fixed 20/60 observed-interval cohort; no market outcome or forecast."""
    require(consent is True,'consent')
    rows=scoped_rows(rows,start=start,end=end)
    values=[(d,bp(s),bp(l)) for d,s,l in rows]
    index={r[0]:i for i,r in enumerate(values)}
    left=values[0][2]<values[0][1]
    completed=[e for e in runs(values,0) if e['exit'] is not None and not (left and e['first']==values[0][0])]
    def mean(a):return sum(a)/len(a) if a else None
    results=[]
    for minimum in DURATIONS:
        candidates=[e for e in completed if e['n']>=minimum]
        included=[];audit=[];reserved=-1
        for e in candidates:
            i=index[e['exit']]
            if i<reserved:status='overlap'
            else:
                reserved=i+60
                if reserved>=len(values):status='incomplete'
                else:status='included';included.append((i,e['exitDayType']))
            audit.append({'exit':e['exit'],'observedInversionRows':e['n'],'exitDayType':e['exitDayType'],'status':status})
        def summarize(cohort):
            horizons=[]
            for n in (20,60):
                ds=[values[i+n][1]-values[i][1] for i in cohort]
                dl=[values[i+n][2]-values[i][2] for i in cohort]
                spread=[b-a for a,b in zip(ds,dl)]
                horizons.append({'observedIntervals':n,'n':len(cohort),'shortMeanBp':mean(ds),'longMeanBp':mean(dl),'spreadMeanBp':mean(spread),'shortDown':sum(x<0 for x in ds),'longDown':sum(x<0 for x in dl),'spreadWiden':sum(x>0 for x in spread)})
            return horizons
        segments=[]
        for kind in TYPES:
            cohort=[i for i,t in included if t==kind]
            segments.append({'exitDayType':kind,'candidateCount':sum(e['exitDayType']==kind for e in candidates),'includedCount':len(cohort),'horizons':summarize(cohort)})
        results.append({'minimumObservedDays':minimum,'candidateCount':len(candidates),'includedCount':len(included),'overlapCount':sum(x['status']=='overlap' for x in audit),'incompleteCount':sum(x['status']=='incomplete' for x in audit),'audit':audit,'horizons':summarize([i for i,_ in included]),'exitDaySegments':segments})
    return {'format':'INVESTLAB_EXIT_YIELD_PATHS_LOCAL_V1','start':start,'first':values[0][0],'last':values[-1][0],'dates':len(values),'leftBoundaryInverted':left,'completedEligibleRuns':len(completed),'results':results,'selectionRule':'reserve-60-observed-intervals-before-completeness','officialCalendarVerified':False,'historicalAvailabilityVerified':False,'independentSampleCount':None,'actualMarketReturns':None,'predictiveResults':None,'modelEligible':False,'databaseWrites':0}

def review_exit_policy_proximity(rows,policy,*,consent=False,start=SCOPE_START,end=None):
    """Date proximity of incomplete stored policy samples, not causal or as-of evidence."""
    require(consent is True,'consent')
    rows=scoped_rows(rows,start=start,end=end)
    require(isinstance(policy,dict) and policy.get('historyComplete') is False and isinstance(policy.get('rows'),list),'incomplete stored policy samples only')
    samples=[];seen=set()
    for x in policy['rows']:
        d=x['date'];require(day(d)==d and d>=SCOPE_START and d not in seen,'policy date identity');seen.add(d)
        require(x['action'] in ('cut','hold','hike') and isinstance(x['changeBp'],int) and not isinstance(x['changeBp'],bool),'policy action')
        require((x['changeBp']<0 if x['action']=='cut' else x['changeBp']>0 if x['action']=='hike' else x['changeBp']==0),'policy direction')
        if d>=start and d<=rows[-1][0]:samples.append((d,x['action'],x['changeBp']))
    values=[(d,bp(s),bp(l)) for d,s,l in rows]
    left=values[0][2]<values[0][1]
    events=[e for e in runs(values,0) if e['exit'] is not None and not (left and e['first']==values[0][0])]
    results=[]
    for e in events:
        d=dt.date.fromisoformat(e['exit']);near=[]
        for date,action,change in sorted(samples):
            delta=(dt.date.fromisoformat(date)-d).days
            if abs(delta)<=60:near.append({'date':date,'action':action,'changeBp':change,'calendarDayOffset':delta})
        lower=d-dt.timedelta(days=60);upper=d+dt.timedelta(days=60)
        clipped={'beforeScope':lower<dt.date.fromisoformat(start),'afterLastObservation':upper>dt.date.fromisoformat(rows[-1][0])}
        results.append({'exit':e['exit'],'observedInversionRows':e['n'],'matches':near,'status':'stored-sample-nearby' if near else 'no-stored-sample','comparisonWindowClipped':clipped})
    pairs=[m for x in results for m in x['matches']]
    by_action={a:len({m['date'] for m in pairs if m['action']==a}) for a in ('cut','hold','hike')}
    timing={'beforeExit':sum(m['calendarDayOffset']<0 for m in pairs),'onExit':sum(m['calendarDayOffset']==0 for m in pairs),'afterExit':sum(m['calendarDayOffset']>0 for m in pairs)}
    return {'format':'INVESTLAB_EXIT_POLICY_PROXIMITY_LOCAL_V1','scopeStart':start,'last':rows[-1][0],'leftBoundaryInverted':left,'exitCount':len(results),'storedSampleCount':len(samples),'matchedExitCount':sum(bool(x['matches']) for x in results),'unmatchedExitCount':sum(not x['matches'] for x in results),'distinctMatchedPolicyDates':len({m['date'] for m in pairs}),'distinctMatchedPolicyDatesByAction':by_action,'matchedPairCount':len(pairs),'matchedPairTiming':timing,'clippedWindowCount':sum(any(x['comparisonWindowClipped'].values()) for x in results),'independentSampleCount':None,'results':results,'historyComplete':False,'noMatchImpliesHold':False,'officialCalendarVerified':False,'historicalAvailabilityVerified':False,'causalInference':False,'actualMarketReturns':None,'predictiveResults':None,'modelEligible':False,'databaseWrites':0}


def review_stored_exit_policy_proximity(rows,stored,*,consent=False,start=SCOPE_START,end=None):
    """Use the existing stored retrospective policy-window audit without widening its evidence."""
    require(consent is True,'consent')
    require(isinstance(stored,dict) and stored.get('format')=='INVESTLAB_STORED_POLICY_WINDOW_REVIEW_V1','stored policy review format')
    p=stored.get('result')
    require(isinstance(p,dict) and p.get('historyComplete') is False and p.get('firstAvailableVerified') is False and p.get('modelEligible') is False,'stored evidence limits')
    require(isinstance(p.get('rows'),list) and all(isinstance(x,dict) and x.get('source') in ('fomc','macro') for x in p['rows']),'stored announcement source')
    counts=p.get('counts')
    require(isinstance(counts,dict) and counts.get('events')==len(p['rows']),'stored event count')
    for a in ('cut','hold','hike'):
        require(counts.get(a+'s')==sum(x.get('action')==a for x in p['rows']),'stored action count')
    return review_exit_policy_proximity(rows,p,consent=True,start=start,end=end)
