import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleOverviewRisk} from '../src/analysis/overview-risk-review.mjs';
import {linkResearchToRisk} from '../src/analysis/shared-market-risk-link-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const row={id:id(1),request_id:id(2),entry_kind:'research',title:'합성 변동성 연구',body:'가상 연구자료',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[],author_id:'A',created_at:'2024-01-01T00:00:00Z'};
const inputs=()=>({researchPacket:{format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:[{...row}]},riskPacket:sampleOverviewRisk(),entryId:id(1),domainIds:['R03'],reviewer:{sourceQuality:'high',verification:'unverified',independence:'unknown',counterarguments:'present',rationale:'합성 자료의 분야 연결'}});
const opts={asOf:'2024-04-03T00:00:00Z',consent:true};
test('existing risk score and evidence reused without a domain risk score',()=>{
 const p=inputs(),r=linkResearchToRisk(p,opts);
 assert.equal(r.market.declaredOverallScore,45);assert.equal(r.market.declaredOverallLevel,'주의');assert.equal(r.market.actualLevel,'판단 보류');
 assert.deepEqual(r.market.relatedIndicatorIds,['I10']);assert.equal(r.market.domains[0].riskScore,null);assert.equal(r.market.indicators[0].riskDirection,null);assert.equal(r.market.changeFromPreviousRecordedCheck,null);
 assert.equal(r.priority.priority,'priority-review');assert.equal(r.modelEligible,false);assert.equal(r.alertEligible,false);
});
test('urgent review uses linked support, counter-only remains nonurgent',()=>{
 const p=inputs();p.riskPacket.assessments.at(-1).score=85;
 assert.equal(linkResearchToRisk(p,opts).priority.priority,'urgent-review');
 p.domainIds=['R02'];const r=linkResearchToRisk(p,opts);assert.equal(r.priority.priority,'priority-review');assert.equal(r.market.indicators.find(i=>i.id==='I08').counterNote,'가상 금리 변화 비교');
});
test('stale or missing assessment cannot be treated as current linked evidence',()=>{
 const p=inputs();assert.equal(linkResearchToRisk(p,{...opts,asOf:'2024-05-01T00:00:00Z'}).priority.priority,'needs-context');
 p.riskPacket.assessments.pop();assert.equal(linkResearchToRisk(p,opts).market.linkStatus,'needs-context');
 const q=inputs();q.domainIds=['R16'];assert.equal(linkResearchToRisk(q,opts).priority.priority,'needs-context');
});
test('future research, mismatched ticker, unknown domain and no consent rejected',()=>{
 const p=inputs();assert.throws(()=>linkResearchToRisk(p,{...opts,consent:false}));assert.throws(()=>linkResearchToRisk({...p,domainIds:['R99']},opts));assert.throws(()=>linkResearchToRisk({...p,domainIds:['R03','R03']},opts));
 p.researchPacket.records[0].ticker='SPX';assert.throws(()=>linkResearchToRisk(p,opts));p.researchPacket.records[0].ticker='NDX';p.researchPacket.records[0].created_at='2024-05-01T00:00:00Z';assert.throws(()=>linkResearchToRisk(p,opts));
});
test('25-29 delayed latest score cannot prioritize, changed methods do not create a rise',()=>{
 const p=inputs(),last=p.riskPacket.assessments.at(-1);
 last.score=95;last.recordedAt=opts.asOf;
 const held=linkResearchToRisk(p,opts);
 assert.equal(held.market.declaredOverallLevel,'판단 보류');
 assert.equal(held.priority.priority,'needs-context');
 assert.equal(held.market.changeFromPreviousRecordedCheck,null);
});
test('25-29 explicit rapid rule uses adjacent on-time observations and requires support',()=>{
 const p=inputs(),prior=p.riskPacket.checkpoints[2].asOf;
 const a={...p.riskPacket.assessments[1],asOf:prior,recordedAt:prior,score:16};
 p.riskPacket.assessments.splice(2,0,a);
 p.rapidRule={minIncreasePointsPerDay:1,maxElapsedDays:29};
 const r=linkResearchToRisk(p,opts);
 assert.equal(r.market.rate,1);
 assert.equal(r.market.rapid.match,true);
 assert.equal(r.priority.priority,'urgent-review');
 assert.equal(r.alertEligible,false);
 assert.notEqual(linkResearchToRisk({...p,domainIds:['R02']},opts).priority.priority,'urgent-review');
 p.rapidRule.maxElapsedDays=28;
 assert.equal(linkResearchToRisk(p,opts).market.rapid.match,null);
 p.rapidRule.maxElapsedDays=30;a.method='other';
 assert.equal(linkResearchToRisk(p,opts).market.changeFromPreviousRecordedCheck,null);
 a.method=p.riskPacket.assessments[1].method;a.recordedAt=opts.asOf;
 assert.equal(linkResearchToRisk(p,opts).market.rapid.match,null);
});
