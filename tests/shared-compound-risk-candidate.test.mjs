import test from 'node:test';import assert from 'node:assert/strict';
import {sampleOverviewRisk} from '../src/analysis/overview-risk-review.mjs';
import {reviewCompoundRiskCandidate,reviewDeclaredRapidRule} from '../src/analysis/shared-compound-risk-candidate.mjs';
const opts={asOf:'2024-04-03T00:00:00Z',consent:true};
function fixture(){
 const p=sampleOverviewRisk(),a=structuredClone(p.assessments.at(-1));a.asOf=p.checkpoints[2].asOf;a.recordedAt=a.asOf;a.score=40;p.assessments.splice(2,0,a);
 p.assessments.at(-1).score=85;
 p.bindings.push({seriesId:'I13',sourceId:'demo-credit',unit:'%',maxAgeDays:5});
 for(const [d,value] of [['2024-03-04',3],['2024-04-02',5]])p.records.push({seriesId:'I13',sourceId:'demo-credit',versionId:'fixture-1',value,observationDate:d,publishedAt:d+'T22:00:00Z',availableAt:d+'T22:00:00Z',evidenceRef:'synthetic-fixture',firstAvailableVerified:true});
 p.assessments.at(-1).support.push({indicatorId:'I13',note:'합성 신용 검토'});
 return p;
}
test('new supporting observations across two domains, common evidence grouped without independence',()=>{
 const r=reviewCompoundRiskCandidate(fixture(),opts);assert.deepEqual(r.supportingDomainsWithNewObservations,['R03','R04']);assert.equal(r.compoundReviewCandidate,true);assert.equal(r.sourceGroups.length,1);assert.equal(r.independentDomainRiskCount,null);assert.equal(r.rows.find(x=>x.indicatorId==='I13').rawDelta,2);assert.equal(r.rows.find(x=>x.indicatorId==='I13').riskDirection,null);assert.ok(r.rows.find(x=>x.indicatorId==='I08').counterNote);assert.equal(r.rapidDeterioration,null);assert.equal(r.notice,null);
});
test('explicit uncalibrated rapid rule is only a review match',()=>{
 const p=fixture(),r=reviewCompoundRiskCandidate(p,{...opts,rapidRule:{minIncreasePointsPerDay:1,maxElapsedDays:30}});assert.equal(r.rapidReviewMatch,true);assert.equal(r.actualAlertsEnabled,false);assert.equal(r.popupEligible,false);assert.equal(r.modelEligible,false);
 assert.equal(reviewCompoundRiskCandidate(p,{...opts,rapidRule:{minIncreasePointsPerDay:2,maxElapsedDays:30}}).rapidReviewMatch,false);
 assert.equal(reviewCompoundRiskCandidate(p,{...opts,rapidRule:{minIncreasePointsPerDay:1,maxElapsedDays:7}}).rapidReviewMatch,null);
});
test('stale or missing adjacent evaluation does not yield compound candidate',()=>{
 assert.equal(reviewCompoundRiskCandidate(fixture(),{...opts,asOf:'2024-05-01T00:00:00Z'}).compoundReviewCandidate,false);assert.equal(reviewCompoundRiskCandidate(sampleOverviewRisk(),opts).compoundReviewCandidate,false);assert.throws(()=>reviewCompoundRiskCandidate(fixture(),{...opts,rapidRule:{minIncreasePointsPerDay:0,maxElapsedDays:30}}));
});

