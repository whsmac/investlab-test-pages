import test from 'node:test';import assert from 'node:assert/strict';
import {reviewIndexContribution} from '../src/analysis/phase2-index-contribution.mjs';
const h='a'.repeat(64),j='b'.repeat(64),baseDate='2024-01-02',targetDate='2024-01-12',issuedAt=baseDate+'T22:00:00Z',inputAvailableThrough=baseDate+'T21:00:00Z';
const f={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:'2024-01-05',value:103},{date:targetDate,value:110}]};
const v=(id,features)=>({id,version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-01T00:00:00Z',features});
function fixture(){return [{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f,{...f,seriesId:'b',modelId:'B',inputHash:j,points:[{date:'2024-01-05',value:98},{date:targetDate,value:103}]}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))},{format:'INVESTLAB_INDEX_ABLATION_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',version:'first',horizonDays:10},signal:{id:'vix',label:'VIX',definitionHash:h},baseline:v('A',['price']),augmented:v('B',['price','vix']),windows:[{baseDate,targetDate,issuedAt,inputAvailableThrough,pathDates:['2024-01-05',targetDate],evidence:{definitionHash:h,availableAt:inputAvailableThrough,evidenceHash:h,sourceRef:'fixture',baselineInputHash:h,augmentedInputHash:j,commonInputHash:h,state:true}}]}].map(x=>structuredClone(x));}
const opts={consent:true,asOf:'2024-02-01T00:00:00Z'},run=(p=fixture())=>reviewIndexContribution(...p,opts);
test('target and complete scheduled path MAE normalized on same baseline',()=>{const r=run();assert.equal(r.target.n,1);assert.equal(r.target.baselineMae,5);assert.equal(r.target.augmentedMae,2);assert.equal(r.target.maeReduction,3);assert.equal(r.path.baselineMae,4.5);assert.equal(r.path.augmentedMae,1.5);assert.equal(r.path.maeReduction,3);assert.equal(r.actualEvaluatedWindows,0);});
test('target-only and missing intermediate do not fabricate path performance',()=>{let p=fixture();p[0].forecasts[0].points.shift();let r=run(p);assert.equal(r.target.n,1);assert.equal(r.path.n,0);assert.equal(r.audit[0].pathStatus,'incomplete-path');p[1].windows[0].pathDates=[targetDate];assert.equal(run(p).audit[0].pathStatus,'target-only');});
test('missing entire window remains in plan audit; late evidence and training excluded',()=>{let p=fixture();p[0].forecasts=[];assert.equal(run(p).audit[0].status,'missing-model');p=fixture();p[1].windows[0].evidence.availableAt='2024-01-03T00:00:00Z';assert.equal(run(p).audit[0].status,'evidence-after-cutoff');p=fixture();p[1].baseline.trainingAvailableThrough=p[1].augmented.trainingAvailableThrough='2024-01-03T00:00:00Z';assert.equal(run(p).audit[0].status,'training-after-cutoff');});
test('reject multiple added features and missing input linkage',()=>{let p=fixture();p[1].augmented.features.push('other');assert.throws(()=>run(p));p=fixture();p[1].windows[0].evidence.augmentedInputHash=h;assert.equal(run(p).audit[0].status,'input-link-mismatch');});
test('declared late recording and version/config mismatch excluded',()=>{let p=fixture();p[0].forecasts[0].recordedAt='2024-01-06T00:00:00Z';assert.equal(run(p).audit[0].status,'late-recording');p=fixture();p[0].forecasts[0].modelVersion='v2';assert.equal(run(p).audit[0].status,'configuration-mismatch');});
test('simulation is separate, no causal claim or promotion',()=>{const p=fixture();p[1].plan.mode='historical-simulation';p[0].forecasts.forEach(f=>f.mode='historical-simulation');const r=run(p);assert.equal(r.target.n,1);assert.equal(r.mode,'historical-simulation');assert.equal(r.causalityVerified,false);assert.equal(r.modelPromotionAllowed,false);});


