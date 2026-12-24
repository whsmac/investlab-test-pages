import test from 'node:test';import assert from 'node:assert/strict';import {researchRiskLevel,reviewOverviewRisk,sampleOverviewRisk,orderRiskDomains,reviewIndexRiskPair} from '../src/analysis/overview-risk-review.mjs';
const opts={consent:true,now:'2024-04-03T00:00:00Z'};
test('approved research score intervals only, missing not normal',()=>{assert.deepEqual([0,19.9,20,40,60,80,100,null,101].map(researchRiskLevel),['정상','정상','관심','주의','경고','심각','심각','판단 보류','판단 보류']);});
test('three month declared history, gap and actual state withheld',()=>{const r=reviewOverviewRisk(sampleOverviewRisk(),opts);assert.equal(r.history.length,4);assert.equal(r.history[2].score,null);assert.equal(r.current.level,'주의');assert.equal(r.actualLevel,'판단 보류');assert.equal(r.actualIssuedAt,null);assert.equal(r.actualAlertsEnabled,false);assert.equal(r.latest.domains.length,16);assert.equal(r.latest.indicators.length,40);assert.equal(r.consecutiveRecordedChecks,1);});
test('future or missing evidence, conflicting and stale observations blocked',()=>{const p=sampleOverviewRisk();assert.throws(()=>reviewOverviewRisk(p,{...opts,consent:false}));assert.throws(()=>reviewOverviewRisk(p,{...opts,now:'2024-01-01T00:00:00Z'}));p.assessments[0].counter=[];assert.throws(()=>reviewOverviewRisk(p,opts));const q=sampleOverviewRisk();q.records[0].firstAvailableVerified=false;assert.throws(()=>reviewOverviewRisk(q,opts));const s=sampleOverviewRisk();s.assessments.push(s.assessments[0]);assert.throws(()=>reviewOverviewRisk(s,opts));});
test('latest missing assessment not replaced with older level and no raw direction promotion',()=>{const p=sampleOverviewRisk();p.assessments.pop();const r=reviewOverviewRisk(p,opts);assert.equal(r.current.level,'판단 보류');assert.equal(r.current.score,null);assert.equal(r.consecutiveRecordedChecks,0);assert.ok(r.latest.indicators.every(i=>i.riskDirection===null&&i.modelEligible===false));});

import {CORE_INDICATORS,RISK_DOMAINS} from '../src/analysis/phase2-core-indicators.mjs';
import {RISK_COMPONENT_FORMAT,RISK_COMPONENT_WEIGHTS} from '../src/analysis/phase2-risk-component-review.mjs';
function componentFixture(){const p=sampleOverviewRisk(),asOf=p.checkpoints.at(-1).asOf;p.assessments=[];p.bindings=CORE_INDICATORS.map(i=>({seriesId:i.id,sourceId:'synthetic-'+i.id,unit:'fixture',maxAgeDays:100}));p.records=CORE_INDICATORS.flatMap(i=>p.checkpoints.map((c,j)=>({seriesId:i.id,sourceId:'synthetic-'+i.id,versionId:'fixture',value:j*j,observationDate:c.asOf.slice(0,10),publishedAt:c.asOf,availableAt:c.asOf,evidenceRef:'synthetic-'+i.id,firstAvailableVerified:true})));p.componentReview={format:RISK_COMPONENT_FORMAT,ticker:p.ticker,asOf,recordedAt:asOf,method:'synthetic normalized declaration only',domains:RISK_DOMAINS.map((d,j)=>{const i=CORE_INDICATORS.find(i=>i.domainId===d.id).id;return {domainId:d.id,components:{level:100-j*5,speed:80,acceleration:60,duration:40,cooccurrence:20},support:[{indicatorId:i,note:'synthetic support'}],counter:[{indicatorId:i,note:'synthetic counter'}]};})};return p;}
test('approved weights and complete synthetic comparison only; no actual score or promotion',()=>{const p=componentFixture(),r=reviewOverviewRisk(p,opts),v=r.componentReview;assert.deepEqual(RISK_COMPONENT_WEIGHTS,{level:30,speed:25,acceleration:15,duration:15,cooccurrence:15});assert.equal(v.comparableCount,16);assert.equal(v.topFive.length,5);assert.deepEqual(v.topFive.map(x=>x.id),['R01','R02','R03','R04','R05']);assert.equal(v.topFive[0].researchScore,68);assert.equal(v.actualRiskScore,null);assert.equal(v.actualRanking,null);assert.equal(v.modelEligible,false);assert.equal(r.actualLevel,'판단 보류');assert.ok(r.latest.domains.every(d=>d.riskScore===null));});
test('missing component, stale evidence, missing history and tied boundary withhold top five',()=>{for(const alter of [p=>p.componentReview.domains[0].components.speed=null,p=>p.componentReview.domains[0].counter=[],p=>p.records=p.records.filter(r=>r.seriesId!=='I01'),p=>p.records=p.records.filter(r=>r.seriesId!=='I01'||r.observationDate==='2024-04-02')]){const p=componentFixture();alter(p);const v=reviewOverviewRisk(p,opts).componentReview;assert.equal(v.comparableCount,15);assert.deepEqual(v.topFive,[]);assert.equal(v.domains[0].researchScore,null);}const p=componentFixture();p.componentReview.domains[5].components.level=p.componentReview.domains[4].components.level;const v=reviewOverviewRisk(p,opts).componentReview;assert.equal(v.boundaryTie,true);assert.deepEqual(v.topFive,[]);});
test('no declaration, wrong ticker, invalid component or foreign indicator do not create ranking',()=>{assert.equal(reviewOverviewRisk(sampleOverviewRisk(),opts).componentReview.status,'not-declared');for(const alter of [p=>p.componentReview.ticker='SPX',p=>p.componentReview.domains[0].components.speed=101,p=>p.componentReview.domains[0].support[0].indicatorId='I40',p=>p.componentReview.recordedAt='2025-01-01T00:00:00Z']){const p=componentFixture();alter(p);assert.throws(()=>reviewOverviewRisk(p,opts));}});