function overlapFixture({shared=false,missing=false}={}){
 const dates=[21,22,23,24,...(missing?[25]:[])],date=n=>'2024-01-'+String(n).padStart(2,'0'),at=n=>date(n)+'T22:00:00Z';
 const bindings=[{seriesId:'I10',sourceId:'demo-vix',unit:'points',maxAgeDays:5},{seriesId:'I13',sourceId:'demo-credit',unit:'%',maxAgeDays:5}];
 const records=bindings.flatMap(b=>[...Array.from({length:22},(_,i)=>i+1),24,...(missing&&b.seriesId==='I13'?[25]:[])].map(n=>({seriesId:b.seriesId,sourceId:b.sourceId,versionId:'v1',value:n===25?null:n,observationDate:date(n),publishedAt:at(n),availableAt:at(n),evidenceRef:shared?'shared-synthetic':b.sourceId+'-synthetic',firstAvailableVerified:true})));
 return {format:'INVESTLAB_RISK_REVIEW_LOCAL_V1',ticker:'NDX',checkpoints:dates.map(n=>({label:date(n),asOf:at(n)})),bindings,records,assessments:[],directionReview:{format:'INVESTLAB_INDICATOR_DIRECTION_REVIEW_V1',ticker:'NDX',recordedAt:at(20),rules:bindings.map(b=>({indicatorId:b.seriesId,sourceId:b.sourceId,unit:b.unit,orientation:'high',baseline:'pooled',enterPercentile:90,exitPercentile:70,minObservations:2,maxGapDays:5,rationale:'synthetic hypothesis'}))}};
}
const overlapOpts={asOf:'2024-01-26T00:00:00Z',consent:true};
test('residual 81: repeated observation is not a new simultaneous event and pair denominator is explicit',()=>{
 const r=reviewCompoundRiskCandidate(overlapFixture(),overlapOpts).overlap;
 assert.equal(r.status,'research-only');assert.equal(r.pairs.length,1);const p=r.pairs[0];
 assert.deepEqual([p.leftId,p.rightId],['R03','R04']);assert.equal(p.comparableChecks,4);
 assert.equal(p.jointActiveChecks,3);assert.equal(p.bothFreshChecks,2);assert.equal(p.bothFreshDistinctGroupChecks,2);
 assert.equal(p.currentConsecutiveJointChecks,3);assert.equal(p.currentObservedSpanDays,2);
 assert.equal(r.current.activeDomainCount,2);assert.equal(r.current.unknownDomainCount,14);assert.equal(r.causality,null);assert.equal(r.independenceVerified,false);assert.equal(r.modelEligible,false);
});
test('residual 81: common source lineage is grouped and missing newest observation breaks sampled overlap',()=>{
 const r=reviewCompoundRiskCandidate(overlapFixture({shared:true,missing:true}),overlapOpts).overlap,p=r.pairs[0];
 assert.equal(p.bothFreshChecks,2);assert.equal(p.bothFreshDistinctGroupChecks,0);assert.equal(p.comparableChecks,4);assert.equal(p.jointActiveChecks,3);assert.equal(p.currentConsecutiveJointChecks,0);assert.equal(p.currentObservedSpanDays,null);
 assert.equal(r.checkpoints[3].sourceGroupCount,1);assert.equal(r.current.unknownDomainCount,15);assert.equal(r.actualAlertsEnabled,false);
 assert.equal(reviewCompoundRiskCandidate(sampleOverviewRisk(),opts).overlap.status,'not-declared');
});

test('437-438 pair denominator partition and source-group distinctions, no inferred probability',()=>{
 for(const shared of [false,true]){
  const r=reviewCompoundRiskCandidate(overlapFixture({shared,missing:true}),overlapOpts).overlap,p=r.pairs[0];
  assert.equal(p.plannedChecks,5);assert.equal(p.comparableChecks,4);assert.equal(p.incompleteChecks,1);
  assert.equal(p.jointActiveChecks+p.oneActiveChecks+p.neitherActiveChecks,p.comparableChecks);
  assert.equal(p.neitherActiveChecks,1);assert.equal(p.oneActiveChecks,0);assert.equal(p.jointActiveShare,0.75);
  assert.equal(p.bothFreshDisjointGroupChecks,shared?0:2);assert.ok(p.bothFreshDisjointGroupChecks<=p.bothFreshDistinctGroupChecks);
  assert.equal(r.independenceVerified,false);assert.equal(r.modelEligible,false);
 }
 const input=overlapFixture();input.records=[];
 const p=reviewCompoundRiskCandidate(input,overlapOpts).overlap.pairs[0];
 assert.equal(p.comparableChecks,0);assert.equal(p.incompleteChecks,p.plannedChecks);assert.equal(p.jointActiveShare,null);
});

