import test from 'node:test';import assert from 'node:assert/strict';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
import {reviewHypothesisContribution,HYPOTHESIS_CONTRIBUTION_FORMAT,createHypothesisContributionHistory,CONTRIBUTION_HISTORY_FORMAT,summarizeContributionHistory,buildHypothesisContributionPacket,CONTRIBUTION_PLAN_FORMAT,listContributionPlanCandidates,classifyContributionHistory,readContributionReferenceArchive,lookupContributionReference} from '../src/analysis/shared-hypothesis-contribution.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),h=n=>String(n).repeat(64),now='2024-03-01T00:00:00Z',opts={consent:true,asOf:now,entryId:id(2)};
const base={request_id:id(11),entry_kind:'research',title:'synthetic root',body:'fixture',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]};
let rows=appendDemoShared([],base,{author:'A',id:id(1),now:'2023-12-01T00:00:00Z',consent:true}).records;
rows=appendDemoShared(rows,{...base,request_id:id(12),entry_kind:'derived',parent_ids:[id(1)]},{author:'A',id:id(2),now:'2023-12-02T00:00:00Z',consent:true}).records;
const model={id:'A',version:'v1',parametersHash:h(1),recipeHash:h(2),trainingDataHash:h(3),trainingAvailableThrough:'2023-11-01T00:00:00Z',features:['common']};
function win(baseDate,targetDate,ap,bp,actual=105){
 const cutoff=baseDate+'T21:00:00Z',issued=baseDate+'T22:00:00Z';
 const c=(m,ph,ih,predictedClose)=>({format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:m+'-'+targetDate,version:1,modelId:m,modelVersion:'v1',parametersHash:ph,inputHash:ih,baseDate,targetDate,issuedAt:issued,recordedAt:issued,inputAvailableThrough:cutoff,baseClose:100,predictedClose,observedClose:actual,baseAvailableAt:cutoff,targetAvailableAt:targetDate+'T21:00:00Z',baseSourceRef:'fixture-base',targetSourceRef:'fixture-target'}});
 return {baseDate,targetDate,inputAvailableThrough:cutoff,issuedAt:issued,evidence:{entryId:id(2),availableAt:'2023-12-03T00:00:00Z',evidenceHash:h(4),commonInputHash:h(5),baselineInputHash:h(6),augmentedInputHash:h(7)},baselineCase:c('A',h(1),h(6),ap),augmentedCase:c('B',h(8),h(7),bp)};
}
const packet=()=>({format:HYPOTHESIS_CONTRIBUTION_FORMAT,researchPacket:{format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:rows},hypothesisId:id(2),plan:{ticker:'NDX',mode:'declared-issued',recordedAt:'2023-12-04T00:00:00Z',from:'2024-01-01',to:'2024-02-01',horizonDays:7,minCases:2},baseline:model,augmented:{...model,id:'B',parametersHash:h(8),features:['common','hypothesis-'+id(2)]},windows:[win('2024-01-01','2024-01-08',90,105),win('2024-01-09','2024-01-16',105,115),win('2024-01-17','2024-01-24',110,100)]});
test('paired same cohort calculates both error and direction, including deteriorated and tied cases',()=>{
 const p=packet(),r=reviewHypothesisContribution(p,opts);
 assert.equal(r.n,3);assert.deepEqual([r.improved,r.worsened,r.unchanged],[1,1,1]);assert.ok(Math.abs(r.maeImprovement-5/3)<1e-9);assert.equal(r.directionChangePctPoints,0);assert.equal(r.minimumSampleMet,true);assert.equal(r.cohortCompleteness,'unknown');assert.equal(r.modelEligible,false);assert.equal(r.causalConclusion,null);assert.equal(r.independentlyVerified,false);
});
test('missing pair and later evidence excluded without treating as zero or success',()=>{
 const p=packet();p.windows[0].augmentedCase=null;p.windows[1].evidence.availableAt='2024-02-01T00:00:00Z';p.windows[2].evidence=null;
 const r=reviewHypothesisContribution(p,opts);assert.equal(r.n,0);assert.equal(r.maeImprovement,null);assert.equal(r.minimumSampleMet,false);assert.deepEqual(r.audit.map(x=>x.status),['missing-model','evidence-time-mismatch','evidence-missing']);
});
test('different observed price, cutoff, common input link and training time excluded',()=>{
 const p=packet();p.windows[0].augmentedCase.case.observedClose=106;p.windows[1].augmentedCase.case.issuedAt='2024-01-09T23:00:00Z';p.windows[1].augmentedCase.case.recordedAt='2024-01-09T23:00:00Z';p.windows[2].evidence.augmentedInputHash=h(9);
 assert.deepEqual(reviewHypothesisContribution(p,opts).audit.map(x=>x.status),['different-observation','different-cutoff','input-link-mismatch']);
 const q=packet();q.baseline={...q.baseline,trainingAvailableThrough:'2024-02-01T00:00:00Z'};q.augmented={...q.augmented,trainingAvailableThrough:q.baseline.trainingAvailableThrough};assert.ok(reviewHypothesisContribution(q,opts).audit.every(x=>x.status==='training-after-cutoff'));
 const z=packet();z.plan.recordedAt='2024-02-01T00:00:00Z';assert.ok(reviewHypothesisContribution(z,opts).audit.every(x=>x.status==='research-after-cutoff'));
});
test('reject duplicate windows, wrong configuration, extra fields, bad links and no consent',()=>{
 for(const mutate of [p=>p.windows.push(p.windows[0]),p=>p.augmented.features.push('extra'),p=>p.augmented.trainingDataHash=h(9),p=>p.windows[0].baselineCase.case.modelVersion='v2',p=>p.windows[0].evidence.entryId=id(1),p=>p.windows[0].account='private',p=>p.hypothesisId=id(1)]){const p=structuredClone(packet());mutate(p);assert.throws(()=>reviewHypothesisContribution(p,opts));}
 assert.throws(()=>reviewHypothesisContribution(packet(),{...opts,consent:false}));assert.throws(()=>reviewHypothesisContribution(packet(),{...opts,entryId:id(99)}));
});

