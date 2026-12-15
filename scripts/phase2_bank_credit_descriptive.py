"""Read-only bank credit survey and delinquency description. No default or market prediction."""
import json, hashlib, datetime as dt
from decimal import Decimal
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
def summarize(a):
    require(a['unit'] in ('percent','net_percent') and a['period_type']==('quarter_label' if a['unit']=='percent' else 'survey_quarter_label'),'period or unit')
    r={};prev=None
    for d,v in a['rows']:
        q=quarter(d);x=val(v);require((prev is None or q>prev) and (-100 if a['unit']=='net_percent' else 0)<=x<=100,'ordered observations and range')
        r[q]=(d,x);prev=q
    require(bool(r),'empty series')
    k=max(r);v=r[k][1]
    def delta(n):return float(v-r[k-n][1]) if k-n in r else None
    return r,{'unit':a['unit'],'periodType':a['period_type'],'rows':len(r),'last':r[k][0],'value':float(v),'qoq':delta(1),'yoy':delta(4),'peak':float(max(x for _,x in r.values()))}
def describe(series,*,consent=False):
    require(consent is True,'explicit consent')
    expected={k for p in PINS for k in p[-1]}
    require(set(series)==expected,'series identities')
    data={};stats=[]
    for id,a in sorted(series.items()):
        require(a['unit']==('percent' if id.startswith('FED_DEL_') else 'net_percent'),'id-unit mismatch')
        data[id],r=summarize(a);stats.append({'id':id,**r})
    ci=data['FED_DEL_CI_SA'];pairs=[]
    def corr(x,y):
        try:return round(correlation(x,y),6)
        except StatisticsError:return None
    for id,a in sorted(data.items()):
        if not id.startswith('FED_SLOOS_'):continue
        q=sorted(set(ci)&set(a));x=[float(a[k][1]) for k in q];y=[float(ci[k][1]) for k in q]
        changes=[(float(a[k][1]-a[k-1][1]),float(ci[k][1]-ci[k-1][1])) for k in q if k-1 in a and k-1 in ci]
        pairs.append({'id':id,'n':len(q),'first':a[q[0]][0] if q else None,'last':a[q[-1]][0] if q else None,'changes':len(changes),'level':corr(x,y),'change':corr([x for x,y in changes],[y for x,y in changes])})
    return {'format':'INVESTLAB_BANK_CREDIT_DESCRIPTIVE_V1','classification':'stored-quarter-label-descriptive-only','series':stats,'pairs':pairs,'comparisonTarget':'FED_DEL_CI_SA','firstAvailableVerified':False,'originalResponseVerified':False,'surveyReferenceWindowMatched':False,'corporateDefaultRateUsed':False,'actualBorrowingSpreadUsed':False,'independentSampleCount':None,'predictiveResults':None,'modelEligible':False,'databaseWrites':0}
def review(raws,*,consent=False):
    require(consent is True and len(raws)==len(PINS),'consent and snapshots')
    series={}
    for raw,p in zip(raws,PINS):series.update(read_snapshot(raw,p))
    return describe(series,consent=True)
