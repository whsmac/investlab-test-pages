"""Descriptive co-movement of supplied Treasury and BLS snapshots, not a forecast."""
from statistics import mean,correlation,StatisticsError
from phase2_macro_upload_review import treasury,bls,require
FIELDS=('nominal2','nominal10','real10','nominalSlope','inflationCompensationProxy')
def review_months(n,r,u,*,consent=False):
    require(consent is True,'explicit local consent required')
    dates=sorted(set(n)&set(r));months=[]
    for i in range(1,12):
        m=f'2026-{i:02d}';ds=[d for d in dates if d[:7]==m]
        require(bool(ds) and u.get(m) is not None,'missing month; no fill or skip')
        pairs=[(n[d]['2 yr'],n[d]['10 yr'],r[d]['10 yr'],n[d]['10 yr']-n[d]['2 yr'],n[d]['10 yr']-r[d]['10 yr']) for d in ds]
        months.append({'month':m,'days':len(ds),'unemployment':float(u[m]),'mean':list(map(mean,zip(*pairs))),'last':pairs[-1]})
    def corr(x,y):
        try:return round(correlation(x,y),6)
        except StatisticsError:return None
    def diff(x):return [b-a for a,b in zip(x,x[1:])]
    uvalues=[x['unemployment'] for x in months]
    results={}
    for mode in ('mean','last'):
        levels=[[float(x[mode][i]) for x in months] for i in range(len(FIELDS))]
        results[mode]={'levels':dict(zip(FIELDS,[corr(uvalues,y) for y in levels])),'changes':dict(zip(FIELDS,[corr(diff(uvalues),diff(y)) for y in levels]))}
    return {'format':'INVESTLAB_MACRO_MONTHLY_DESCRIPTIVE_V1','classification':'observed-current-snapshot-descriptive-only','months':[{'month':x['month'],'days':x['days']} for x in months],'pairedDailyDates':sum(x['days'] for x in months),'levelPairs':11,'changePairs':10,'correlations':results,'partialDecemberExcluded':True,'officialCalendarVerified':False,'historicalAvailabilityVerified':False,'causalEffectVerified':False,'predictiveResults':None,'marketReturnsUsed':False,'modelEligible':False,'requests':0,'databaseWrites':0}
def review(nraw,rraw,braw,*,consent=False):
    require(consent is True,'explicit local consent required')
    n=treasury(nraw,'nominal');r=treasury(rraw,'real');u,_=bls(braw)
    return review_months(n,r,u,consent=True)
