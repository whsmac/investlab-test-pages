import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evidenceMap} from '../tools/phase15-b234-evidence-map.mjs';
const read=n=>JSON.parse(readFileSync('docs/phase15-'+n+'-20261229.json'));
test('B234 overlay preserves 26+35 original coordinates and all formal decisions',()=>{
 const b=read('b228-priority-review'),f=read('b229-public-references'),d=read('b230-public-definition-checks'),o=read('b234-evidence-overlay');
 assert.equal(o.indicators,47);assert.equal(o.slots,354);assert.deepEqual(o.formalDecisions,{pass:75,fail:26,blocked:253});assert.equal(o.accepted,0);assert.equal(o.formalResult,null);
 assert.equal(o.rows.length,61);assert.equal(new Set(o.rows.map(x=>x.key)).size,61);
 assert.deepEqual(o.rows,evidenceMap(b,f,d));
 for(const row of o.rows){const old=[...b.failures,...b.blockedValueSource].find(x=>x.key===row.key);assert.equal(row.formalDecision,old.formalDecision);assert.equal(row.workGroup,old.workGroup);assert.equal(row.next,old.next);}
 assert.equal(o.rows.filter(x=>x.workGroup==='18-source-priority').length,18);
 assert.equal(o.rows.filter(x=>x.workGroup==='provisional-10-source-priority').length,10);
 assert.ok(o.rows.find(x=>x.key==='contracts_band@value_source').refs.every(x=>x.role==='forecast-not-existing-band-observation'));
 assert.ok(o.rows.find(x=>x.key==='nasdaq100_growth_margin@value_source').refs.some(x=>x.role==='unresolved-definition-or-access'));
});
