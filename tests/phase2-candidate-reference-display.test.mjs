import test from 'node:test';import assert from 'node:assert/strict';
import {createCandidateReferences,matchCandidateReferenceHistory} from '../src/analysis/phase2-event-candidate-references.mjs';
import {projectMatchedCandidateReferences} from '../src/analysis/phase2-candidate-reference-display.mjs';
const rows=Array.from({length:150},(_,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),close:100+i}));
const through=rows.at(-1).date,ticker='NDX',candidates=rows.map(r=>({id:'EVT-NDX-up-'+r.date,ticker,date:r.date,kind:'move',direction:'up'}));
test('independent windows select latest bounded candidates, including old case windows separately',async()=>{
 const p=await createCandidateReferences([{ticker,through,profile:'synthetic bounded event scope',rows,candidates}]),verified=await matchCandidateReferenceHistory(p,{ticker,rows,cutoff:through});
 const global=projectMatchedCandidateReferences(verified,rows);assert.equal(global.total,150);assert.equal(global.events.length,100);assert.deepEqual(global.events.map(x=>x.date),rows.slice(-100).map(x=>x.date));
 const old=projectMatchedCandidateReferences(verified,rows.slice(0,20));assert.equal(old.total,20);assert.deepEqual(old.markers.map(x=>x.date),rows.slice(0,20).map(x=>x.date));assert.ok(!global.events.some(e=>e.id===old.events[0].id));
 assert.deepEqual(projectMatchedCandidateReferences(verified,rows.slice(-20),{show:false}).events.map(e=>e.date),rows.slice(-20).map(x=>x.date));assert.equal(projectMatchedCandidateReferences(verified,rows.slice(-20),{show:false}).markers.length,0);
 assert.equal(projectMatchedCandidateReferences(verified,rows.slice(-20),{hidden:new Set(['move-up'])}).markers.length,0);
 const relative=rows.slice(0,20).map((r,i)=>({date:r.date,value:i%2?-i:i}));assert.equal(projectMatchedCandidateReferences(verified,relative,{isValid:r=>Number.isFinite(r.value)}).markers.length,20);
 const gap=rows.slice(0,20).map((r,i)=>i===2?{...r,close:null}:r);assert.equal(projectMatchedCandidateReferences(verified,gap).events.length,20);assert.equal(projectMatchedCandidateReferences(verified,gap).markers.length,19);
 assert.throws(()=>projectMatchedCandidateReferences(verified,rows,{limit:101}));
 const past=await matchCandidateReferenceHistory(p,{ticker,rows,cutoff:rows[10].date});assert.equal(projectMatchedCandidateReferences(past,rows).events.length,0);
});
