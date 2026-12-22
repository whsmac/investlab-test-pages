import test from 'node:test';import assert from 'node:assert/strict';
import {reviewLongScenarioRisk} from '../src/analysis/phase2-long-scenarios.mjs';
import {priorStructureCutoff,structuralBreadth} from '../src/analysis/phase2-structural-period-compare.mjs';
const binding=(seriesId,maxAgeDays=40)=>({seriesId,sourceId:'synthetic-'+seriesId,unit:'fixture units',maxAgeDays});
const rec=(seriesId,observationDate,value,available=observationDate,versionId='v1',extra={})=>({seriesId,sourceId:'synthetic-'+seriesId,versionId,value,observationDate,publishedAt:available+'T10:00:00Z',availableAt:available+'T12:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true,...extra});
const ctx={ticker:'NDX',baseDate:'2024-08-31',months:6},packet=(records,bindings,asOf='2024-08-31T22:00:00Z')=>({format:'INVESTLAB_LONG_RISK_LOCAL_V1',kind:'synthetic',ticker:'NDX',asOf,bindings,records});
const run=(records,bindings)=>reviewLongScenarioRisk(ctx,packet(records,bindings),{consent:true}).structuralPeriods;
const get=(r,m,id)=>r.find(x=>x.months===m).domains.flatMap(d=>d.rows).find(x=>x.id===id);
test('UTC cutoff clamp, leap day and floor',()=>{assert.equal(priorStructureCutoff('2024-08-31T22:00:00Z',6),'2024-02-29T22:00:00.000Z');assert.equal(priorStructureCutoff('2024-06-01T01:00:00+02:00',3),'2024-02-29T23:00:00.000Z');assert.equal(priorStructureCutoff('2000-02-01T00:00:00Z',3),null);assert.throws(()=>priorStructureCutoff('2024-01-01',6));});
test('three historical cutoffs, original vintage rather than later revisions, distinct zero',()=>{const r=run([rec('I01','2023-08-31',80),rec('I01','2024-02-29',90),rec('I01','2024-02-29',999,'2024-03-02','v2'),rec('I01','2024-05-31',100),rec('I01','2024-08-31',100)],[binding('I01')]);assert.deepEqual(r.map(x=>x.months),[3,6,12]);assert.equal(get(r,6,'I01').older.value,90);assert.equal(get(r,6,'I01').delta,10);assert.equal(get(r,3,'I01').delta,0);assert.equal(get(r,12,'I01').delta,20);assert.ok(r.every(v=>v.comparable===1&&v.sourceVerified===false&&v.riskScore===null&&v.forecastAdjustment===null));});
test('unverified, late, stale, missing and conflicting vintages remain unavailable',()=>{const r=run([rec('I06','2024-02-28',1,'2024-03-01'),rec('I06','2024-08-31',2),rec('I20','2024-02-01',1),rec('I20','2024-08-31',2),rec('I16','2024-02-29',3,'2024-02-29','v1',{firstAvailableVerified:false}),rec('I16','2024-08-31',4),rec('I22','2024-02-29',7),rec('I22','2024-02-29',8),rec('I22','2024-08-31',9)],[binding('I06'),binding('I20',10),binding('I16'),binding('I22')]);for(const id of ['I06','I20','I16','I22']){const v=get(r,6,id);assert.equal(v.status,'unavailable');assert.equal(v.delta,null);assert.equal(v.older.value,null);}});
test('same observation date including revised value is not period change',()=>{const r=run([rec('I16','2024-02-29',10),rec('I16','2024-02-29',14,'2024-03-01','v2')],[binding('I16',400)]),v=get(r,6,'I16');assert.equal(v.status,'same-observation');assert.equal(v.delta,null);assert.equal(v.older.value,10);assert.equal(v.now.value,14);});
test('only approved structural domains, no VIX/VXN, no source IDs/raw records, no mutation',()=>{const records=[rec('I10','2024-02-29',1),rec('I10','2024-08-31',10),rec('I11','2024-08-31',2),rec('I17','2024-02-29',3),rec('I17','2024-08-31',7)],b=['I10','I11','I17'].map(x=>binding(x)),p=packet(records,b),before=JSON.stringify(p),r=reviewLongScenarioRisk(ctx,p,{consent:true}).structuralPeriods;assert.equal(JSON.stringify(p),before);for(const v of r){assert.equal(v.domains.length,9);assert.equal(v.domains.flatMap(d=>d.rows).length,v.expected);assert.ok(v.domains.flatMap(d=>d.rows).every(i=>!['I10','I11','I12'].includes(i.id)));}assert.ok(!JSON.stringify(r).includes('synthetic-I17'));assert.equal(get(r,6,'I17').delta,4);});
test('pre-2000 checkpoint unavailable, no artificial cutoff or substitute',()=>{const r=reviewLongScenarioRisk({ticker:'NDX',baseDate:'2000-02-01',months:3},packet([rec('I01','2000-02-01',5)],[binding('I01')],'2000-02-01T22:00:00Z'),{consent:true}).structuralPeriods;assert.ok(r.every(v=>v.priorAsOf===null&&v.comparable===0));assert.equal(get(r,6,'I01').status,'before-research-floor');assert.equal(get(r,6,'I01').delta,null);});
test('domain pairing uses both intervals and ignores late or unchanged observations',()=>{
 const p=run([rec('I01','2024-02-29',1),rec('I01','2024-05-31',2),rec('I01','2024-08-31',0),
  rec('I01','2024-02-29',3,'2024-06-01','v2')],[binding('I01')]);
 const summary=structuralBreadth(p);
 assert.equal(summary.length,9);
 const d=summary.find(x=>x.paired);
 assert.deepEqual(d.prior,{up:1,down:0,flat:0});assert.equal(d.recent.down,1);
 assert.equal(d.reversed.length,1);assert.equal(d.paired+d.omitted.length,d.expected);
 const same=run([rec('I01','2024-02-29',1),rec('I01','2024-08-31',2)],[binding('I01',300)]);
 assert.ok(structuralBreadth(same).every(x=>x.paired===0));
});

import {annualStructure} from '../src/analysis/phase2-structural-period-compare.mjs';
const extendedRun=(records,months=36,maxAge=40)=>reviewLongScenarioRisk({...ctx,months},packet(records,[binding('I01',maxAge)]),{consent:true}).structuralPeriods;
const vintage=[rec('I01','2021-08-31',10),rec('I01','2022-08-31',15),rec('I01','2023-08-31',13),rec('I01','2024-08-31',13)];
test('long outlook only, three annual windows retain earlier vintages, negative and zero deltas',()=>{
 for(const months of [24,36]){
  const p=extendedRun([...vintage,rec('I01','2022-08-31',999,'2022-09-01','v2')],months);
  assert.deepEqual(p.map(x=>x.months),[3,6,12,24,36]);
  const rows=annualStructure(p),x=rows.find(x=>x.id==='I01');
  assert.ok(x.complete);assert.deepEqual(x.spans.map(s=>s.delta),[5,-2,0]);
  assert.ok(rows.every(x=>!['I10','I11','I12'].includes(x.id)));
  assert.equal(get(p,24,'I01').older.value,15);
 }
 assert.deepEqual(annualStructure(extendedRun(vintage,12)),[]);
});
test('missing middle year is never bridged and revisions cannot become annual change',()=>{
 const missing=annualStructure(extendedRun(vintage.filter((_,i)=>i!==1))).find(x=>x.id==='I01');
 assert.deepEqual(missing.spans.map(s=>s.delta),[null,null,0]);
 const periods=extendedRun([vintage[2],rec('I01','2023-08-31',18,'2024-01-01','v2')],24,400);
 const same=annualStructure(periods).find(x=>x.id==='I01').spans.at(-1);
 assert.equal(same.status,'same');assert.equal(same.delta,null);assert.equal(same.revision,5);
 assert.equal(get(periods,12,'I01').revisionDelta,5);
 assert.equal(priorStructureCutoff('2024-02-29T15:00:00Z',36),'2021-02-28T15:00:00.000Z');
 assert.equal(priorStructureCutoff('2002-12-31T23:59:59Z',36),null);
});
