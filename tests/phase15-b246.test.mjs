import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {extendEvidence} from '../tools/phase15-b246-evidence-map.mjs';
const read=n=>JSON.parse(readFileSync('docs/phase15-'+n+'-20261229.json'));
test('B246 all original coordinates and decisions retained, all new evidenced references linked once',()=>{
 const b=read('b234-evidence-overlay'),f=read('b235-finra-public'),s=read('b239-memory-spot-public'),c=read('b242-close-crosscheck'),n=read('b246-evidence-overlay');
 assert.equal(n.indicators,47);assert.equal(n.slots,354);assert.deepEqual(n.formalDecisions,{pass:75,fail:26,blocked:253});assert.equal(n.accepted,0);assert.equal(n.formalResult,null);
 assert.deepEqual(n.rows,extendEvidence(b,{finra:f,spot:s,close:c}));assert.equal(n.rows.length,61);assert.equal(new Set(n.rows.map(r=>r.key)).size,61);
 for(const [i,r] of n.rows.entries()){const old=b.rows[i];for(const k of ['key','formalDecision','workGroup','originalCause','next'])assert.equal(r[k],old[k]);assert.deepEqual(r.refs.slice(0,old.refs.length),old.refs);}
 assert.equal(n.rows.filter(r=>r.workGroup==='18-source-priority').length,18);assert.equal(n.rows.filter(r=>r.workGroup==='provisional-10-source-priority').length,10);
 assert.equal(n.rows.find(r=>r.key==='nand_price@value_source').refs.filter(x=>x.batch==='B239').length,2);
 assert.equal(n.rows.find(r=>r.key==='vix@value_source').refs.at(-1).role,'existing-Yahoo-daily-reuse-not-new-observation');
 assert.deepEqual(extendEvidence(n,{finra:f,spot:s,close:c}),n.rows);
});
