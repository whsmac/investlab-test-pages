import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewPatternReadiness} from '../src/analysis/pattern-readiness.mjs';
const analysis={status:'RESEARCH_ONLY',statistics:{}};
const good={eligible:60,coverage:.9,pattern:{tp:10,fn:4,precision:.6,recall:.71,falsePositiveRate:.2,brier:.1},baseline:{brier:.2}};
test('passing research gates is never alert authorization',()=>{
 const r=reviewPatternReadiness(analysis,good);assert.equal(r.status,'REVIEW_CANDIDATE');assert.equal(r.notificationsEnabled,false);assert.equal(r.independentProspectiveValidationRequired,true);
});
test('no alerts or insufficient evidence and poor baseline performance fail closed',()=>{
 const r=reviewPatternReadiness(analysis,{eligible:86,coverage:.99,pattern:{tp:0,fn:8,precision:null,recall:0,falsePositiveRate:0,brier:.086654},baseline:{brier:.085747}});
 assert.equal(r.status,'RESEARCH_BLOCKED');assert.ok(r.issues.includes('LOW_RECALL'));assert.ok(r.issues.includes('INSUFFICIENT_BASELINE_IMPROVEMENT'));
 assert.equal(reviewPatternReadiness({status:'INSUFFICIENT_MATCHES'},good).status,'RESEARCH_BLOCKED');
 assert.equal(reviewPatternReadiness(null,null).notificationsEnabled,false);
});
