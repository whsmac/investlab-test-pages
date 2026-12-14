import test from 'node:test';import assert from 'node:assert/strict';
import {reviewRegimeHistory,readRegimePacket,REGIME_GROUNDS} from '../src/analysis/phase2-regime-review.mjs';
const date=d=>'2024-01-'+String(d).padStart(2,'0')+'T12:00:00Z';
const row=(d,score,candidate='growth',extra={})=>({id:'r'+d,ticker:'NDX',asOf:date(d),methodVersion:'fixture-v1',candidate,riskScore:score,evidence:[],...extra});
const options={ticker:'NDX',asOf:date(30),methodVersion:'fixture-v1'};
const view=(r,o={})=>reviewRegimeHistory(r,{...options,...o});
test('same level, opposite risk direction, no confirmed regime',()=>{const a=view([row(1,25),row(11,65)]),b=view([row(1,95),row(11,65)]);assert.equal(a.riskDirection,'worsening');assert.equal(b.riskDirection,'improving');assert.equal(a.riskChangePerDay,4);assert.equal(b.riskChangePerDay,-3);assert.equal(a.confirmedRegime,null);assert.equal(a.modelEligible,false);});
test('duration and change in rate from comparable supplied snapshots',()=>{const a=view([row(1,20),row(6,30),row(16,60,'slowing')]);assert.equal(a.riskChangePerDay,3);assert.equal(a.priorRiskChangePerDay,2);assert.equal(a.rateChange,1);assert.equal(a.observedDirectionSpanDays,15);assert.equal(a.observedCandidateSpanDays,0);assert.equal(a.transitionObserved,true);assert.equal(a.transitionForecast,null);});
test('missing score breaks comparison; scope, method and future exclusion',()=>{const a=view([row(1,20),row(6,null),row(16,60),row(20,99,'growth',{methodVersion:'other'}),row(25,50,'growth',{ticker:'SPX'})]);assert.equal(a.riskChange,null);assert.equal(a.records.length,3);assert.equal(view([row(1,20),row(16,60)],{asOf:date(10)}).riskScore,20);assert.equal(view([]).reviewState,'no-data');});
test('eight grounds missing and contradictory evidence remain uncertain',()=>{const e=(ground,direction)=>({ground,direction,publishedAt:date(1),availableAt:date(2),source:'synthetic source',note:'fixture opinion'});const a=view([row(6,40,'growth',{evidence:[e('earnings','improving'),e('credit','worsening')]})]);assert.equal(REGIME_GROUNDS.length,8);assert.equal(a.counts.missing,6);assert.equal(a.conflict,true);assert.equal(a.reviewState,'conflicting-opinions');assert.equal(a.sourceVerified,false);});
test('strict consent, duplicate slots and evidence cutoff',()=>{const packet=records=>({format:'INVESTLAB_REGIME_LOCAL_V1',records});assert.throws(()=>readRegimePacket(packet([row(1,25)])));assert.throws(()=>view([row(1,25),row(1,30,'growth',{id:'other'})]));assert.throws(()=>view([row(1,101)]));assert.throws(()=>view([row(1,20,'growth',{evidence:[{ground:'earnings',direction:'improving',publishedAt:date(1),availableAt:date(2),source:'fixture',note:'future'}]})]));});

test('latest assessment age and comparison span are distinct from observed regime duration',()=>{
 const a=view([row(1,25),row(11,65)],{asOf:date(30)});
 assert.equal(a.latestAgeDays,19);assert.equal(a.comparisonSpanDays,10);
 assert.equal(a.observedCandidateSpanDays,10);assert.equal(a.confirmedRegime,null);
 const b=view([row(1,25),row(11,null)],{asOf:date(30)});
 assert.equal(b.latestAgeDays,19);assert.equal(b.comparisonSpanDays,null);
 assert.equal(view([]).latestAgeDays,null);
});
