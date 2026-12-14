import test from 'node:test';import assert from 'node:assert/strict';
import {comparePolicyEnvironments,readPolicyReference,matchPolicyReference,POLICY_REFERENCE_FORMAT} from '../src/analysis/phase2-policy-contrast.mjs';
const reference={format:POLICY_REFERENCE_FORMAT,researchId:'synthetic-study',dataVersion:'v1',ticker:'NDX',baseDate:'2024-01-05',cutoff:'2024-01-08T20:00:00Z',caseIds:['s18','s22','other']};
const options={asOf:'2025-01-01T00:00:00Z',consent:true};
const c=(id,year)=>({id,publishedAt:year+'-01-10T19:00:00Z',kind:'hold',windows:[{observations:5,status:'observed',endDate:year+'-01-16',returnPct:1},{observations:60,status:'observed',endDate:'2024-01-09',returnPct:999}],recovery:{confirmationDate:'2024-01-09',confirmationOffset:999},overlap:false});
const review={ticker:'NDX',cases:[c('s18','2018'),c('s22','2022'),c('other','2020')]};
const row=(date,value,release=date)=>({seriesId:'I06',sourceId:'synthetic',versionId:'v1',value,observationDate:date,publishedAt:release+'T12:00:00Z',availableAt:release+'T12:00:00Z',evidenceRef:'fixture',firstAvailableVerified:true});
const packet={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I06',sourceId:'synthetic',unit:'%',maxAgeDays:30}],records:[row('2018-01-07',1),row('2018-01-08',2),row('2018-01-09',99,'2018-01-10'),row('2022-01-07',3),row('2022-01-08',2),row('2024-01-04',1),row('2024-01-05',2),row('2024-01-06',999,'2024-01-09')]};
test('cohorts not regime labels; vintage cutoffs, raw direction and future outcomes guarded',()=>{
 const r=comparePolicyEnvironments(review,packet,reference,options);assert.deepEqual(r.cases.map(x=>x.cohort),['2018','2022','other']);
 const a=r.cases.map(x=>x.evidence.find(e=>e.historical.id==='I06'));assert.equal(a[0].historical.value,2);assert.equal(a[0].current.value,2);assert.equal(a[0].relation,'same');assert.equal(a[1].relation,'different');assert.equal(a[2].relation,'unknown');
 assert.equal(r.cases[0].windows.length,1);assert.equal(r.cases[0].lag,null);assert.equal(r.classification,null);assert.equal(r.probability,null);assert.equal(r.modelEligible,false);assert.equal(r.paths.length,3);
});
test('reference exact shape, explicit consent, cutoff and identity; mismatch never auto changes',()=>{
 assert.equal(matchPolicyReference(reference,{...options,ticker:'NDX',baseDate:reference.baseDate}).matched,true);assert.equal(matchPolicyReference(reference,{...options,ticker:'SPX',baseDate:reference.baseDate}).matched,false);assert.equal(matchPolicyReference(reference,{...options,ticker:'NDX',baseDate:'2024-01-04'}).matched,false);
 assert.throws(()=>readPolicyReference({...reference,account:1},options));assert.throws(()=>readPolicyReference(reference,{...options,consent:false}));assert.throws(()=>readPolicyReference({...reference,baseDate:'2024-01-08'},options));assert.throws(()=>readPolicyReference({...reference,caseIds:['s18','s18']},options));assert.throws(()=>comparePolicyEnvironments(review,packet,{...reference,caseIds:['missing']},options));
 assert.throws(()=>comparePolicyEnvironments({...review,cases:[...review.cases,c('future','2025')]},packet,{...reference,caseIds:['future']},options));
});
