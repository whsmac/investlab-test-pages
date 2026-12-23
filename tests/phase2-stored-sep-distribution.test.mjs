import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewStoredSepDistribution as review} from '../src/analysis/phase2-stored-sep-distribution.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n+'-20261215.json',import.meta.url),'utf8'));
const p=load('sep-policy-samples'),expected=load('stored-sep-distribution-review');
test('recorded three SEP distributions agree with independent calculation',()=>{const before=JSON.stringify(p),r=review(p);assert.deepEqual(r,expected.result);assert.deepEqual(r.rows.map(x=>x.revisionBp),[null,-50,50]);assert.deepEqual(r.rows.map(x=>x.roundedDifferenceBp),[70,20,70]);assert.deepEqual(r.rows.map(x=>x.counts.definitelyAbove),[17,14,19]);assert.equal(r.actualForecastSkill,null);assert.equal(r.individualAttributionAllowed,false);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(p),before);});
test('publication cutoff and recorded outcome review date prevent lookahead',()=>{const r=review(p,{asOf:'2023-12-13'});assert.equal(r.observedProjectionCount,1);assert.equal(r.outcome,null);assert.equal(r.rows[0].counts,null);assert.equal(r.rows[0].nominalDifferenceBp,null);assert.equal(review(p,{asOf:'2026-12-14'}).outcome,null);assert.equal(review(p,{asOf:'2026-12-15'}).outcome.midpointBp,437.5);});
test('reject missing/duplicate scope, overlapping bands, bad totals, incompatible median and unsafe gates',()=>{for(const mutate of [x=>x.projections.pop(),x=>x.projections[1].releaseDate=x.projections[0].releaseDate,x=>x.projections[0].bands[1][0]=450,x=>x.projections[0].bands[0][2]++,x=>x.projections[0].medianTenths=20,x=>x.projections[0].participantCount=18,x=>x.projections[0].sourceUrl='https://example.org/',x=>x.outcomes[0].upperHundredths=500,x=>x.firstAvailableVerified=true]){const q=structuredClone(p);mutate(q);assert.throws(()=>review(q));}assert.throws(()=>review(p,{asOf:'2026-02-30'}));});

import {sepBandHistory} from '../src/analysis/phase2-stored-sep-distribution.mjs';
test('anonymous bands keep weighted dispersion and signed count changes without attributing dots',()=>{
 const rows=sepBandHistory(p,{asOf:'2024-06-13'});
 assert.deepEqual(rows.map(x=>x.medianChangeBp),[null,-50,50]);
 assert.deepEqual([rows[0].below,rows[0].inside,rows[0].above],[9,4,6]);
 for(const [i,r] of rows.entries()){
  assert.equal(r.below+r.inside+r.above,19);
  const values=p.projections.find(x=>x.releaseDate===r.releaseDate).bands.flatMap(([a,b,n])=>Array(n).fill((a+b)/2));
  const avg=xs=>xs.reduce((s,v)=>s+v,0)/xs.length;
  assert.ok(Math.abs(r.midpointVarianceBp2-(avg(values.map(x=>x*x))-avg(values)**2))<1e-7);
  if(i)assert.equal(r.change.above,r.above-rows[i-1].above);
 }
});
test('exact release day excluded and later archived forecasts cannot affect earlier rows',()=>{
 assert.throws(()=>sepBandHistory(p));
 const on=asOf=>sepBandHistory(p,{asOf});
 assert.deepEqual(on('2023-09-20'),[]);
 assert.deepEqual(on('2024-06-12'),on('2024-06-13').slice(0,2));
 assert.equal(on('2023-12-13')[0].change,null);
});

import {sepClaimArchive,reopenSepClaims} from '../src/analysis/sep-claim-archive.mjs';
const settings=asOf=>({consent:true,asOf});
test('23-200 actual SEP editions retain original evidence and match the observed target by year on reopening',async()=>{
 const first=await sepClaimArchive(p,settings('2024-06-13'));
 const raw=JSON.stringify(first);
 assert.deepEqual(first.records.map(x=>x.original.claim.basisPoints),[510,460,510]);
 assert.doesNotMatch(raw,/monetary20241218a|437.5|2024-12-19|openmarket/);
 assert.ok(first.records.every(r=>r.outcome===null));
 const {rows,saved}=await reopenSepClaims(JSON.parse(raw),p,settings('2026-12-15'));
 assert.deepEqual(saved,first);
 assert.equal(JSON.stringify(first),raw);
 assert.deepEqual(rows.map(x=>x.newOutcome.medianMinusMidpointBp),[72.5,22.5,72.5]);
 assert.equal(new Set(rows.map(x=>x.original.sourceId)).size,3);
 for(const [i,x] of rows.entries()){
  assert.equal(x.original.sourceUrl,p.projections[i].sourceUrl);
  assert.equal(x.newOutcome.sourceUrl,p.outcomes[0].statementUrl);
  assert.equal(x.newOutcome.observedDate,'2024-12-31');
  assert.equal(x.original.verification.originalReverified,false);
 }
 const latest=await sepClaimArchive(p,settings('2026-12-16'));
 const replay=await reopenSepClaims(latest,p,settings('2026-12-17'));
 assert.ok(replay.rows.every(x=>x.outcome!==null&&x.newOutcome===null));
});
test('23-200 cutoff, original edition and archive integrity remain independent of the comparison view',async()=>{
 const old=await sepClaimArchive(p,settings('2023-12-13'));
 const late=settings('2026-12-23');
 assert.equal((await reopenSepClaims(old,p,late)).rows.length,1);
 assert.equal((await reopenSepClaims(old,p,settings('2026-12-14'))).rows[0].newOutcome,null);
 await assert.rejects(reopenSepClaims(old,p,settings('2023-12-12')));
 await assert.rejects(reopenSepClaims(old,p,{...late,consent:false}));
 for(const mutate of [x=>x.records[0].original.claim.basisPoints++,x=>x.records[0].original.verification.originalReverified=true,
  x=>x.records[0].outcome={},x=>x.records.push(x.records[0]),x=>x.modelEligible=true,x=>x.version='other']){
  const bad=structuredClone(old);mutate(bad);await assert.rejects(reopenSepClaims(bad,p,late));
 }
 const changed=structuredClone(p);changed.outcomes[0].lowerHundredths++;changed.outcomes[0].upperHundredths++;
 await assert.rejects(sepClaimArchive(changed,late));
 await assert.rejects(sepClaimArchive(p,{asOf:late.asOf}));
});
