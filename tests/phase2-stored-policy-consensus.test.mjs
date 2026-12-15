import test from 'node:test';import assert from 'node:assert/strict';
import {auditExisting} from '../scripts/audit-phase2-stored-policy-consensus.mjs';
test('existing reviewed sample catalogs show concrete comparison gaps',()=>{
 const r=auditExisting();assert.equal(r.decisions.distinctDates.length,9);assert.equal(r.projections.length,3);
 assert.equal(r.projections.filter(x=>x.sameDayStatementMetadata).length,1);
 assert.ok(r.projections.every(x=>x.storedOutcomeMetadata&&!x.scoreEligible));
 assert.equal(r.forecast.length,2);assert.ok(r.forecast.every(x=>!x.yearCompleted&&!x.policyRateComparable&&!x.forecastSkillEligible));
 assert.equal(r.filings.length,2);assert.ok(r.filings.every(x=>!x.holdingsRead&&!x.decisionAuthorityVerified));
 assert.equal(r.positions.length,3);assert.ok(r.positions.every(x=>x.dateCandidate&&!x.observationInIndexRange&&!x.reviewInIndexRange&&!x.studyEligible));
 assert.equal(r.blockers.matchedThreeSourcePolicyWindows,0);assert.equal(r.blockers.verifiedIndexReactionWindows,0);
 assert.equal(r.actualEmpiricalResults,null);assert.equal(r.modelEligible,false);assert.equal(r.newProviderRequests,0);assert.equal(r.databaseWrites,0);
});
test('historical cutoff excludes later observed evidence rather than backdating it',()=>{
 const r=auditExisting('2024-09-20');assert.equal(r.projections.length,3);assert.ok(r.projections.every(x=>!x.storedOutcomeMetadata));
 assert.equal(r.forecast.length,0);assert.equal(r.filings.length,0);assert.ok(r.positions.every(x=>!x.dateCandidate));
 assert.throws(()=>auditExisting('2026-02-30'));
});

test('decision catalog is date-screened without claiming historical availability',()=>{
 const early=auditExisting('2019-01-30');assert.deepEqual(early.decisions.distinctDates,['2018-12-19']);assert.equal(early.decisions.statementSampleCount,1);assert.equal(early.decisions.macroPolicySampleCount,0);assert.equal(early.decisions.catalogTotalDates,9);assert.equal(early.decisions.excludedByDate,8);
 const cutoff=auditExisting('2024-09-18');assert.ok(cutoff.decisions.distinctDates.every(d=>d<'2024-09-18'));assert.equal(cutoff.decisions.excludedByDate,1);
 assert.equal(cutoff.firstAvailableVerified,false);assert.equal(cutoff.availabilityBasis,'published-date-screen-only-not-historical-availability');
});