test('439-440 sampled joint episodes retain history, distinguish incomplete closure and never certify duration',()=>{
 const open=reviewCompoundRiskCandidate(overlapFixture(),overlapOpts).overlap.pairs[0];
 assert.equal(open.jointEpisodeCount,1);assert.equal(open.longestObservedJointSpanDays,2);
 assert.deepEqual(open.jointEpisodes,[{firstObservedAt:'2024-01-22T22:00:00Z',lastObservedAt:'2024-01-24T22:00:00Z',checks:3,observedSpanDays:2,nextCheckAt:null,closureReason:'open-at-last-check',continuousDurationVerified:false}]);
 const closed=reviewCompoundRiskCandidate(overlapFixture({missing:true}),overlapOpts).overlap.pairs[0];
 assert.equal(closed.jointEpisodeCount,1);assert.equal(closed.currentConsecutiveJointChecks,0);assert.equal(closed.jointEpisodes[0].closureReason,'incomplete-check');assert.equal(closed.jointEpisodes[0].nextCheckAt,'2024-01-25T22:00:00Z');assert.equal(closed.jointEpisodes[0].lastObservedAt,'2024-01-24T22:00:00Z');assert.equal(closed.longestObservedJointSpanDays,2);
 assert.equal(closed.jointEpisodes.reduce((n,e)=>n+e.checks,0),closed.jointActiveChecks);
 const p=overlapFixture();p.records=[];const none=reviewCompoundRiskCandidate(p,overlapOpts).overlap.pairs[0];assert.deepEqual(none.jointEpisodes,[]);assert.equal(none.longestObservedJointSpanDays,null);
});


test('441-442 partial active domain is not complete or pair comparable; coverage partitions all domains',()=>{
 const input=overlapFixture();input.directionReview.rules.push({...input.directionReview.rules[0],indicatorId:'I11',sourceId:'demo-missing'});
 const r=reviewCompoundRiskCandidate(input,overlapOpts).overlap,c=r.current,d=c.domains.find(d=>d.id==='R03'),p=r.pairs[0];
 assert.deepEqual(c.coverage,{completeActive:1,completeNoActive:0,partialActive:1,incompleteNoActive:0,undeclared:14});
 assert.equal(Object.values(c.coverage).reduce((a,b)=>a+b,0),16);assert.equal(d.declaredRules,2);assert.equal(d.reviewableRules,1);assert.equal(d.unreviewableRules,1);assert.equal(d.complete,false);assert.equal(d.state,'active');assert.equal(p.comparableChecks,0);assert.equal(p.jointActiveShare,null);assert.equal(p.jointEpisodeCount,0);assert.equal(r.actualAlertsEnabled,false);
 for(const s of r.checkpoints)assert.equal(Object.values(s.coverage).reduce((a,b)=>a+b,0),16);
 const full=reviewCompoundRiskCandidate(overlapFixture(),overlapOpts).overlap.current;assert.deepEqual(full.coverage,{completeActive:2,completeNoActive:0,partialActive:0,incompleteNoActive:0,undeclared:14});
 const missing=overlapFixture();missing.records=[];const empty=reviewCompoundRiskCandidate(missing,overlapOpts).overlap.current;assert.deepEqual(empty.coverage,{completeActive:0,completeNoActive:0,partialActive:0,incompleteNoActive:2,undeclared:14});
});

import {reviewLongCompoundRisk} from '../src/analysis/phase2-long-scenarios.mjs';
test('577 long scenario uses exact same compound review and rejects future or mismatched context',()=>{
 const p=overlapFixture({shared:true,missing:true}),context={ticker:'NDX',baseDate:'2024-01-25',months:3},asOf=p.checkpoints.at(-1).asOf;
 const original=JSON.stringify(p),expected=reviewCompoundRiskCandidate(p,{asOf,consent:true}).overlap;
 const r=reviewLongCompoundRisk(context,p,{consent:true});
 assert.equal(r.asOf,asOf);assert.deepEqual(r.coverage,expected.current.coverage);
 assert.equal(r.pairs[0].jointActiveChecks,3);assert.equal(r.pairs[0].incompleteChecks,1);assert.equal(r.pairs[0].bothFreshDisjointGroupChecks,0);
 assert.equal(r.riskScore,null);assert.equal(r.forecastAdjustment,null);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(p),original);
 assert.throws(()=>reviewLongCompoundRisk(context,p));
 assert.throws(()=>reviewLongCompoundRisk({...context,ticker:'SPX'},p,{consent:true}));
 assert.throws(()=>reviewLongCompoundRisk({...context,baseDate:'2024-01-24'},p,{consent:true}));
 assert.throws(()=>reviewLongCompoundRisk(context,{...p,assessments:[{asOf,recordedAt:'2024-01-26T00:00:00Z'}]},{consent:true}));
 assert.throws(()=>reviewLongCompoundRisk({...context,baseDate:'9999-01-01'},{...p,checkpoints:[{label:'future',asOf:'9999-01-01T00:00:00Z'}]},{consent:true}));
});

