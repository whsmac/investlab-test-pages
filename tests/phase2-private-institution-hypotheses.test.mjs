import test from 'node:test';import assert from 'node:assert/strict';
import {reviewPrivateInstitutionHypotheses,PRIVATE_INSTITUTION_HYPOTHESIS_FORMAT} from '../src/analysis/phase2-private-institution-hypotheses.mjs';
import {HANSUK_REPORT_COMPLETE} from '../src/analysis/phase2-hansuk-report-complete-20261225.mjs';
import {HANSUK_REPORT_MUSE} from '../src/analysis/phase2-hansuk-report-muse-20261225.mjs';
const pdf=HANSUK_REPORT_COMPLETE.files.find(f=>f.number===1&&f.part==='main');
const fixture={format:PRIVATE_INSTITUTION_HYPOTHESIS_FORMAT,purpose:'personal-research-only',reviewedDate:'2026-12-25',records:[{number:1,sha256:pdf.sha256,pages:[2,3],methodBasis:'explicit-process',methodNote:'synthetic method',sourceThesis:'synthetic hypothesis',proposedTest:'synthetic test',counterEvidence:'synthetic contrary evidence'}]};
test('23-149 source identity and declared page bounds, not independent content verification',()=>{
 const r=reviewPrivateInstitutionHypotheses(fixture,{consent:true});
 assert.equal(r.documentCount,1);assert.equal(r.reportCount,1);assert.equal(r.records[0].sourceUrl,pdf.url);
 assert.equal(r.records[0].publicationDate,null);assert.equal(r.records[0].publicationPrecision,'unknown');assert.deepEqual(r.records[0].pages,[2,3]);
 assert.equal(r.records[0].privateOnly,true);assert.equal(r.records[0].testStatus,'not-executed');
 for(const k of ['firstAvailableVerified','rightsVerified','originalContentVerified','modelEligible'])assert.equal(r.records[0][k],false);
 assert.equal(r.independentHypothesesVerified,0);assert.equal(r.shared,false);
 assert.throws(()=>reviewPrivateInstitutionHypotheses(fixture));
});
test('wrong hash/number, attachments, invented URL, out of bounds, duplicate or invalid content fail closed',()=>{
 const cases=[r=>r.records[0].number=2,r=>r.records[0].sha256='0'.repeat(64),r=>r.records[0].pages=[0],r=>r.records[0].pages=[pdf.pages+1],r=>r.records[0].pages=[2,2],r=>r.records[0].pages=[3,2],r=>r.records[0].sourceUrl='https://example.com',r=>r.records[0].methodBasis='verified',r=>r.records[0].sourceThesis='',r=>r.records.push({...r.records[0]}),r=>r.reviewedDate='2026-02-30',r=>r.purpose='share',r=>r.records[0].sha256=HANSUK_REPORT_COMPLETE.files.find(f=>f.number===1&&f.part==='attachment').sha256];
 for(const mutate of cases){const r=structuredClone(fixture);mutate(r);assert.throws(()=>reviewPrivateInstitutionHypotheses(r,{consent:true}));}
});
test('separate ING summary and full receipt: full unknown URL not inherited from prior summary',()=>{
 const summary=HANSUK_REPORT_COMPLETE.files.find(f=>f.number===13&&f.part==='main'),full=HANSUK_REPORT_MUSE.files.find(f=>f.number===13&&f.part==='main');
 const r=structuredClone(fixture);r.records=[{...r.records[0],number:13,sha256:summary.sha256,pages:[1]},{...r.records[0],number:13,sha256:full.sha256,pages:[46]}];
 const result=reviewPrivateInstitutionHypotheses(r,{consent:true});assert.equal(result.documentCount,2);assert.equal(result.reportCount,1);assert.equal(result.records[0].edition,'historical-summary');assert.equal(result.records[1].edition,'current');assert.equal(result.records[1].sourceUrl,null);
});
