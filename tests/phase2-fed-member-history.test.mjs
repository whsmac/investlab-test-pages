import test from 'node:test';import assert from 'node:assert/strict';
import {reviewFedMemberHistory} from '../src/analysis/phase2-fed-member-history.mjs';
const stamp=d=>d+'T12:00:00Z';
const speech={id:'s1',memberId:'fixture-a',memberName:'Fixture A',office:'Fixture chair',votingStatus:'voter',kind:'speech',publishedAt:stamp('2024-01-01'),availableAt:stamp('2024-01-01'),sourceUrl:'https://example.org/s1',sourceVersion:'1',policyContext:'synthetic condition',stance:'hawkish',strength:2,rationale:'fixture reason',uncertainty:'fixture caveat',meetingDate:null,vote:null};
const vote={...speech,id:'v1',kind:'vote',publishedAt:stamp('2024-01-03'),availableAt:stamp('2024-01-03'),sourceUrl:'https://example.org/v1',stance:null,strength:null,meetingDate:'2024-01-03',vote:'dissent-easier'};
const later={...speech,id:'s2',kind:'interview',publishedAt:stamp('2024-02-01'),availableAt:stamp('2024-02-01'),sourceUrl:'https://example.org/s2',stance:'dovish',strength:1};
const packet=()=>({format:'INVESTLAB_FED_MEMBER_LOCAL_V1',classification:'synthetic',records:[speech,vote,later]});
const run=(p,asOf='2024-03-01T00:00:00Z')=>reviewFedMemberHistory(p,{consent:true,asOf});
test('statement change distinct from votes and no personal SEP mapping',()=>{const r=run(packet()),m=r.members[0];assert.equal(m.voteCount,1);assert.equal(m.statementCount,2);assert.equal(m.stanceHistory[1].priorStance,'hawkish');assert.equal(m.stanceHistory[1].changed,true);assert.equal(r.individualSepIdentityInferred,false);assert.equal(r.modelEligible,false);assert.equal(r.actualPolicyLeadVerified,false);});
test('point-in-time excludes future, unknown or late evidence; same-time conflict not resolved by ID',()=>{const p=packet();p.records.push({...speech,id:'s3',sourceUrl:'https://example.org/s3',stance:'dovish',strength:3},{...later,id:'s4',sourceUrl:'https://example.org/s4',availableAt:null},{...later,id:'s5',sourceUrl:'https://example.org/s5',availableAt:stamp('2024-04-01')});const r=run(p);assert.equal(r.excluded.unknownAvailability,1);assert.equal(r.excluded.lateAvailability,1);assert.equal(r.members[0].stanceHistory[0].status,'conflicting');assert.equal(r.members[0].stanceHistory[1].changed,null);assert.equal(run(packet(),'2024-01-15T00:00:00Z').excluded.future,1);});
test('consent, source identity, voting and duplicate rules',()=>{assert.throws(()=>reviewFedMemberHistory(packet(),{asOf:stamp('2024-03-01')}));for(const mutate of [p=>p.records.push({...speech}),p=>p.records[1]={...vote,stance:'dovish'},p=>p.records[1]={...vote,votingStatus:'nonvoter'},p=>p.records[0]={...speech,sourceUrl:'https://www.federalreserve.gov/x'},p=>p.records[0]={...speech,availableAt:stamp('2023-12-31')},p=>p.records[0]={...speech,stance:'neutral',strength:2}]){const p=packet();mutate(p);assert.throws(()=>run(p));}});

import {fedStanceIntervals} from '../src/analysis/phase2-fed-member-history.mjs';
test('publication speed excludes votes and tracks late evidence independently of statement time',()=>{
 const p=packet();
 p.records[0]={...speech,availableAt:stamp('2024-02-05')};
 const a=fedStanceIntervals(run(p).members[0]);
 assert.deepEqual([a.length,a[1].delta,a[1].perDay,a[1].inputsAvailableAt],[2,-3,-3/31,'2024-02-05T12:00:00.000Z']);
 assert.equal(fedStanceIntervals(run(p,stamp('2024-02-04')).members[0])[0].delta,null);
});
test('same stance with changed strength extends observed span; conflicting reports break it',()=>{
 const p=packet(),middle={...speech,id:'middle',strength:1,publishedAt:stamp('2024-01-11'),availableAt:stamp('2024-01-11'),sourceUrl:'https://example.org/mid'};
 p.records.push(middle);
 let a=fedStanceIntervals(run(p).members[0]);
 assert.deepEqual([a[1].observations,a[1].spanDays,a[1].delta,a[2].observations],[2,10,-1,1]);
 p.records.push({...middle,id:'other',sourceUrl:'https://example.org/other',stance:'dovish'});
 a=fedStanceIntervals(run(p).members[0]);
 assert.deepEqual([a[1],a[2].delta,a[2].observations],[null,null,1]);
});