import {INDICATOR_DIRECTION_FORMAT} from '../src/analysis/phase2-indicator-direction-review.mjs';
function directionFixture(){const p=sampleOverviewRisk(),date=i=>new Date(Date.UTC(2024,0,i)).toISOString().slice(0,10),at=i=>date(i)+'T22:00:00Z';p.checkpoints=[21,22,23,24,25].map(i=>({label:date(i),asOf:at(i)}));p.records=Array.from({length:24},(_,j)=>{const i=j+1;return {seriesId:'I10',sourceId:'synthetic-vix',versionId:'v1',value:i===24?0:i,observationDate:date(i),publishedAt:at(i),availableAt:at(i),evidenceRef:'synthetic-'+i,firstAvailableVerified:true};}).filter(x=>x.observationDate!==date(23));p.bindings=[{seriesId:'I10',sourceId:'synthetic-vix',unit:'fixture',maxAgeDays:5}];p.assessments=[];p.directionReview={format:INDICATOR_DIRECTION_FORMAT,ticker:'NDX',recordedAt:at(20),rules:[{indicatorId:'I10',sourceId:'synthetic-vix',unit:'fixture',orientation:'high',baseline:'pooled',enterPercentile:90,exitPercentile:70,minObservations:2,maxGapDays:5,rationale:'synthetic hypothesis'}]};return p;}
test('declared percentile rule counts only distinct observations, releases with hysteresis, no live risk',()=>{const p=directionFixture(),v=reviewOverviewRisk(p,opts).directionReview;const points=v.rules[0].points;assert.deepEqual(points.map(x=>x.state),['candidate','active','active','released','released']);assert.deepEqual(points.map(x=>x.distinctObservationCount),[1,2,2,0,0]);assert.equal(points[2].reason,'same-observation-not-counted');assert.equal(points[0].orientedPercentile,100);assert.equal(points[3].orientedPercentile,0);assert.equal(v.actualRiskDirection,null);assert.equal(v.modelEligible,false);assert.equal(v.actualAlertsEnabled,false);});
test('low orientation, stale gap and revised same observation do not fabricate continuity',()=>{let p=directionFixture();p.directionReview.rules[0].orientation='low';let points=reviewOverviewRisk(p,opts).directionReview.rules[0].points;assert.equal(points[0].orientedPercentile,0);assert.equal(points[3].state,'candidate');p=directionFixture();p.bindings[0].maxAgeDays=0;points=reviewOverviewRisk(p,opts).directionReview.rules[0].points;assert.equal(points[2].state,'unknown');assert.equal(points[2].distinctObservationCount,0);p=directionFixture();const row=p.records.find(r=>r.observationDate==='2024-01-22');p.records.push({...row,versionId:'v2',value:23,publishedAt:'2024-01-23T22:00:00Z',availableAt:'2024-01-23T22:00:00Z'});points=reviewOverviewRisk(p,opts).directionReview.rules[0].points;assert.equal(points[2].reason,'revised-or-nonadvancing');assert.equal(points[2].state,'unknown');});
test('direction rules are optional, scoped and declared before first checkpoint',()=>{assert.equal(reviewOverviewRisk(sampleOverviewRisk(),opts).directionReview.status,'not-declared');for(const alter of [p=>p.directionReview.ticker='SPX',p=>p.directionReview.recordedAt=p.checkpoints[0].asOf,p=>p.directionReview.rules[0].exitPercentile=95,p=>p.directionReview.rules[0].baseline='sameCalendarMonth']){const p=directionFixture();alter(p);assert.throws(()=>reviewOverviewRisk(p,opts));}const p=directionFixture();p.directionReview.rules[0].sourceId='other';assert.ok(reviewOverviewRisk(p,opts).directionReview.rules[0].points.every(x=>x.state==='unknown'));});

