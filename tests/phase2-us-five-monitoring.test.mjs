import test from 'node:test';
import assert from 'node:assert/strict';
import {monitorUsFive as monitor,monitorPublicTime,monitorFrequency,INSTITUTION_SOURCE_SELECTION,US_MONITOR_ROUTES as routes} from '../src/analysis/phase2-us-five-monitoring.mjs';
const at='2026-04-20T00:00:00Z', after='2026-03-11T00:00:00Z';
const row=(patch={})=>({datasetClass:'synthetic',routeId:'M2-ALFRED',country:'US',sourceId:'ALFRED:M2SL',frequency:'monthly',unit:'USD-billions',
 sourceUrl:'https://alfred.stlouisfed.org/series?seid=M2SL',observationStart:'2026-01-01',observationEnd:'2026-01-31',
 value:100,publishedAt:'2026-02-24T18:00:00Z',publishedAtPrecision:'instant',sourceTimezone:'America/New_York',
 verifiedAvailableAt:'2026-02-24T18:05:00Z',availableAtPrecision:'instant',collectedAt:'2026-02-25T00:00:00Z',
 evidenceRef:'synthetic-v1',vintageId:'v1',isRevision:false,supersedesVintageId:null,rightsStatus:'synthetic-only',
 publicationVerified:true,firstAvailableVerified:true,...patch});