test('history checks original content, preserves immutable original and recalculates review',()=>{
 const h=createHypothesisContributionHistory(),p=packet(),r=h.append(rows,p,opts);
 assert.equal(r.snapshot.version,1);assert.equal(h.append(rows,p,opts).duplicate,true);
 r.snapshot.packet.windows[0].baselineCase.case.predictedClose=1;r.snapshot.result.n=0;
 assert.equal(h.list(id(2))[0].result.n,3);assert.equal(h.list(id(2))[0].packet.windows[0].baselineCase.case.predictedClose,90);
 const q=structuredClone(p);q.windows[0].augmentedCase=null;
 const next=h.append(rows,q,{...opts,asOf:'2024-03-02T00:00:00Z'});assert.equal(next.snapshot.version,2);assert.equal(next.snapshot.result.n,2);assert.equal(h.list(id(2))[0].result.n,3);
 assert.throws(()=>h.append(rows,q,opts));assert.equal(h.list(id(2)).length,2);
 h.reset();assert.deepEqual(h.list(id(2)),[]);
});
test('history rejects same ID changed text, absent ancestor and missing consent without adding a record',()=>{
 const h=createHypothesisContributionHistory(),p=packet();
 const changed=structuredClone(rows);changed[0].body='different original';
 assert.throws(()=>h.append(changed,p,opts),/원본과 자료 내용 불일치/);
 assert.throws(()=>h.append(rows.slice(0,1),p,opts));
 assert.throws(()=>h.append(rows,p,{...opts,consent:false}));
 assert.deepEqual(h.list(id(2)),[]);
});

