import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleOverviewRisk} from '../src/analysis/overview-risk-review.mjs';
import {createPriorityTransfer,readPriorityTransfer} from '../src/analysis/shared-priority-transfer-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const row=n=>({id:id(n),request_id:id(n+100),entry_kind:'research',title:'합성 자료 '+n,body:'가상 연구자료',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[],author_id:'A',created_at:'2024-01-01T00:00:00Z'});
const inputs=()=>({records:[row(1),row(2)],riskPacket:sampleOverviewRisk(),mappings:[{entryId:id(1),domainIds:['R03'],reviewer:{sourceQuality:'high',verification:'unverified',independence:'unknown',counterarguments:'present',rationale:'합성 근거 연결'}}],analysisAsOf:'2024-04-03T00:00:00Z',recordedAt:'2024-04-04T00:00:00Z'});
const make=()=>createPriorityTransfer(inputs(),{consent:true});
test('only mapped research and ancestors transferred; rank recomputed',()=>{
 const p=make(),r=readPriorityTransfer(p,{asOf:'2024-04-05T00:00:00Z',consent:true});
 assert.equal(r.records.length,1);assert.equal(r.records[0].id,id(1));assert.equal(r.selection.candidates[0].priority,'priority-review');assert.equal(r.freshForConsumer,true);assert.equal(r.modelEligible,false);assert.equal(r.alertEligible,false);
});
test('actual review recorded time gates historical consumers',()=>{
 const p=make();assert.throws(()=>readPriorityTransfer(p,{asOf:'2024-04-03T12:00:00Z',consent:true}));assert.throws(()=>createPriorityTransfer({...inputs(),recordedAt:'2024-04-01T00:00:00Z'},{consent:true}));
 const r=readPriorityTransfer(p,{asOf:'2024-05-01T00:00:00Z',consent:true});assert.equal(r.freshForConsumer,false);
});
test('untrusted rank or extra fields and missing consent rejected',()=>{
 const p=make();assert.throws(()=>readPriorityTransfer({...p,modelWeight:1},{asOf:p.recordedAt,consent:true}));assert.throws(()=>readPriorityTransfer(p,{asOf:p.recordedAt}));assert.throws(()=>createPriorityTransfer({...inputs(),mappings:[{...inputs().mappings[0],entryId:id(99)}]},{consent:true}));
});

test('optional impact survives export and replay but does not bypass risk scope or grant eligibility',()=>{
 const x=inputs();x.mappings[0].domainIds=['R16'];Object.assign(x.mappings[0].reviewer,{sourceQuality:'low',potentialImpact:'high'});
 const p=createPriorityTransfer(x,{consent:true}),r=readPriorityTransfer(p,{asOf:p.recordedAt,consent:true});
 assert.equal(r.links[0].market.linkStatus,'needs-context');assert.equal(r.selection.candidates[0].priority,'priority-review');assert.equal(r.selection.candidates[0].assessment.potentialImpact,'high');assert.equal(r.alertEligible,false);assert.equal(r.modelEligible,false);
 const bad=structuredClone(p);bad.mappings[0].reviewer.potentialImpact='verified';assert.throws(()=>readPriorityTransfer(bad,{asOf:p.recordedAt,consent:true}));
});
test('25-29 preserve declared change rule and recompute missing comparison without imported scores',()=>{
 const p=inputs();p.mappings[0].rapidRule={minIncreasePointsPerDay:2,maxElapsedDays:3};
 const saved=createPriorityTransfer(p,{consent:true}),opt={asOf:'2024-04-05T00:00:00Z',consent:true};
 const r=readPriorityTransfer(saved,opt);
 assert.deepEqual(r.links[0].market.rapidRule,p.mappings[0].rapidRule);
 assert.equal(r.links[0].market.rapid.match,null);
 saved.mappings[0].rapidRule.match=true;
 assert.throws(()=>readPriorityTransfer(saved,opt));
});