const rev=patch=>row({value:110,publishedAt:'2026-03-10T18:00:00Z',verifiedAvailableAt:'2026-03-10T18:05:00Z',collectedAt:'2026-03-12T00:00:00Z',evidenceRef:'synthetic-v2',vintageId:'v2',isRevision:true,supersedesVintageId:'v1',...patch});
const run=(rows,extra={})=>monitor(rows,{asOf:at,...extra});
const official=(routeId,patch={})=>{
 const s=routes[routeId],hosts={'HY-FRED':'fred.stlouisfed.org','VIX-CBOE':'www.cboe.com','VIX-FRED':'fred.stlouisfed.org','M2-H6':'www.federalreserve.gov','MARGIN-FINRA':'www.finra.org','CFTC-TFF-ES':'www.cftc.gov','CFTC-TFF-NQ':'www.cftc.gov'};
 return row({routeId,sourceId:s.sourceId,frequency:monitorFrequency(routeId,patch.observationEnd??'2026-01-31'),unit:s.unit,sourceUrl:'https://'+hosts[routeId]+'/fixture',...(routeId.startsWith('CFTC-TFF-')?{contractCode:routeId.endsWith('ES')?'13874A':'209742',contractScope:'futures-only',participantCategory:'asset-manager-institutional'}:{}),...patch});
};
const daily={observationStart:'2026-02-20',observationEnd:'2026-02-20'};
test('exact publication vs verified availability; historical vs replay collection delay',()=>{
 assert.equal(run([row()],{asOf:'2026-02-24T18:04:59Z'}).eligible.length,0);
 assert.equal(run([row()],{asOf:'2026-02-24T18:05:00Z'}).eligible.length,1);
 assert.equal(run([row()],{asOf:'2026-02-24T18:05:00Z',mode:'operational-replay'}).eligible.length,0);
 assert.equal(run([row()],{asOf:'2026-02-25T00:00:00Z',mode:'operational-replay'}).eligible.length,1);
});
test('latest revision after publication, never retroactive; replay waits for receipt',()=>{
 const b=Object.freeze(row()),v=Object.freeze(rev());
 assert.equal(run([v,b],{asOf:'2026-03-10T18:04:59Z'}).eligible[0].value,100);
 assert.equal(run([v,b],{asOf:after}).eligible[0].value,110);
 assert.equal(run([v,b],{asOf:after,mode:'operational-replay'}).eligible[0].value,100);
 assert.equal(run([v,b],{mode:'operational-replay'}).eligible[0].value,110);
 assert.equal(b.value,100);
});
test('verified date-only upper bound includes DST and does not infer intraday access',()=>{
 assert.equal(new Date(monitorPublicTime('2026-03-08','date','America/New_York')).toISOString(),'2026-03-09T03:59:59.999Z');
 assert.equal(new Date(monitorPublicTime('2026-11-01','date','America/Chicago')).toISOString(),'2026-11-02T05:59:59.999Z');
 assert.equal(monitorPublicTime('2026-02-30','date','America/New_York'),null);
 assert.equal(monitorPublicTime('2026-03-08','date','unknown'),null);
 const x=row({publishedAt:'2026-02-24',publishedAtPrecision:'date',verifiedAvailableAt:'2026-02-24',availableAtPrecision:'date',collectedAt:'2026-02-26T00:00:00Z'});
 assert.equal(run([x],{asOf:'2026-02-25T04:59:59.998Z'}).eligible.length,0);
 const y=run([x],{asOf:'2026-02-25T04:59:59.999Z'}).eligible[0];
 assert.equal(y.publishedAt,'2026-02-24');assert.equal(y.publishedAtPrecision,'date');
});
test('unverified, invalid chronology, source spoof and malformed periods fail closed',()=>{
 for(const x of [row({publicationVerified:false}),row({firstAvailableVerified:false}),row({publishedAt:null}),row({verifiedAvailableAt:'2026-02-23T10:00:00Z'}),row({collectedAt:'2026-02-23T10:00:00Z'}),row({sourceUrl:'https://alfred.stlouisfed.org.bad.test/'}),row({sourceUrl:'https://user@alfred.stlouisfed.org/'}),row({sourceUrl:'https://alfred.stlouisfed.org/series?token=fixture'}),row({publishedAt:'2026-01-31T12:00:00Z',verifiedAvailableAt:'2026-01-31T13:00:00Z'}),row({observationStart:'1999-12-01',observationEnd:'1999-12-31'}),row({observationStart:'2026-01-01',observationEnd:'2026-01-30'}),row({country:'KR'}),row({unit:'USD'}),row({value:'100'})])assert.equal(run([x]).eligible.length,0);
 assert.throws(()=>run([],{asOf:'2026-04-20'}));
});
test('conflicting, ambiguous, disconnected revisions block period; future invalid revision cannot poison prior',()=>{
 const b=row();
 for(const rows of [[b,row({value:101})],[rev()],[b,rev({supersedesVintageId:'unknown'})],[b,rev({vintageId:'v1'})],[b,rev({isRevision:false,supersedesVintageId:null})]])assert.equal(run(rows).eligible.length,0);
 assert.equal(run([b,rev({supersedesVintageId:'unknown'})],{asOf:'2026-03-01T00:00:00Z'}).eligible[0].value,100);
});
test('missing revision or newer period does not fake current value; duplicates collapse',()=>{
 const b=row(),v=rev({value:null});
 assert.equal(run([b,v]).eligible.length,0);
 assert.equal(run([b,v]).metrics[1].series[0].status,'missing-value');
 const next=row({observationStart:'2026-02-01',observationEnd:'2026-02-28',publishedAt:'2026-03-24T18:00:00Z',verifiedAvailableAt:'2026-03-24T18:10:00Z',collectedAt:'2026-03-25T00:00:00Z',value:null});
 const r=run([b,b,next]);assert.equal(r.eligible.length,1);assert.equal(r.metrics[1].series[0].latest,null);
 assert.equal(r.metrics[1].series[0].latestVerifiedPeriod,'2026-02-28');
});
test('last verified release reports age and original evidence; no fake repeated daily values',()=>{
 const r=run([row()],{reviewAgeDays:10});
 assert.equal(r.eligible.length,1);assert.equal(r.eligible[0].reviewAgeExceeded,true);
 assert.equal(r.metrics[1].series[0].status,'last-verified-release');
 assert.equal(r.eligible[0].sourceId,'ALFRED:M2SL');assert.equal(r.eligible[0].evidenceRef,'synthetic-v1');
 assert.equal(r.eligible[0].observationEnd,'2026-01-31');assert.equal(r.eligible[0].collectedAt,'2026-02-25T00:00:00Z');
});
test('five US metric types, CFTC ES/NQ only, never a cash flow or unified score',()=>{
 const a=run([row(),official('HY-FRED',daily),official('VIX-CBOE',daily),official('MARGIN-FINRA',{referenceDate:'2026-01-30',referenceDateEvidenceRef:'calendar-fixture'}),
 official('CFTC-TFF-ES',{observationStart:'2026-02-17',observationEnd:'2026-02-17'}),official('CFTC-TFF-NQ',{observationStart:'2026-02-17',observationEnd:'2026-02-17'})]);
 assert.equal(a.metrics.length,5);assert.ok(a.metrics.every(x=>x.country==='US'&&x.series.length));
 assert.equal(a.metrics[4].series.length,2);assert.equal(a.metrics[4].actualDailyInstitutionalNetFlow,null);
 assert.deepEqual(new Set(a.metrics[4].series.map(s=>s.meaning)),new Set(['futures-net-position-not-cash-trades']));
 assert.equal(a.modelEligible,false);assert.equal(a.eligible.length,6);
});
test('observed rights and narrow Cboe prohibition independent of claimed approvals',()=>{
 const observed={datasetClass:'observed',rightsStatus:'a01-offline-point-in-time-confirmed',existingUpload:true,sourceIdentityVerified:true,rightsEvidenceRef:'fixture-attestation'};
 const mode={datasetClass:'observed'};
 assert.equal(run([row({...observed,rightsStatus:'unknown'})],mode).eligible.length,0);
 assert.equal(run([row({...observed,existingUpload:false})],mode).eligible.length,0);
 assert.equal(run([row({...observed,sourceIdentityVerified:false})],mode).eligible.length,0);
 assert.equal(run([row(observed)],mode).excluded['provider-purpose-blocked'],1);
 assert.equal(run([official('HY-FRED',{...daily,...observed})],mode).excluded['provider-purpose-blocked'],1);
 assert.equal(run([official('MARGIN-FINRA',{referenceDate:'2026-01-30',referenceDateEvidenceRef:'fixture',...observed})],mode).excluded['source-specific-rights-pending'],1);
 assert.equal(run([official('M2-H6',observed)],mode).eligible.length,0);
 assert.equal(run([official('M2-H6',{...observed,officialSeriesCode:'H6/H6_M2/M2.M'})],mode).eligible.length,1); // fixture direct government attestation only
 for(const route of ['VIX-CBOE','VIX-FRED']){
  const a=run([official(route,{...daily,...observed})],mode);
  assert.equal(a.excluded['restricted-volatility'],1);assert.equal(a.eligible.length,0);
 }
 assert.equal(run([row(observed)]).eligible.length,0);
 const a=run([],mode);for(const k of ['actualDataVerified','sourceRightsIndependentlyVerified','actualCollectionEnabled','recurringCollectionEnabled','morningReportEnabled','modelEligible','operationalAccepted'])assert.equal(a[k],false);
});
test('FINRA reference-day evidence required; institutional scope and cadence not inferred',()=>{
 assert.equal(run([official('MARGIN-FINRA')]).eligible.length,0);
 assert.equal(run([row({routeId:'SEC-13F'})]).excluded['scope-excluded-13f'],1);
 assert.equal(run([official('CFTC-TFF-ES',{observationStart:'2026-02-20',observationEnd:'2026-02-24'})]).eligible.length,0);
 assert.equal(run([row({routeId:'actual-daily-institutional-net-flow'})]).eligible.length,0);
});
test('different source routes and institution subjects remain separate',()=>{
 const a=run([row(),official('M2-H6',{value:101})]);
 assert.equal(a.metrics[1].series.length,2);assert.equal(a.eligible.length,2);
});