test('domain display order covers all 16, preserves inputs and leaves missing declared scores last',()=>{const p=componentFixture();p.componentReview.domains[0].components.speed=null;const r=reviewOverviewRisk(p,opts),ds=r.latest.domains,cr=r.componentReview.domains,original=ds.map(d=>d.id),sorted=orderRiskDomains(ds,cr,'declared-score');assert.equal(sorted.length,16);assert.equal(new Set(sorted.map(d=>d.id)).size,16);assert.equal(sorted[0].id,'R02');assert.equal(sorted.at(-1).id,'R01');assert.deepEqual(ds.map(d=>d.id),original);assert.deepEqual(orderRiskDomains(ds,cr,'registry').map(d=>d.id),original);assert.deepEqual(r.componentReview.topFive,[]);assert.throws(()=>orderRiskDomains(ds,cr,'actual-risk'));const sample=reviewOverviewRisk(sampleOverviewRisk(),opts);const coverage=orderRiskDomains(sample.latest.domains,sample.componentReview.domains,'coverage');assert.ok(coverage[0].availableForReview>0);assert.ok(coverage.at(-1).availableForReview===0);assert.deepEqual(orderRiskDomains(sample.latest.domains,sample.componentReview.domains,'declared-score').map(d=>d.id),sample.latest.domains.map(d=>d.id));});

 test('indicator history is as-of, source scoped and keeps stale, missing and revised records distinct',()=>{const p=sampleOverviewRisk();p.assessments=[];p.records=p.records.filter(r=>!(r.seriesId==='I10'&&r.observationDate==='2024-02-02'));const original=p.records.find(r=>r.seriesId==='I10'&&r.observationDate==='2024-03-04');p.records.push({...original,versionId:'v2',value:null,publishedAt:'2024-04-02T22:00:00Z',availableAt:'2024-04-02T22:00:00Z'});p.records=p.records.filter(r=>!(r.seriesId==='I10'&&r.observationDate==='2024-04-02'));const r=reviewOverviewRisk(p,opts),points=r.indicatorHistory.find(i=>i.id==='I10').points;assert.equal(r.indicatorHistory.length,40);assert.deepEqual(points.map(x=>x.value),[18,null,30,null]);assert.deepEqual(points.map(x=>x.status),['available-for-review','stale-observation','available-for-review','latest-unusable']);assert.equal(points[1].recordedValue,18);assert.equal(points[1].observationDate,'2024-01-02');assert.equal(points[2].versionId,'fixture-1');assert.equal(points[2].publishedAt,'2024-03-04T22:00:00Z');assert.equal(points[3].recordedValue,null);assert.equal(points[3].evidenceRef,null);assert.ok(points.every(x=>!x.sourceVerified));assert.ok(r.indicatorHistory.find(i=>i.id==='I11').points.every(x=>x.value===null&&x.status==='unbound-source'));assert.equal(r.actualLevel,'판단 보류');});

test('indicator episodes distinguish repeated observations, confirmed exits, reentry and unconfirmed candidates',()=>{const p=directionFixture(),date=i=>new Date(Date.UTC(2024,0,i)).toISOString().slice(0,10),at=i=>date(i)+'T22:00:00Z';p.checkpoints=[21,22,23,24,25,26,27,28,29,30,31,32].map(i=>({label:date(i),asOf:at(i)}));for(const [i,value] of [[26,100],[27,101],[28,0],[29,102],[30,0],[31,103],[32,104]])p.records.push({seriesId:'I10',sourceId:'synthetic-vix',versionId:'v1',value,observationDate:date(i),publishedAt:at(i),availableAt:at(i),evidenceRef:'synthetic-'+i,firstAvailableVerified:true});const v=reviewOverviewRisk(p,{consent:true,now:at(32)}).directionReview.rules[0].episodeReview;assert.equal(v.activatedCount,3);assert.equal(v.observedReleaseCount,2);assert.equal(v.reentryAfterObservedReleaseCount,2);assert.equal(v.entryNotConfirmedCount,1);assert.equal(v.interruptedCount,0);assert.deepEqual(v.episodes.map(e=>e.closureReason),['exit-observed','exit-observed','entry-not-confirmed','open-at-last-check']);assert.equal(v.episodes[0].distinctObservations,2);assert.equal(v.episodes[0].checks,3);assert.equal(v.episodes[0].closureObservationDate,date(24));assert.equal(v.episodes[1].previousReleaseAt,at(24));assert.equal(v.episodes[3].previousReleaseAt,at(28));assert.ok(v.episodes.every(e=>!e.continuousDurationVerified));assert.equal(v.actualRiskReleaseVerified,false);});
test('missing, revised, checkpoint and observation gaps interrupt active episode without release',()=>{for(const alter of [p=>{p.bindings[0].maxAgeDays=0;},p=>{let r=p.records.find(r=>r.observationDate==='2024-01-22');p.records.push({...r,versionId:'v2',value:23,publishedAt:'2024-01-23T22:00:00Z',availableAt:'2024-01-23T22:00:00Z'});},p=>{p.directionReview.rules[0].maxGapDays=1;p.checkpoints=p.checkpoints.filter(c=>!c.asOf.includes('2024-01-23'));},p=>{p.directionReview.rules[0].maxGapDays=1;}]){const p=directionFixture();alter(p);const v=reviewOverviewRisk(p,opts).directionReview.rules[0].episodeReview;assert.equal(v.activatedCount,1);assert.equal(v.observedReleaseCount,0);assert.equal(v.reentryAfterObservedReleaseCount,0);assert.equal(v.interruptedCount,1);assert.equal(v.episodes[0].closureObservationDate,null);assert.ok(['unavailable-or-incomparable','revised-or-nonadvancing','checkpoint-gap','observation-gap'].includes(v.episodes[0].closureReason));}});
test('observed release followed by unknown interval does not establish reentry continuity',()=>{const p=directionFixture(),date=i=>new Date(Date.UTC(2024,0,i)).toISOString().slice(0,10),at=i=>date(i)+'T22:00:00Z';p.bindings[0].maxAgeDays=1;p.checkpoints=[21,22,24,25,26,27,28].map(i=>({label:date(i),asOf:at(i)}));for(const [i,value] of [[27,100],[28,101]])p.records.push({seriesId:'I10',sourceId:'synthetic-vix',versionId:'v1',value,observationDate:date(i),publishedAt:at(i),availableAt:at(i),evidenceRef:'synthetic-'+i,firstAvailableVerified:true});const rule=reviewOverviewRisk(p,{consent:true,now:at(28)}).directionReview.rules[0];assert.equal(rule.points[4].state,'unknown');assert.equal(rule.episodeReview.activatedCount,2);assert.equal(rule.episodeReview.observedReleaseCount,1);assert.equal(rule.episodeReview.reentryAfterObservedReleaseCount,0);assert.equal(rule.episodeReview.episodes[1].previousReleaseAt,null);});

