"""Compare permitted local dated editions without exporting values.
Release labels do not attest historical availability; no model promotion.
"""
import calendar
import datetime as dt
from decimal import Decimal, InvalidOperation
import re

def need(ok,msg):
    if not ok: raise ValueError(msg)
def day(x):
    need(isinstance(x,str),'date type')
    d=dt.date.fromisoformat(x)
    need(d.isoformat()==x,'date format')
    return d
def period_end(label,cadence):
    need(isinstance(label,str),'period type')
    if cadence=='month':
        need(re.fullmatch(r'\d{4}-\d{2}',label) is not None,'month label')
        y,m=map(int,label.split('-'))
    elif cadence=='quarter':
        need(re.fullmatch(r'\d{4}Q[1-4]',label) is not None,'quarter label')
        y,m=int(label[:4]),int(label[-1])*3
    else: raise ValueError('unsupported cadence')
    return dt.date(y,m,calendar.monthrange(y,m)[1])
def parse(edition):
    need(isinstance(edition,dict) and set(edition)=={'seriesId','definitionId','unit','cadence','releaseDate','rows'},'edition schema')
    for k in ('seriesId','definitionId','unit'):
        need(isinstance(edition[k],str) and 0<len(edition[k])<=300 and edition[k].strip()==edition[k],'series metadata')
    release=day(edition['releaseDate'])
    rows=edition['rows']
    need(isinstance(rows,list) and 0<len(rows)<=12000,'row count')
    out={};prev=None
    for row in rows:
        need(isinstance(row,list) and len(row)==2,'row schema')
        label,value=row
        d=period_end(label,edition['cadence'])
        need(dt.date(1990,1,1)<=d<=release and (prev is None or d>prev),'period scope/order')
        prev=d
        if value is None: out[label]=None; continue
        need(isinstance(value,str) and len(value)<=100 and re.fullmatch(r'[+-]?\d+(?:\.\d+)?',value) is not None,'decimal string required')
        v=Decimal(value)
        need(v.is_finite(),'nonfinite')
        out[label]=v
    return release,out
