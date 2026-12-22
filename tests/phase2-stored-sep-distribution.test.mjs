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