test('history export restore recomputes each result and preserves original times, atomic failure',()=>{
 const h=createHypothesisContributionHistory(),p=packet();h.append(rows,p,opts);
 const q=structuredClone(p);q.windows[0].augmentedCase=null;h.append(rows,q,{...opts,asOf:'2024-03-02T00:00:00Z'});
 const later={...opts,asOf:'2024-03-03T00:00:00Z'},raw=h.export(id(2),later),parsed=JSON.parse(raw);
 assert.equal(parsed.format,CONTRIBUTION_HISTORY_FORMAT);assert.equal(parsed.runs[0].result,undefined);
 const other=createHypothesisContributionHistory(),bad=structuredClone(parsed);bad.runs[1].packet.researchPacket.records[0].body='changed';
 assert.throws(()=>other.restore(rows,bad,later));assert.equal(other.list(id(2)).length,0);
 assert.throws(()=>other.restore(rows,parsed,opts));assert.throws(()=>other.restore(rows,parsed,{...later,consent:false}));
 assert.equal(other.restore(rows,parsed,later).restoredCount,2);assert.deepEqual(other.list(id(2)),h.list(id(2)));
 assert.throws(()=>other.restore(rows,parsed,later));assert.throws(()=>h.export(id(2),{...later,consent:false}));
 const next=other.append(rows,p,later);assert.equal(next.snapshot.version,3);
});
test('review summary distinguishes opposite results, insufficient samples and changed scope without pooling',()=>{
 const h=createHypothesisContributionHistory(),p=packet();h.append(rows,p,opts);
 const q=structuredClone(p);q.windows[0].augmentedCase.case.predictedClose=80;h.append(rows,q,{...opts,asOf:'2024-03-02T00:00:00Z'});
 const r=summarizeContributionHistory(h.list(id(2)));assert.equal(r.maeConflict,true);assert.equal(r.sameDeclaredScope,true);assert.equal(r.changedInputs,true);assert.equal(r.modelEligible,false);
 const missing=structuredClone(q);missing.windows[0].augmentedCase=null;h.append(rows,missing,{...opts,asOf:'2024-03-03T00:00:00Z'});
 const all=summarizeContributionHistory(h.list(id(2)));assert.equal(all.insufficientCount,1);assert.equal(all.sameDeclaredScope,false);assert.equal(all.eligibleCount,2);assert.equal(all.independentReplicationVerified,false);
});

function bridgeFixture(){
 const p=packet(),forecasts=[],observations=new Map();
 const template={...structuredClone(p),format:CONTRIBUTION_PLAN_FORMAT,windows:p.windows.map(w=>{
  const {baselineCase,augmentedCase,...rest}=w;
  const ref=raw=>{const c=raw.case,{observedClose,baseAvailableAt,targetAvailableAt,baseSourceRef,targetSourceRef,predictedClose,...f}=c;
   forecasts.push({...f,revisionOf:null,points:[{date:c.targetDate,value:predictedClose}]});
   for(const o of [{ticker:c.ticker,date:c.baseDate,close:c.baseClose,availableAt:baseAvailableAt,sourceRef:baseSourceRef},{ticker:c.ticker,date:c.targetDate,close:observedClose,availableAt:targetAvailableAt,sourceRef:targetSourceRef}])observations.set(o.ticker+'|'+o.date,o);
   return {seriesId:c.seriesId,version:c.version};
  };
  return {...rest,baselineRef:ref(baselineCase),augmentedRef:ref(augmentedCase)};
 })};
 return {p,template,source:{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations:[...observations.values()]}};
}
test('12 to 13 builds exact cases from original references, reuses 13 review and history',()=>{
 const {p,template,source}=bridgeFixture(),before=JSON.stringify(source);
 const built=buildHypothesisContributionPacket(source,template,opts);
 assert.deepEqual(built.packet,p);assert.equal(built.result.n,3);assert.equal(built.result.modelEligible,false);
 assert.deepEqual(createHypothesisContributionHistory().append(rows,built.packet,opts).snapshot.result,built.result);
 assert.equal(JSON.stringify(source),before);
});
test('bridge rejects unknown version and arbitrary prices; retains declared missing pairs and prevents consent bypass',()=>{
 const {template,source}=bridgeFixture();
 for(const change of [t=>t.windows[0].baselineRef.version=2,t=>t.windows[0].baselineRef.price=123,t=>t.windows[0].augmentedRef.seriesId='unknown',t=>t.windows[0].baselineCase={}]){const t=structuredClone(template);change(t);assert.throws(()=>buildHypothesisContributionPacket(source,t,opts));}
 assert.throws(()=>buildHypothesisContributionPacket(source,template,{...opts,consent:false}));
 template.windows[0].augmentedRef=null;const b=buildHypothesisContributionPacket(source,template,opts);assert.equal(b.result.n,2);assert.equal(b.result.audit[0].status,'missing-model');assert.equal(b.result.minimumSampleMet,false);
});

