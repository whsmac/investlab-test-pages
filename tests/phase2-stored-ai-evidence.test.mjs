import test from 'node:test';import assert from 'node:assert/strict';
import {auditExistingAi} from '../scripts/audit-phase2-stored-ai-evidence.mjs';
test('existing AI and related macro catalogs do not establish comparable observations',()=>{
 const r=auditExistingAi();assert.deepEqual(r.research,{staffReferences:4,governorSpeechReferences:1,exactDayReferences:4,monthPrecisionReferences:1,originalResearchBodiesRead:0});
 assert.deepEqual(r.relatedEvidence,{unemploymentNumericRows:34,unemploymentMissingRows:1,corporateProfitQuarterRows:319,secPossibleSlots:576,secCandidateSlots:390,treasuryPairedDates:9239});
 assert.equal(r.inputs.length,17);assert.equal(new Set(r.inputs.map(x=>x.id)).size,17);assert.equal(r.requirements.length,11);
 const input=id=>r.inputs.find(x=>x.id===id);
 for(const k of ['real-gdp','industry-employment-hours','ai-data-center-capex','ai-funding-rate','core-cpi-sa-quarterly'])assert.equal(input(k).status,'different-measure');
 assert.equal(input('output-per-hour').status,'table-route-only');assert.equal(input('processing-price').status,'research-reference-only');
 assert.ok(r.inputs.every(x=>x.usableObservationRows===0&&x.verified===false));
 assert.equal(r.verifiedCommonWindows,0);assert.equal(r.actualEmpiricalResults,null);
 for(const k of ['firstAvailableVerified','rightsVerified','causalEffectVerified','modelEligible'])assert.equal(r[k],false);
 assert.equal(r.newProviderRequests,0);assert.equal(r.databaseWrites,0);
});