test('evidence completeness is independent of a declared score and never a confidence estimate',()=>{
 const p=sampleOverviewRisk();const first=reviewOverviewRisk(p,opts).confidenceEvidence;
 assert.deepEqual(first.states,{'available-for-review':2,'stale-observation':0,'unbound-source':38,'latest-unusable':0,'no-eligible-vintage':0});
 assert.deepEqual(first.domains,{total:16,complete:0,partial:2,none:14});
 assert.deepEqual(first.historicalEvidence,{checkpoints:4,declaredAssessments:3,availableWithRate:2,availableWithAcceleration:2});
 assert.deepEqual(first.declaredEvidence,{latestAssessmentRecorded:true,supportCount:1,counterCount:1,uniqueIndicators:2,sharedIndicatorCount:0});
 p.assessments.at(-1).score=99;assert.deepEqual(reviewOverviewRisk(p,opts).confidenceEvidence,first);
 p.assessments.at(-1).counter=[{indicatorId:'I10',note:'same indicator counter'}];
 const shared=reviewOverviewRisk(p,opts).confidenceEvidence;assert.equal(shared.declaredEvidence.uniqueIndicators,1);assert.equal(shared.declaredEvidence.sharedIndicatorCount,1);
 const full=reviewOverviewRisk(componentFixture(),opts).confidenceEvidence;assert.equal(full.states['available-for-review'],40);assert.equal(full.domains.complete,16);assert.equal(full.componentComparableDomains,16);
 for(const v of [first,shared,full]){assert.equal(v.confidenceStatus,'unvalidated');assert.equal(v.actualConfidence,null);assert.equal(v.actualConfidenceScore,null);assert.equal(v.sourceVerified,false);assert.equal(v.calibrated,false);assert.equal(v.modelEligible,false);}
});
test('evidence status partition includes stale, latest unusable and no eligible data without borrowing other index',()=>{
 const p=sampleOverviewRisk();p.ticker='SPX';p.assessments=[];
 p.records=p.records.filter(r=>!(r.seriesId==='I08'&&r.observationDate==='2024-04-02'));
 p.records.find(r=>r.seriesId==='I10'&&r.observationDate==='2024-04-02').value=null;
 p.bindings.push({seriesId:'I11',sourceId:'missing',unit:'points',maxAgeDays:5});
 const e=reviewOverviewRisk(p,opts).confidenceEvidence;
 assert.equal(e.ticker,'SPX');assert.deepEqual(e.states,{'available-for-review':0,'stale-observation':1,'unbound-source':37,'latest-unusable':1,'no-eligible-vintage':1});
 assert.equal(Object.values(e.states).reduce((a,b)=>a+b,0),40);assert.equal(e.domains.none,16);
 assert.equal(e.declaredEvidence.latestAssessmentRecorded,false);assert.equal(e.historicalEvidence.declaredAssessments,0);assert.equal(e.actualConfidence,null);
 assert.equal(reviewOverviewRisk(sampleOverviewRisk(),opts).confidenceEvidence.ticker,'NDX');
});

