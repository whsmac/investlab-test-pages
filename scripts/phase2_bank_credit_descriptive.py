"""Read-only bank credit survey and delinquency description. No default or market prediction."""
import json, hashlib, datetime as dt
from decimal import Decimal
from fractions import Fraction
from statistics import correlation, StatisticsError
from phase2_macro_upload_review import require, unique
PINS=(
 ('FED_DELINQUENCY_SA','e00d0ed91e5163510b714e2dd90d8fbc3b851bb8b14e6c1903a994c530d3fe26','all_bank_sa_delinquency_v1','percent','quarter_label',{'FED_DEL_CARD_SA':143,'FED_DEL_CI_SA':147,'FED_DEL_CRE_SA':143,'FED_DEL_RES_SA':143,'FED_DEL_TOTAL_SA':147}),
 ('FED_SLOOS_202610','d9f10782b58a96c3151c77785a8f16b6f599a9a037efba4ed4f21341c908e585','sloos_ci_survey_v1','net_percent','survey_quarter_label',{'FED_SLOOS_CI_LARGE_DEMAND':141,'FED_SLOOS_CI_LARGE_SPREAD':147,'FED_SLOOS_CI_LARGE_TIGHTEN':147,'FED_SLOOS_CI_SMALL_DEMAND':141,'FED_SLOOS_CI_SMALL_SPREAD':147,'FED_SLOOS_CI_SMALL_TIGHTEN':147}))
def quarter(d):
    require(isinstance(d,str),'quarter label')
    x=dt.date.fromisoformat(d);require(x.isoformat()==d and x.day==1 and x.month in (1,4,7,10),'quarter label')
    return x.year*4+(x.month-1)//3
def val(x):
    require(isinstance(x,(int,float,Decimal)) and not isinstance(x,bool),'numeric value')
    y=Decimal(str(x));require(y.is_finite(),'finite value');return y
def read_snapshot(raw,pin):
    source,digest,definition,unit,period,counts=pin
    require(isinstance(raw,bytes) and 0<len(raw)<=1000000 and hashlib.sha256(raw).hexdigest()==digest,'snapshot digest')
    p=json.loads(raw,object_pairs_hook=unique)
    require(p['source']==source and p['first_available_at'] is None and p['backtest_eligible'] is False,'source gates')
    require(set(p['series'])==set(counts),'series identity')
    for k,a in p['series'].items():
        require(a['definition']==definition and a['unit']==unit and a['period_type']==period and len(a['rows'])==counts[k],'series metadata')
    return p['series']
SCOPE_START='2000-01-01'
def scope_bounds(start,end):
    lo=quarter(start);hi=quarter(end) if end is not None else None
    require(lo>=quarter(SCOPE_START) and (hi is None or hi>=lo),'2000+ research scope')
    return lo,hi
def quarter_label(q):
    year,idx=divmod(q,4)
    return dt.date(year,1+idx*3,1).isoformat()
def summarize(a,*,start=SCOPE_START,end=None):
    lo,hi=scope_bounds(start,end)
    require(a['unit'] in ('percent','net_percent') and a['period_type']==('quarter_label' if a['unit']=='percent' else 'survey_quarter_label'),'period or unit')
    r={};prev=None
    for d,v in a['rows']:
        q=quarter(d)
        if q<lo or (hi is not None and q>hi):continue
        x=val(v);require((prev is None or q>prev) and (-100 if a['unit']=='net_percent' else 0)<=x<=100,'ordered observations and range')
        r[q]=(d,x);prev=q
    require(bool(r),'empty series')
    k=max(r);v=r[k][1]
    def delta(n):return float(v-r[k-n][1]) if k-n in r else None
    return r,{'unit':a['unit'],'periodType':a['period_type'],'rows':len(r),'last':r[k][0],'value':float(v),'qoq':delta(1),'yoy':delta(4),'peak':float(max(x for _,x in r.values()))}
def describe(series,*,consent=False,start=SCOPE_START,end=None):
    scope_bounds(start,end)
    require(consent is True,'explicit consent')
    expected={k for p in PINS for k in p[-1]}
    require(set(series)==expected,'series identities')
    data={};stats=[]
    for id,a in sorted(series.items()):
        require(a['unit']==('percent' if id.startswith('FED_DEL_') else 'net_percent'),'id-unit mismatch')
        data[id],r=summarize(a,start=start,end=end);stats.append({'id':id,**r})
    ci=data['FED_DEL_CI_SA'];pairs=[]
    def corr(x,y):
        try:return round(correlation(x,y),6)
        except StatisticsError:return None
    for id,a in sorted(data.items()):
        if not id.startswith('FED_SLOOS_'):continue
        q=sorted(set(ci)&set(a));x=[float(a[k][1]) for k in q];y=[float(ci[k][1]) for k in q]
        changes=[(float(a[k][1]-a[k-1][1]),float(ci[k][1]-ci[k-1][1])) for k in q if k-1 in a and k-1 in ci]
        pairs.append({'id':id,'n':len(q),'first':a[q[0]][0] if q else None,'last':a[q[-1]][0] if q else None,'changes':len(changes),'level':corr(x,y),'change':corr([x for x,y in changes],[y for x,y in changes])})
    return {'format':'INVESTLAB_BANK_CREDIT_DESCRIPTIVE_V1','classification':'stored-quarter-label-descriptive-only','scope':{'start':start,'end':end,'pre2000Used':False},'series':stats,'pairs':pairs,'comparisonTarget':'FED_DEL_CI_SA','firstAvailableVerified':False,'originalResponseVerified':False,'surveyReferenceWindowMatched':False,'corporateDefaultRateUsed':False,'actualBorrowingSpreadUsed':False,'independentSampleCount':None,'predictiveResults':None,'modelEligible':False,'databaseWrites':0}