def compare_editions(earlier,later,*,local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review permission required')
    a,x=parse(earlier);b,y=parse(later)
    need(a<b,'release order')
    need(all(earlier[k]==later[k] for k in ('seriesId','definitionId','unit','cadence')),'definition changed')
    common=x.keys()&y.keys()
    changed=sorted(k for k in common if x[k] is not None and y[k] is not None and x[k]!=y[k])
    comparable=sum(x[k] is not None and y[k] is not None for k in common)
    missing_changed=sum((x[k] is None)!=(y[k] is None) for k in common)
    return {'format':'INVESTLAB_DATED_EDITION_COMPARISON_V1','seriesId':earlier['seriesId'],
            'earlierReleaseDate':a.isoformat(),'laterReleaseDate':b.isoformat(),
            'earlierRows':len(x),'laterRows':len(y),'overlap':len(common),
            'numericComparable':comparable,'numericChanged':len(changed),'numericUnchanged':comparable-len(changed),
            'missingStatusChanged':missing_changed,'newlyListed':len(y.keys()-x.keys()),
            'notRepeated':len(x.keys()-y.keys()),
            'firstAvailableVerified':False,'historicalOriginalVerified':False,'rightsVerified':False,
            'backtestEligible':False,'modelEligible':False,'publicReleaseAllowed':False,'databaseWrites':0}
def review_visible_editions(editions,cutoff_date,*,local_review_confirmed=False):
    need(local_review_confirmed is True,'explicit local review permission required')
    cutoff=day(cutoff_date)
    need(isinstance(editions,list) and 0<len(editions)<=500,'edition count')
    dates=set();selected=[]
    identity=None
    for e in editions:
        release,rows=parse(e)
        key=tuple(e[k] for k in ('seriesId','definitionId','unit','cadence'))
        if identity is None: identity=key
        need(key==identity and release not in dates,'edition identity or duplicate release')
        dates.add(release)
        # With only a day label, use a strictly earlier date; not a proof of availability.
        if release<cutoff: selected.append({'releaseDate':release.isoformat(),'rowCount':len(rows)})
    return {'cutoffDate':cutoff.isoformat(),'earlierDatedCandidates':sorted(selected,key=lambda x:x['releaseDate']),
            'excludedSameOrLaterDate':len(editions)-len(selected),'firstAvailableVerified':False,
            'historicalOriginalVerified':False,'backtestEligible':False,'modelEligible':False}


def review_edition_study_readiness(editions, studies, *, local_review_confirmed=False):
    """Metadata-only point-in-time candidate coverage; never returns values.
    Each study supplies the exact expected period labels, not an inferred calendar.
    Select the most recent earlier dated edition explicitly listing the period.
    A missing value in that edition does not fall back to an older numeric value.
    Omission from a rolling release is reported, not interpreted as deletion.
    """
    need(local_review_confirmed is True,'explicit local review permission required')
    need(isinstance(editions,list) and 0<len(editions)<=500,'edition count')
    need(isinstance(studies,list) and 0<len(studies)<=120,'study count')
    identity=None; history=[]; release_dates=set()
    for e in editions:
        release,rows=parse(e)
        key=tuple(e[k] for k in ('seriesId','definitionId','unit','cadence'))
        if identity is None: identity=key
        need(key==identity and release not in release_dates,'edition identity or duplicate release')
        release_dates.add(release);history.append((release,rows))
    history.sort(key=lambda x:x[0])
    need(sum(len(rows) for _,rows in history)<=250000,'aggregate edition row limit')
    result=[];seen=set();total_periods=0
    for study in studies:
        need(isinstance(study,dict) and set(study)=={'id','cutoffDate','expectedPeriods'},'study schema')
        sid=study['id']
        need(isinstance(sid,str) and re.fullmatch(r'[a-zA-Z0-9_-]{1,80}',sid) is not None and sid not in seen,'study id')
        seen.add(sid);cutoff=day(study['cutoffDate']);periods=study['expectedPeriods']
        need(isinstance(periods,list) and 0<len(periods)<=1200,'expected periods')
        total_periods+=len(periods);need(total_periods<=12000,'aggregate expected period limit')
        dates=[period_end(p,identity[3]) for p in periods]
        need(all(dt.date(1990,1,1)<=d<cutoff for d in dates) and all(a<b for a,b in zip(dates,dates[1:])),'period scope/order')
        visible=[(release,rows) for release,rows in history if release<cutoff]
        latest=visible[-1][0] if visible else None
        cells=[];counts={k:0 for k in ('numeric-candidate','explicit-missing','later-edition-only','not-listed')}
        for label in periods:
            hits=[(release,rows[label]) for release,rows in visible if label in rows]
            if hits:
                release,value=hits[-1];state='numeric-candidate' if value is not None else 'explicit-missing'
                cell={'period':label,'state':state,'editionDate':release.isoformat(),
                      'olderThanLatestVisibleEdition':release!=latest}
            else:
                state='later-edition-only' if any(label in rows for release,rows in history if release>=cutoff) else 'not-listed'
                cell={'period':label,'state':state,'editionDate':None,'olderThanLatestVisibleEdition':False}
            counts[state]+=1;cells.append(cell)
        result.append({'id':sid,'cutoffDate':cutoff.isoformat(),'expected':len(periods),
                       'earlierDatedEditionCount':len(visible),'excludedSameOrLaterDate':len(history)-len(visible),
                       'latestEarlierDatedEdition':latest.isoformat() if latest else None,
                       'counts':counts,'olderEditionCandidateCount':sum(x['olderThanLatestVisibleEdition'] for x in cells),
                       'periods':cells,'allPeriodsNumericCandidates':counts['numeric-candidate']==len(periods),
                       'backtestEligible':False})
    return {'format':'INVESTLAB_EDITION_STUDY_READINESS_V1','seriesId':identity[0],'definitionId':identity[1],
            'unit':identity[2],'cadence':identity[3],'studies':result,'firstAvailableVerified':False,
            'historicalOriginalVerified':False,'rightsVerified':False,'backtestEligible':False,
            'modelEligible':False,'publicReleaseAllowed':False,'databaseWrites':0,'requests':0}
