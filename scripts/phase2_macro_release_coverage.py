"""Offline release-date coverage for supplied BLS and Treasury data.
Current-vintage observations are never promoted to historical releases.
"""
import datetime as dt
from zoneinfo import ZoneInfo
from bisect import bisect_left
from phase2_macro_upload_review import require,bls,treasury
from phase2_macro_index_alignment import index_dates,day
NY=ZoneInfo('America/New_York')
def instant(s):
    require(isinstance(s,str),'timestamp')
    t=dt.datetime.fromisoformat(s);require(t.tzinfo is not None,'timezone')
    return t
def review_dates(u,foot,y,idx,catalog,*,consent=False,as_of='2026-12-15T23:59:59+09:00'):
    require(consent is True,'consent')
    now=instant(as_of)
    require(catalog.get('format')=='INVESTLAB_MACRO_RELEASE_SAMPLES_V1' and all(catalog.get(k) is False for k in ('historyComplete','firstAvailableVerified','modelEligible')),'release gate')
    i=sorted(set(idx['NDX'])&set(idx['SPX']))
    require(bool(i) and all(day(d)==d for d in i) and all(day(d)==d for d in y),'dates')
    require(all(isinstance(k,str) and len(k)==7 and dt.date.fromisoformat(k+'-01').isoformat()==k+'-01' for k in u),'month labels')
    records={}
    for r in catalog['records']:
        if r['kind']!='employment':continue
        m=r['referencePeriod'];t=instant(r['publishedAt']);d=t.astimezone(NY).date().isoformat()
        require(isinstance(m,str) and dt.date.fromisoformat(m+'-01').isoformat()==m+'-01' and d[:7]>m,'release chronology')
        require(r['sourceUrl'].startswith('https://www.bls.gov/news.release/archives/empsit_') and m not in records,'release identity')
        records[m]=(r,t,d)
    rows=[]
    for m,v in sorted(u.items()):
        r=records.get(m);eligible=r is not None and r[1]<=now
        dates=None
        if eligible:
            event,t,d=r;k=bisect_left(i,d)
            dates={'releaseId':event['id'],'reviewedPublishedAt':event['publishedAt'],'sourceUrl':event['sourceUrl'],'releaseDateNY':d,'priorIndexDate':i[k-1] if k else None,'sameDateIndexObservation':k<len(i) and i[k]==d,'nextIndexDateAfterReleaseDate':next((x for x in i[k:] if x>d),None),'indexDateCandidatesThroughNextFive':i[k:k+6] if k<len(i) and i[k]==d else [],'yieldObservationOnReleaseDate':d in y}
        rows.append({'month':m,'currentSnapshotNumeric':v is not None,'footnoteCodes':foot.get(m,[]),'reviewedReleaseMetadata':dates,'historicalValueEligible':False,'firstAvailableAt':None,'status':'missing-current-observation' if v is None else 'release-metadata-only' if eligible else 'release-metadata-not-available'})
    return {'format':'INVESTLAB_MACRO_RELEASE_COVERAGE_V1','classification':'current-snapshot-and-reviewed-release-metadata-only','asOf':as_of,'rows':rows,'counts':{'months':len(rows),'numeric':sum(x['currentSnapshotNumeric'] for x in rows),'missing':sum(not x['currentSnapshotNumeric'] for x in rows),'releaseMetadataMatched':sum(x['reviewedReleaseMetadata'] is not None for x in rows),'verifiedFirstReleaseValues':0,'eligibleHistoricalValues':0,'dailyYieldDatesWithoutVerifiedFirstAvailability':len(y)},'actualMarketReturns':None,'actualPredictionResults':None,'officialCalendarVerified':False,'sourceRightsVerified':False,'firstAvailableVerified':False,'modelEligible':False,'newProviderRequests':0,'databaseWrites':0}
def review(nraw,rraw,braw,zraw,catalog,*,consent=False,as_of='2026-12-15T23:59:59+09:00'):
    require(consent is True,'consent')
    n=treasury(nraw,'nominal');r=treasury(rraw,'real');u,foot=bls(braw)
    return review_dates(u,foot,set(n)&set(r),index_dates(zraw,consent=True),catalog,consent=True,as_of=as_of)
