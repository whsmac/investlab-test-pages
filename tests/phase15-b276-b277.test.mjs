import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extendB276} from '../tools/phase15-b276-evidence-map.mjs';
import {buildReviewHandoff} from '../tools/phase15-hansuk-handoff.mjs';
const read=f=>JSON.parse(readFileSync(new URL('../docs/'+f,import.meta.url),'utf8'));
const baseline=read('phase15-b192-live-acceptance-20261229.json'),base=read('phase15-b246-evidence-overlay-20261229.json');
test('B276 links only existing coordinates, preserves previous pointers and formal judgments',()=>{
 const next=extendB276(base);
 assert.deepEqual(next.rows.map(r=>[r.key,r.formalDecision,r.workGroup]),base.rows.map(r=>[r.key,r.formalDecision,r.workGroup]));
 assert.equal(next.rows.filter(r=>r.refs.length).length,29);assert.equal(next.rows.flatMap(r=>r.refs).length,62);
 for(const r of next.rows)for(const ref of r.refs){if(ref.pointer.startsWith('docs/')||ref.pointer.startsWith('src/'))readFileSync(new URL('../'+ref.pointer.split('#')[0],import.meta.url));}
 assert.deepEqual(next,read('phase15-b276-evidence-overlay-20261229.json'));
});
test('B277 handoff retains all formal counts and keeps provisional ten explicitly unconfirmed',()=>{
 const next=extendB276(base),p=buildReviewHandoff(baseline,next,{targetSha:'a'.repeat(40)});
 assert.equal(p.groups.priority18.length,18);assert.equal(p.groups.provisional10.length,10);assert.equal(p.groups.otherFailures.length,8);assert.equal(p.groups.otherValueHolds.length,25);
 assert.equal(Object.values(p.remainingBlockedByCriterion).reduce((a,b)=>a+b,0),218);
 assert.equal(p.actualSha,null);assert.equal(p.formalResult,null);assert.equal(p.realExecution,false);
 const bad=structuredClone(next);bad.rows[0].formalDecision='pass';assert.throws(()=>buildReviewHandoff(baseline,bad));
});