test('CFTC pre-transition weekly and post-transition semiweekly snapshot, exact code and actual publication gate',()=>{
 const old=official('CFTC-TFF-ES',{observationStart:'2026-12-08',observationEnd:'2026-12-08',publishedAt:'2026-12-11T20:30:00Z',verifiedAvailableAt:'2026-12-11T20:31:00Z',collectedAt:'2026-12-12T00:00:00Z'});
 const next=official('CFTC-TFF-ES',{observationStart:'2026-12-14',observationEnd:'2026-12-14',publishedAt:'2026-12-16T20:30:00Z',verifiedAvailableAt:'2026-12-16T20:31:00Z',collectedAt:'2026-12-17T00:00:00Z'});
 assert.equal(monitorFrequency('CFTC-TFF-ES','2026-12-08'),'weekly');assert.equal(monitorFrequency('CFTC-TFF-ES','2026-12-14'),'semiweekly');
 const before=run([old,next],{asOf:'2026-12-16T20:30:59Z'});assert.equal(before.eligible.length,1);
 const after=run([old,next],{asOf:'2026-12-16T20:31:00Z'});assert.equal(after.eligible.length,2);assert.equal(after.metrics[4].series[0].frequency,'semiweekly');
 assert.equal(run([next],{asOf:'2026-12-16T20:31:00Z',mode:'operational-replay'}).eligible.length,0);
 for(const patch of [{frequency:'weekly'},{contractCode:'13874U'},{contractScope:'futures-options-combined'},{participantCategory:'leveraged-funds'},{observationStart:'2026-12-08'},{publicationVerified:false},{firstAvailableVerified:false}]){
  assert.equal(run([{...next,...patch}],{asOf:'2026-12-20T00:00:00Z'}).eligible.length,0);
 }
});