test('831 separate exact-index review with aligned timestamp and shared declared observations, never combines scores',()=>{const a=componentFixture(),b=structuredClone(a);b.ticker='SPX';b.componentReview.ticker='SPX';b.componentReview.domains.reverse().forEach((d,i)=>d.components.level=100-i*5);const r=reviewIndexRiskPair([b,a],opts);assert.equal(r.aligned,true);assert.deepEqual(r.reviews.map(x=>x.ticker),['NDX','SPX']);assert.deepEqual(r.reviews[0].componentReview.topFive.map(x=>x.id),['R01','R02','R03','R04','R05']);assert.deepEqual(r.reviews[1].componentReview.topFive.map(x=>x.id),['R16','R15','R14','R13','R12']);assert.equal(r.shared.length,40);assert.equal(r.actualCombinedScore,null);assert.equal(r.sourceIndependenceVerified,false);assert.equal(r.actualAlertsEnabled,false);});
test('831 index duplication and missing consent fail; mismatched as-of remains separate and differing values flagged',()=>{const a=sampleOverviewRisk(),b=structuredClone(a);b.ticker='SPX';assert.throws(()=>reviewIndexRiskPair([a,a],opts));assert.throws(()=>reviewIndexRiskPair([a,b],{...opts,consent:false}));b.records.at(-1).value=99;const r=reviewIndexRiskPair([a,b],opts);assert.equal(r.shared.filter(x=>!x.valuesAgree).length,1);b.checkpoints.pop();b.assessments.pop();const v=reviewIndexRiskPair([a,b],opts);assert.equal(v.aligned,false);assert.deepEqual(v.shared,[]);assert.equal(v.asOf,null);assert.equal(v.actualCombinedScore,null);});

test('same-level runs break at gaps, method changes and late records, not score zero',()=>{
 const p=sampleOverviewRisk(),a=p.assessments.at(-1);
 p.assessments.splice(2,0,{...a,asOf:p.checkpoints[2].asOf,recordedAt:p.checkpoints[2].asOf});
 for(const x of p.assessments)x.score=0;
 const read=()=>reviewOverviewRisk(p,opts);
 let r=read();
 assert.equal(r.consecutiveRecordedChecks,4);
 assert.equal(r.reviewPoints.at(-1).elapsedDays,91);
 assert.equal(r.reviewPoints.at(-1).level,'정상');
 assert.equal(r.actualDurationDays,null);
 a.method='different';
 assert.equal(read().consecutiveRecordedChecks,1);
 a.method=p.assessments[0].method;
 p.assessments[2].recordedAt='2024-03-05T00:00:00Z';
 r=read();
 assert.equal(r.reviewPoints[2].score,null);
 assert.equal(r.reviewPoints[2].level,'판단 보류');
 assert.equal(r.reviewPoints[3].reason,'prior-late');
 assert.equal(r.reviewPoints[3].delta,null);
 assert.equal(r.consecutiveRecordedChecks,1);
 a.recordedAt=opts.now;
 assert.equal(read().consecutiveRecordedChecks,0);
});
test('a three month UTC history clamps to leap day, excluding an earlier assessment',()=>{
 const p=sampleOverviewRisk();
 p.assessments=[];p.records=[];
 p.checkpoints=['2024-02-28','2024-02-29','2024-05-31'].map(label=>({label,asOf:label+'T20:00:00Z'}));
 const r=reviewOverviewRisk(p,{consent:true,now:'2024-06-01T00:00:00Z'});
 assert.deepEqual(r.history.map(x=>x.date),['2024-02-29','2024-05-31']);
 assert.ok(r.reviewPoints.every(x=>x.score===null));
});
test('pair domains partition all 40 indicators and withhold unmatched checkpoint comparisons',()=>{
 const a=sampleOverviewRisk(),b=structuredClone(a);b.ticker='SPX';
 b.records.at(-1).value=99;
 const read=()=>reviewIndexRiskPair([b,a],opts).domainEvidence;
 const ds=read(),rows=ds.flatMap(d=>d.rows);
 assert.equal(ds.length,16);assert.equal(new Set(rows.map(r=>r.id)).size,40);
 assert.equal(rows.filter(i=>i.state==='shared').length,1);
 assert.equal(rows.filter(i=>i.state==='missing').length,38);
 assert.equal(rows.find(i=>i.state==='conflict').spx.value,99);
 b.records.at(-1).versionId='revision';
 assert.equal(read().flatMap(d=>d.rows).filter(i=>i.state==='distinct').length,1);
 b.assessments.pop();b.checkpoints.pop();
 assert.ok(read().every(d=>d.unaligned===d.rows.length&&d.conflicts===0));
});

