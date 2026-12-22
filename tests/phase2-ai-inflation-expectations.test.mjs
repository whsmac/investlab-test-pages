import test from 'node:test';import assert from 'node:assert/strict';
import {reviewAiInflationExpectations} from '../src/analysis/phase2-ai-inflation-expectations.mjs';
const qs=['2023-Q1','2023-Q2','2023-Q3','2023-Q4','2024-Q1','2024-Q2','2024-Q3','2024-Q4','2025-Q1','2025-Q2'];
const ts=qs.map(q=>new Date(Date.UTC(+q.slice(0,4),+q.slice(-1)*3,15)).toISOString());
const rec=(s,i,value)=>({id:s+i,seriesId:s,quarter:qs[i],publishedAt:ts[i],availableAt:ts[i],value,sourceUrl:'https://example.org/'+s+i,sourceVersion:'v1'});
function packet(){const prod=[['a','adoption','percent-of-declared-population'],['p','productivity','output-per-hour-index'],['g','gdp','real-gdp-index']].map(([id,role,unit])=>({id,role,unit,scopeId:id==='g'?'US-national':'scope',definitionId:id+'-v1',seasonalAdjustment:'SA'}));
 const series=['market-compensation','survey-expectation','cpi'].map(role=>({id:role,role,definitionId:role+'-v1',scopeId:'US-national',measure:'all-items-cpi-u',unit:role==='cpi'?'price-index':'percent',horizonQuarters:role==='cpi'?0:4,aggregation:role==='cpi'?'quarterly-average-nsa-declared':'quarter-end-origin-declared'}));
 const speech={id:'speech',memberId:'member',memberName:'Fixture',office:'Fixture',votingStatus:'voter',kind:'speech',publishedAt:'2024-02-01T12:00:00Z',availableAt:'2024-02-01T12:00:00Z',sourceUrl:'https://example.org/speech',sourceVersion:'v1',policyContext:'fixture',stance:'dovish',strength:1,rationale:'fixture',uncertainty:'fixture',meetingDate:null,vote:null};
 return {format:'INVESTLAB_AI_INFLATION_EXPECTATIONS_LOCAL_V1',productivity:{format:'INVESTLAB_AI_PRODUCTIVITY_ASSOCIATION_LOCAL_V1',classification:'synthetic',design:{scopeId:'scope',lags:[0],windows:[4,5].map(i=>({quarter:qs[i],anchorAt:ts[i]}))},series:prod,records:prod.flatMap((s,j)=>[3,4,5].map(i=>rec(s.id,i,j===0?i*2:100+i)))},policyEvidence:{format:'INVESTLAB_FED_MEMBER_LOCAL_V1',classification:'synthetic',records:[speech]},expectations:{series,records:series.flatMap(s=>qs.map((q,i)=>rec(s.id,i,s.role==='cpi'?[100,101,102,103,110,112,113,114,115,116][i]:s.role==='market-compensation'?4-i*.1:2+i*.1)))}};
}
const run=(p=packet(),asOf='2025-08-01T00:00:00Z')=>reviewAiInflationExpectations(p,{consent:true,asOf});
test('separate market and survey rolling horizon, future actual direction and policy context',()=>{const x=run(),a=x.audit[0];assert.equal(x.commonCount,2);assert.equal(a.policyContext.counts.dovish,1);assert.equal(a.expectations[0].directionAgreement,true);assert.equal(a.expectations[1].oppositeDirection,true);assert.ok(Math.abs(a.outcome.value-100*(115/110-1))<1e-10);assert.equal(x.marketPremiumAdjustmentApplied,false);assert.equal(x.policyEffectVerified,false);});
test('unfinished outcomes and missing context excluded without negative scoring',()=>{const x=run(packet(),'2025-05-01T00:00:00Z');assert.equal(x.audit[1].status,'pending-target');assert.equal(x.audit[1].expectations[0].directionAgreement,null);const p=packet();p.expectations.records.find(r=>r.id==='survey-expectation4').availableAt=null;assert.equal(run(p).audit[0].status,'partial');});
test('forecast vintage held at anchor despite later revision; actual revised cutoff explicit',()=>{const p=packet(),before=run(p).audit[0];p.expectations.records.push({...p.expectations.records.find(r=>r.id==='market-compensation4'),id:'late',publishedAt:'2024-04-16T00:00:00Z',availableAt:'2024-04-16T00:00:00Z',value:99});assert.deepEqual(run(p).audit[0],before);assert.equal(run(p).realizedVintageAtReviewCutoff,true);});
test('ambiguous latest and future speech not used, no claim of policy effect',()=>{const p=packet();p.expectations.records.push({...p.expectations.records.find(r=>r.id==='market-compensation4'),id:'dup'});p.policyEvidence.records[0].availableAt='2024-05-01T00:00:00Z';const x=run(p);assert.equal(x.audit[0].expectations[0].current.status,'ambiguous-latest');assert.equal(x.audit[0].policyContext.status,'no-declared-statements');assert.equal(x.modelEligible,false);});
test('reject mismatched horizon, measure, classification and no consent',()=>{for(const mutate of [p=>p.expectations.series[0].horizonQuarters=20,p=>p.expectations.series[1].measure='core-pce',p=>p.policyEvidence.classification='user-supplied-unverified']){const p=packet();mutate(p);assert.throws(()=>run(p));}assert.throws(()=>reviewAiInflationExpectations(packet(),{asOf:'2025-08-01T00:00:00Z'}));});

import {expectationPairs} from '../src/analysis/phase2-ai-inflation-expectations.mjs';
test('reserve four quarters before examining availability and allow shared endpoint',()=>{
 const x=run(),s=expectationPairs(x);
 assert.equal(s.n,1);assert.equal(s.overlap,1);
 assert.equal(s.marketOnly+s.surveyOnly+s.both+s.neither,1);
 assert.equal(s.marketMae,Math.abs(x.audit[0].expectations[0].levelGapPp));
 const [a,b]=x.audit;
 const missing=expectationPairs({audit:[{...a,status:'partial'},b]});
 assert.deepEqual([missing.n,missing.overlap,missing.marketMae],[0,1,null]);
 const edge=expectationPairs({audit:[{...a,quarter:'2023-Q4'},{...b,quarter:'2024-Q4'}]});
 assert.equal(edge.n,2);
});