test('declared rapid rule reusable without promoting missing, stale or window-exceeded evidence',()=>{const r=reviewCompoundRiskCandidate(fixture(),opts),rule={minIncreasePointsPerDay:1,maxElapsedDays:30};assert.equal(reviewDeclaredRapidRule(r.change).status,'not-declared');const hit=reviewDeclaredRapidRule(r.change,rule);assert.equal(hit.match,true);assert.equal(hit.actualRapidDeterioration,null);assert.equal(hit.modelEligible,false);assert.equal(hit.actualAlertsEnabled,false);assert.equal(reviewDeclaredRapidRule(r.change,{...rule,maxElapsedDays:7}).reason,'elapsed-window-exceeded');assert.equal(reviewDeclaredRapidRule(r.change,{...rule,minIncreasePointsPerDay:2}).match,false);const stale=reviewCompoundRiskCandidate(fixture(),{...opts,asOf:'2024-05-01T00:00:00Z'});assert.equal(reviewDeclaredRapidRule(stale.change,rule).reason,'stale-snapshot');for(const bad of [{minIncreasePointsPerDay:0,maxElapsedDays:1},{minIncreasePointsPerDay:1,maxElapsedDays:1.5},{minIncreasePointsPerDay:1,maxElapsedDays:31},{...rule,other:true}])assert.throws(()=>reviewDeclaredRapidRule(r.change,bad));});

test('806 current domain persistence prioritizes complete active periods with separate fresh checks; excludes R03',()=>{
 const p=overlapFixture(),context={ticker:'NDX',baseDate:'2024-01-24',months:3};
 const out=reviewLongCompoundRisk(context,p,{consent:true}).domainPersistence;
 assert.equal(out.status,'research-only');assert.deepEqual(out.excludedDomainIds,['R03']);assert.equal(out.rows.length,15);assert.equal(out.rows.some(x=>x.domainId==='R03'),false);
 const d=out.rows[0];assert.equal(d.domainId,'R04');assert.equal(d.priorityEligible,true);assert.equal(d.current.checks,3);assert.equal(d.current.freshChecks,2);assert.equal(d.current.observedSpanDays,2);assert.equal(d.current.freshSpanDays,2);assert.equal(d.latestNewObservation,true);assert.equal(d.current.continuousDurationVerified,false);assert.equal(out.riskRanking,false);assert.equal(out.modelEligible,false);assert.equal(out.rows.find(x=>x.domainId==='R01').state,'undeclared');
 const reused=overlapFixture();reused.records=reused.records.filter(x=>x.observationDate!=='2024-01-24');
 const q=reviewLongCompoundRisk(context,reused,{consent:true}).domainPersistence.rows.find(x=>x.domainId==='R04');assert.equal(q.current.checks,3);assert.equal(q.current.freshChecks,1);assert.equal(q.current.freshSpanDays,null);assert.equal(q.priorityEligible,false);assert.equal(q.latestNewObservation,false);
});
test('806 missing checkpoint closes domain episode; partial active remains insufficient and is never prioritized',()=>{
 const p=overlapFixture({missing:true}),context={ticker:'NDX',baseDate:'2024-01-25',months:3};
 const r=reviewLongCompoundRisk(context,p,{consent:true}).domainPersistence.rows.find(x=>x.domainId==='R04');
 assert.equal(r.state,'incomplete');assert.equal(r.current,null);assert.equal(r.comparableChecks,4);assert.equal(r.incompleteChecks,1);assert.equal(r.priorityEligible,false);assert.equal(r.episodes[0].closureReason,'incomplete-check');assert.equal(r.episodes[0].nextCheckAt,'2024-01-25T22:00:00Z');
 const q=overlapFixture();q.directionReview.rules.push({...q.directionReview.rules[1],indicatorId:'I14',sourceId:'unbound'});
 const dq=reviewLongCompoundRisk({...context,baseDate:'2024-01-24'},q,{consent:true}).domainPersistence.rows.find(x=>x.domainId==='R04');
 assert.equal(dq.state,'incomplete');assert.equal(dq.current,null);assert.equal(dq.priorityEligible,false);assert.equal(dq.comparableChecks,0);assert.deepEqual(dq.episodes,[]);
 const f=sampleOverviewRisk();const z=reviewLongCompoundRisk({ticker:'NDX',baseDate:'2024-04-02',months:3},f,{consent:true}).domainPersistence;assert.equal(z.status,'not-declared');assert.deepEqual(z.rows,[]);
});