import {compareDomainDeclarations} from '../src/analysis/overview-risk-review.mjs';
function declarationPair(){
 const current=componentFixture(),prior=structuredClone(current);
 prior.checkpoints.pop();
 prior.componentReview.recordedAt=prior.componentReview.asOf=prior.checkpoints.at(-1).asOf;
 prior.records=prior.records.filter(x=>x.availableAt<=prior.componentReview.asOf);
 return [prior,current];
}
const comparePair=pair=>compareDomainDeclarations(...pair.map(p=>reviewOverviewRisk(p,opts)));
test('two prior declarations show entries, exits and five contributions without promotion',()=>{
 const pair=declarationPair();
 pair[1].componentReview.domains[0].components.level=0;
 const r=comparePair(pair);
 assert.equal(r.rows.length,16);assert.equal(r.actualRanking,null);assert.equal(r.modelEligible,false);
 assert.deepEqual(r.rows.filter(x=>x.membership==='entered').map(x=>x.id),['R06']);
 const d=r.rows.find(x=>x.id==='R01');assert.equal(d.membership,'left');
 assert.equal(d.first,1);assert.equal(d.last,16);assert.equal(d.delta,-30);
 assert.equal(d.components.reduce((sum,c)=>sum+c.delta,0),d.delta);
 assert.equal(r.rows.find(x=>x.id==='R06').delta,0);
});
test('boundary ties, changed methods, backfilled and inconsistent records cannot prove transitions',()=>{
 const tie=declarationPair();tie[0].componentReview.domains[5].components.level=80;
 assert.ok(comparePair(tie).rows.every(x=>x.membership==='withheld'));
 for(const [reason,edit] of [
  ['method',a=>a.componentReview.method='alternate'],
  ['late',(a,b)=>a.componentReview.recordedAt=b.componentReview.asOf],
  ['coverage',a=>a.componentReview.domains[0].components.speed=null],
  ['source',a=>a.bindings[0].unit='other'],
  ['conflict',a=>a.records[2].value=77],
  ['ticker',a=>a.ticker=a.componentReview.ticker='SPX']
 ]){
  const pair=declarationPair();edit(...pair);
  const r=comparePair(pair);assert.equal(r.reason,reason);assert.deepEqual(r.rows,[]);
 }
 assert.equal(comparePair(declarationPair().reverse()).reason,'order');
});

test('same latest close with different prior, revised baseline and metadata remain distinguishable',()=>{
 const a=sampleOverviewRisk(),b=structuredClone(a);b.ticker='SPX';
 const get=()=>reviewIndexRiskPair([a,b],opts).domainEvidence.flatMap(d=>d.rows).find(r=>r.id==='I08');
 assert.deepEqual(get().change,{status:'same-inputs',agree:true});
 const prior=b.records.at(-3);
 prior.value=3;
 assert.deepEqual(get().change,{status:'prior-conflict',agree:false});
 prior.versionId='v2';assert.equal(get().change.status,'prior-version');
 prior.versionId='fixture-1';prior.evidenceRef='separate';
 assert.equal(get().change.status,'prior-metadata');
 b.records.at(-1).publishedAt='2024-04-02T21:00:00Z';
 assert.equal(get().change.status,'latest-metadata');
 b.records.at(-1).publishedAt=b.records.at(-1).availableAt;
 b.records.splice(-3,1);assert.equal(get().change.status,'prior-date');
 b.assessments=b.assessments.slice(-1);
 b.records=b.records.filter(r=>r.seriesId!=='I08'||r.observationDate==='2024-04-02');
 assert.deepEqual(get().change,{status:'missing-prior',agree:null});
 b.records.at(-1).value=12;
 assert.equal(get().change.agree,null);
});
test('a later revision cannot alter the matched earlier inputs, a different cutoff withholds comparison',()=>{
 const a=sampleOverviewRisk(),b=structuredClone(a);b.ticker='SPX';
 const read=()=>reviewIndexRiskPair([a,b],opts).domainEvidence;
 const initial=read();
 b.records.push({...b.records.at(-3),value:1,versionId:'v2',publishedAt:'2024-04-02T23:00:00Z',availableAt:'2024-04-02T23:00:00Z'});
 assert.deepEqual(read(),initial);
 b.checkpoints.pop();b.assessments.pop();
 assert.ok(read().every(d=>!d.opposite&&!d.changedBasis&&d.rows.every(r=>r.change.agree===null)));
});

import {domainWatchLists} from '../src/analysis/overview-risk-review.mjs';
test('14-8 distinct level and speed lists include ties outside top five, hold gaps and retain ranking',()=>{
 const p=componentFixture();
 const review=()=>reviewOverviewRisk(p,opts).componentReview;
 const cr=review(),before=structuredClone(cr);
 const x=domainWatchLists(cr,{level:95,speed:80});
 assert.deepEqual(x.high.map(d=>d.id),['R01','R02']);assert.equal(x.rapid.length,16);assert.equal(x.unique,16);
 assert.equal(x.high[0].band,'경고');assert.deepEqual(cr,before);
 p.componentReview.domains[0].counter=[];
 const missing=domainWatchLists(review(),{level:95,speed:81});
 assert.equal(missing.held,1);assert.equal(missing.unique,1);assert.equal(missing.rapid.length,0);
 for(const speed of [0,NaN,101,'80'])assert.throws(()=>domainWatchLists(cr,{level:50,speed}));
});

