import test from 'node:test';import assert from 'node:assert/strict';
import {compareDirectionalRule} from '../src/analysis/shared-directional-rule-review.mjs';
const h='a'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
function fixture(){const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h})),windows=[],observations=[],issues=[];
 for(const [j,i] of [0,6,12,18].entries()){const anchor=day(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=Array.from({length:5},(_,k)=>day(i+k+1));windows.push({anchor,issuedAt,inputAvailableThrough,sessions});observations.push({date:anchor,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'});sessions.forEach((date,k)=>observations.push({date,close:j%2===0&&k===1?111:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}));models.forEach(m=>issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:j%2===0?.8:.6}));}
 return {format:'INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,direction:'up',movePct:10,decisionThreshold:.5,models,windows},observations,issues};}
const plan={format:'INVESTLAB_DIRECTIONAL_RULE_REVIEW_LOCAL_V1',ticker:'NDX',direction:'up',horizon:5,movePct:10,recordedAt:'2024-01-05T00:00:00Z',evaluationFrom:'2024-01-07',evaluationTo:'2024-01-25',proposedThreshold:.7,rationale:'합성 기준 비교'};
const opt={asOf:'2024-02-01T00:00:00Z',consent:true};
test('same later cohort, earlier rows excluded and original threshold remains applied',()=>{const p=fixture(),r=compareDirectionalRule(p,plan,opt);assert.equal(r.plannedCount,3);assert.equal(r.pairedCount,3);assert.equal(r.eventCount,1);assert.equal(r.comparisons[0].before.fp,2);assert.equal(r.comparisons[0].after.fp,0);assert.equal(r.comparisons[0].after.tp,1);assert.equal(r.comparisons[0].before.brier,r.comparisons[0].after.brier);assert.equal(r.status,'insufficient-sample');assert.equal(r.appliedThreshold,.5);assert.equal(r.approvalGranted,false);assert.equal(r.modelPromotionAllowed,false);assert.equal(p.plan.decisionThreshold,.5);});
test('missing issue excluded from both comparisons, not counted as a miss',()=>{const p=fixture();p.issues=p.issues.filter(i=>!(i.anchor===day(12)&&i.modelId==='A'));const r=compareDirectionalRule(p,plan,opt);assert.equal(r.pairedCount,2);assert.equal(r.comparisons[0].before.recall,null);assert.equal(r.comparisons[0].after.recall,null);assert.equal(r.audit[1].status,'missing-issue');});
test('later declaration, unrelated direction, unchanged threshold and no consent rejected',()=>{for(const x of [{recordedAt:'2024-01-07T00:00:00Z'},{direction:'down'},{proposedThreshold:.5},{proposedThreshold:1},{ticker:'SPX'},{approved:true}])assert.throws(()=>compareDirectionalRule(fixture(),{...plan,...x},opt));assert.throws(()=>compareDirectionalRule(fixture(),plan,{...opt,consent:false}));});

import {compareWarningModelVersions,MODEL_VERSION_REVIEW_FORMAT} from '../src/analysis/shared-directional-rule-review.mjs';
function versionFixture(){
 const p=fixture();p.plan.models[1].version='v2';p.plan.models[1].parametersHash='b'.repeat(64);
 for(const i of p.issues.filter(x=>x.modelId==='B')){i.modelVersion='v2';i.parametersHash='b'.repeat(64);i.probability=i.probability===.6?.3:.8;}
 const plan={format:MODEL_VERSION_REVIEW_FORMAT,researchId:'synthetic-v2',ticker:'NDX',direction:'up',horizon:5,movePct:10,baseline:structuredClone(p.plan.models[0]),candidate:structuredClone(p.plan.models[1]),developmentFrom:day(0),developmentThrough:day(5),frozenAt:day(6)+'T00:00:00Z',evaluationFrom:day(7),evaluationTo:day(24),developmentAnchors:[day(0)],evaluationAnchors:[day(12),day(18)],rationale:'synthetic version review'};
 return {p,plan};
}
test('residual 85: fixed separate cohort, same declared inputs, original unchanged',()=>{
 const {p,plan}=versionFixture(),before=JSON.stringify(p),r=compareWarningModelVersions(p,plan,opt);
 assert.equal(r.development.pairedCount,1);assert.equal(r.evaluation.pairedCount,2);assert.equal(r.evaluation.before.fp,1);assert.equal(r.evaluation.after.fp,0);assert.equal(r.evaluation.recallChange,0);
 assert.equal(r.originalVersion.version,'v1');assert.equal(r.candidateVersion.version,'v2');assert.equal(r.descriptiveGate,false);assert.equal(r.modelPromotionAllowed,false);assert.equal(r.approvalGranted,false);assert.equal(JSON.stringify(p),before);
});
test('residual 85: differing inputs excluded jointly; reject late development evidence, changed anchors and hashes',()=>{
 const {p,plan}=versionFixture();p.issues.find(i=>i.anchor===day(12)&&i.modelId==='B').inputHash='c'.repeat(64);
 const r=compareWarningModelVersions(p,plan,opt);assert.equal(r.evaluation.pairedCount,1);assert.equal(r.evaluation.audit[0].status,'different-input');assert.equal(r.evaluation.before.recall,null);assert.equal(r.evaluation.after.recall,null);
 for(const changes of [{evaluationAnchors:[day(18)]},{frozenAt:day(12)+'T00:00:00Z'},{candidate:{...plan.candidate,parametersHash:h}},{approved:true}])assert.throws(()=>compareWarningModelVersions(p,{...plan,...changes},opt));
 p.observations.find(o=>o.date===day(5)).availableAt=day(8)+'T00:00:00Z';assert.throws(()=>compareWarningModelVersions(p,plan,opt));
});

import {createWarningModelVersionHistory,MODEL_VERSION_HISTORY_FORMAT} from '../src/analysis/shared-directional-rule-review.mjs';
test('residual 86: append-only local history recomputes and restores atomically against separate source',()=>{
 const {p,plan}=versionFixture(),full=structuredClone(p),h=createWarningModelVersionHistory();
 p.issues=p.issues.filter(i=>!(i.anchor===day(18)&&i.modelId==='B'));
 const first=h.append(p,plan,opt);assert.equal(first.snapshot.result.evaluation.pairedCount,1);
 first.snapshot.packet.issues.length=0;assert.ok(h.list()[0].packet.issues.length>0);
 assert.equal(h.append(p,plan,opt).duplicate,true);
 const later={...opt,asOf:'2024-02-02T00:00:00Z'};
 assert.equal(h.append(full,plan,later).snapshot.result.evaluation.pairedCount,2);
 const raw=JSON.parse(h.export({consent:true}));assert.equal(raw.format,MODEL_VERSION_HISTORY_FORMAT);assert.equal(Object.hasOwn(raw.runs[0],'result'),false);
 const restored=createWarningModelVersionHistory();assert.equal(restored.restore(raw,{...later,referencePacket:full}).restoredCount,2);
 assert.deepEqual(restored.list(),h.list());assert.equal(restored.list()[1].result.modelPromotionAllowed,false);
});
test('residual 86: changed original evidence, fixed plan, injected results and wrong reference rejected',()=>{
 const {p,plan}=versionFixture(),h=createWarningModelVersionHistory();h.append(p,plan,opt);const later={...opt,asOf:'2024-02-02T00:00:00Z'};
 const altered=structuredClone(p);altered.issues[0].probability=.99;
 assert.throws(()=>h.append(altered,plan,later));assert.throws(()=>h.append(p,{...plan,rationale:'changed'},later));assert.equal(h.list().length,1);
 const raw=JSON.parse(h.export({consent:true})),fresh=createWarningModelVersionHistory();
 assert.throws(()=>fresh.restore(raw,{...later,referencePacket:altered}));assert.equal(fresh.list().length,0);
 raw.runs[0].result={modelPromotionAllowed:true};assert.throws(()=>fresh.restore(raw,{...later,referencePacket:p}));assert.equal(fresh.list().length,0);
 assert.throws(()=>h.export({consent:false}));h.reset();assert.equal(h.list().length,0);
});

import {reviewWarningModelReadiness} from '../src/analysis/shared-directional-rule-review.mjs';
test('residual 87: descriptive improvement does not approve, gaps are separately classified',()=>{
 const {p,plan}=versionFixture(),before=JSON.stringify(p),r=reviewWarningModelReadiness(p,plan,opt);
 assert.equal(r.performance,'descriptive-improvement');assert.equal(r.checks.find(x=>x.id==='sample-size').status,'missing');
 assert.equal(r.checks.find(x=>x.id==='history').status,'missing');assert.equal(r.checks.filter(x=>x.status==='external-unverified').length,6);
 assert.equal(r.decision,'retain-original');assert.equal(r.approvalGranted,false);assert.equal(r.modelPromotionAllowed,false);assert.equal(JSON.stringify(p),before);
 const h=createWarningModelVersionHistory();h.append(p,plan,opt);const raw=JSON.parse(h.export({consent:true}));
 const s=reviewWarningModelReadiness(p,plan,{...opt,history:raw});assert.equal(s.historyMatched,true);assert.equal(s.historyCount,1);assert.equal(s.decision,'retain-original');
 assert.throws(()=>reviewWarningModelReadiness(p,{...plan,rationale:'changed'},{...opt,history:raw}));
 raw.runs[0].result={approved:true};assert.throws(()=>reviewWarningModelReadiness(p,plan,{...opt,history:raw}));
});
test('residual 87: worsening recall overrides improved specificity, missing common inputs reported',()=>{
 const {p,plan}=versionFixture();p.issues.find(i=>i.anchor===day(12)&&i.modelId==='B').probability=.4;
 let r=reviewWarningModelReadiness(p,plan,opt);assert.equal(r.performance,'tradeoff-or-worse');assert.equal(r.metrics.find(x=>x.id==='recall').status,'worsened');assert.equal(r.metrics.find(x=>x.id==='false-positive-rate').status,'improved');assert.equal(r.decision,'retain-original');
 p.issues.find(i=>i.anchor===day(12)&&i.modelId==='B').inputHash='c'.repeat(64);r=reviewWarningModelReadiness(p,plan,opt);assert.equal(r.performance,'incomplete');assert.equal(r.missingByStatus['different-input'],1);
 assert.throws(()=>reviewWarningModelReadiness(p,plan,{...opt,consent:false}));
});
test('raising and lowering the threshold preserve equality and isolate changed decisions',()=>{
 const p=fixture();
 const up=compareDirectionalRule(p,{...plan,proposedThreshold:.8},opt).comparisons[0].changes;
 assert.deepEqual([up.lost,up.removed,up.n],[0,2,3]);
 p.plan.decisionThreshold=.9;
 const down=compareDirectionalRule(p,{...plan,proposedThreshold:.6},opt).comparisons[0].changes;
 assert.deepEqual([down.recovered,down.added,down.examples[1].session],[1,2,2]);
});
test('equal recall can hide a recovered event and a new miss',()=>{
 const {p,plan}=versionFixture();
 p.observations.find(o=>o.date===day(20)).close=111;
 p.issues.find(i=>i.anchor===day(12)&&i.modelId==='A').probability=.1;
 p.plan.models.reverse();
 const r=compareWarningModelVersions(p,plan,opt).evaluation;
 assert.equal(r.recallChange,0);
 assert.deepEqual(r.changes.examples.map(x=>x.kind),['recovered','lost']);
 p.issues.find(i=>i.anchor===day(12)&&i.modelId==='B').inputHash='c'.repeat(64);
 const c=compareWarningModelVersions(p,plan,opt).evaluation.changes;
 assert.deepEqual([c.n,c.recovered,c.lost],[1,0,1]);
});
test('25-69 selected versions retain delayed decisions and never re-admit excluded inputs',()=>{
 const {p,plan}=versionFixture(),late=p.issues.find(i=>i.anchor===day(18)&&i.modelId==='B');
 late.recordedAt=day(18)+'T22:00:01Z';
 const run=()=>compareWarningModelVersions(p,plan,opt);
 const r=run(),c=r.evaluation.changes;
 assert.equal(c.byTiming.delayed.removed,1);
 assert.equal(c.byTiming['at-issue'].events,1);
 assert.equal(c.n,c.byTiming.delayed.n+c.byTiming['at-issue'].n);
 assert.equal(r.approvalGranted,false);assert.equal(r.modelPromotionAllowed,false);
 const extra={...p.plan.models[0],id:'C'};p.plan.models.push(extra);
 p.issues.push(...p.issues.filter(i=>i.modelId==='A').map(i=>({...i,modelId:'C',recordedAt:i.anchor+'T23:00:00Z'})));
 assert.deepEqual(run().evaluation.changes,c);
 late.inputHash='c'.repeat(64);
 assert.equal(run().evaluation.changes.byTiming.delayed,undefined);
 assert.equal(run().evaluation.pairedCount,1);
});
test('25-69 same threshold cohort partitions unchanged decisions and never promotes simulation',()=>{
 const p=fixture();p.issues.find(i=>i.anchor===day(12)).recordedAt=day(12)+'T23:00:00Z';
 const run=()=>compareDirectionalRule(p,{...plan,proposedThreshold:.8},opt);
 for(const x of run().comparisons){
  assert.equal(x.changes.byTiming.delayed.n,1);
  assert.equal(x.changes.byTiming['at-issue'].removed,2);
 }
 p.plan.mode='historical-simulation';
 const r=run();assert.equal(r.appliedThreshold,p.plan.decisionThreshold);
 for(const x of r.comparisons)assert.deepEqual(Object.keys(x.changes.byTiming),['simulation']);
});
test('25-69 reconcile all anchors without counting partial boundary windows or missing data',()=>{
 const p=fixture();
 p.observations=p.observations.filter(x=>x.date!==day(8));
 const r=compareDirectionalRule(p,{...plan,evaluationFrom:day(6),evaluationTo:day(14)},opt);
 assert.deepEqual(r.outside.map(x=>x.status),['before','crossing','after']);
 assert.equal(r.audit[0].status,'missing-observation');
 assert.deepEqual(r.audit[0].coverage.missing,[day(8)]);
 assert.equal(r.plannedCount+r.outside.length,4);
 assert.equal(r.pairedCount,0);
 assert.ok(r.comparisons.every(m=>m.changes.n===0));
});
test('25-69 compare exact values even when both thresholds round to the same display',()=>{
 const p=fixture();
 p.issues.find(x=>x.anchor===day(6)&&x.modelId==='A').probability=.5;
 const r=compareDirectionalRule(p,{...plan,proposedThreshold:.500001},opt);
 const example=r.comparisons[0].changes.examples[0];
 assert.deepEqual(example.before,{probability:.5,threshold:.5,warning:true});
 assert.deepEqual(example.after,{probability:.5,threshold:.500001,warning:false});
 assert.equal(example.end,day(11));assert.equal(r.appliedThreshold,.5);
});
test('25-69 version change preserves threshold and only switches probability source',()=>{
 const {p,plan}=versionFixture();
 const r=compareWarningModelVersions(p,plan,opt);
 const example=r.evaluation.changes.examples[0];
 assert.equal(example.before.threshold,example.after.threshold);
 assert.notEqual(example.before.probability,example.after.probability);
 assert.equal(r.modelPromotionAllowed,false);
});
