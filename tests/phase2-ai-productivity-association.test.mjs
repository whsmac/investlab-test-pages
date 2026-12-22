import test from 'node:test';import assert from 'node:assert/strict';
import {reviewAiProductivityAssociation} from '../src/analysis/phase2-ai-productivity-association.mjs';
const series=[{id:'a',role:'adoption',scopeId:'scope',definitionId:'survey-v1',unit:'percent-of-declared-population',seasonalAdjustment:'NSA'},{id:'p',role:'productivity',scopeId:'scope',definitionId:'output-hour-v1',unit:'output-per-hour-index',seasonalAdjustment:'SA'},{id:'g',role:'gdp',scopeId:'US-national',definitionId:'gdp-v1',unit:'real-gdp-index',seasonalAdjustment:'SA'}];
const qs=['2023-Q4','2024-Q1','2024-Q2','2024-Q3','2024-Q4'];
const stamps=['2024-01-15T00:00:00Z','2024-04-15T00:00:00Z','2024-07-15T00:00:00Z','2024-10-15T00:00:00Z','2025-01-15T00:00:00Z'];
function packet(){return {format:'INVESTLAB_AI_PRODUCTIVITY_ASSOCIATION_LOCAL_V1',classification:'synthetic',design:{scopeId:'scope',lags:[0,1],windows:qs.slice(1).map((quarter,i)=>({quarter,anchorAt:stamps[i+1]}))},series:structuredClone(series),records:['a','p','g'].flatMap((s,j)=>qs.map((quarter,i)=>({id:s+i,seriesId:s,quarter,publishedAt:stamps[i],availableAt:stamps[i],value:[[10,11,13,16,20],[100,101,104,110,120],[100,101,100,102,104]][j][i],sourceUrl:'https://example.org/'+s+i,sourceVersion:'v1'})))};}
const run=(p=packet(),asOf='2025-02-01T00:00:00Z')=>reviewAiProductivityAssociation(p,{consent:true,asOf});
test('quarter lag alignment, percent points vs growth percent, paired common denominator',()=>{const x=run();assert.equal(x.commonCount,3);assert.equal(x.results[0].allIncluded.count,4);assert.equal(x.results[1].allIncluded.count,3);assert.equal(x.results[0].commonIncluded.count,3);assert.equal(x.audit[1].lags[1].adoptionChangePp,1);assert.ok(Math.abs(x.audit[1].productivity.value-100*(104/101-1))<1e-10);assert.equal(x.results[0].commonByGdpDirection.nonPositive.count,1);assert.equal(x.results[0].commonByGdpDirection.nonPositive.adoptionProductivityCorrelation,null);assert.equal(x.causalEffectVerified,false);assert.equal(x.optimalLagSelected,false);});
test('future revision cannot leak; explicit missing latest never falls back',()=>{const p=packet(),before=run(p).audit[1];p.records.push({...p.records.find(x=>x.id==='a2'),id:'later',publishedAt:'2024-07-16T00:00:00Z',availableAt:'2024-07-16T00:00:00Z',value:99});assert.deepEqual(run(p).audit[1],before);const q=packet();q.records.push({...q.records.find(x=>x.id==='a2'),id:'missing',publishedAt:'2024-07-16T00:00:00Z',availableAt:'2024-07-16T00:00:00Z',value:null});assert.equal(run(q).audit[2].lags[0].adoption.priorStatus,'explicit-missing');});
test('ambiguous same publication and missing availability are excluded',()=>{const p=packet();p.records.push({...p.records.find(x=>x.id==='p2'),id:'conflict'});assert.equal(run(p).audit[1].productivity.currentStatus,'ambiguous-latest');const q=packet();q.records.find(x=>x.id==='g2').availableAt=null;assert.equal(run(q).audit[1].gdp.currentStatus,'availability-missing-or-late');});
test('pending quarters, zero variance, no inferred recession or causal effect',()=>{const p=packet();for(const r of p.records.filter(x=>x.seriesId==='a'))r.value=10;const x=run(p);assert.equal(x.results[0].commonIncluded.adoptionProductivityCorrelation,null);assert.equal(x.gdpDirectionIsNotRecessionClassification,true);assert.equal(x.modelEligible,false);assert.equal(run(p,'2024-09-01T00:00:00Z').audit[2].status,'pending');});
test('reject scope mismatch, inconsistent units, pre-quarter publication, repeated lag or missing consent',()=>{for(const mutate of [p=>p.series[1].scopeId='other',p=>p.series[2].unit='nominal-usd',p=>p.records[1].publishedAt='2024-03-01T00:00:00Z',p=>p.design.lags=[0,0],p=>p.series[1].seasonalAdjustment='NSA']){const p=packet();mutate(p);assert.throws(()=>run(p));}assert.throws(()=>reviewAiProductivityAssociation(packet(),{asOf:'2025-02-01T00:00:00Z'}));});

import {productivitySensitivity} from '../src/analysis/phase2-ai-productivity-association.mjs';
test('same quarters for all lags and no correlation on two remaining observations',()=>{
 const result=productivitySensitivity(run());
 assert.deepEqual(result.map(r=>[r.count,r.valid,r.min]),[[3,0,null],[3,0,null]]);
});
test('quarter removal identifies direction reversal without changing the declared design',()=>{
 const p=packet();p.design.lags=[0];
 const values=[100,103,105,106,130];
 p.records.filter(x=>x.seriesId==='p').forEach((r,i)=>r.value=values[i]);
 const r=run(p),[s]=productivitySensitivity(r);
 assert.equal(s.valid,4);
 assert.deepEqual(s.reversed,['2024-Q4']);
 assert.equal(r.optimalLagSelected,false);
});
