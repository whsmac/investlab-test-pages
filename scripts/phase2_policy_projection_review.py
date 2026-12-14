"""Local descriptive SEP comparison, not policy probabilities or stock predictions."""
import datetime as dt
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlparse
from math import sqrt
from phase2_dated_edition_review import need, day

def official(url,prefix):
    need(isinstance(url,str) and len(url)<=1000,'source URL')
    u=urlparse(url)
    need(u.scheme=='https' and u.netloc=='www.federalreserve.gov' and u.path.startswith(prefix) and not u.query and not u.fragment,'official source path')

def decimal_int(v,lo,hi):
    need(type(v) is int and lo<=v<=hi,'integer rate/count')
    return v

def review_policy_projections(packet, cutoff_date, *, local_review_confirmed=False, band_threshold_hundredths=500):
    need(local_review_confirmed is True,'explicit local review required')
    cutoff=day(cutoff_date)
    threshold=decimal_int(band_threshold_hundredths,0,3000)
    need(isinstance(packet,dict) and set(packet)=={'format','projections','outcomes','historyComplete','firstAvailableVerified','modelEligible'} and packet['format']=='INVESTLAB_SEP_POLICY_SAMPLES_V1' and all(packet[k] is False for k in ('historyComplete','firstAvailableVerified','modelEligible')),'packet schema')
    need(isinstance(packet['projections'],list) and 1<=len(packet['projections'])<=500 and isinstance(packet['outcomes'],list) and len(packet['outcomes'])<=100,'record count')
    projections=[];seen=set();outcomes={}
    for r in packet['projections']:
        need(isinstance(r,dict) and set(r)=={'releaseDate','targetYear','medianTenths','participantCount','bands','sourceUrl'},'projection schema')
        d=day(r['releaseDate']);year=decimal_int(r['targetYear'],1990,2100);median=decimal_int(r['medianTenths'],0,300)
        count=decimal_int(r['participantCount'],1,30);target=dt.date(year,12,31)
        need(dt.date(1990,1,1)<=d<=target and (year,d) not in seen,'release/target order or duplicate')
        seen.add((year,d));official(r['sourceUrl'],'/monetarypolicy/fomcprojtabl')
        need(isinstance(r['bands'],list) and 1<=len(r['bands'])<=120,'bands')
        prior=-1;total=0;below=above=ambiguous=0;midpoints=[]
        for b in r['bands']:
            need(isinstance(b,list) and len(b)==3,'band schema')
            low=decimal_int(b[0],0,3000);high=decimal_int(b[1],low,3000);n=decimal_int(b[2],1,30)
            need(low>prior,'overlap/order');prior=high;total+=n
            if high<threshold:below+=n
            elif low>=threshold:above+=n
            else:ambiguous+=n
            midpoints.extend([(low+high)/200]*n)
        need(total==count and r['bands'][0][0]-5<=median*10<=r['bands'][-1][1]+5,'count or median range')
        mean=sum(midpoints)/count;sd=sqrt(sum((v-mean)**2 for v in midpoints)/count)
        if d<cutoff:
            projections.append({'releaseDate':r['releaseDate'],'targetYear':year,'publishedMedianPct':median/10,'participantCount':count,'printedBandLowPct':r['bands'][0][0]/100,'printedBandHighPct':r['bands'][-1][1]/100,'groupedApproxPopulationSdPp':round(sd,3),'belowThresholdBands':below,'atOrAboveThresholdBands':above,'straddlingThresholdBands':ambiguous,'sourceUrl':r['sourceUrl'],'_median':median})
    for r in packet['outcomes']:
        need(isinstance(r,dict) and set(r)=={'targetYear','effectiveDate','reviewedOn','lowerHundredths','upperHundredths','statementUrl','historyUrl'},'outcome schema')
        y=decimal_int(r['targetYear'],1990,2100);target=dt.date(y,12,31);eff=day(r['effectiveDate']);review=day(r['reviewedOn'])
        low=decimal_int(r['lowerHundredths'],0,3000);high=decimal_int(r['upperHundredths'],low,3000)
        need(y not in outcomes and eff<=target<review,'outcome chronology or duplicate')
        official(r['statementUrl'],'/newsevents/pressreleases/monetary');official(r['historyUrl'],'/monetarypolicy/openmarket.htm')
        midpoint=Decimal(low+high)/200
        rounded=int((midpoint*10).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
        outcomes[y]={'available':review<cutoff,'rangeLowPct':low/100,'rangeHighPct':high/100,'midpointPct':float(midpoint),'displayComparablePct':rounded/10,'_rounded':rounded,'sourceUrl':r['historyUrl'],'effectiveDate':eff.isoformat(),'reviewedOn':review.isoformat()}
    rows=[];prior={}
    for r in sorted(projections,key=lambda v:(v['targetYear'],v['releaseDate'])):
        y=r['targetYear'];med=r.pop('_median');prev=prior.get(y);prior[y]=med
        a=outcomes.get(y)
        visible=a is not None and a['available']
        r['changeFromPriorSuppliedMedianPp']=None if prev is None else (med-prev)/10
        r['outcome']=({k:v for k,v in a.items() if k not in ('available','_rounded')} if visible else None)
        r['medianMinusRoundedActualPp']=(med-a['_rounded'])/10 if visible else None
        rows.append(r)
    return {'format':'INVESTLAB_SEP_POLICY_REVIEW_V1','cutoffDate':cutoff.isoformat(),'thresholdPct':threshold/100,'rows':rows,'excludedSameOrLaterDate':len(packet['projections'])-len(rows),'sourceHistoryComplete':False,'firstAvailableVerified':False,'individualIdentityInferred':False,'meetingProbability':None,'marketConsensus':None,'marketPricedIn':None,'independentSampleCount':None,'backtestEligible':False,'modelEligible':False,'actualAlertsEnabled':False,'requests':0,'databaseWrites':0}
