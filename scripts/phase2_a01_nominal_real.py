"""A-01 descriptive Treasury nominal/real par-curve comparison; no forecasts or data collection."""
import argparse
import datetime as dt
import json
import statistics
from pathlib import Path
from phase2_direct_csv import need, START
from phase2_treasury_extension import parse_treasury_candidate

def bp(value):
    if value is None:
        return None
    n=round(value*100)
    need(abs(value*100-n)<1e-7,'yield precision exceeds whole basis points')
    return n

def stats(values):
    return None if not values else {'firstBp':values[0],'lastBp':values[-1],'changeBp':values[-1]-values[0],
                                   'minBp':min(values),'maxBp':max(values),'meanBp':round(statistics.mean(values),6)}

def correlation(a,b):
    if len(a)<2 or len(set(a))<2 or len(set(b))<2:
        return None
    return round(statistics.correlation(a,b),8)

def compare(nominal, real, duplicate_real, start, end):
    need(start>=START,'research floor is 2000')
    n=parse_treasury_candidate(nominal,'nominal',start,end)
    r=parse_treasury_candidate(real,'real',start,end)
    duplicate=parse_treasury_candidate(duplicate_real,'real',start,end)
    overlap=sorted(set(r)&set(duplicate))
    compared=sum(r[d]==duplicate[d] for d in overlap)
    dates=sorted(set(n)|set(r))
    points={}
    for d in dates:
        if d not in n or d not in r: continue
        two,ten=map(bp,n[d]); real10=bp(r[d][0])
        if None in (two,ten,real10):continue
        points[d]=(two,ten,real10,ten-real10,ten-two)
    need(points,'no common numeric observations')
    levels=list(zip(*points.values()))
    changes=[]
    for a,b in zip(dates,dates[1:]):
        # Adjacent supplied rows only; no interpolation across missing date or >4 calendar days.
        if a not in points or b not in points or (dt.date.fromisoformat(b)-dt.date.fromisoformat(a)).days>4:continue
        changes.append(tuple(y-x for x,y in zip(points[a],points[b])))
    pairs=list(zip(*changes)) if changes else [[] for _ in range(5)]
    same=sum(x*y>0 for x,y in zip(pairs[1],pairs[2]))
    opposite=sum(x*y<0 for x,y in zip(pairs[1],pairs[2]))
    return {'scope':{'start':start,'end':end,'firstCommon':next(iter(points)),'lastCommon':next(reversed(points))},
            'coverage':{'nominalRows':len(n),'realRows':len(r),'duplicateRealRows':len(duplicate),'unionDates':len(dates),
                        'commonNumericDates':len(points),'weekendDates':sum(dt.date.fromisoformat(d).weekday()>=5 for d in dates),
                        'adjacentChangePairs':len(changes),'excludedAdjacentPairs':max(0,len(dates)-1-len(changes))},
            'duplicateReview':{'exact10yOverlap':len(overlap),'matching10yValues':compared,'mismatching10yValues':len(overlap)-compared,
                               'sameDateSet':set(r)==set(duplicate),'renderedTextIdentical':real==duplicate_real},
            'levels':{name:stats(v) for name,v in zip(['nominal2y','nominal10y','real10y','nominalMinusReal10y','nominal10yMinus2y'],levels)},
            'dailyChangeDescription':{'nominal10yReal10yPearson':correlation(pairs[1],pairs[2]),'sameNonzeroDirection':same,
                                      'oppositeNonzeroDirection':opposite,'zeroEither':len(changes)-same-opposite,
                                      'nominalRealGapChangedOppositeToReal10y':sum(x*y<0 for x,y in zip(pairs[2],pairs[3]))},
            'arithmeticIdentityVerified':all(x[1]==x[2]+x[3] for x in points.values()) and all(x[1]==x[2]+x[3] for x in changes),
            'actualInflationExpectation':None,'actualReturns':None,'riskScore':None,'sourceVerified':False,
            'calendarVerified':False,'firstAvailableVerified':False,'modelEligible':False,'databaseWrites':0,'newExternalRequests':0,'rawPublished':False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('nominal',type=Path)
    p.add_argument('real',type=Path)
    p.add_argument('duplicate_real',type=Path)
    p.add_argument('--start',required=True)
    p.add_argument('--end',required=True)
    a=p.parse_args()
    print(json.dumps(compare(a.nominal.read_bytes(),a.real.read_bytes(),a.duplicate_real.read_bytes(),a.start,a.end),indent=2))

if __name__=='__main__':
    main()
