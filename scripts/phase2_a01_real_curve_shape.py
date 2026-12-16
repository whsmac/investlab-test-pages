"""Descriptive existing Treasury real par-yield curve observations; no data collection, model or price returns."""
import argparse,csv,datetime as dt,hashlib,io,json,re
from pathlib import Path
from phase2_direct_csv import REAL, START, need, number
from phase2_a01_nominal_real import bp,stats

TENORS=('5y','7y','10y','20y','30y')

def parse_curve(raw, source_start, source_end, start, end):
    need(START<=source_start<=source_end and START<=start<=end,'scope')
    for d in [source_start,source_end,start,end]:
        need(dt.date.fromisoformat(d).isoformat()==d,'date scope')
    need(isinstance(raw,bytes) and 0<len(raw)<=8_000_000,'file size')
    rows=list(csv.reader(io.StringIO(raw.decode('utf-8-sig'),newline=''),strict=True))
    need(2<=len(rows)<=30006 and [x.strip().lower() for x in rows[0]]==REAL,'real curve header or row count')
    points={};dates=[];seen=set();order=None
    for row in rows[1:]:
        need(len(row)==len(REAL),'ragged row')
        label=row[0].strip()
        need(re.fullmatch(r'\d{1,2}/\d{1,2}/(?:\d{2}|\d{4})',label),'Treasury date')
        m,d,y=label.split('/');year=int(y)+(2000 if len(y)==2 else 0)
        date=dt.date(year,int(m),int(d)).isoformat()
        need(source_start<=date<=source_end and date not in seen,'duplicate or out-of-source-range date')
        if dates:
            direction=1 if date>dates[-1] else -1
            need(order is None or direction==order,'nonmonotone date order');order=direction
        dates.append(date);seen.add(date)
        if start<=date<=end:
            points[date]=tuple(bp(None if v.strip().upper()=='N/A' else number(v)) for v in row[1:])
    return points,{'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'sourceRows':len(dates),
                   'sourceFirst':min(dates),'sourceLast':max(dates),'inScopeRows':len(points),'outOfScopeRows':len(dates)-len(points),
                   'sourceOrder':'descending' if order==-1 else 'ascending' if order==1 else 'single'}

def shape(v):
    return (*v,v[4]-v[0],v[2]-v[0],v[4]-v[2])

def sign(x):
    return 'up' if x>0 else 'down' if x<0 else 'flat'

def describe(points):
    dates=sorted(points)
    full={d:shape(points[d]) for d in dates if all(x is not None for x in points[d])}
    complete=list(full.values())
    names=(*TENORS,'30yMinus5y','10yMinus5y','30yMinus10y')
    joint={f'level10y_{a}__slope30minus5_{b}':0 for a in ('up','down','flat') for b in ('up','down','flat')}
    pairs=0;excluded_missing=0;excluded_gap=0
    for a,b in zip(dates,dates[1:]):
        if a not in full or b not in full:excluded_missing+=1;continue
        if (dt.date.fromisoformat(b)-dt.date.fromisoformat(a)).days>4:excluded_gap+=1;continue
        x,y=full[a],full[b];pairs+=1
        joint[f'level10y_{sign(y[2]-x[2])}__slope30minus5_{sign(y[5]-x[5])}']+=1
    return {'first':dates[0] if dates else None,'last':dates[-1] if dates else None,'providedRows':len(dates),
            'completeFiveTenorRows':len(full),'incompleteRows':len(dates)-len(full),
            'missingByTenor':dict(zip(TENORS,[sum(points[d][i] is None for d in dates) for i in range(5)])),
            'weekendRows':sum(dt.date.fromisoformat(d).weekday()>=5 for d in dates),
            'firstComplete':next(iter(full),None),'lastComplete':next(reversed(full),None) if full else None,
            'adjacentPairs':pairs,'excludedMissingPairs':excluded_missing,'excludedGapPairs':excluded_gap,
            'levelsBp':{name:stats([v[i] for v in complete]) for i,name in enumerate(names)},
            'curveShape':{'nondecreasingAllTenors':sum(all(a<=b for a,b in zip(v[:5],v[1:5])) for v in complete),
                          'endpointInverted':sum(v[5]<0 for v in complete),
                          'endpointFlat':sum(v[5]==0 for v in complete),
                          'endpointUpward':sum(v[5]>0 for v in complete)},
            'jointAdjacentDirection':joint,'arithmeticIdentity':all(v[5]==v[6]+v[7] for v in complete)}

def compare(sources,start,end):
    need(START<=start<=end and 0<len(sources)<=12,'study scope')
    merged={};metadata=[];overlaps=0
    for name,raw,source_start,source_end in sources:
        values,meta=parse_curve(raw,source_start,source_end,start,end);metadata.append({'file':name,**meta})
        for date,point in values.items():
            if date in merged:
                need(merged[date]==point,'overlapping curve values conflict');overlaps+=1
            else:merged[date]=point
    need(merged,'no in-scope rows')
    years=sorted({d[:4] for d in merged})
    return {'format':'INVESTLAB_A01_REAL_CURVE_DESCRIPTIVE_V1','scope':{'start':start,'end':end,'units':'basis points (100 bp = 1 percentage point)','observations':'adjacent supplied rows; >4 calendar day gaps excluded; official session calendar not authenticated'},
            'sourceAttribution':'Previously obtained user-provided U.S. Treasury-labelled real par-yield CSVs; original bytes locally hashed, publisher authenticity not independently established.',
            'qualityCaveats':['Use is limited to existing local descriptive research under prior conditional official Treasury rights review; no additional permission or redistribution claim.', 'Earlier 640 study found 6 of 49 compared 10-year real-yield dates mismatched prior partial web-table transcription; this study does not resolve those discrepancies.', 'All rates are par real yields, not bond total returns, market index returns, inflation forecasts, or policy causal effects.', 'Archive entries before 2024 are excluded from the calculation; year statistics are within-year first/last supplied dates, not calendar-year-end matched differences.'],
            'sources':metadata,'identicalOverlapRows':overlaps,'overall':describe(merged),
            'byYear':{year:describe({d:v for d,v in merged.items() if d[:4]==year}) for year in years},
            'actualIndexReturns':None,'forecastPerformance':None,'riskScore':None,'sourceVerified':False,'calendarVerified':False,
            'firstAvailableVerified':False,'modelEligible':False,'newExternalRequests':0,'databaseWrites':0,'rawPublished':False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('archive',type=Path);p.add_argument('annual2025',type=Path);p.add_argument('annual2026',type=Path)
    a=p.parse_args()
    inputs=[(a.archive,'2003-01-01','2024-12-31'),(a.annual2025,'2025-01-01','2025-12-31'),(a.annual2026,'2026-01-01','2026-12-14')]
    print(json.dumps(compare([(p.name,p.read_bytes(),lo,hi) for p,lo,hi in inputs],'2024-01-01','2026-12-14'),indent=2))
if __name__=='__main__':main()
