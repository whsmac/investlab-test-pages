import test from 'node:test';import assert from 'node:assert/strict';
import {sampleOverviewRisk} from '../src/analysis/overview-risk-review.mjs';
import {reviewCompoundRiskCandidate} from '../src/analysis/shared-compound-risk-candidate.mjs';
const opts={asOf:'2024-04-03T00:00:00Z',consent:true};
function fixture(){
 const p=sampleOverviewRisk(),a=structuredClone(p.assessments.at(-1));a.asOf=p.checkpoints[2].asOf;a.recordedAt=a.asOf;a.score=40;p.assessments.splice(2,0,a);
 p.assessments.at(-1).score=85;
 p.bindings.push({seriesId:'I13',sourceId:'demo-credit',unit:'%',maxAgeDays:5});
 for(const [d,value] of [['2024-03-04',3],['2024-04-02',5]])p.records.push({seriesId:'I13',sourceId:'demo-credit',versionId:'fixture-1',value,observationDate:d,publishedAt:d+'T22:00:00Z',availableAt:d+'T22:00:00Z',evidenceRef:'synthetic-fixture',firstAvailableVerified:true});
 p.assessments.at(-1).support.push({indicatorId:'I13',note:'합성 신용 검토'});
 return p;
}
test('new supporting observations across two domains, common evidence grouped without independence',()=>{
 const r=reviewCompoundRiskCandidate(fixture(),opts);assert.deepEqual(r.supportingDomainsWithNewObservations,['R03','R04']);assert.equal(r.compoundReviewCandidate,true);assert.equal(r.sourceGroups.length,1);assert.equal(r.independentDomainRiskCount,null);assert.equal(r.rows.find(x=>x.indicatorId==='I13').rawDelta,2);assert.equal(r.rows.find(x=>x.indicatorId==='I13').riskDirection,null);assert.ok(r.rows.find(x=>x.indicatorId==='I08').counterNote);assert.equal(r.rapidDeterioration,null);assert.equal(r.notice,null);
});
test('explicit uncalibrated rapid rule is only a review match',()=>{
 const p=fixture(),r=reviewCompoundRiskCandidate(p,{...opts,rapidRule:{minIncreasePointsPerDay:1,maxElapsedDays:30}});assert.equal(r.rapidReviewMatch,true);assert.equal(r.actualAlertsEnabled,false);assert.equal(r.popupEligible,false);assert.equal(r.modelEligible,false);
 assert.equal(reviewCompoundRiskCandidate(p,{...opts,rapidRule:{minIncreasePointsPerDay:2,maxElapsedDays:30}}).rapidReviewMatch,false);
 assert.equal(reviewCompoundRiskCandidate(p,{...opts,rapidRule:{minIncreasePointsPerDay:1,maxElapsedDays:7}}).rapidReviewMatch,null);
});
test('stale or missing adjacent evaluation does not yield compound candidate',()=>{
 assert.equal(reviewCompoundRiskCandidate(fixture(),{...opts,asOf:'2024-05-01T00:00:00Z'}).compoundReviewCandidate,false);assert.equal(reviewCompoundRiskCandidate(sampleOverviewRisk(),opts).compoundReviewCandidate,false);assert.throws(()=>reviewCompoundRiskCandidate(fixture(),{...opts,rapidRule:{minIncreasePointsPerDay:0,maxElapsedDays:30}}));
});