test('reference chooser retains declared windows and hides outcomes, does not select automatically',()=>{
 const {p,template,source}=bridgeFixture();
 const draft=structuredClone(template);for(const w of draft.windows){w.baselineRef=null;w.augmentedRef=null;}
 const out=listContributionPlanCandidates(source,draft,opts);
 assert.deepEqual(out.template,draft);assert.equal(out.rows.length,3);
 assert.deepEqual(out.rows[0].baseline,[template.windows[0].baselineRef]);assert.deepEqual(out.rows[0].augmented,[template.windows[0].augmentedRef]);
 assert.equal(out.modelEligible,false);assert.ok(!JSON.stringify(out.rows).includes('predictedClose'));
 for(const [i,row] of out.rows.entries()){out.template.windows[i].baselineRef=row.baseline[0];out.template.windows[i].augmentedRef=row.augmented[0];}
 assert.deepEqual(buildHypothesisContributionPacket(source,out.template,opts).packet,p);
 assert.equal(draft.windows[0].baselineRef,null);
});
test('reference chooser preserves missing windows, excludes unavailable/mismatched source, rejects invalid preselection and consent',()=>{
 const {template,source}=bridgeFixture();const draft=structuredClone(template);
 for(const w of draft.windows){w.baselineRef=null;w.augmentedRef=null;}
 source.observations=source.observations.filter(x=>x.date!==draft.windows[0].targetDate);
 const out=listContributionPlanCandidates(source,draft,opts);assert.equal(out.rows.length,3);assert.equal(out.rows[0].baseline.length,0);assert.equal(out.rows[0].augmented.length,0);
 assert.throws(()=>listContributionPlanCandidates(source,template,opts));
 assert.throws(()=>listContributionPlanCandidates(source,draft,{...opts,consent:false}));
});

test('contribution tracking distinguishes unreviewed, follow-up, insufficient, conflict and changed scope without activation',()=>{
 const h=createHypothesisContributionHistory(),p=packet();
 assert.equal(classifyContributionHistory([]).status,'unreviewed');
 h.append(rows,p,opts);
 let v=classifyContributionHistory(h.list(id(2)));assert.equal(v.status,'follow-up');assert.equal(v.latest.n,3);assert.equal(v.modelEligible,false);assert.equal(v.alertEligible,false);
 const q=structuredClone(p);q.windows[0].augmentedCase=null;
 h.append(rows,q,{...opts,asOf:'2024-03-02T00:00:00Z'});assert.equal(classifyContributionHistory(h.list(id(2))).status,'insufficient');
 h.append(rows,p,{...opts,asOf:'2024-03-03T00:00:00Z'});assert.equal(classifyContributionHistory(h.list(id(2))).status,'scope-changed');
 const opposite=structuredClone(p);opposite.windows[0].augmentedCase.case.predictedClose=80;
 h.append(rows,opposite,{...opts,asOf:'2024-03-04T00:00:00Z'});v=classifyContributionHistory(h.list(id(2)));assert.equal(v.status,'conflicting');assert.equal(v.independentReplicationVerified,false);
});
test('tracking separates changed inputs, mixed measures and no improvement',()=>{
 const h=createHypothesisContributionHistory(),p=packet();h.append(rows,p,opts);
 const changed=structuredClone(p);changed.windows[0].augmentedCase.case.predictedClose=104;
 h.append(rows,changed,{...opts,asOf:'2024-03-02T00:00:00Z'});
 assert.equal(classifyContributionHistory(h.list(id(2))).status,'inputs-changed');
 for(const [mae,dir,status] of [[0,0,'unchanged'],[-1,0,'deteriorated'],[1,-1,'mixed'],[0,1,'mixed']]){
  const a=h.list(id(2)).slice(0,1);a[0].result.maeImprovement=mae;a[0].result.directionChangePctPoints=dir;
  assert.equal(classifyContributionHistory(a).status,status);
 }
});

