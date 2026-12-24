import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildEventRevisionArchive,verifyEventRevisionArchive,planEventRevisionAppend} from '../src/analysis/phase2-event-revision-archive.mjs';
// Existing INVESTLAB research notebook: retrospective, not original publish-time evidence.
const packet=JSON.parse(readFileSync(new URL('../docs/phase2/research/policy-alternatives-notebook-20261223.json',import.meta.url),'utf8'));
const opts={consent:true,asOf:'2026-12-24T00:00:00Z'};
test('23-179 retained actual project notebook: six event histories, twelve exact initial/revised entries and deterministic keys',async()=>{
 const a=await buildEventRevisionArchive(packet,opts),b=await buildEventRevisionArchive(structuredClone(packet),opts);
 assert.deepEqual(a,b);assert.equal(a.rows.length,12);assert.equal(new Set(a.rows.map(r=>r.number)).size,6);
 assert.equal(new Set(a.rows.map(r=>r.key)).size,12);assert.ok(a.rows.every(r=>r.key.length<=80));
 assert.equal(a.rows[0].previousHash,null);
 for(let i=1;i<a.rows.length;i++)assert.equal(a.rows[i].previousHash,a.rows[i-1].hash);
 const v=await verifyEventRevisionArchive(a,{...opts,checkpoint:a.checkpoint});
 assert.deepEqual(v.packet,packet);assert.equal(v.retainedPrefixComplete,true);assert.equal(v.serverImmutableVerified,false);assert.equal(v.modelEligible,false);
 const inspect=await verifyEventRevisionArchive(a,opts);assert.equal(inspect.matchedRetainedPrefix,false);assert.equal(inspect.retainedPrefixComplete,false);
});
test('23-179 exact baseline append plan rejects truncation and rewritten history even with recomputed hashes',async()=>{
 const a=await buildEventRevisionArchive(packet,opts);
 const noChange=await planEventRevisionAppend(a,packet,{...opts,checkpoint:a.checkpoint});
 assert.deepEqual(noChange.additions,[]);assert.equal(noChange.writeAuthorized,false);
 const first=structuredClone(packet);first.entries=first.entries.slice(0,11);
 const prior=await buildEventRevisionArchive(first,opts);
 const next=await planEventRevisionAppend(prior,packet,{...opts,checkpoint:prior.checkpoint});
 assert.equal(next.retained,11);assert.equal(next.additions.length,1);assert.deepEqual(next.additions[0],a.rows.at(-1));
 await assert.rejects(planEventRevisionAppend(a,first,{...opts,checkpoint:a.checkpoint}));
 const rewritten=structuredClone(packet);rewritten.entries[0].reason+=' · 다른 기록';
 const rewrittenArchive=await buildEventRevisionArchive(rewritten,opts);
 await assert.rejects(verifyEventRevisionArchive(rewrittenArchive,{...opts,checkpoint:a.checkpoint}));
 await assert.rejects(planEventRevisionAppend(a,rewritten,{...opts,checkpoint:a.checkpoint}));
 await assert.rejects(verifyEventRevisionArchive(prior,{...opts,checkpoint:a.checkpoint}));
 await assert.rejects(planEventRevisionAppend(a,packet,{...opts,checkpoint:prior.checkpoint}));
 await assert.rejects(planEventRevisionAppend(a,packet,opts));
});
test('23-179 detects direct mutation, insertion, duplicate, missing and reordering; no authenticated storage claim',async()=>{
 const a=await buildEventRevisionArchive(packet,opts);
 for(const mutate of [
  x=>x.rows[1].entry.reason+=' · 변조',x=>x.rows[0].key='changed',x=>x.rows[1].previousHash=null,
  x=>x.rows.splice(3,1),x=>x.rows.push(x.rows.at(-1)),x=>[x.rows[0],x.rows[1]]=[x.rows[1],x.rows[0]],
  x=>x.checkpoint.count--,x=>x.serverImmutableVerified=true
 ]){
  const bad=structuredClone(a);mutate(bad);await assert.rejects(verifyEventRevisionArchive(bad,{...opts,checkpoint:a.checkpoint}));
 }
 await assert.rejects(buildEventRevisionArchive(packet,{...opts,consent:false}));
});
