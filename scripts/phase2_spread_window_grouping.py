"""Date-window overlap review: no returns, no independent-sample claim."""
from bisect import bisect_left
from itertools import combinations
from phase2_spread_sensitivity import add_months,runs,DURATIONS,HORIZONS,coverage
from phase2_nominal_spread_observed import load_rows,bp,describe,scoped_rows,SCOPE_START
from phase2_macro_index_alignment import index_dates,day
from phase2_macro_upload_review import require
def group_windows(windows):
    require(len({a for a,b in windows})==len(windows),'duplicate exit dates')
    require(all(day(a)==a and day(b)==b and a<=b for a,b in windows),'window order')
    w=sorted(windows);groups=[];selected=[];end=None
    for a,b in w:
        if not groups or a>groups[-1]['end']:
            groups.append({'start':a,'end':b,'members':[a]})
        else:
            groups[-1]['end']=max(groups[-1]['end'],b);groups[-1]['members'].append(a)
    for a,b in sorted(w,key=lambda x:(x[1],x[0])):
        if end is None or a>end:
            selected.append(a);end=b
    return {'candidateCount':len(w),'overlapPairs':sum(b<=z for (a,z),(b,y) in combinations(w,2)),'overlapGroupCount':len(groups),'groupSizes':[len(g['members']) for g in groups],'maxNonoverlapCount':len(selected),'selectedExitDates':selected,'independentSampleCount':None}
def review_events(events,idx,*,consent=False):
    require(consent is True,'consent')
    dates=sorted(set(idx['NDX'])&set(idx['SPX']))
    require(bool(dates) and all(day(x)==x for x in dates),'date coverage')
    valid=[e for e in events if e['exit'] is not None]
    require(len({e['exit'] for e in valid})==len(valid) and all(day(e['exit'])==e['exit'] and type(e['n']) is int and e['n']>0 for e in valid),'event identity')
    results=[]
    for n,prior in zip(DURATIONS,coverage(sorted(events,key=lambda e:e['exit'] or '9999-12-31'),idx)):
        matches=sorted(e['exit'] for e in valid if e['n']>=n and e['exit'] in dates)
        for m in HORIZONS:
            windows=[]
            for a in matches:
                i=bisect_left(dates,add_months(a,m))
                if i<len(dates):windows.append((a,dates[i]))
            r=group_windows(windows)
            require(r['candidateCount']==prior['candidateHorizonCounts'][str(m)] and r['overlapPairs']==prior['overlappingWindowPairs'][str(m)],'coverage mismatch')
            results.append({'minimumObservedDays':n,'horizonMonths':m,**r})
    return {'format':'INVESTLAB_SPREAD_WINDOW_GROUPING_V1','classification':'date-window-feasibility-only','method':'closed date intervals; greedy earliest endpoint with deterministic exit-date tie break; no selection on outcomes','results':results,'officialCalendarVerified':False,'firstAvailableVerified':False,'sourceRightsVerified':False,'actualMarketReturns':None,'predictiveResults':None,'modelEligible':False,'databaseWrites':0}
def review_rows(rows,idx,*,consent=False,start=SCOPE_START,end=None):
    require(consent is True,'consent')
    rows=scoped_rows(rows,start=start,end=end)
    baseline=describe(rows,consent=True,start=start,end=end)
    e=runs([(d,bp(s),bp(l)) for d,s,l in rows],0)
    eligible=[x for x in e if not (baseline['leftBoundaryInverted'] and x['first']==rows[0][0])]
    return {**review_events(eligible,idx,consent=True),'scope':baseline['scope'],'leftBoundaryInverted':baseline['leftBoundaryInverted'],'excludedLeftBoundaryRunCount':len(e)-len(eligible)}
def review(raw_snapshots,nominal_raw,index_raw,*,consent=False):
    require(consent is True,'consent')
    return review_rows(load_rows(raw_snapshots,nominal_raw,consent=True),index_dates(index_raw,consent=True),consent=True)
