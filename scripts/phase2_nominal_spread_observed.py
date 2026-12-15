"""Read-only nominal Treasury inversion description; observed rows, not official sessions."""
import hashlib,json,datetime as dt
from decimal import Decimal
from phase2_macro_upload_review import treasury,require,unique
PINS=(('UST_ARCHIVE','0215675660cb8a04e2a8ace8a166a5ab4faa93a7f8a7904bd4ae4a03d2307957',8756,'1990-01-02','2024-12-31'),('UST_2025','37e420774973f3dd65d46f2d2dd16f17f9c99e2cbf43dce6d79a9b5063fd36a6',249,'2025-01-02','2025-12-31'),('UST_2026','3f1c4547f371356d83e552c59668034363a215c2ad65dfca58395e4b7c7349f1',234,'2026-01-02','2026-12-08'))
def bp(v):
    require(isinstance(v,(int,float,Decimal)) and not isinstance(v,bool),'numeric rate')
    d=Decimal(str(v))*100
    require(d.is_finite() and 0<=d<=10000 and d==d.to_integral_value(),'rate basis points')
    return int(d)
SCOPE_START='2000-01-01'
def scoped_rows(rows,*,start=SCOPE_START,end=None):
    require(isinstance(start,str) and dt.date.fromisoformat(start).isoformat()==start and start>=SCOPE_START,'2000+ research scope')
    require(end is None or (isinstance(end,str) and dt.date.fromisoformat(end).isoformat()==end and end>=start),'research end')
    selected=[];prev=''
    for day,a,b in rows:
        d=dt.date.fromisoformat(day)
        require(day==d.isoformat() and day>prev and d.weekday()<5,'date order');prev=day
        if day>=start and (end is None or day<=end):selected.append((day,a,b))
    require(bool(selected),'no in-scope rows')
    return selected
def describe(rows,*,consent=False,start=SCOPE_START,end=None):
    require(consent is True and bool(rows),'consent and rows')
    rows=scoped_rows(rows,start=start,end=end)
    counts={'positive':0,'zero':0,'negative':0};episodes=[];e=None;spreads=[];current=[];prev=''
    for day,a,b in rows:
        d=dt.date.fromisoformat(day)
        require(day==d.isoformat() and day>prev and d.weekday()<5,'date order');prev=day
        s=bp(b)-bp(a);spreads.append(s)
        if day.startswith('2026-'):current.append(s)
        counts['negative' if s<0 else 'zero' if s==0 else 'positive']+=1
        if s<0:
            if e is None:e={'first':day,'last':day,'n':0,'min':s}
            e['last']=day;e['n']+=1;e['min']=min(e['min'],s)
        elif e is not None:
            episodes.append({**e,'firstNonnegative':day});e=None
    if e is not None:episodes.append({**e,'firstNonnegative':None})
    return {'format':'INVESTLAB_NOMINAL_SPREAD_OBSERVED_REVIEW_V1','classification':'observed-row-descriptive-only','scope':{'start':start,'end':end,'pre2000Used':False},'leftBoundaryInverted':bp(rows[0][2])-bp(rows[0][1])<0,'dates':len(rows),'first':rows[0][0],'last':rows[-1][0],'counts':counts,'episodeCount':len(episodes),'longest':sorted(episodes,key=lambda x:-x['n'])[:5],'minBp':min(spreads),'maxBp':max(spreads),'lastBp':spreads[-1],'year2026':{'dates':len(current),'negative':sum(s<0 for s in current),'zero':sum(s==0 for s in current),'minBp':min(current) if current else None,'maxBp':max(current) if current else None},'officialCalendarVerified':False,'historicalAvailabilityVerified':False,'sourceAuthenticityVerified':False,'marketReturnsUsed':False,'predictiveResults':None,'modelEligible':False,'databaseWrites':0}
def load_rows(raw_snapshots,nominal_raw,*,consent=False):
    require(consent is True and len(raw_snapshots)==3,'local consent and inputs')
    allrows=[]
    for raw,(source,digest,n,first,last) in zip(raw_snapshots,PINS):
        require(isinstance(raw,bytes) and len(raw)<=1000000 and hashlib.sha256(raw).hexdigest()==digest,'snapshot digest')
        p=json.loads(raw,object_pairs_hook=unique)
        require(p['source']==source and p['first_available_at'] is None and p['backtest_eligible'] is False,'metadata')
        a=p['series']['UST_2Y'];b=p['series']['UST_10Y']
        require(len(a)==len(b)==n and a[0][0]==first and a[-1][0]==last and all(x[0]==y[0] for x,y in zip(a,b)),'paired coverage')
        allrows.extend((x[0],x[1],y[1]) for x,y in zip(a,b))
    require(hashlib.sha256(nominal_raw).hexdigest()=='d10dcad8361b4e366c9c6a4d1d146c2377254b92bc64fcdfcaaab197c1795d3c','upload digest')
    upload=treasury(nominal_raw,'nominal');old={d:(bp(a),bp(b)) for d,a,b in allrows if d.startswith('2026-')}
    require(len(old)==234 and len(upload)==238 and all(d in upload and old[d]==(bp(upload[d]['2 yr']),bp(upload[d]['10 yr'])) for d in old),'overlap')
    extra=[(d,v['2 yr'],v['10 yr']) for d,v in upload.items() if d not in old]
    require([d for d,_,_ in extra]==['2026-12-09','2026-12-10','2026-12-11','2026-12-14'],'extension')
    return allrows+extra

def describe_windows(rows,*,consent=False):
    full=describe(rows,consent=consent)
    last=dt.date.fromisoformat(full['last'])
    try:anchor=last.replace(year=last.year-3)
    except ValueError:anchor=last.replace(year=last.year-3,day=28)
    start=max(SCOPE_START,(anchor+dt.timedelta(days=1)).isoformat())
    recent=describe(rows,consent=True,start=start,end=last.isoformat())
    return {'format':'INVESTLAB_NOMINAL_SPREAD_SCOPED_WINDOWS_V1','full':full,'recent':recent,'recentEndBasis':'last supplied common yield observation','predictiveResults':None,'modelEligible':False,'databaseWrites':0}
def review(raw_snapshots,nominal_raw,*,consent=False):
    return describe(load_rows(raw_snapshots,nominal_raw,consent=consent),consent=True)
