import test from 'node:test';import assert from 'node:assert/strict';import {reviewFormationEvidence,FORMATION_EVIDENCE_FORMAT} from '../src/analysis/phase2-pattern-formation-evidence.mjs';
const opts={ticker:'NDX',caseIndex:0,asOf:'2025-01-01T00:00:00Z',consent:true},result={queryStart:'2024-06-01',queryEnd:'2024-06-20',matches:[{start:'2023-01-10',end:'2023-01-20',outcomeEnd:'2023-02-01'}]},base={id:'plan',category:'management-plan',institution:'fixture',observedOn:'2023-01-01',publishedAt:'2023-01-02T00:00:00Z',availableAt:'2023-01-02T12:00:00Z',sourceUrl:'https://example.org/fixture',evidence:'synthetic evidence'};
const packet={format:FORMATION_EVIDENCE_FORMAT,ticker:'NDX',records:[base,{...base,id:'strategy',category:'investment-strategy',availableAt:'2023-01-15T00:00:00Z'},{...base,id:'review',category:'performance-review',observedOn:'2024-06-01',publishedAt:'2024-06-01T00:00:00Z',availableAt:'2024-06-01T00:00:00Z'},{...base,id:'environment',category:'market-environment',availableAt:'2024-06-20T00:00:01Z'}]};
test('867 formation categories retain exact source, prior time and missing evidence without cause claims',()=>{const r=reviewFormationEvidence(packet,result,opts);assert.deepEqual(r.snapshots.map(s=>s.groups.map(g=>g.records.map(x=>x.id))),[[['plan'],[],[],[]],[['plan'],['strategy'],[],[]],[['plan'],['strategy'],[],[]],[['plan'],['strategy'],['review'],[]]]);assert.deepEqual(r.snapshots[0].groups[0].records[0],base);assert.equal(r.causality,null);assert.equal(r.modelEligible,false);assert.equal(r.sourceVerified,false);assert.equal(reviewFormationEvidence({...packet,records:[]},result,opts).snapshots[0].groups.length,4);});
test('867 invalid evidence, context or user consent fails closed',()=>{for(const change of [{id:'strategy'},{availableAt:'2022-01-01T00:00:00Z'},{sourceUrl:'http://example.org'},{category:'unknown'},{observedOn:'2023-02-30'},{evidence:''}])assert.throws(()=>reviewFormationEvidence({...packet,records:[{...base,...change},...packet.records.slice(1)]},result,opts));assert.throws(()=>reviewFormationEvidence(packet,result,{...opts,consent:false}));assert.throws(()=>reviewFormationEvidence(packet,result,{...opts,ticker:'SPX'}));assert.throws(()=>reviewFormationEvidence(packet,result,{...opts,caseIndex:1}));});

test('19 compares matching institutions and categories without reusing carried evidence',()=>{
 const past={...base,id:'past',observedOn:'2023-01-10',publishedAt:'2023-01-11T00:00:00Z',availableAt:'2023-01-20T00:00:00Z'};
 const current={...base,id:'current',observedOn:'2024-06-19',publishedAt:'2024-06-19T01:00:00Z',availableAt:'2024-06-20T00:00:00Z'};
 const records=[...packet.records,past,current,{...current,id:'other',institution:'other'},
  {...current,id:'late',availableAt:'2024-06-20T00:00:01Z'},
  {...current,id:'end',observedOn:'2024-06-20'}];
 const r=reviewFormationEvidence({...packet,records},result,opts);
 assert.deepEqual(r.windowPairs.map(p=>[p.comparable,p.historical.map(x=>x.id),p.current.map(x=>x.id)]),
  [[true,['past'],['current']],[false,[],['other']],[false,[],['review']]]);
 assert.equal(r.causality,null);
 assert.equal(r.modelEligible,false);
});
test('19 an old statement still visible in both windows is not a repeat',()=>{
 const r=reviewFormationEvidence({...packet,records:[base]},result,opts);
 assert.deepEqual(r.windowPairs,[]);
 assert.ok(r.snapshots.every(s=>s.groups[0].records.length===1));
});