test('market reference archive recomputes original reviews and respects cutoff, index and topic',()=>{
 const h=createHypothesisContributionHistory(),p=packet();h.append(rows,p,opts);
 const later='2024-03-02T00:00:00Z',q=structuredClone(p);q.windows[0].augmentedCase=null;
 h.append(rows,q,{...opts,asOf:later});
 const raw=JSON.parse(h.export(id(2),{consent:true,asOf:later}));
 const a=readContributionReferenceArchive(raw,{consent:true,asOf:later});
 let v=lookupContributionReference(a,{asOf:now,ticker:'NDX',topic:'market'});assert.equal(v.matched,1);assert.equal(v.review.status,'follow-up');assert.equal(v.futureReviewsExcluded,1);assert.equal(v.parents.length,1);
 v=lookupContributionReference(a,{asOf:later,ticker:'NDX'});assert.equal(v.review.status,'insufficient');assert.equal(v.review.latest.n,2);assert.equal(v.modelEligible,false);
 assert.equal(lookupContributionReference(a,{asOf:'2024-01-01T00:00:00Z'}).review.status,'unreviewed');
 assert.equal(lookupContributionReference(a,{asOf:later,ticker:'SPX'}).matched,0);
 assert.equal(lookupContributionReference(a,{asOf:later,topic:'rates'}).matched,0);
 assert.equal(lookupContributionReference(a,{asOf:'2023-01-01T00:00:00Z'}).matched,0);
});
test('market reference rejects tampered original, supplied metrics, future archive and absent consent',()=>{
 const h=createHypothesisContributionHistory(),p=packet();h.append(rows,p,opts);const later='2024-03-02T00:00:00Z';h.append(rows,p,{...opts,asOf:later});
 const raw=JSON.parse(h.export(id(2),{consent:true,asOf:later}));
 for(const change of [x=>x.runs[1].packet.researchPacket.records[0].body='altered',x=>x.runs[0].result={modelEligible:true},x=>x.runs[1].asOf='2030-01-01T00:00:00Z']){const x=structuredClone(raw);change(x);assert.throws(()=>readContributionReferenceArchive(x,{consent:true,asOf:later}));}
 assert.throws(()=>readContributionReferenceArchive(raw,{consent:false,asOf:later}));
});

import {assembleSharedReport,readSharedReport,readReportContributions,appendReportVersion} from '../src/analysis/shared-report-demo.mjs';
import {reportCopyText} from '../src/analysis/shared-report-copy.mjs';
test('report preserves explicitly chosen review history with period and workspace guards',()=>{
 const h=createHypothesisContributionHistory(),p=packet();h.append(rows,p,opts);const later='2024-03-02T00:00:00Z';h.append(rows,p,{...opts,asOf:later});
 const archive=JSON.parse(h.export(id(2),{consent:true,asOf:later})),scope={start:'2024-03-01',end:'2024-03-02',asOf:later,consent:true,workspaceRecords:rows};
 const v=readReportContributions([archive],scope);assert.equal(v.items[0].inPeriodCount,2);assert.equal(v.items[0].review.status,'follow-up');assert.equal(v.modelEligible,false);
 const base={records:rows,kind:'monthly',end:'2024-03-02',asOf:later,id:'report-contribution',selectedIds:[],contributions:[archive]};
 const r=assembleSharedReport(base,{consent:true});assert.deepEqual(readSharedReport(r,{consent:true}),r);assert.match(reportCopyText(r,{consent:true}),/공동 연구가설 검토성과/);assert.equal(r.actualDelivery,false);
 const v2=assembleSharedReport({...base,version:2,contributions:null},{consent:true});const hist=appendReportVersion(appendReportVersion([],r),v2);assert.equal(hist[0].contributions.length,1);assert.equal(hist[1].contributions,undefined);
 assert.throws(()=>readReportContributions([archive],{...scope,end:'2024-03-01'}));assert.throws(()=>readReportContributions([archive,archive],scope));assert.throws(()=>readReportContributions([archive],{...scope,workspaceRecords:[]}));assert.throws(()=>readReportContributions([archive],{...scope,consent:false}));
 const tampered=structuredClone(r);tampered.contributions[0].runs[0].result={modelEligible:true};assert.throws(()=>readSharedReport(tampered,{consent:true}));
});