import {currentDomainEvidence} from '../src/analysis/phase2-long-domain-persistence.mjs';
function domainEvidenceFixture(){
 const p=overlapFixture();
 for(const b of [...p.bindings,...p.records])if(b.seriesId==='I10'){b.seriesId='I08';b.sourceId='demo-rate';}
 Object.assign(p.directionReview.rules[0],{indicatorId:'I08',sourceId:'demo-rate'});
 return reviewCompoundRiskCandidate(p,overlapOpts).overlap;
}
test('active domain peer counts restrict fresh evidence to current complete sample',()=>{
 const o=domainEvidenceFixture(),rows=currentDomainEvidence(o);
 assert.deepEqual(rows.map(r=>r.domainId),['R02','R04']);
 const [r]=rows;assert.equal(r.trace.length,3);assert.equal(r.current.freshChecks,2);
 assert.deepEqual(r.throughout,['I08']);assert.equal(r.maxGapDays,1);
 const [peer]=r.peers;assert.deepEqual([peer.eligible,peer.joint,peer.fresh,peer.unknown],[3,3,2,0]);
 assert.deepEqual(currentDomainEvidence(reviewCompoundRiskCandidate(overlapFixture(),overlapOpts).overlap)[0].peers,[]);
});
test('active rule rotation is not continuous evidence for one indicator; incomplete checks break the run',()=>{
 const o=domainEvidenceFixture(),point=(k,id)=>o.checkpoints[k].domains.find(d=>d.id===id);
 point(2,'R02').activeIndicators=['I07'];
 point(2,'R04').complete=false;
 const rows=currentDomainEvidence(o),a=rows.find(r=>r.domainId==='R02'),b=rows.find(r=>r.domainId==='R04');
 assert.deepEqual(a.throughout,[]);assert.equal(a.peers[0].unknown,1);
 assert.equal(b.trace.length,1);assert.equal(b.priorityEligible,false);
 assert.equal(b.maxGapDays,null);assert.equal(b.peers[0].eligible,1);
});
test('25-51 compare both rates against one rule without treating an omitted earlier interval as a new breach',()=>{
 const rule={minIncreasePointsPerDay:1,maxElapsedDays:30};
 const {change}=reviewCompoundRiskCandidate(fixture(),opts);
 assert.equal(change.previousElapsedDays,31);
 assert.equal(reviewDeclaredRapidRule(change,rule).transition,null);
 for(const [prior,current,expected] of [[1,1,'continued'],[0,1,'entered'],[1,-1,'exited'],[-1,0,'outside']]){
  const r=reviewDeclaredRapidRule({...change,previousElapsedDays:30,previousScoreChangePerCalendarDay:prior,scoreChangePerCalendarDay:current},rule);
  assert.equal(r.transition,expected);assert.equal(r.actualAlertsEnabled,false);
 }
 assert.equal(reviewDeclaredRapidRule({...change,elapsedDays:31},rule).transition,null);
});
test('25-52 new support alone determines group count and shared sources never imply independence',()=>{
 const p=fixture(),run=()=>reviewCompoundRiskCandidate(p,opts).supportOverlap;
 const x=run();assert.equal(x.groupCount,1);
 assert.deepEqual(x.pairs,[{left:'R03',right:'R04',shared:1,relation:'same'}]);
 for(const r of p.records)if(r.seriesId==='I13')r.evidenceRef='separate';
 const y=run();assert.equal(y.groupCount,2);assert.equal(y.pairs[0].relation,'disjoint');
 assert.equal(y.independenceVerified,false);
 p.records.reverse();assert.deepEqual(run(),y);
 p.assessments.at(-1).support.pop();
 assert.equal(run().groupCount,1);assert.deepEqual(run().pairs,[]);
});

test('25-52 and 25-57 joint entries require distinct source chains and releases require fresh exits',()=>{
 const inspect=p=>reviewCompoundRiskCandidate(p,overlapOpts).overlap.transitions;
 for(const shared of [true,false]){
  const p=overlapFixture({shared});p.checkpoints.length=2;
  const t=inspect(p);assert.equal(t.entered.length,2);
  assert.equal(t.sourceGroups,shared?1:2);assert.equal(t.disjointPairs.length,shared?0:1);
 }
 const p=overlapFixture();
 assert.equal(inspect(p).entered.length,0);
 for(const x of p.records)if(x.observationDate==='2024-01-24')x.value=0;
 assert.equal(inspect(p).released.length,2);
 p.records.at(-1).value=null;assert.equal(inspect(p).released.length,1);
 p.checkpoints.pop();assert.equal(inspect(p).released.length,0);
});
