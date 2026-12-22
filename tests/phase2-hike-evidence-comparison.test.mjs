import test from 'node:test';import assert from 'node:assert/strict';
import {compareHikeEvidence} from '../src/analysis/phase2-hike-evidence-comparison.mjs';
const c=(id,publishedAt,status,overlap=false)=>({id,publishedAt,status,overlap});
const review={cases:[c('a','2020-02-01T19:00:00Z','threshold-met'),c('b','2020-03-01T19:00:00Z','threshold-not-met',true),c('c','2020-04-01T19:00:00Z','incomplete'),c('d','2020-05-01T19:00:00Z','missing-anchor')]};
const row=(date,value,release=date,extra={})=>({seriesId:'I10',sourceId:'fixture',versionId:'v1',value,observationDate:date,publishedAt:release+'T12:00:00Z',availableAt:release+'T12:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true,...extra});
const raw={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'fixture',unit:'points',maxAgeDays:15}],records:[row('2020-01-20',10),row('2020-01-30',20),row('2020-01-30',999,'2020-02-01',{versionId:'v2'}),row('2020-02-20',30),row('2020-02-28',15),row('2020-02-29',999,'2020-03-01')]};
const opts={consent:true,ids:['a','b','c','d'],seriesId:'I10',rawDirection:'increasing'};
test('exact pre-announcement comparison, later releases excluded and unknown not a negative',()=>{const r=compareHikeEvidence(review,raw,opts),a=r.cases[0],b=r.cases[1];assert.equal(a.checkpoints.at(-1).asOf,'2020-01-31T19:00:00.000Z');assert.equal(a.checkpoints.at(-1).value,20);assert.equal(a.checkpoints.at(-1).match,true);assert.equal(a.firstObservedLeadDays,1);assert.equal(b.checkpoints.at(-1).value,15);assert.equal(b.checkpoints.at(-1).match,false);assert.equal(r.cases[2].checkpoints.at(-1).match,null);assert.equal(r.cases[3].checkpoints.length,0);assert.deepEqual(r.summary.at(-1).groups.map(g=>[g.total,g.matched,g.oppositeOrFlat,g.unknown,g.overlap]),[[1,1,0,0,0],[1,0,1,0,1],[1,0,0,1,0]]);assert.equal(r.firstSignalOnsetVerified,false);assert.equal(r.modelEligible,false);});
test('requires explicit bound direction and consent, preserves selected cases',()=>{assert.throws(()=>compareHikeEvidence(review,raw,{...opts,consent:false}));assert.throws(()=>compareHikeEvidence(review,raw,{...opts,seriesId:'bad'}));assert.throws(()=>compareHikeEvidence(review,raw,{...opts,rawDirection:'risk-up'}));assert.equal(compareHikeEvidence(review,raw,{...opts,ids:['b']}).cases.length,1);});

import {compareCompoundHikeEvidence} from '../src/analysis/phase2-hike-evidence-comparison.mjs';
test('compound criteria require all known, separate mismatches and missing, no fitted weights',()=>{const other=[row('2020-01-20',5),row('2020-01-30',4),row('2020-02-20',5),row('2020-02-28',6)].map(r=>({...r,seriesId:'I11'}));const p={...raw,bindings:[...raw.bindings,{seriesId:'I11',sourceId:'fixture',unit:'points',maxAgeDays:15}],records:[...raw.records,...other]};const rules=[{seriesId:'I10',rawDirection:'increasing'},{seriesId:'I11',rawDirection:'decreasing'}];const result=compareCompoundHikeEvidence(review,p,{...opts,rules});assert.deepEqual(result.cases.slice(0,3).map(c=>c.checkpoints.at(-1).allMatch),[true,false,null]);assert.equal(result.summary.at(-1).groups[2].unknown,1);assert.equal(result.modelEligible,false);assert.throws(()=>compareCompoundHikeEvidence(review,p,{...opts,rules:[rules[0],rules[0]]}));});

const rules=['I10','I11'].map(seriesId=>({seriesId,rawDirection:'increasing'}));
function transition(records,events=review.cases){
 const bindings=rules.map(({seriesId})=>({...raw.bindings[0],seriesId}));
 const packet={...raw,bindings,records:bindings.flatMap(({seriesId})=>records.map(r=>({...r,seriesId})))};
 return compareCompoundHikeEvidence({cases:events},packet,{...opts,rules,ids:events.map(e=>e.id)}).transitions.at(-1);
}
test('paired cohorts exclude overlapping controls before missing data and omit unfinished outcomes',()=>{
 const t=transition([row('2020-01-15',10),row('2020-01-24',5),row('2020-01-29',12)]);
 assert.deepEqual([t.from,t.to],[7,1]);
 assert.equal(t.groups[0].gained,1);assert.equal(t.groups[0].paired,1);
 assert.equal(t.groups[1].overlap,1);assert.equal(t.groups[1].unknown,0);
 assert.equal(t.rows[0].changes[0].update,'new');
 assert.equal(t.rows[2].state,'unknown');assert.equal(t.rows.length,3);
});
test('a correction to the prior value can reverse the pair without a new observation',()=>{
 const data=[row('2020-01-15',10),row('2020-01-24',15)];
 const same=transition(data);
 assert.equal(same.rows[0].changes[0].update,'same');assert.equal(same.groups[0].both,1);
 const t=transition([...data,row('2020-01-15',18,'2020-01-30',{versionId:'v2'})]);
 assert.equal(t.groups[0].lost,1);assert.equal(t.rows[0].changes[0].update,'changed');
});
test('future corrections cannot fill a missing snapshot or leak into an earlier pair',()=>{
 const data=[row('2020-01-23',10),row('2020-01-30',15)];
 const t=transition(data);
 assert.equal(t.groups[0].unknown,1);assert.equal(t.groups[0].paired,0);
 assert.deepEqual(transition([...data,row('2020-01-30',1,'2020-02-01',{versionId:'v2'})]),t);
});
