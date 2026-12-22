import test from 'node:test';import assert from 'node:assert/strict';
import {reviewPolicyRateSourceComparison} from '../src/analysis/phase2-policy-rate-source-comparison.mjs';
const stamp=d=>'2024-06-'+String(d).padStart(2,'0')+'T12:00:00Z';
const rec=(id,sourceId,estimateType,valueBp,precisionBp,day,scenario='not-applicable')=>({id,sourceId,targetYear:2024,publishedAt:stamp(day),availableAt:stamp(day),measure:'year-end-target-midpoint',estimateType,valueBp,precisionBp,scenario,sourceUrl:'https://example.org/'+id,sourceVersion:'v1'});
function packet(){return {format:'INVESTLAB_POLICY_RATE_SOURCE_COMPARISON_LOCAL_V1',classification:'synthetic',design:{sources:[{sourceId:'sep',kind:'sep'},{sourceId:'bank',kind:'institution'},{sourceId:'market',kind:'market'}],windows:[{anchorAt:stamp(10),targetYear:2024},{anchorAt:stamp(20),targetYear:2024}],maxAgeDays:15},records:[rec('s','sep','appropriate-policy-median',510,10,1),rec('i','bank','institution-point-forecast',475,5,2,'base'),rec('m','market','market-implied-midpoint',486,1,3),rec('m2','market','market-implied-midpoint',450,1,15)]};}
const run=(p=packet(),asOf=stamp(30))=>reviewPolicyRateSourceComparison(p,{consent:true,asOf});
test('same year-end measure, coarser comparison precision, no probability or pooled consensus',()=>{const x=run(),a=x.audit[0];assert.equal(a.status,'all-sources-comparable');assert.equal(a.comparisons[0].differenceBp,-40);assert.equal(a.comparisons[1].differenceBp,-20);assert.equal(a.comparisons[1].comparisonPrecisionBp,10);assert.equal(x.marketImpliedIsNotMeetingProbability,true);assert.equal(x.pooledConsensusComputed,false);assert.equal(x.modelEligible,false);});
test('stale and delayed availability separated, future anchors pending',()=>{const p=packet();p.records[2].availableAt=stamp(12);const x=run(p,stamp(19));assert.equal(x.audit[0].sources[2].status,'availability-missing-or-late');assert.equal(x.audit[0].status,'partial-comparison');assert.equal(x.audit[1].status,'pending');assert.equal(run(p).audit[1].sources[0].status,'stale-record');});
test('latest conflicting records excluded, never picked by id',()=>{const p=packet();p.records.push({...p.records[1],id:'i2',valueBp:450});const x=run(p);assert.equal(x.audit[0].sources[1].status,'ambiguous-latest-record');assert.equal(x.audit[0].comparisons[0].differenceBp,null);});
test('future record does not leak and target years cannot be mixed',()=>{const p=packet();const before=run(p).audit[0];p.records.push({...p.records[1],id:'future',publishedAt:stamp(11),availableAt:stamp(11)});p.records.push({...p.records[0],id:'year',targetYear:2025});assert.deepEqual(run(p).audit[0],before);});
test('reject mixed measures, probability, alternate scenario, synthetic domain and consent violations',()=>{assert.throws(()=>reviewPolicyRateSourceComparison(packet(),{asOf:stamp(30)}));for(const mutate of [p=>p.records[2].measure='effective-federal-funds-rate',p=>p.records[2].estimateType='meeting-probability',p=>p.records[1].scenario='risk',p=>p.records[0].precisionBp=1,p=>p.records[0].sourceUrl='https://www.federalreserve.gov/x',p=>p.design.windows.push({...p.design.windows[1]})]){const p=packet();mutate(p);assert.throws(()=>run(p));}});

test('same record reuse, equal new forecast and unavailable revision are distinct',()=>{
 const p=packet();p.design.maxAgeDays=30;
 const change=()=>run(p).audit[1].institutionChanges.rows[0];
 assert.equal(change().status,'reused');assert.equal(change().bpPerDay,null);
 const next={...p.records[1],id:'next',publishedAt:stamp(12),availableAt:stamp(21)};
 p.records.push(next);
 assert.equal(change().status,'reused');
 next.availableAt=stamp(20);
 assert.equal(change().status,'unchanged');assert.equal(change().bpPerDay,0);
 next.valueBp=450;assert.equal(change().bpPerDay,-2.5);
 next.precisionBp=10;assert.equal(change().status,'precision-changed');assert.equal(change().changeBp,null);
});
test('a missing snapshot is never crossed, target years and pending dates remain separate',()=>{
 const p=packet();p.design.windows.splice(1,0,{anchorAt:stamp(10),targetYear:2025});
 p.design.windows.push({anchorAt:stamp(25),targetYear:2024});
 p.records.push({...p.records[1],id:'new',publishedAt:stamp(21),availableAt:stamp(21)});
 const r=run(p).audit;
 assert.equal(r[1].institutionChanges,undefined);
 assert.equal(r[2].institutionChanges.fromAnchor,stamp(10));
 assert.equal(r[3].institutionChanges.rows[0].status,'gap');
 assert.equal(run(p,stamp(24)).audit[3].institutionChanges,undefined);
});
test('opposite simultaneous bank changes exclude SEP, market and ambiguous forecasts',()=>{
 const p=packet();p.design.maxAgeDays=30;
 p.design.sources.push({sourceId:'other',kind:'institution'});
 const base=p.records[1];
 p.records.push({...base,id:'o',sourceId:'other'},
  {...base,id:'new',valueBp:500,publishedAt:stamp(15),availableAt:stamp(15)},
  {...base,id:'o2',sourceId:'other',valueBp:450,publishedAt:'2024-06-15T08:00:00-04:00',availableAt:stamp(16)});
 const latest=()=>run(p).audit[1].institutionChanges;
 assert.equal(latest().rows.length,2);
 assert.deepEqual(latest().simultaneous,[{at:'2024-06-15T12:00:00.000Z',sources:['bank','other'],direction:'mixed'}]);
 p.records.push({...p.records.at(-1),id:'o3'});
 assert.deepEqual(latest().simultaneous,[]);assert.equal(latest().rows[1].status,'gap');
});

test('market spread uses displayed precision, distinguishes opposite sides and reused records',()=>{
 const p=packet();p.design.maxAgeDays=30;
 const change=()=>run(p).audit[1].marketGapChanges[0];
 assert.deepEqual(change(),{sourceId:'market',fromAnchor:stamp(10),status:'compared',marketUpdated:true,sepUpdated:false,before:-20,after:-60,absoluteChangeBp:40,crossed:false});
 p.records[3].valueBp=530;
 assert.equal(change().absoluteChangeBp,0);
 assert.equal(change().crossed,true);
 p.records[3].availableAt=stamp(21);
 assert.equal(change().status,'reused');
 p.records.push(rec('s2','sep','appropriate-policy-median',480,10,16));
 assert.equal(change().sepUpdated,true);
 assert.equal(change().marketUpdated,false);
});
test('no market gap inference across missing data, changed precision or pending dates',()=>{
 const p=packet();
 assert.equal(run(p).audit[1].marketGapChanges[0].status,'gap');
 p.design.maxAgeDays=30;p.records[3].precisionBp=5;
 assert.equal(run(p).audit[1].marketGapChanges[0].status,'precision-changed');
 assert.equal(run(p,stamp(19)).audit[1].marketGapChanges,undefined);
});
