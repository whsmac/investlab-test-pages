import test from 'node:test';import assert from 'node:assert/strict';
import {readResearchBundle,eventEnvironment,BUNDLE_FORMAT} from '../src/analysis/local-research-bundle.mjs';
import {sampleComparisonInput,runLocalComparison} from '../src/analysis/local-comparison.mjs';
test('bundle reuses factorial and prior-only event context',()=>{const sample=sampleComparisonInput(),b=readResearchBundle({format:BUNDLE_FORMAT,regime:'pre_break',...sample},{consent:true});const r=runLocalComparison(b.prepared,{window:5,horizon:5,thresholdPct:5});assert.ok(r.factorial.candidateCount>0);const cutoff=sample.packet.calendarSessions[700],rows=eventEnvironment(b,cutoff);assert.equal(rows.length,61);assert.equal(rows.at(-1).date,cutoff);assert.equal(rows.at(-1).dailyDate,sample.packet.calendarSessions[699]);assert.ok(rows.every(r=>!r.m2DocumentDate||r.m2DocumentDate<r.date));});
test('reject unconfirmed use and invalid bundle',()=>{const b={format:BUNDLE_FORMAT,regime:'pre_break',...sampleComparisonInput()};assert.throws(()=>readResearchBundle(b));assert.throws(()=>readResearchBundle({...b,account:'private'},{consent:true}));});

test('903 event context excludes pre-2000 prior observations and old M2 periods',()=>{const dates=['1999-12-30','1999-12-31','2000-01-03','2000-01-04'];const h='a'.repeat(64);const b={packet:{calendarSessions:dates,rows:dates.map(date=>({date,close:100})),asOf:dates.at(-1)},daily:dates.map(date=>({date,vix:20,yieldPct:3,vixEvidenceHash:h,yieldEvidenceHash:h})),m2:[{documentDate:'2000-01-03',periodEnd:'1999-12-01',yoyPct:3,evidenceHash:h}],regime:'pre_break'};const r=eventEnvironment(b,dates.at(-1));assert.deepEqual(r.map(x=>x.date),dates.slice(2));assert.equal(r[0].dailyDate,null);assert.equal(r[1].dailyDate,dates[2]);assert.equal(r[1].m2YoyPct,null);assert.deepEqual(eventEnvironment(b,dates[1]),[]);});

import {evaluateLocalBundle} from '../src/analysis/local-factorial-review.mjs';
test('23-84 bundle entry accepts explicit consent only and fixed profiles require a string',()=>{
 const b={format:BUNDLE_FORMAT,regime:'pre_break',...sampleComparisonInput()};
 for(const opts of [Object.create({consent:true}),{consent:true,approved:true},{consent:true,hypothesis:'trial'},
  {consent:true,revoked:true},{get consent(){throw Error('unexpected getter')}}]){
  assert.throws(()=>readResearchBundle(b,opts),/고정 연구/);
 }
 for(const profile of [['short'],{toString(){return 'long';}},new String('year')]){
  assert.throws(()=>evaluateLocalBundle(b,{consent:true,profile}),/review scope/);
 }
});