const declaredPeriod=()=>({assessmentAsOf:'2024-02-02T22:00:00Z',issuedAt:'2024-02-03T00:00:00Z',through:'2024-02-06T00:00:00Z',recordedAt:'2024-02-06T01:00:00Z',sourceRef:'fixture'});
test('04 declared duration stays separate from point history and issued state',()=>{
 const p=sampleOverviewRisk(),before=reviewOverviewRisk(p,opts);
 assert.deepEqual(before.issuedPeriods,[]);
 p.issuedPeriods=[declaredPeriod()];
 const after=reviewOverviewRisk(p,opts),[x]=after.issuedPeriods;
 assert.equal(x.durationDays,3);assert.equal(x.level,'경고');
 assert.deepEqual(x.counter,p.assessments[1].counter);
 assert.deepEqual(after.reviewPoints,before.reviewPoints);
 assert.equal(after.actualDurationDays,null);assert.equal(after.actualIssuedAt,null);
});
test('04 reject unsupported, conflicting, premature and future declarations',()=>{
 const p=sampleOverviewRisk(),v=declaredPeriod();
 for(const patch of [{sourceRef:''},{through:v.assessmentAsOf},{issuedAt:'2024-02-01T00:00:00Z'},{assessmentAsOf:p.checkpoints[2].asOf},{recordedAt:opts.now},{recordedAt:v.issuedAt}]){
  assert.throws(()=>reviewOverviewRisk({...p,issuedPeriods:[{...v,...patch}]},opts));
 }
 assert.throws(()=>reviewOverviewRisk({...p,issuedPeriods:[v,v]},opts));
 const prior={...v,assessmentAsOf:p.checkpoints[0].asOf,issuedAt:'2024-01-03T00:00:00Z'};
 assert.throws(()=>reviewOverviewRisk({...p,issuedPeriods:[prior,v]},opts));
});
test('pair changes share endpoints and methodology and never bridge unavailable scores',()=>{
 const a=sampleOverviewRisk(),b=structuredClone(a);b.ticker='SPX';
 const read=()=>reviewIndexRiskPair([b,a],opts).pairedHistory;
 const first=read();
 assert.equal(first.compared,1);
 assert.deepEqual(first.rows.map(r=>r.reason),['first',null,'missing','prior-unavailable']);
 for(const [score,kind] of [[0,'opposite'],[25,'one-flat'],[100,'up']]){
  b.assessments[1].score=score;
  assert.equal(read().counts[kind],1);
 }
 b.assessments[1].method='separate';
 assert.equal(read().rows[1].reason,'different-method');
 a.assessments[1].method='separate';
 assert.equal(read().rows[1].reason,'changed-method');
 b.assessments[1].recordedAt='2024-02-02T23:00:00Z';
 assert.equal(read().rows[1].spx.score,null);
 assert.equal(read().rows[1].reason,'late');
 b.checkpoints.pop();b.assessments.pop();assert.equal(read(),null);
});
test('a checkpoint only present on one side breaks pairing, including equal UTC instants in different offsets',()=>{
 const a=sampleOverviewRisk(),b=structuredClone(a);b.ticker='SPX';
 const read=()=>reviewIndexRiskPair([a,b],opts).pairedHistory;
 b.checkpoints[1].asOf=b.assessments[1].asOf='2024-02-02T23:00:00+01:00';
 assert.equal(read().compared,1);
 b.checkpoints.splice(1,0,{asOf:'2024-01-15T22:00:00Z',label:'extra'});
 const r=read();
 assert.equal(r.compared,0);
 assert.deepEqual(r.rows.slice(1,3).map(x=>x.reason),['unmatched','different-start']);
});
import {riskThresholdRuns} from '../src/analysis/overview-risk-review.mjs';
test('separate entry and release levels retain the in-between values and detect only confirmed returns',()=>{
 const read=scores=>riskThresholdRuns(scores.map((score,index)=>({index,score,comparable:index>0})),60,40);
 const x=read([0,60,80,80,40,39,59,60]);
 assert.deepEqual(x.runs.map(v=>[v.entry,v.peak,v.last,v.exit,v.checks]),[['entry',2,4,5,4],['reentry',7,7,null,1]]);
 assert.equal(x.released,1);assert.equal(x.reentries,1);
 assert.equal(read([70]).runs[0].entry,'unknown');
 assert.throws(()=>riskThresholdRuns([],40,60));
});
test('late and missing assessments and method changes break a run without inferring release',()=>{
 const pts=[80,null,80,90,0,60].map((score,index)=>({index,score,comparable:index>3,reason:index===3?'method':'late'}));
 const r=riskThresholdRuns(pts,60,60);
 assert.deepEqual(r.runs.map(v=>v.endReason),['gap','method','released','open']);
 assert.deepEqual(r.runs.map(v=>v.entry),['unknown','unknown','unknown','reentry']);
 assert.equal(r.usable,5);
});

test('confidence separates late declarations and missing assessments without losing detail',()=>{
 const p=sampleOverviewRisk();
 p.assessments.at(-1).recordedAt='2024-04-02T23:00:00Z';
 const r=reviewOverviewRisk(p,opts),e=r.confidenceEvidence;
 assert.deepEqual(e.assessmentTiming,{onTime:2,late:1,missing:1,latest:'late'});
 assert.equal(e.historicalEvidence.declaredAssessments,3);
 assert.deepEqual(e.declaredEvidence,{latestAssessmentRecorded:true,supportCount:0,counterCount:0,uniqueIndicators:0,sharedIndicatorCount:0});
 assert.equal(r.current.assessment.support.length,1);
 p.assessments.pop();
 assert.deepEqual(reviewOverviewRisk(p,opts).confidenceEvidence.assessmentTiming,{onTime:2,late:0,missing:2,latest:'missing'});
 assert.deepEqual(reviewOverviewRisk(sampleOverviewRisk(),opts).confidenceEvidence.assessmentTiming,{onTime:3,late:0,missing:1,latest:'on-time'});
});

