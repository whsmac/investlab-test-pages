import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {acceptanceReadiness} from '../scripts/audit-phase2-acceptance-readiness.mjs';
const read=p=>readFileSync(new URL('../docs/phase2/'+p,import.meta.url),'utf8');
const trace=read('requirements-traceability.csv'),mapping=read('integrated-execution-mapping.csv'),plan=JSON.parse(read('acceptance-workpackages-20261215.json'));
test('all current unconfirmed requirements have a workpackage without granting acceptance',()=>{
 const r=acceptanceReadiness(trace,mapping,plan);
 assert.deepEqual(r.issues,[]);assert.equal(r.rows,587);assert.equal(r.assignedCount,52);
 assert.equal(r.actualCompletionVerified,false);assert.equal(r.opStartApproved,false);
 assert.equal(r.workpackages.reduce((s,p)=>s+p.currentlyUnconfirmed,0),r.unconfirmedCount);
 assert.equal(r.workpackages.filter(p=>p.lane==='DATA').reduce((s,p)=>s+p.assigned,0),42);
 assert.equal(r.workpackages.filter(p=>p.lane==='GATE').reduce((s,p)=>s+p.assigned,0),10);
});
test('duplicate and omitted workpackage assignments fail audit',()=>{
 const p=structuredClone(plan);p.packages[0].requirements.push(p.packages[0].requirements[0]);
 assert.ok(acceptanceReadiness(trace,mapping,p).issues.some(x=>x.startsWith('invalid workpackage assignment')));
 const q=structuredClone(plan);q.packages[0].requirements[0].id='99-999';
 assert.ok(acceptanceReadiness(trace,mapping,q).issues.some(x=>x.startsWith('invalid workpackage assignment')));
});
test('deferred operations cannot be silently started and missing code is flagged',()=>{
 const p=structuredClone(plan);p.op.startApproved=true;
 assert.throws(()=>acceptanceReadiness(trace,mapping,p));
 assert.ok(acceptanceReadiness(trace,mapping,plan,{exists:()=>false}).issues.some(x=>x.startsWith('missing implementation')));
});