import {createMeetingFollowup} from '../src/analysis/shared-meeting-followup.mjs';
test('meeting task binds report hypothesis review version and enforces later research lineage',()=>{
 const h=createHypothesisContributionHistory(),p=packet();h.append(rows,p,opts);
 const later='2024-03-02T00:00:00Z',q=structuredClone(p);q.windows[0].augmentedCase=null;h.append(rows,q,{...opts,asOf:later});
 const archive=JSON.parse(h.export(id(2),{consent:true,asOf:later}));
 const r=assembleSharedReport({records:rows,kind:'monthly',end:'2024-03-02',asOf:later,id:'hyp-meeting',selectedIds:[],contributions:[archive]},{consent:true});
 const j=createMeetingFollowup(),m=j.record(r,{id:id(30),summary:'합성 표본 보완',recordedAt:'2024-03-03T00:00:00Z',consent:true});
 assert.equal(m.contributionRefs[0].reviewVersion,2);assert.equal(m.contributionRefs[0].status,'insufficient');
 const t={id:id(31),title:'표본 보완 연구',plan:'누락 사례 원본 확보',sourceIds:[],contributionEntryId:id(2),recordedAt:'2024-03-03T01:00:00Z',records:rows,consent:true};
 assert.throws(()=>j.addTask(m.id,{...t,records:[]}));assert.throws(()=>j.addTask(m.id,{...t,contributionEntryId:id(1)}));
 const altered=structuredClone(rows);altered[0].body='다른 원본';assert.throws(()=>j.addTask(m.id,{...t,records:altered}),/원본·계보 불일치/);
 const task=j.addTask(m.id,t);assert.deepEqual(task.sourceIds,[id(2)]);assert.equal(task.contributionRef.reviewVersion,2);assert.equal(task.modelEligible,false);
 assert.throws(()=>j.addTask(m.id,{...t,id:id(32)}));
 const d=j.draft(task.id,{requestId:id(33),consent:true});assert.deepEqual(d.parent_ids,[id(2)]);assert.match(d.body,/회의 기준 검토 v2/);assert.equal(d.ticker,'NDX');
 const evidence=appendDemoShared(rows,d,{author:'A',id:id(34),now:'2024-03-04T00:00:00Z',consent:true}).records;
 const progress=j.progress(task.id,{status:'review-requested',note:'합성 검토 요청',evidenceId:id(34),recordedAt:'2024-03-04T01:00:00Z',records:evidence,consent:true});
 assert.equal(progress.history.at(-1).evidenceId,id(34));assert.equal(progress.contributionRef.reviewVersion,2);assert.equal(progress.modelEligible,false);
});
import {compareContributionRuns} from '../src/analysis/shared-hypothesis-contribution.mjs';
test('25-13 show included, excluded and revised inputs by target without combining runs',()=>{
 const h=createHypothesisContributionHistory(),p=packet();
 h.append(rows,p,opts);
 const q=structuredClone(p);
 q.windows[0].augmentedCase=null;
 q.windows[1].augmentedCase.case.predictedClose=80;
 q.windows.pop();
 h.append(rows,q,{...opts,asOf:'2024-03-02T00:00:00Z'});
 h.append(rows,p,{...opts,asOf:'2024-03-03T00:00:00Z'});
 const [a,b,c]=h.list(id(2)),x=compareContributionRuns(a,b);
 assert.deepEqual(x.rows.map(r=>r.kind),['excluded','changed','removed']);
 assert.equal(x.rows[0].current,'missing-model');
 assert.deepEqual(x.rows[1].fields,['augmentedCase']);
 assert.equal(x.modelEligible||x.alertEligible,false);
 assert.deepEqual(compareContributionRuns(b,c).rows.map(r=>r.kind),['included','changed','added']);
 assert.throws(()=>compareContributionRuns(a,c));
 const copy=createHypothesisContributionHistory(),later={...opts,entryId:id(2),asOf:'2024-03-04T00:00:00Z'};
 copy.restore(rows,JSON.parse(h.export(id(2),later)),later);
 assert.deepEqual(compareContributionRuns(...copy.list(id(2))),x);
});
