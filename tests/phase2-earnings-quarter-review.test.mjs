import test from 'node:test';import assert from 'node:assert/strict';
import {earningsRevisionGroups,reviewEarningsQuarter,earningsFiscalQuarter} from '../src/analysis/phase2-earnings-quarter-review.mjs';
const a={ticker:'MSFT',periodEnd:'2024-06-30',fiscalQuarter:'2024-Q4',metric:'revenue',definition:'gaap-revenue',unit:'USD-million'},p={...a,estimateSource:'synthetic-est',actualSource:'synthetic-sec'};
const rec=(kind,revision,value,date,extra={})=>({...a,sourceId:kind==='actual'?p.actualSource:p.estimateSource,kind,revision,value,publishedAt:date+'T10:00:00Z',availableAt:date+'T12:00:00Z',firstAvailableVerified:true,evidenceRef:'synthetic-v'+revision,...extra});
const packet=records=>({format:'INVESTLAB_EARNINGS_QUARTER_LOCAL_V1',classification:'synthetic',asOf:'2024-09-01T22:00:00Z',plans:[p],records}),run=records=>reviewEarningsQuarter(packet(records),{consent:true});
const rows=[rec('estimate',1,90,'2024-05-01'),rec('estimate',2,95,'2024-07-30'),rec('actual',1,100,'2024-07-31'),rec('estimate',3,100,'2024-07-31'),rec('actual',2,102,'2024-08-31')];
test('issuer-specific fiscal quarter and strict definition, floor, units',()=>{assert.equal(earningsFiscalQuarter('MSFT','2024-09-30'),'2025-Q1');assert.equal(earningsFiscalQuarter('META','2024-09-30'),'2024-Q3');assert.throws(()=>earningsFiscalQuarter('MSFT','1999-09-30'));for(const ext of [{unit:'USD-billion'},{definition:'adjusted-revenue'},{fiscalQuarter:'2024-Q2'},{periodEnd:'2024-06-29'}])assert.throws(()=>reviewEarningsQuarter({...packet([]),plans:[{...p,...ext}]},{consent:true}));});
test('first and latest pre-release estimates, release-time exclusion, revisions preserved',()=>{const v=run(rows),r=v.rows[0];assert.equal(r.firstEstimate.value,90);assert.equal(r.lastEstimate.value,95);assert.equal(r.firstActual.value,100);assert.equal(r.latestActual.value,102);assert.equal(r.postReleaseExcluded,1);assert.equal(r.firstError,10);assert.equal(r.lastError,5);assert.equal(r.revisedActualDelta,2);assert.equal(r.revisedActualError,7);assert.equal(v.sourceVerified,false);assert.equal(v.modelEligible,false);});
test('no source commingling; future data excluded; original record missing blocks error',()=>{const v=run([rec('estimate',1,80,'2024-07-01',{sourceId:'other'}),rec('actual',2,10,'2024-08-31'),rec('estimate',1,5,'2024-06-01'),rec('estimate',2,6,'2024-09-02')]);assert.equal(v.excludedOutsidePlan,1);assert.equal(v.rows[0].actualStatus,'incomplete-revisions');assert.equal(v.rows[0].lastError,null);assert.equal(v.rows[0].lastEstimate.value,5);});
test('unverified availability and gaps block claim; zero stays distinct',()=>{assert.equal(run([rec('estimate',1,0,'2024-06-01'),rec('actual',1,0,'2024-07-31')]).rows[0].lastError,0);const u=run([rec('estimate',1,1,'2024-06-01',{firstAvailableVerified:false}),rec('estimate',2,2,'2024-06-30'),rec('actual',1,2,'2024-07-31')]).rows[0];assert.equal(u.estimateStatus,'incomplete-revisions');assert.equal(u.lastError,null);const x=run([rec('estimate',1,1,'2024-06-01'),rec('actual',1,2,'2024-07-31'),rec('actual',2,3,'2024-08-31',{firstAvailableVerified:false,availableAt:null})]).rows[0];assert.equal(x.actualStatus,'unverified-newer-revision');assert.equal(x.lastError,null);assert.equal(run([rec('estimate',1,1,'2024-06-01'),rec('actual',1,null,'2024-07-31')]).rows[0].firstError,null);});
test('same-time or late estimate availability excluded',()=>{const r=run([rec('estimate',1,1,'2024-06-01'),rec('estimate',2,2,'2024-07-29',{availableAt:'2024-07-31T10:00:00Z'}),rec('actual',1,4,'2024-07-31')]).rows[0];assert.equal(r.lastEstimate.revision,1);assert.equal(r.postReleaseExcluded,1);});
test('consent, duplicates, backward revisions, impossible period, extra fields fail closed; no mutation',()=>{assert.throws(()=>reviewEarningsQuarter(packet(rows)));assert.throws(()=>run([rows[0],rows[0]]));assert.throws(()=>run([rec('estimate',1,1,'2024-07-02'),rec('estimate',2,2,'2024-07-01')]));assert.throws(()=>run([rec('actual',1,1,'2024-06-29')]));assert.throws(()=>run([{...rows[0],portfolio:1}]));const z=packet(rows),before=JSON.stringify(z);reviewEarningsQuarter(z,{consent:true});assert.equal(JSON.stringify(z),before);});
test('matched errors exclude simultaneous estimates and restated outcomes',()=>{
 const [g]=earningsRevisionGroups(run(rows));
 assert.deepEqual([g.firstMae,g.lastMae,g.meanReduction,g.bias,g.improved],[10,5,5,5,1]);
 const [single]=earningsRevisionGroups(run([rows[0],rows[2]]));
 assert.equal(single.unchangedVersion,1);assert.equal(single.lastMae,null);
 const [missing]=earningsRevisionGroups(run([rows[0],rows[1]]));
 assert.equal(missing.unavailable,1);assert.equal(missing.meanReduction,null);
});
test('mixed sources never pool, equal errors differ from missing and bias preserves sign',()=>{
 const base=run(rows).rows[0];
 const [g,other]=earningsRevisionGroups({rows:[base,{...base,periodEnd:'2023-06-30',firstError:0,lastError:-5},
  {...base,estimateSource:'other',firstError:0,lastError:0}]});
 assert.equal(g.worse,1);assert.equal(g.bias,0);assert.equal(g.lastMae,5);
 assert.equal(other.tied,1);assert.equal(other.lastMae,0);
});