def describe_windows(series,*,consent=False):
    full=describe(series,consent=consent)
    common_end=min(quarter(row['last']) for row in full['series'])
    recent_start=max(quarter(SCOPE_START),common_end-11)
    recent=describe(series,consent=True,start=quarter_label(recent_start),end=quarter_label(common_end))
    return {'format':'INVESTLAB_BANK_CREDIT_SCOPED_WINDOWS_V1','full':full,'recent':recent,'recentQuarterSpan':common_end-recent_start+1,'recentEndBasis':'latest common series coverage end, not publication date','predictiveResults':None,'modelEligible':False,'databaseWrites':0}
def load_series(raws,*,consent=False):
    require(consent is True and len(raws)==len(PINS),'consent and snapshots')
    series={}
    for raw,p in zip(raws,PINS):series.update(read_snapshot(raw,p))
    return series
def review(raws,*,consent=False):
    return describe(load_series(raws,consent=consent),consent=True)
def review_windows(raws,*,consent=False):
    return describe_windows(load_series(raws,consent=consent),consent=True)


def compare_treasury_credit(yield_rows,credit_series_by_id,*,consent=False):
    """Same-quarter descriptive association; not a leading-indicator or forecast study."""
    from phase2_nominal_spread_observed import scoped_rows,bp
    require(consent is True and isinstance(credit_series_by_id,dict) and 'FED_DEL_CI_SA' in credit_series_by_id,'explicit consent and C&I series identity')
    credit_series=credit_series_by_id['FED_DEL_CI_SA']
    require(credit_series.get('unit')=='percent' and credit_series.get('period_type')=='quarter_label'
            and credit_series.get('definition')=='all_bank_sa_delinquency_v1','C&I delinquency metadata')
    cr,_=summarize(credit_series)
    ys={}
    for d,a,b in scoped_rows(yield_rows):
        date=dt.date.fromisoformat(d)
        k=date.year*4+(date.month-1)//3
        spread=bp(b)-bp(a)
        x=ys.setdefault(k,[])
        x.append(spread)
    # Conservatively omit the last observed Treasury quarter even if its last
    # row looks like quarter-end: official full-session coverage is unverified.
    end=min(max(cr),max(ys)-1)
    require(end>=quarter(SCOPE_START),'no completed common quarter')
    def corr(x,y):
        try:return round(correlation(x,y),6)
        except StatisticsError:return None
    def window(lo):
        keys=sorted(k for k in set(cr)&set(ys) if lo<=k<=end)
        mean=lambda k:Fraction(sum(ys[k]),len(ys[k]))
        share=lambda k:100*sum(x<0 for x in ys[k])/len(ys[k])
        changes=[k for k in keys if k-1>=lo and k-1 in keys]
        # Fixed lags, same base quarters, all intervening common quarters present.
        keyset=set(keys)
        cohort=[k for k in keys if k-1>=lo and k+4<=end and all(t in keyset for t in range(k-1,k+5))]
        x=[mean(k)-mean(k-1) for k in cohort]
        lag_rows=[]
        for lag in range(5):
            y=[cr[k+lag][1]-cr[k+lag-1][1] for k in cohort]
            same=sum((a>0 and b>0) or (a<0 and b<0) for a,b in zip(x,y))
            opposite=sum((a>0 and b<0) or (a<0 and b>0) for a,b in zip(x,y))
            lag_rows.append({'lagQuarters':lag,'pairs':len(cohort),'correlation':corr([float(a) for a in x],[float(b) for b in y]),'sameDirection':same,'oppositeDirection':opposite,'zeroEither':len(cohort)-same-opposite})
        return {'start':quarter_label(lo),'end':quarter_label(end),'commonQuarters':len(keys),
                'changePairs':len(changes),'minObservedYieldRows':min((len(ys[k]) for k in keys),default=None),
                'maxObservedYieldRows':max((len(ys[k]) for k in keys),default=None),
                'meanSlopeVsDelinquency':corr([float(mean(k)) for k in keys],[float(cr[k][1]) for k in keys]),
                'inversionShareVsDelinquency':corr([share(k) for k in keys],[float(cr[k][1]) for k in keys]),
                'changeCorrelation':corr([float(mean(k)-mean(k-1)) for k in changes],[float(cr[k][1]-cr[k-1][1]) for k in changes]),
                'lagComparison':{'baseQuarterCount':len(cohort),'firstBaseQuarter':quarter_label(cohort[0]) if cohort else None,'lastBaseQuarter':quarter_label(cohort[-1]) if cohort else None,'lags':lag_rows,'independentSampleCount':None,'bestLagSelected':False,'predictiveResults':None}}
    return {'format':'INVESTLAB_TREASURY_BANK_CREDIT_DESCRIPTIVE_V1','full':window(quarter(SCOPE_START)),
            'recent':window(max(quarter(SCOPE_START),end-11)),'quarterCoverageVerified':False,
            'firstAvailableVerified':False,'corporateDefaultRateUsed':False,'corporateOasUsed':False,
            'causalInference':False,'predictiveResults':None,'modelEligible':False,'databaseWrites':0}