test('14-1/6 independent rank movements and dual-role evidence counted only once',()=>{
 const pair=declarationPair();
 pair[1].componentReview.domains[0].components.level=0;
 const r=comparePair(pair),entrant=r.rows.find(x=>x.id==='R06');
 assert.equal(entrant.rankOnly,true);
 assert.equal(r.rows.find(x=>x.id==='R01').rankOnly,false);
 const evidence=r.rows.flatMap(x=>x.evidence);
 assert.equal(new Set(evidence.map(x=>x.id)).size,CORE_INDICATORS.length);
 assert.equal(evidence.length,CORE_INDICATORS.length);
 assert.ok(evidence.every(x=>x.status==='new-date'));
 assert.ok(entrant.evidence.some(x=>x.toRole==='both'));
});
test('14-1/6 revised version and unchanged observation never count as fresh dates',()=>{
 const pair=declarationPair(),[a,b]=pair;
 const previous=a.componentReview.asOf,latest=b.componentReview.asOf;
 b.records=b.records.filter(x=>x.availableAt!==latest);
 const old=a.records.find(x=>x.availableAt===previous);
 b.records.push({...old,versionId:'changed',value:50,publishedAt:latest,availableAt:latest});
 const rows=comparePair(pair).rows.flatMap(x=>x.evidence);
 assert.equal(rows.filter(x=>x.status==='same').length,CORE_INDICATORS.length-1);
 const edit=rows.find(x=>x.id===old.seriesId);
 assert.equal(edit.status,'revision');
 assert.equal(edit.before.date,edit.after.date);
 assert.equal(edit.after.version,'changed');
});

import {domainRiseHistory} from '../src/analysis/overview-risk-review.mjs';
function risePacket(at,levels){
 const p=componentFixture();
 p.checkpoints=p.checkpoints.filter(c=>c.asOf<at);
 p.checkpoints.push({label:'check',asOf:at});
 p.records=p.records.filter(v=>v.availableAt<=at);
 p.componentReview.asOf=p.componentReview.recordedAt=at;
 levels.forEach((n,i)=>p.componentReview.domains[i].components.level=n);
 return p;
}
const risePackets=()=>[risePacket('2024-03-04T22:00:00Z',[10,40,30]),risePacket('2024-03-06T22:00:00Z',[20,30,40]),risePacket('2024-04-02T22:00:00Z',[40,80,40])];
const riseReview=ps=>domainRiseHistory(ps.slice(0,-1).map(p=>reviewOverviewRisk(p,opts)),reviewOverviewRisk(ps.at(-1),opts));
test('22-8 sorts inputs and uses actual elapsed time, separating repeated evidence',()=>{
 const [a,b,c]=risePackets(),x=riseReview([b,a,c]);
 assert.equal(x.rows.length,16);
 const [first,second]=x.rows;
 assert.equal(first.id,'R01');assert.equal(first.days,29);assert.equal(first.gain,9);
 assert.equal(first.rate,9/29);assert.equal(first.intervals[0].rate,1.5);
 assert.equal(first.withoutNewDates,1);assert.equal(first.count,2);
 assert.deepEqual(first.peers.map(p=>[p.id,p.times]),[['R02',1],['R03',1]]);
 assert.equal(second.days,27);assert.equal(second.count,1);
 assert.equal(x.rows.find(d=>d.id==='R03').rate,null);
 assert.equal(x.actualRanking,null);assert.equal(x.modelEligible,false);
});
test('22-8 never skips a bad middle checkpoint or silently changes the endpoint',()=>{
 const [a,b,c]=risePackets();
 assert.equal(riseReview([a,b,b]).reason,'order');
 assert.equal(riseReview([a,c,b]).reason,'order');
 assert.equal(riseReview([a,c]).reason,'count');
 for(const [reason,modify] of [
  ['coverage',p=>p.componentReview.domains.pop()],
  ['method',p=>p.componentReview.method='other'],
  ['delayed',p=>p.componentReview.recordedAt='2024-03-07T00:00:00Z'],
  ['source',p=>p.bindings[0].unit='other'],
  ['conflict',p=>p.records[2].value++]
 ]){
  const middle=structuredClone(b);modify(middle);
  const x=riseReview([a,middle,c]);assert.equal(x.reason,reason);assert.deepEqual(x.rows,[]);
 }
});
test('22-8 checks repeated version across nonadjacent files',()=>{
 const ps=risePackets();ps[1].records[2].versionId='revision';ps[2].records[2].value++;
 assert.equal(riseReview(ps).reason,'conflict');
});