import {actualRevisionEffects} from '../src/analysis/phase2-earnings-quarter-review.mjs';
test('actual revision sign changes use the same last eligible estimate and leave original forecast evidence intact',()=>{
 for(const [value,after,changed] of [[90,-5,1],[95,0,1],[100,5,0],[102,7,0]]){
  const v=run([...rows.slice(0,-1),{...rows.at(-1),value}]);
  const original=earningsRevisionGroups(v);
  const [g]=actualRevisionEffects(v);
  assert.deepEqual([g.pairs[0].before,g.pairs[0].after,g.pairs[0].estimateVersion,g.changed],[5,after,2,changed]);
  assert.equal(g.pairs[0].absoluteChange,Math.abs(after)-5);
  assert.deepEqual(earningsRevisionGroups(v),original);
 }
});
test('unpublished actual, no version change and missing actual value are never paired',()=>{
 const future={...rows.at(-1),availableAt:'2024-10-01T00:00:00Z',publishedAt:'2024-10-01T00:00:00Z'};
 for(const records of [rows.slice(0,-1),[...rows.slice(0,-1),future]]){
  const [g]=actualRevisionEffects(run(records));
  assert.equal(g.unrevised,1);assert.equal(g.latestMae,null);
 }
 const [g]=actualRevisionEffects(run([...rows.slice(0,-1),{...rows.at(-1),value:null}]));
 assert.equal(g.unavailable,1);assert.equal(g.pairs.length,0);
});