test('846 Hansuk B excludes even well-formed legacy 13F records, including observed, without granting new authority',()=>{
 assert.deepEqual(INSTITUTION_SOURCE_SELECTION.routeIds,['CFTC-TFF-ES','CFTC-TFF-NQ']);assert.equal(INSTITUTION_SOURCE_SELECTION.excluded13F,true);assert.equal(INSTITUTION_SOURCE_SELECTION.newCollectionAuthorized,false);assert.equal(INSTITUTION_SOURCE_SELECTION.recurringCollectionAuthorized,false);
 assert.equal(Object.hasOwn(routes,'SEC-13F'),false);assert.equal(monitorFrequency('SEC-13F','2025-12-31'),null);
 const legacy=row({routeId:'SEC-13F',sourceId:'SEC:13F',frequency:'quarterly',unit:'shares',subjectId:'fixture:security',sourceUrl:'https://www.sec.gov/fixture',observationStart:'2025-10-01',observationEnd:'2025-12-31'});
 for(const datasetClass of ['synthetic','observed']){const a=run([{...legacy,datasetClass}],{datasetClass});assert.equal(a.excluded['scope-excluded-13f'],1);assert.equal(a.eligible.length,0);assert.equal(a.actualCollectionEnabled,false);assert.equal(a.modelEligible,false);}
});

test('schedule-only H.6 and CFTC evidence never becomes an observed point-in-time input',()=>{
 const common={datasetClass:'observed',rightsStatus:'a01-offline-point-in-time-confirmed',existingUpload:true,sourceIdentityVerified:true,rightsEvidenceRef:'fixture-attestation',publishedAt:null,verifiedAvailableAt:null,publicationVerified:false,firstAvailableVerified:false,collectedAt:'2026-12-24T23:59:00Z'};
 const h6=official('M2-H6',{...common,officialSeriesCode:'H6/H6_M2/M2.M',observationStart:'2026-11-01',observationEnd:'2026-11-30',scheduledAvailability:{at:'2026-12-22T13:00:00-05:00',basis:'scheduled-not-observed'}});
 const tff=official('CFTC-TFF-ES',{...common,observationStart:'2026-12-21',observationEnd:'2026-12-21',scheduledAvailability:{at:'2026-12-23T15:30:00-05:00',basis:'scheduled-not-observed'}});
 const out=run([h6,tff],{datasetClass:'observed',asOf:'2026-12-25T00:00:00Z'});
 assert.equal(out.eligible.length,0);assert.equal(out.excluded['unverified-publication-or-availability'],2);assert.equal(out.modelEligible,false);
});
