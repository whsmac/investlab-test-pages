import test from 'node:test';import assert from 'node:assert/strict';
import {sampleOverviewRisk} from '../src/analysis/overview-risk-review.mjs';
import {reviewRiskChangeCandidate} from '../src/analysis/shared-risk-change-candidate.mjs';
const opt={asOf:'2024-04-03T00:00:00Z',consent:true};
function fixture(){const p=sampleOverviewRisk(),a=structuredClone(p.assessments.at(-1));a.asOf=p.checkpoints[2].asOf;a.recordedAt=a.asOf;a.score=65;p.assessments.splice(2,0,a);return p;}
test('missing adjacent assessment cannot silently bridge gap',()=>{const r=reviewRiskChangeCandidate(sampleOverviewRisk(),opt);assert.equal(r.reason,'adjacent-assessment-missing');assert.equal(r.declaredScoreChange,null);assert.equal(r.notice,null);});
test('score and level decline, escalation and unchanged levels remain review candidates',()=>{const p=fixture();let r=reviewRiskChangeCandidate(p,opt);assert.equal(r.declaredScoreChange,-20);assert.equal(r.levelChange,'decreased');assert.equal(r.elapsedDays,29);assert.equal(r.scoreChangePerCalendarDay,-20/29);p.assessments.at(-1).score=85;r=reviewRiskChangeCandidate(p,opt);assert.equal(r.levelChange,'increased');p.assessments.at(-1).score=67;r=reviewRiskChangeCandidate(p,opt);assert.equal(r.levelChange,'unchanged');assert.equal(r.scoreDirection,'increased');assert.equal(r.rapidDeterioration,null);assert.equal(r.releaseVerified,false);assert.equal(r.actualLevel,'판단 보류');assert.equal(r.popupEligible,false);assert.equal(r.notice,null);assert.equal(r.modelEligible,false);});
test('stale, changed method, absent consent block comparison',()=>{const p=fixture();assert.equal(reviewRiskChangeCandidate(p,{...opt,asOf:'2024-05-01T00:00:00Z'}).reason,'stale-snapshot');p.assessments.at(-1).method='새 기준';assert.equal(reviewRiskChangeCandidate(p,opt).reason,'method-changed');assert.throws(()=>reviewRiskChangeCandidate(p,{...opt,consent:false}));});

test('score acceleration requires three adjacent comparable assessments and chronological recording',()=>{
 const p=fixture();p.assessments.at(-1).score=85;
 const r=reviewRiskChangeCandidate(p,opt);
 assert.equal(r.previousScoreChangePerCalendarDay,0);assert.equal(r.accelerationSpanDays,30);
 assert.equal(r.scoreAccelerationPerCalendarDaySquared,(20/29)/30);
 p.assessments[1].method='different method';
 const x=reviewRiskChangeCandidate(p,opt);assert.equal(x.status,'review-candidate');assert.equal(x.scoreAccelerationPerCalendarDaySquared,null);
 p.assessments.splice(1,1);
 assert.equal(reviewRiskChangeCandidate(p,opt).scoreAccelerationPerCalendarDaySquared,null);
});
test('retrospective assessments cannot feed a contemporaneous rate or acceleration',()=>{
 const p=fixture();
 p.assessments[1].recordedAt='2024-02-03T00:00:00Z';
 const x=reviewRiskChangeCandidate(p,opt);
 assert.equal(x.declaredScoreChange,-20);
 assert.equal(x.scoreAccelerationPerCalendarDaySquared,null);
 p.assessments[2].recordedAt='2024-03-05T00:00:00Z';
 const y=reviewRiskChangeCandidate(p,opt);
 assert.equal(y.reason,'late-assessment');
 assert.equal(y.declaredScoreChange,null);
});
test('25-57 decline tracks adjacent scores across a level, never confirms release',()=>{
 const p=fixture();p.assessments[2].score=60;
 const last=p.assessments.at(-1);last.score=30;last.releaseCondition='revised';
 const read=()=>reviewRiskChangeCandidate(p,opt).easing;
 const x=read();
 assert.equal(x.start,p.checkpoints[1].asOf);assert.equal(x.steps,2);
 assert.equal(x.spanDays,60);assert.equal(x.drop,35);assert.equal(x.levelFell,true);
 assert.equal(x.conditionChanged,true);assert.equal(x.currentCondition,'revised');
 assert.equal(x.releaseVerified,false);
 last.score=61;assert.equal(read().rebound,true);assert.equal(read().steps,0);
 last.score=60;assert.equal(read().start,null);assert.equal(read().rebound,false);
});
test('25-57 earlier method changes, missing and delayed assessments interrupt decline',()=>{
 for(const mutation of [p=>p.assessments[1].method='different',p=>p.assessments.splice(1,1),
  p=>p.assessments[1].recordedAt='2024-02-03T00:00:00Z']){
  const p=fixture();p.assessments[2].score=64;p.assessments[3].score=63;mutation(p);
  const r=reviewRiskChangeCandidate(p,opt);
  assert.equal(r.easing.steps,1);assert.equal(r.easing.levelFell,false);
  assert.equal(r.easing.drop,1);assert.equal(r.popupEligible,false);
 }
 assert.equal(reviewRiskChangeCandidate(sampleOverviewRisk(),opt).easing,undefined);
});