import {emptyNotebook,appendNotebook,attachNotebookProcess,attachNotebookFollowup,reviewNotebookContribution} from '../src/analysis/phase2-event-notebook.mjs';
function linkedFixture(){
 const [forecast,ablation]=fixture();ablation.signal.id='I10';ablation.augmented.features=['price','I10'];
 const event={id:'event-a',ticker:'NDX',date:baseDate},recordedAt=baseDate+'T20:00:00Z';
 let n=appendNotebook(emptyNotebook(),{researchId:'a',version:1,action:'create',recordedAt,event,title:'synthetic',reason:'synthetic',evidence:[],relatedId:null},opts);
 const evidence={id:'ev',domainId:'R03',indicatorId:'I10',observedDate:baseDate,publishedAt:baseDate+'T19:00:00Z',availableAt:inputAvailableThrough,sourceUrl:'https://example.org/source',sourceVersion:'v1',claim:'synthetic',stance:'supports'};
 // I10 is the registered VIX indicator; use its actual domain.
 const p={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[evidence],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 n=attachNotebookProcess(n,{researchId:'a',event,processRef:{version:1,asOf:inputAvailableThrough,packet:p},recordedAt:inputAvailableThrough},opts);
 const rows=[{date:baseDate,close:100},{date:'2024-01-05',close:99},{date:'2024-01-09',close:101},{date:targetDate,close:105}];
 n=attachNotebookFollowup(n,{researchId:'a',event,followRef:{processNotebookVersion:2,through:targetDate,source:'synthetic',rows},recordedAt:'2024-01-13T00:00:00Z'},opts);
 return [n,{format:'INVESTLAB_EVENT_CONTRIBUTION_LOCAL_V1',forecast,ablation,holdout:{planId:'fixed',frozenAt:'2023-12-31T00:00:00Z',trainingEnd:'2023-12-31',start:'2024-01-01',end:'2024-01-31'},links:[{baseDate,targetDate,researchId:'a',eventId:event.id,processNotebookVersion:2,followNotebookVersion:3,evidenceId:'ev'}]}];
}
test('event contribution requires frozen declared first forecast, matching notebook and observed closes; no actual evaluation',()=>{
 const p=linkedFixture(),r=reviewNotebookContribution(...p,opts);assert.equal(r.linkedCount,1);assert.equal(r.comparison.target.maeReduction,3);assert.equal(r.actualEvaluatedWindows,0);assert.equal(r.holdoutIndependentlyVerified,false);assert.equal(r.modelPromotionAllowed,false);
 for(const [change,status] of [[x=>x[1].links=[],'missing-link'],[x=>x[1].links[0].eventId='wrong','event-mismatch'],[x=>x[1].links[0].evidenceId='wrong','evidence-mismatch'],[x=>x[1].forecast.observations[2].close=106,'observation-mismatch'],[x=>x[0].entries[1].recordedAt=issuedAt,'retrospective-process']]){
  const q=linkedFixture();change(q);const z=reviewNotebookContribution(...q,opts);assert.equal(z.audit[0].status,status);assert.equal(z.comparison,null);
 }
 const q=linkedFixture();q[1].holdout.frozenAt=issuedAt;assert.throws(()=>reviewNotebookContribution(...q,opts));
 const s=linkedFixture();s[1].ablation.plan.mode='historical-simulation';s[1].forecast.forecasts.forEach(x=>x.mode='historical-simulation');assert.throws(()=>reviewNotebookContribution(...s,opts));
});

import {eventContributionFixture} from './fixtures/event-contribution-local.mjs';
test('V2 compares declared original evidence and source IDs without authenticating them',()=>{
 const q=eventContributionFixture(),r=reviewNotebookContribution(...q,opts);assert.equal(r.formatVersion,2);assert.equal(r.declaredOriginalsCompared,true);assert.equal(r.linkedCount,1);assert.equal(r.sourceVerified,false);assert.equal(r.actualEvaluatedWindows,0);
 for(const [change,status] of [[x=>x[1].provenance=[],'provenance-missing'],[x=>x[1].provenance[0].evidence.claim='altered','provenance-mismatch'],[x=>x[1].provenance[0].evidenceHash='f'.repeat(64),'provenance-mismatch'],[x=>x[1].forecast.observations[2].sourceRef='other','observation-source-mismatch']]){
 const p=eventContributionFixture();change(p);const a=reviewNotebookContribution(...p,opts);assert.equal(a.audit[0].status,status);assert.equal(a.comparison,null);}
 const p=eventContributionFixture();p[1].provenance.push(structuredClone(p[1].provenance[0]));assert.throws(()=>reviewNotebookContribution(...p,opts));
});

import {reviewEventOriginalIntake} from '../src/analysis/phase2-event-original-intake.mjs';
import {webcrypto,createHash} from 'node:crypto';
test('original intake tracks missing, synthetic, hash mismatch and rights without actual approval',async()=>{
 const [n,b]=eventContributionFixture(),w=b.ablation.windows[0],p=b.provenance[0],digest=x=>createHash('sha256').update(x).digest('hex'),file=(name,value)=>{const bytes=new TextEncoder().encode(value);return {name,size:bytes.length,arrayBuffer:async()=>bytes.buffer};};
 const h=digest('synthetic evidence');w.evidence.evidenceHash=p.evidenceHash=h;
 const i={baseDate:w.baseDate,targetDate:w.targetDate,role:'indicator',sourceRef:p.sourceRef,filename:'evidence.txt',sha256:h,classification:'synthetic',rights:'unknown'};
 const o={...i,role:'observation',sourceRef:p.observationSourceRef,filename:'close.txt',sha256:digest('synthetic closes'),classification:'research-original-unverified'};
 const m={format:'INVESTLAB_EVENT_ORIGINAL_INTAKE_V1',items:[i,o]},options={...opts,subtle:webcrypto.subtle};
 const r=await reviewEventOriginalIntake(n,b,m,[file(i.filename,'synthetic evidence')],options);assert.equal(r.requiredOriginals,2);assert.equal(r.counts['synthetic-byte-match'],1);assert.equal(r.counts['file-missing'],1);assert.equal(r.actualVerifiedOriginals,0);assert.equal(r.modelPromotionAllowed,false);
 const z=await reviewEventOriginalIntake(n,b,m,[file(i.filename,'changed'),file(o.filename,'synthetic closes')],options);assert.equal(z.counts['hash-mismatch'],1);assert.equal(z.counts['rights-unconfirmed'],1);assert.equal(z.actualEvaluatedWindows,0);
 const q=await reviewEventOriginalIntake(n,b,{...m,items:[]},[],options);assert.equal(q.counts['manifest-missing'],2);
 await assert.rejects(()=>reviewEventOriginalIntake(n,b,m,[file('unlisted.txt','x')],options));await assert.rejects(()=>reviewEventOriginalIntake(n,b,{...m,items:[{...i,sha256:'f'.repeat(64)}]},[],options));await assert.rejects(()=>reviewEventOriginalIntake(n,b,m,[],{...options,consent:false}));
});

import {buildEventSourceQueue,PRIOR_ORIGINAL_CANDIDATES,PRIOR_INDEX_COVERAGE} from '../src/analysis/phase2-event-source-queue.mjs';
import {readFileSync} from 'node:fs';
test('source queue preserves inventory metadata, groups exact identity, separates mismatch and synthetic',()=>{
 const inventory=JSON.parse(readFileSync(new URL('../docs/phase2/real-data-inventory-20261215.json',import.meta.url),'utf8'));
 assert.deepEqual(PRIOR_ORIGINAL_CANDIDATES,inventory.rawOriginals.map(({name,indicators,location,source})=>({name,indicators,location,source})));
 const recovered=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url),'utf8'));
 assert.deepEqual(PRIOR_INDEX_COVERAGE,Object.fromEntries(Object.entries(recovered.audit.series).map(([k,v])=>[k,{first:v.first,last:v.last,count:v.count}])));
 const base={baseDate:'2024-01-02',targetDate:'2024-01-12',role:'indicator',sourceRef:'fixture',expectedSha256:'a'.repeat(64),classification:'research-original-unverified',rights:'local-use-declared',status:'file-missing',linkStatus:'linked-local',byteMatch:false,filename:'vix.txt'};
 const next={...base,baseDate:'2024-02-02',targetDate:'2024-02-12'},matched={...base,baseDate:'2024-03-02',targetDate:'2024-03-12',status:'declared-byte-match',byteMatch:true,filename:'verified-bytes.txt'};
 const rows=[base,next,matched,{...next,status:'hash-mismatch'},{...next,classification:'synthetic'},{...next,role:'observation',expectedSha256:null,sourceRef:null,status:'manifest-missing'}];
 const r=buildEventSourceQueue(rows,{signalId:'I10',ticker:'NDX'});assert.equal(r.requiredRoles,6);assert.equal(r.taskCount,5);assert.equal(r.groupedRoleCount,1);
 const reuse=r.tasks.find(x=>x.action==='reuse-local-bytes');assert.equal(reuse.affectedWindows,2);assert.equal(reuse.reuseCandidate,'verified-bytes.txt');assert.equal(reuse.candidateFiles[0].name,'VIX_History.csv');
 assert.ok(r.tasks.some(x=>x.action==='investigate-mismatch'));assert.ok(r.tasks.some(x=>x.action==='synthetic-only'));assert.equal(r.tasks.find(x=>x.role==='observation').indexPrior.covers,true);assert.equal(r.automaticCollectionAllowed,false);assert.equal(r.actualSourceVerified,false);
 const missing=buildEventSourceQueue([base],{signalId:'I10',ticker:'NDX'});assert.equal(missing.tasks[0].action,'locate-prior-original');
 const separate=buildEventSourceQueue([base,{...next,expectedSha256:'b'.repeat(64)}],{signalId:'I10',ticker:'NDX'});assert.equal(separate.taskCount,2);
});

test('shared missing date costs one path point while retaining each missing source',()=>{
 const p=fixture();
 for(const f of p[0].forecasts)f.points.shift();
 p[0].observations=p[0].observations.filter(x=>x.date!=='2024-01-05');
 const r=run(p),w=r.audit[0];
 assert.deepEqual(w.firstGap,{date:'2024-01-05',missing:['baseline','augmented','observation']});
 assert.deepEqual(w.gaps,{baseline:1,augmented:1,observation:1});
 assert.equal(w.comparedPoints,1);assert.equal(r.target.n,1);assert.equal(r.path.n,0);
});
