import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSourceBoundaries,loadBoundaryEvidence,reviewSourceBoundaries} from '../scripts/audit-phase2-source-boundaries.mjs';
test('direct downloads, supplied attachments, observed date coverage and actual eligibility remain distinct',()=>{
 const r=auditSourceBoundaries();
 assert.deepEqual(r.canonical,{total:587,partial:535,unconfirmed:51,superseded:1,accepted:0});
 assert.deepEqual(r.macro,{directOriginalFiles:0,userSuppliedFiles:3,pairedYieldDates:238,numericUnemploymentMonths:34,missingMonths:['2025-10'],verifiedHistoricalReleaseValues:0,repeatCollectionAuthorized:false});
 assert.deepEqual(r.index,{observedCommonDates:5032,macroAlignedDates:231,officialCalendarVerified:false,backtestEligible:false});
 assert.deepEqual(r.sec,{reviewedAccessions:27,statementComparisons:2,rawOriginals:0,verifiedFirstAvailable:0,metaDifferenceUsdMillions:1,metaCauseVerified:false,repeatCollectionAuthorized:false});
 assert.equal(r.actualEmpiricalResults,null);assert.equal(r.actualAcceptanceVerified,false);assert.equal(r.modelEligible,false);assert.equal(r.executionAuthorized,false);assert.equal(r.operationalDeferred,57);assert.equal(r.databaseWrites,0);
});
test('reject inconsistent counts, invented originals or renewed permission, and false verification promotion',()=>{
 const cases=[
 [e=>e.upload.sourceAuthenticityVerified=true,/attachments/],
 [e=>e.original.originalFilesAcquired=3,/direct original acquisition/],
 [e=>e.renewal.authorization.renewalAutomaticallyAuthorized=true,/macro permission closed/],
 [e=>e.release.counts.eligibleHistoricalValues=34,/release evidence gate/],
 [e=>e.alignment.commonDates=238,/date alignment accounting/],
 [e=>e.index.gates.officialCalendarVerified=true,/index/],
 [e=>e.sec.scope.oneTimeReviewClosed=false,/SEC scope closed/],
 [e=>e.sec.filings[0].rawBytesSaved=true,/SEC evidence classification/],
 [e=>e.sec.metaRevenue.roundingCauseVerified=true,/META/],
 [e=>e.credit.actualDefaultEligible=1,/issuer input evidence/],
 [e=>e.routing.items[0].actualComplete=true,/routing/]
 ];
 for(const [alter,pattern] of cases){const {e,trace}=loadBoundaryEvidence();alter(e);assert.throws(()=>reviewSourceBoundaries(e,trace),pattern);}
});
