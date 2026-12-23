import test from 'node:test';import assert from 'node:assert/strict';
import {reviewRegimeHistory,readRegimePacket,REGIME_GROUNDS,buildRegimeConcept,REGIME_STRATEGY_TOPICS,compareRegimeMarketDirection} from '../src/analysis/phase2-regime-review.mjs';
const date=d=>'2024-01-'+String(d).padStart(2,'0')+'T12:00:00Z';
const row=(d,score,candidate='growth',extra={})=>({id:'r'+d,ticker:'NDX',asOf:date(d),methodVersion:'fixture-v1',candidate,riskScore:score,evidence:[],...extra});
const options={ticker:'NDX',asOf:date(30),methodVersion:'fixture-v1'};
const view=(r,o={})=>reviewRegimeHistory(r,{...options,...o});
test('same level, opposite risk direction, no confirmed regime',()=>{const a=view([row(1,25),row(11,65)]),b=view([row(1,95),row(11,65)]);assert.equal(a.riskDirection,'worsening');assert.equal(b.riskDirection,'improving');assert.equal(a.riskChangePerDay,4);assert.equal(b.riskChangePerDay,-3);assert.equal(a.confirmedRegime,null);assert.equal(a.modelEligible,false);});
test('duration and change in rate from comparable supplied snapshots',()=>{const a=view([row(1,20),row(6,30),row(16,60,'slowing')]);assert.equal(a.riskChangePerDay,3);assert.equal(a.priorRiskChangePerDay,2);assert.equal(a.rateChange,1);assert.equal(a.observedDirectionSpanDays,15);assert.equal(a.observedCandidateSpanDays,0);assert.equal(a.transitionObserved,true);assert.equal(a.transitionForecast,null);});
test('missing score breaks comparison; scope, method and future exclusion',()=>{const a=view([row(1,20),row(6,null),row(16,60),row(20,99,'growth',{methodVersion:'other'}),row(25,50,'growth',{ticker:'SPX'})]);assert.equal(a.riskChange,null);assert.equal(a.records.length,3);assert.equal(view([row(1,20),row(16,60)],{asOf:date(10)}).riskScore,20);assert.equal(view([]).reviewState,'no-data');});
test('eight grounds missing and contradictory evidence remain uncertain',()=>{const e=(ground,direction)=>({ground,direction,publishedAt:date(1),availableAt:date(2),source:'synthetic source',note:'fixture opinion'});const a=view([row(6,40,'growth',{evidence:[e('earnings','improving'),e('credit','worsening')]})]);assert.equal(REGIME_GROUNDS.length,8);assert.equal(a.counts.missing,6);assert.equal(a.conflict,true);assert.equal(a.reviewState,'conflicting-opinions');assert.equal(a.sourceVerified,false);});
test('strict consent, duplicate slots and evidence cutoff',()=>{const packet=records=>({format:'INVESTLAB_REGIME_LOCAL_V1',records});assert.throws(()=>readRegimePacket(packet([row(1,25)])));assert.throws(()=>view([row(1,25),row(1,30,'growth',{id:'other'})]));assert.throws(()=>view([row(1,101)]));assert.throws(()=>view([row(1,20,'growth',{evidence:[{ground:'earnings',direction:'improving',publishedAt:date(1),availableAt:date(2),source:'fixture',note:'future'}]})]));});

test('latest assessment age and comparison span are distinct from observed regime duration',()=>{
 const a=view([row(1,25),row(11,65)],{asOf:date(30)});
 assert.equal(a.latestAgeDays,19);assert.equal(a.comparisonSpanDays,10);
 assert.equal(a.observedCandidateSpanDays,10);assert.equal(a.confirmedRegime,null);
 const b=view([row(1,25),row(11,null)],{asOf:date(30)});
 assert.equal(b.latestAgeDays,19);assert.equal(b.comparisonSpanDays,null);
 assert.equal(view([]).latestAgeDays,null);
});

test('22-47/49 adjacent same-method evidence comparison preserves missing, source change and dates',()=>{
 const ev=(ground,direction,available,source='fixture')=>({ground,direction,publishedAt:date(1),availableAt:date(available),source,note:'synthetic opinion'});
 const a=row(6,25,'growth',{evidence:[ev('earnings','improving',2),ev('credit','worsening',3),ev('flows','mixed',4)]});
 const b=row(11,65,'slowing',{evidence:[ev('earnings','worsening',2,'other fixture'),ev('credit','worsening',9),ev('technical','unchanged',10)]});
 const result=view([a,row(10,10,'growth',{methodVersion:'other'}),b,row(25,99,'recession')],{asOf:date(20)});
 const c=result.evidenceComparison,g=Object.fromEntries(c.grounds.map(x=>[x.id,x]));
 assert.equal(c.previousAsOf,date(6));assert.equal(c.currentAsOf,date(11));assert.equal(c.comparable,2);assert.equal(c.changed,1);assert.equal(c.newlySupplied,1);assert.equal(c.noLongerSupplied,1);
 assert.equal(g.earnings.status,'changed-direction');assert.equal(g.earnings.sourceChanged,true);assert.equal(g.earnings.availabilityAdvanced,false);assert.equal(g.earnings.currentEvidenceAgeDays,9);assert.equal(g.earnings.previousEvidenceAgeDays,4);
 assert.equal(g.credit.status,'same-direction');assert.equal(g.credit.availabilityAdvanced,true);assert.equal(g.credit.currentEvidenceAgeDays,2);
 assert.equal(g.flows.status,'no-longer-supplied');assert.equal(g.flows.currentDirection,null);assert.equal(g.technical.status,'newly-supplied');assert.equal(g.economy.status,'missing-both');
 assert.equal(c.independentSourcesVerified,false);assert.equal(c.transitionSignalVerified,false);assert.equal(result.transitionForecast,null);assert.equal(result.modelEligible,false);
 assert.equal(view([b]).evidenceComparison.grounds[0].status,'no-prior-assessment');assert.equal(view([]).evidenceComparison.grounds[0].status,'no-data');
});

test('categorical position chronology has explicit unknown, no bridging, no inferred cycle or forecast',()=>{
 const a=view([row(1,25,'growth'),row(6,30,null),row(11,65,'slowing'),row(16,95,'growth',{ticker:'SPX'}),row(20,70,'recession',{methodVersion:'other'}),row(30,99,'recession')],{asOf:date(25)}).positionReview;
 assert.deepEqual(a.points.map(x=>x.candidate),['growth',null,'slowing']);assert.equal(a.latestCandidate,'slowing');assert.equal(a.previousCandidate,null);assert.equal(a.comparison,'unknown');
 assert.equal(view([row(1,25,'overheated'),row(6,30,'recovery')]).positionReview.comparison,'changed-recorded-candidate');
 assert.equal(view([row(1,25,'growth'),row(6,30,'growth')]).positionReview.comparison,'same-recorded-candidate');
 assert.equal(view([row(1,25,'growth'),row(6,30,null)]).positionReview.latestCandidate,null);
 assert.equal(view([]).positionReview.points.length,0);
 const old=row(1,2,'growth',{asOf:'2021-01-01T12:00:00Z'});const recent=view([old,row(11,25,'slowing')]).positionReview;assert.equal(recent.points.length,1);
 for(const x of [a,recent]){assert.equal(x.actualPosition,null);assert.equal(x.marketDirection,null);assert.equal(x.futureTransition,null);}
});

test('813 conceptual location and change direction do not imply ordered cycle or actual market conclusion',()=>{
 const unknown=buildRegimeConcept();assert.equal(unknown.mode,'unavailable');assert.equal(unknown.categories.filter(c=>c.selected)[0].id,'missing');
 const r=view([row(1,25,'growth'),row(11,65,'slowing')]),c=buildRegimeConcept(r);assert.equal(c.candidate,'slowing');assert.equal(c.previousCandidate,'growth');assert.equal(c.riskDirection,'worsening');assert.equal(c.riskChange,40);assert.equal(c.comparison,'changed-recorded-candidate');assert.equal(c.categories.filter(x=>x.selected).length,1);
 const d=buildRegimeConcept(r,{demo:'recovery'});assert.equal(d.mode,'synthetic-demo');assert.equal(d.candidate,'recovery');assert.equal(d.riskDirection,null);assert.equal(d.recordedAt,null);assert.equal(d.previousCandidate,null);assert.equal(r.suppliedCandidate,'slowing');
 for(const x of [c,d,unknown]){assert.equal(x.phaseOrder,null);assert.equal(x.actualPosition,null);assert.equal(x.marketDirection,null);assert.equal(x.futureTransition,null);assert.equal(x.modelEligible,false);}
 assert.equal(REGIME_STRATEGY_TOPICS.length,7);assert.equal(new Set(REGIME_STRATEGY_TOPICS.map(t=>t.id)).size,7);assert.throws(()=>buildRegimeConcept(null,{demo:'bogus'}));
});

test('814 supplied risk direction versus independently displayed prior-day price endpoints, no same-day/fallback or causal inference',()=>{
 const r=view([row(8,25),row(9,65,'slowing')]),ctx={ticker:'NDX',baseDate:'2024-01-31',rows:[{date:'2024-01-06',close:90},{date:'2024-01-07',close:80},{date:'2024-01-08',close:100},{date:'2024-01-09',close:999}]};
 const result=compareRegimeMarketDirection(r,ctx);assert.equal(result.status,'paired-local');assert.equal(result.riskDirection,'worsening');assert.equal(result.priceDirection,'up');assert.equal(result.priceReturnPct,25);assert.equal(result.divergence,'price-up-risk-worsening');assert.deepEqual(result.previousClose,{date:'2024-01-07',close:80});assert.deepEqual(result.currentClose,{date:'2024-01-08',close:100});assert.equal(result.sourceVerified,false);assert.equal(result.availabilityVerified,false);assert.equal(result.calendarVerified,false);assert.equal(result.modelEligible,false);
 assert.equal(compareRegimeMarketDirection(view([row(8,95),row(9,65)]),{...ctx,rows:ctx.rows.map(x=>x.date==='2024-01-08'?{...x,close:60}:x)}).divergence,'price-down-risk-improving');
 assert.equal(compareRegimeMarketDirection(r,null).status,'price-source-missing');assert.equal(compareRegimeMarketDirection(r,{...ctx,ticker:'SPX'}).status,'ticker-mismatch');assert.equal(compareRegimeMarketDirection(r,{...ctx,baseDate:'2024-01-08'}).status,'date-scope-mismatch');assert.equal(compareRegimeMarketDirection(r,{...ctx,rows:ctx.rows.map(x=>x.date==='2024-01-08'?{...x,close:null}:x)}).status,'current-close-gap');assert.equal(compareRegimeMarketDirection(r,{...ctx,rows:ctx.rows.filter(x=>x.date!=='2024-01-08')}).status,'same-price-observation');
 assert.equal(compareRegimeMarketDirection(r,{...ctx,rows:[{date:'2023-12-20',close:80}]}).status,'previous-close-stale');
 assert.equal(compareRegimeMarketDirection(view([row(8,null),row(9,65)]),ctx).status,'assessment-score-missing');
 assert.equal(compareRegimeMarketDirection(view([row(8,25),{...row(9,65),asOf:'2024-01-08T18:00:00Z'}]),ctx).status,'same-assessment-day');
});

test('891 irregular observation intervals keep score-rate change and midpoint-normalized acceleration distinct',()=>{
 const a=view([row(1,20),row(6,30),row(16,60)]);assert.equal(a.priorComparisonSpanDays,5);assert.equal(a.comparisonSpanDays,10);assert.equal(a.rateMidpointGapDays,7.5);assert.equal(a.rateChange,1);assert.equal(a.observedAcceleration,1/7.5);assert.deepEqual(a.candidateCoverage,{pointCount:3,intervalCount:2,maxGapDays:10,continuousVerified:false});assert.deepEqual(a.directionCoverage,a.candidateCoverage);
 const b=view([row(1,20,'growth'),row(6,null,'growth'),row(16,60,'slowing')]);assert.equal(b.observedAcceleration,null);assert.equal(b.directionCoverage.pointCount,0);assert.equal(b.candidateCoverage.intervalCount,0);assert.equal(b.candidateCoverage.maxGapDays,null);
 const c=view([row(1,60),row(6,40),row(16,50)]);assert.deepEqual(c.directionCoverage,{pointCount:2,intervalCount:1,maxGapDays:10,continuousVerified:false});assert.equal(c.observedAcceleration,5/7.5);
});

test('891 repeated declared publications not treated as independent support or a new announcement',()=>{
 const ev=(ground,direction,available=2)=>({ground,direction,publishedAt:date(1),availableAt:date(available),source:'fixture',note:'declared'});
 const a=row(6,25,'growth',{evidence:[ev('earnings','improving'),ev('credit','worsening')]}),b=row(11,65,'slowing',{evidence:[ev('earnings','worsening',3),ev('credit','worsening')]});
 const x=view([a,b]),g=x.evidenceComparison.grounds.find(v=>v.id==='earnings');
 assert.equal(g.sameDeclaredPublication,true);assert.equal(g.directionChangedWithSameDeclaredPublication,true);assert.equal(g.availabilityAdvanced,true);
 assert.deepEqual(x.evidenceIdentity,{suppliedGroundCount:2,uniqueDeclaredPublicationCount:1,reusedPublicationGroups:[['earnings','credit']],independentSourcesVerified:false});assert.equal(x.transitionForecast,null);
});

import {regimeCheckpoints,inspectRegimeCheckpoint} from '../src/analysis/phase2-regime-checkpoints.mjs';
test('checkpoint excludes subsequent scores and separates candidate follow-up',()=>{
 const rows=[row(1,20),row(6,30),row(16,60,'slowing')],review=view(rows);
 const at=inspectRegimeCheckpoint(review,'r6');
 assert.deepEqual(at,inspectRegimeCheckpoint(view(rows.slice(0,2)),'r6'));
 assert.equal(at.history.riskChangePerDay,2);
 assert.equal(at.history.observedAcceleration,null);
 assert.equal(inspectRegimeCheckpoint(review,'r16').history.observedAcceleration,1/7.5);
 const {points,summary}=regimeCheckpoints(review);
 assert.deepEqual(points[1].followup,{outcome:'changed',asOf:date(16),candidate:'slowing',elapsed:10});
 assert.deepEqual(summary.find(s=>s.direction==='worsening'),{direction:'worsening',changed:1,same:0,unknown:0,pending:1,comparable:1});
});
test('no interpolation across missing scores, candidates, methods or future rows',()=>{
 const r=view([row(1,25),row(3,null,null),row(6,30),row(8,40,'growth',{ticker:'SPX'}),row(9,50,'growth',{methodVersion:'v2'}),row(12,15)],{asOf:date(11)});
 const {points,summary}=regimeCheckpoints(r);
 assert.deepEqual(points.map(p=>p.direction),['missing','missing','missing']);
 assert.deepEqual(points.map(p=>p.followup.outcome),['unknown','unknown','pending']);
 assert.equal(summary.reduce((sum,s)=>sum+s.comparable,0),0);
 for(const id of ['r8','r9','r12'])assert.throws(()=>inspectRegimeCheckpoint(r,id),/조회/);
});
test('publication groups distinguish disagreement, revisions, delayed availability and omissions',()=>{
 const ev=(ground,direction,p=1,a=2,source='fixture')=>({ground,direction,publishedAt:date(p),availableAt:date(a),source,note:'fixture'});
 const r=view([row(5,30,'growth',{evidence:[ev('credit','improving'),ev('earnings','improving'),ev('flows','mixed'),ev('technical','unchanged')]}),
 row(10,25,'growth',{evidence:[ev('credit','improving',1,7),ev('earnings','worsening'),ev('flows','improving',8,9),ev('economy','improving',8,9)]})]);
 const {basis:b}=inspectRegimeCheckpoint(r,'r10'),field=id=>b.fields.find(g=>g.id===id);
 assert.equal(b.publications,2);assert.equal(b.missing,4);
 assert.deepEqual(b.counts,{improving:1,worsening:0,unchanged:0,mixed:1});
 assert.equal(b.conflicting,true);assert.equal(b.confidenceScore,null);assert.equal(b.independenceVerified,false);
 assert.equal(field('credit').state,'reused');assert.equal(field('credit').newlyAvailable,true);
 assert.equal(field('earnings').state,'reinterpretation');assert.equal(field('earnings').newlyAvailable,false);
 assert.equal(field('flows').state,'updated');assert.equal(field('technical').current,null);
 assert.equal(field('economy').ageDays,1);
});

import {regimeAfterPrices} from '../src/analysis/phase2-regime-checkpoints.mjs';
test('1130 post-review prices begin after the UTC assessment date, end before the review day and never change the judgment',()=>{
 const review=view([row(1,25),row(4,55)]);
 const before=structuredClone(review);
 const rows=Array.from({length:31},(_,i)=>({date:date(i+1).slice(0,10),close:i===0?900:i===4?75:i===6?110:100}));
 const context={rows,ticker:'NDX',baseDate:'2024-01-31'};
 const get=()=>regimeAfterPrices(review,'r1',context);
 const series=get();
 assert.equal(series.start,'2024-01-02');
 const [a,b,c]=series.periods;
 assert.ok(Math.abs(a.change-10)<1e-8);
 assert.equal(a.drawdown,-25);assert.equal(a.bottom,'2024-01-05');assert.equal(b.end,'2024-01-22');
 assert.equal(c.status,'pending');assert.equal(series.accuracy,null);
 rows[29].close=1;assert.deepEqual(get(),series);assert.deepEqual(review,before);
 context.baseDate='2024-01-21';assert.equal(get().periods[1].status,'pending');
 assert.equal(regimeAfterPrices(review,'r1',{...context,ticker:'SPX'}),null);
 assert.throws(()=>regimeAfterPrices(review,'unknown',context));
});
test('1130 null and long gaps do not restart a more favorable post-assessment window',()=>{
 const r=view([row(1,45)]);
 const rows=Array.from({length:27},(_,i)=>({date:date(i+2).slice(0,10),close:100}));
 const run=rows=>regimeAfterPrices(r,'r1',{ticker:'NDX',baseDate:'2024-01-29',rows});
 assert.equal(run(rows.slice(7)).start,null);
 assert.equal(run([rows[0],...rows.slice(8)]).periods[0].status,'gap');
 rows[6].close=null;assert.deepEqual(run(rows).periods.map(x=>x.status),['observed','gap','gap']);
 rows[0].close=null;assert.equal(run(rows).start,null);
});

import {summarizeRegimeOutcomes} from '../src/analysis/phase2-regime-checkpoints.mjs';
test('1131 disjoint observations across candidate labels; independent horizon samples and exclusion counts',()=>{
 const review=view([row(1,10,null),row(2,20),row(7,30,'slowing'),row(8,40),row(14,50,'slowing')]);
 const context={ticker:'NDX',baseDate:'2024-01-29',rows:Array.from({length:29},(_,i)=>({date:date(i+1).slice(0,10),close:i===7?110:i===13?90:100}))};
 const [a,b,c]=summarizeRegimeOutcomes(review,context);
 assert.deepEqual(a.groups[0].samples.map(x=>x.id),['r2','r8']);
 assert.ok(Math.abs(a.groups[0].median)<1e-7);
 assert.deepEqual(a.groups[1].samples.map(x=>x.id),['r14']);
 assert.deepEqual(a.excluded,{unknown:1,missing:0,gap:0,pending:0,overlap:1});
 assert.equal(b.groups[0].count,1);
 assert.equal(c.groups.length,0);
 for(const g of [a,b,c])assert.equal(g.groups.reduce((n,x)=>n+x.count,0)+Object.values(g.excluded).reduce((x,y)=>x+y,0),g.total);
 assert.equal(summarizeRegimeOutcomes(review,null),null);
});

import {compareRegimeUpdates} from '../src/analysis/phase2-regime-checkpoints.mjs';
const releaseRow=(day,pub,candidate='growth',source='one',direction='improving',available=pub)=>
 row(day,null,candidate,{evidence:[{ground:'institution',direction,publishedAt:date(pub),availableAt:date(available),source,note:'fixture'}]});
const institution=records=>compareRegimeUpdates(view(records)).find(g=>g.id==='institution');
test('next candidate only, irregular intervals, missing candidates and pending are separate',()=>{
 const g=institution([releaseRow(1,1),releaseRow(3,2),releaseRow(7,6,'slowing'),releaseRow(9,8,'slowing'),releaseRow(10,10,null),releaseRow(13,12)]);
 assert.deepEqual(g.directions,[{direction:'improving',changed:1,same:1,unknown:2,pending:1,comparable:2,minDays:2,maxDays:4}]);
});
test('reject reinterpretation, changed source, already available and older publications',()=>{
 const g=institution([releaseRow(1,1),releaseRow(3,1,'growth','one','mixed'),releaseRow(4,3,'growth','two'),releaseRow(6,4,'growth','two'),releaseRow(8,2,'growth','two','improving',7),releaseRow(10,9,'growth','two','mixed')]);
 assert.deepEqual([g.excluded,g.eligible,g.directions[0].direction],[4,1,'mixed']);
});
test('a previously seen publication cannot become new after an older record',()=>{
 const g=institution([releaseRow(5,5),releaseRow(6,1),releaseRow(8,5,'growth','one','mixed',8)]);
 assert.deepEqual([g.eligible,g.excluded],[0,2]);
});

import {regimeCaseContext} from '../src/analysis/phase2-regime-checkpoints.mjs';
function linkedFixture(){
 const history=view([row(5,10),row(10,20)]);
 const rows=Array.from({length:180},(_,i)=>({date:new Date(Date.UTC(2024,0,10)+86400000*(i-160)).toISOString().slice(0,10),close:100+i}));
 const prices={ticker:'NDX',baseDate:'2024-01-29',rows};
 const packet={ticker:'NDX',comparisonDate:prices.baseDate,anchors:[60,150,160,161].map(i=>({date:rows[i].date})),risk:{bindings:[],records:[]}};
 return {history,prices,packet};
}
test('selected prior patterns omit later anchors, overlapping paths and same-day prices',()=>{
 const {history,prices,packet}=linkedFixture();
 const r=regimeCaseContext(history,prices,packet);
 assert.equal(r.domains.length,16);assert.equal(r.cases.length,2);
 assert.deepEqual(r.cases[0].paths.map(p=>p.steps),[19,59]);
 assert.ok(r.cases[1].paths.every(p=>p.status==='overlap'&&p.gap===undefined));
 prices.rows.slice(160).forEach(x=>x.close=null);
 assert.deepEqual(regimeCaseContext(history,prices,packet),r);
 prices.rows[159].close=null;
 assert.ok(regimeCaseContext(history,prices,packet).cases[0].paths.every(p=>p.status==='missing'));
});
test('case input must match price context, date, ticker and selected judgment cutoff',()=>{
 const {history,prices,packet}=linkedFixture();
 for(const p of [null,{...packet,ticker:'SPX'},{...packet,comparisonDate:'2024-01-11'}])
  assert.equal(regimeCaseContext(history,prices,p),null);
 packet.comparisonDate=prices.baseDate='2024-01-09';
 assert.equal(regimeCaseContext(history,prices,packet),null);
});
test('risk reconstruction uses exact declared time, excludes later revisions and hides stale inputs',()=>{
 const {history,prices,packet}=linkedFixture();
 const binding={seriesId:'I10',sourceId:'fixture',unit:'points',maxAgeDays:10};
 packet.risk.bindings=[binding];
 packet.risk.records=[1,4,10,11].map((d,i)=>({seriesId:'I10',sourceId:'fixture',observationDate:date(Math.min(d,10)).slice(0,10),publishedAt:date(d),availableAt:date(d),value:[10,11,8,99][i],versionId:'v'+d,firstAvailableVerified:true,evidenceRef:'test'}));
 const read=()=>regimeCaseContext(history,prices,packet).domains.flatMap(d=>d.indicators);
 const [x]=read();assert.deepEqual([x.previous,x.direction,x.value],['increasing','decreasing',8]);
 packet.risk.records[2].availableAt='2024-01-10T12:00:01Z';
 assert.equal(read()[0].value,11);
 binding.maxAgeDays=3;
 assert.equal(read().length,0);
});

import {regimeSourceSensitivity} from '../src/analysis/phase2-regime-checkpoints.mjs';
test('removing a source excludes all its publications while retaining internal disagreement elsewhere',()=>{
 const e=(ground,source,direction,d)=>({ground,source,direction,publishedAt:date(d),availableAt:date(d+1),note:'test'});
 const h=view([row(12,10,'growth',{evidence:[e('credit','A','improving',1),e('earnings','A','improving',3),e('flows','B','improving',4),e('technical','B','worsening',4)]})]);
 const before=JSON.stringify(h),[a,b]=regimeSourceSensitivity(h);
 assert.deepEqual([a.publications,a.minAge,a.maxAge,a.maxDelay,a.remainingPublications,a.counts.mixed,a.conflicting],[2,9,11,1,1,1,true]);
 assert.deepEqual([b.publications,b.remainingGrounds,b.counts.improving,b.conflicting],[1,2,2,false]);
 assert.equal(JSON.stringify(h),before);
});
test('absence is distinct from agreement and future evidence is excluded',()=>{
 assert.deepEqual(regimeSourceSensitivity(view([row(1,5)])),[]);
 const [a]=regimeSourceSensitivity(view([releaseRow(2,1),releaseRow(5,4,'growth','other')],{asOf:date(3)}));
 assert.equal(a.remainingGrounds,0);assert.equal(a.remainingSources,0);
});

import {regimeGapSensitivity as gaps} from '../src/analysis/phase2-regime-review.mjs';
test('latest gap is not a steady direction or evidence of a transition',()=>{
 const r=view([row(1,20),row(6,30),row(16,60,'slowing')]);
 const x=gaps(r,7);
 assert.equal(x.comparable,1);assert.equal(x.changed,0);assert.equal(x.excludedChanges,1);
 assert.equal(x.transition,null);assert.equal(x.rate,null);assert.equal(x.directionDays,null);
 assert.equal(x.candidateDays,0);assert.equal(x.stale,true);
 const y=gaps(r,10);assert.equal(y.rate,3);assert.equal(y.rateChange,1);
 assert.equal(y.directionDays,15);assert.equal(y.changed,1);
 assert.equal(r.riskChangePerDay,3);
});
test('older gap truncates identical runs and acceleration, without leaking future assessments',()=>{
 const r=view([row(1,10),row(20,20),row(25,30),row(29,0,'recession')],{asOf:date(25)});
 const x=gaps(r,5);assert.equal(x.directionDays,5);assert.equal(x.candidateDays,5);
 assert.equal(x.rate,2);assert.equal(x.rateChange,null);assert.equal(x.stale,false);
 assert.equal(x.changed,0);assert.equal(x.trailingCount,2);
 assert.throws(()=>gaps(r,0));assert.throws(()=>gaps(r,1.5));
});
test('unknown labels and absent scores are independent',()=>{
 const x=gaps(view([row(1,0),row(3,10,null),row(4,20)]),3);
 assert.equal(x.missing,2);assert.equal(x.comparable,0);assert.equal(x.directionDays,3);
 const y=gaps(view([row(1,0),row(2,null)]),3);
 assert.equal(y.rate,null);assert.equal(y.candidateDays,1);
});
test('release comparison removes each long gap once, preserving the unfiltered view',()=>{
 const rows=[releaseRow(1,1),releaseRow(3,2),releaseRow(10,9,'slowing'),releaseRow(20,19),releaseRow(22,21),releaseRow(24,23,'slowing')];
 const r=view(rows),g=compareRegimeUpdates(r,2).find(x=>x.id==='institution'),b=g.directions[0];
 assert.deepEqual([b.beforeGap,b.afterGap,b.comparable,b.pending,b.unknown],[2,1,1,1,0]);
 assert.equal(b.changed,1);assert.equal(b.skippedChanges,2);
 assert.equal(b.beforeGap+b.afterGap+b.comparable+b.pending+b.unknown,g.eligible);
 assert.equal(institution(rows).directions[0].changed,3);
 assert.throws(()=>compareRegimeUpdates(r,0));
});
test('a later candidate cannot replace an unknown immediate follow-up',()=>{
 const rows=[releaseRow(1,1),releaseRow(3,3),releaseRow(4,4,null),releaseRow(5,5,'slowing')];
 const g=compareRegimeUpdates(view(rows),2).find(x=>x.id==='institution');
 assert.equal(g.directions[0].unknown,2);assert.equal(g.directions[0].changed,0);
});
function riskPair(){
 const {history,prices,packet}=linkedFixture();
 packet.risk.bindings=[{seriesId:'I13',sourceId:'fixture',unit:'%',maxAgeDays:15}];
 const add=(d,p,v)=>packet.risk.records.push({seriesId:'I13',sourceId:'fixture',observationDate:date(d).slice(0,10),publishedAt:date(p),availableAt:date(p),value:v,versionId:'v'+p,firstAvailableVerified:true,evidenceRef:'fixture'});
 add(1,1,10);add(4,4,11);
 return {history,prices,packet,add,read:()=>regimeCaseContext(history,prices,packet)};
}
test('a revised baseline can reverse direction without a fresh observation',()=>{
 const {read,add}=riskPair();
 assert.equal(read().updates.repeated,1);
 add(1,6,20);const r=read(),x=r.domains.flatMap(d=>d.indicators)[0];
 assert.equal(r.updates.baselineChanged,1);assert.equal(r.updates.fresh,0);
 assert.deepEqual([x.previous,x.direction],['increasing','decreasing']);
 add(4,8,15);assert.equal(read().updates.revised,1);
 add(10,10,15);assert.equal(read().updates.fresh,1);
 add(10,11,25);assert.equal(read().updates.fresh,1);
});
test('no prior usable record is a separate class, even if the current score is zero',()=>{
 const {packet,read,add}=riskPair();packet.risk.records=[];add(6,6,0);
 assert.equal(read().updates.unpaired,1);assert.equal(read().updates.fresh,0);
 packet.risk.bindings[0].maxAgeDays=1;
 assert.equal(Object.values(read().updates).reduce((s,n)=>s+n,0),0);
});
test('case comparison reconstructs D-1, never includes a same-day release or a subsequent revision',()=>{
 const {packet,add,read}=riskPair();
 packet.anchors=[{date:'2024-01-06'},{date:'2024-01-03'},{date:'2000-01-01'}];
 add(4,6,0);add(7,7,15);add(9,9,12);
 const [a,b,c]=read().cases;
 assert.equal(a.evidence.cutoff,'2024-01-05T23:59:59.999Z');
 assert.equal(a.evidence.rows[0].historical.direction,'increasing');
 assert.equal(a.evidence.different,1);assert.equal(b.evidence.missing,1);
 assert.equal(c.evidence,null);
 packet.risk.records[1].availableAt='2024-01-06T00:00:00Z';
 assert.equal(read().cases[0].evidence.comparable,0);
});
test('shared endpoint or latest vintage never counts as independent direction agreement',()=>{
 const {packet,add,read}=riskPair();packet.anchors=[{date:'2024-01-06'}];
 const check=()=>read().cases[0].evidence;
 assert.equal(check().overlap,1);add(4,6,12);assert.equal(check().overlap,1);
 add(7,7,14);assert.equal(check().overlap,1);assert.equal(check().same,0);
 add(9,9,20);assert.equal(check().same,1);assert.equal(check().overlap,0);
});
import {regimeCaseSamples as samples} from '../src/analysis/phase2-regime-checkpoints.mjs';
test('rank independent of outcome and evidence, overlap includes the anchor, stable ties',()=>{
 const item=(n,start,gap)=>({date:date(n),paths:[{window:20,status:'complete',gap,start:date(start),currentStart:date(25)}]});
 const a=item(8,1,3),b=item(12,8,1),c=item(16,11,1),d=item(25,23,0);
 const [r,long]=samples([a,c,b,d]);
 assert.deepEqual(r.kept.map(x=>x.date),[date(12)]);
 assert.equal(r.excluded.filter(x=>x.withDate===b.date).length,2);
 assert.equal(r.excluded.find(x=>x.date===d.date).reason,'current');
 assert.equal(long.excluded.length,4);
 a.outcome='event';b.outcome='control';
 assert.deepEqual(samples([b,c,d,a])[0].kept,r.kept);
});
test('independent price windows sharing indicator history count only the closer case for that indicator',()=>{
 const item=(n,start,end,gap,status)=>({date:date(n),paths:[{window:60,status:'complete',gap,start:date(n-1),currentStart:date(29)}],
  evidence:{rows:[{id:'I13',status,historical:{start:date(start),end:date(end)}}]}});
 const s=samples([item(10,1,5,2,'same'),item(14,5,8,1,'different'),item(19,9,12,3,'same')])[1];
 assert.equal(s.kept.length,3);
 const g=s.indicators[0];assert.deepEqual([g.same,g.different,g.used.length],[1,1,2]);
 assert.deepEqual(g.duplicates,[{date:date(10),withDate:date(14)}]);
});
import {compareJointReleases as joint} from '../src/analysis/phase2-regime-checkpoints.mjs';
function both(n,source='other',pub=n,direction='improving',candidate='growth'){
 const x=releaseRow(n,n,candidate);
 x.evidence.push({...x.evidence[0],source,ground:'earnings',publishedAt:date(pub),direction});
 return x;
}
test('shared publications and same-source releases never count as a paired assessment',()=>{
 const x=joint(view([both(1,'one'),both(3,'one'),both(6,'one',5)]));
 assert.equal(x.summary.shared,1);assert.equal(x.summary.sameSource,1);
 assert.equal(x.rows.length,0);
});
test('joint update is one observation, preserving mixed, missing and pending outcomes',()=>{
 const rows=[both(1),both(3),both(6,'other',5,'worsening','slowing'),both(7,'other',7,'mixed',null)];
 const x=joint(view(rows));assert.equal(x.summary.paired,3);
 assert.equal(x.groups[0].changed,1);assert.equal(x.groups[1].unknown,1);assert.equal(x.groups[2].pending,1);
 assert.equal(x.rows[1].ready,date(6));assert.equal(x.rows[2].followup,null);
 const y=joint(view(rows),2);
 assert.deepEqual([y.summary.beforeGap,y.summary.afterGap,y.summary.paired],[1,1,1]);
 assert.equal(joint(view(rows,{asOf:date(3)})).rows[0].outcome,'pending');
});
import {regimeAgeReview as ageReview} from '../src/analysis/phase2-regime-checkpoints.mjs';
test('late availability does not renew a publication, cutoff measured at selected assessment',()=>{
 const r=both(12,'other',2,'worsening');
 const history=view([r]),before=JSON.stringify(history);
 const kept=ageReview(history,10);assert.equal(kept.conflicting,true);
 const short=ageReview(history,9);assert.equal(short.late,1);
 assert.deepEqual([short.remaining,short.publications,short.conflicting],[1,1,false]);
 assert.equal(short.items[1].age,10);assert.equal(short.items[1].sinceAvailable,0);
 assert.equal(short.items[1].delay,10);assert.equal(ageReview(history,0).remaining,1);
 assert.equal(JSON.stringify(history),before);
});
test('shared release remains one mixed publication and no remaining evidence is unknown',()=>{
 const r=both(12,'one',12,'worsening');
 for(const e of r.evidence)e.publishedAt=date(11);
 const h=view([r]);
 assert.equal(ageReview(h,1).publications,1);assert.equal(ageReview(h,1).counts.mixed,1);
 assert.equal(ageReview(h,0).conflicting,null);
 assert.throws(()=>ageReview(h,-1));assert.throws(()=>ageReview(h,0.5));
});
import {regimeOutcomeComparison as outcomes} from '../src/analysis/phase2-regime-checkpoints.mjs';
function pairedOutcomes(){
 const rows=Array.from({length:90},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:100}));
 const r=view([row(1,5),row(7,10,'slowing'),row(20,15)],{asOf:'2024-04-01T00:00:00Z'});
 return {rows,r,run:()=>outcomes(r,{ticker:'NDX',baseDate:rows.at(-1).date,rows})};
}
test('three horizons reuse the exact same maximal disjoint 60-step sample',()=>{
 const {rows,run}=pairedOutcomes();
 rows[6].close=110;rows[21].close=90;rows[61].close=100;
 const x=run();assert.equal(x.count,1);assert.equal(x.total,3);
 assert.equal(x.paired[0].samples[0].id,'r1');
 assert.deepEqual(x.paired[0].periods.map(p=>p.reversals),[null,1,0]);
 assert.equal(x.independent[0].groups.length,2);assert.equal(x.accuracy,null);
 rows[70].close=500;assert.deepEqual(run().paired,x.paired);
});
test('no short horizon substitution for missing or unfinished long windows',()=>{
 const {rows,run,r}=pairedOutcomes();
 rows[40].close=null;assert.equal(run().count,0);
 assert.ok(run().independent[0].groups.length);
 rows[40].close=100;r.asOf=rows[61].date+'T23:59:59Z';
 assert.equal(run().count,0);
});

import {regimeRunReview as runs} from '../src/analysis/phase2-regime-review.mjs';
const cycleRows=()=>[row(1,10),row(2,20,'slowing'),row(3,40),row(5,30),row(7,55),
 row(8,50,'recovery'),row(9,50),row(11,60),row(12,70,'recession'),row(13,20),row(15,26)];
test('same candidate durations and equal elapsed risk rates exclude both open boundaries',()=>{
 const v=view(cycleRows()),r=runs(v,2);
 assert.equal(r.current.span,2);assert.equal(r.current.rate,3);assert.equal(r.excluded,1);
 assert.deepEqual(r.history.map(x=>x.span),[4,2]);assert.equal(r.medianDays,3);
 assert.deepEqual(r.matched.map(x=>x.rate),[-5,5]);assert.equal(r.medianRate,0);
 assert.equal(r.matched[0].to,date(5));
});
test('no interpolation, no risk score bridging and no inferred exit across gaps',()=>{
 const a=cycleRows();a[3]=row(4,35);
 const v=runs(view(a),3);assert.equal(v.matched.length,1);
 a.splice(7,0,row(10,null));const missing=runs(view(a),3);assert.equal(missing.medianRate,null);
 assert.equal(missing.history.length,2);
 const broken=runs(view(cycleRows()),1);assert.equal(broken.current.entered,false);
 assert.equal(broken.current.span,0);assert.equal(broken.current.rate,null);assert.deepEqual(broken.matched,[]);
});
test('open entry, single observations, missing latest candidate and as-of isolation',()=>{
 const r=runs(view(cycleRows(),{asOf:date(7)}),2);
 assert.equal(r.history.length,0);assert.equal(r.current.span,4);
 assert.equal(runs(view([row(1,1),row(2,2,null)]),1),null);
 assert.equal(runs(view([row(1,1),row(2,2)]),1).current.entered,false);
 const x=runs(view([row(1,1,'recovery'),row(2,3),row(3,4,'recovery'),row(4,4)]),1);
 assert.equal(x.medianDays,0);assert.equal(x.medianRate,null);
 assert.throws(()=>runs(view(cycleRows()),0));
});

const pathsOf=(records,maxDays=4)=>compareRegimeUpdates(view(records),maxDays).find(x=>x.id==='institution').directions[0];
test('stable candidates, concurrent changes and unknown prior histories have separate paths',()=>{
 const b=pathsOf([releaseRow(1,1,null),releaseRow(2,2),releaseRow(3,3),releaseRow(5,5,'slowing'),releaseRow(7,7,'recovery')]);
 assert.deepEqual(b.paths.map(p=>[p.phase,p.start,p.next,p.count]),[
  ['unknown','growth','growth',1],['stable','growth','slowing',1],['already-changed','slowing','recovery',1]]);
 assert.equal(b.paths.reduce((s,p)=>s+p.count,0),b.comparable);
 assert.equal(b.changed,2);assert.equal(b.pending,1);
});
test('path elapsed bounds count unchanged candidates and exclude gaps before or after',()=>{
 const rows=[1,2,3,6,10,18,19].map(d=>releaseRow(d,d));
 const b=pathsOf(rows);
 assert.deepEqual(b.paths,[{phase:'stable',start:'growth',next:'growth',count:3,minDays:1,maxDays:4}]);
 assert.equal(b.afterGap,1);assert.equal(b.beforeGap,1);assert.equal(b.pending,1);
});
test('missing immediate followup, reused publications and pending are never lead paths',()=>{
 const b=pathsOf([releaseRow(1,1),releaseRow(2,2),releaseRow(3,2,null),releaseRow(4,4)]);
 assert.equal(b.paths,undefined);assert.equal(b.unknown,1);assert.equal(b.pending,1);
});

test('one publication has one direction in comparisons even when several grounds reuse it',()=>{
 const x=both(12,'one',10,'worsening');
 x.evidence.push({...x.evidence[0],ground:'credit'},{...x.evidence[1],ground:'technical',source:'other'});
 const {releases,pairs}=ageReview(view([x]),2).conflicts;
 assert.equal(releases.length,3);assert.equal(releases[0].fields.length,2);
 assert.deepEqual(pairs,[{i:0,j:1,sameSource:true},{i:0,j:2,sameSource:false}]);
 assert.equal(ageReview(view([x]),1).conflicts.pairs.length,0);
});
test('mixed directions within a release stay separate from a supplied mixed opinion',()=>{
 const x=both(12,'one',12,'worsening');
 x.evidence.push({...x.evidence[0],ground:'credit',direction:'mixed',source:'other'});
 const a=ageReview(view([x]),0);
 assert.equal(a.conflicting,true);assert.equal(a.confidenceScore,null);
 assert.deepEqual(a.conflicts.releases.map(v=>[v.direction,v.disagreement]),[['mixed',true],['mixed',false]]);
 assert.deepEqual(a.conflicts.pairs,[]);
});
test('unchanged releases and expired releases never supply opposing pairs',()=>{
 const x=both(12,'other',11,'unchanged');
 x.evidence.push({...x.evidence[0],ground:'credit',publishedAt:date(3),direction:'worsening'});
 const a=ageReview(view([x]),1);
 assert.equal(a.conflicting,false);assert.deepEqual(a.conflicts.pairs,[]);
 assert.equal(a.conflicts.releases.length,2);
});

test('joint release order follows availability instead of publication and keeps the original assessment clock',()=>{
 const middle=both(5,'other',2);middle.evidence[1].availableAt=date(3);
 const last=both(10,'other',8,'worsening','slowing');
 last.evidence[0].publishedAt=date(7);last.evidence[0].availableAt=date(8);
 const x=joint(view([both(1),middle,last]));
 assert.deepEqual(x.rows.map(r=>[r.order,r.phase,r.separationHours,r.readyToAssessmentHours,r.followupDays]),[
  ['earnings-first','stable',48,0,5],['institution-first','already-changed',48,0,null]]);
 assert.equal(x.sequences[0].changed,1);assert.equal(x.sequences[1].alreadyChanged,1);
 assert.equal(x.sequences[1].comparable,0);
});
test('joint release sequence separates unresolved, current changes and pending with exact cutoff',()=>{
 const entries=[both(1),both(2),both(3,'other',3,'improving',null),both(4),both(5)];
 const x=joint(view(entries)).sequences[2];
 assert.deepEqual([x.n,x.unknown,x.pending,x.comparable],[4,3,1,0]);
 const y=joint(view(entries,{asOf:date(2)})).sequences[2];
 assert.deepEqual([y.n,y.pending,y.unknown],[1,1,0]);
});
test('joint release sequence never fills gaps and distinguishes an availability tie from lag to assessment',()=>{
 const middle=both(5);
 for(const e of middle.evidence)e.publishedAt=e.availableAt=date(4);
 middle.evidence[1].availableAt='2024-01-04T21:00:00+09:00';
 const h=view([both(1),middle,both(10)]);
 assert.equal(joint(h,4).sequences[2].n,0);
 const x=joint(h,5).rows[0];
 assert.deepEqual([x.order,x.readyToAssessmentHours,x.separationHours],['together',24,0]);
});

test('outcome evidence never replaces an earlier conflicted sample with a later assessment',()=>{
 const {r,run}=pairedOutcomes();
 const e=releaseRow(1,1).evidence[0];
 r.records[0].evidence=[e,{...e,ground:'earnings',direction:'worsening'}];
 const x=run();
 const sample=x.paired[0].samples[0];
 assert.deepEqual(sample.scope,{status:'conflict',sources:1,publications:1,grounds:2});
 assert.ok(x.paired[0].periods.every(p=>p.byEvidence.length===1&&p.byEvidence[0].status==='conflict'));
 r.records[1].evidence=both(7).evidence;
 assert.deepEqual(run().paired,x.paired);
});
test('outcome evidence keeps missing, single and multiple sources separate with exact counts',()=>{
 const {r,run,rows}=pairedOutcomes();
 r.records.forEach(x=>x.candidate='growth');
 r.records[1].evidence=releaseRow(7,7).evidence;
 r.records[2].evidence=both(20).evidence;
 rows[6].close=90;rows[12].close=110;
 const g=run().independent[0].groups[0];
 assert.deepEqual(g.byEvidence.map(x=>[x.status,x.count,x.negative]),[['missing',1,1],['single',1,0],['multiple',1,0]]);
 assert.equal(g.byEvidence.reduce((n,x)=>n+x.count,0),g.count);
});

function earlierRelease(){const r=both(3);r.evidence[0].publishedAt=date(1);return r;}
function splitRelease(available=3){
 const r=both(6);
 r.evidence[0].publishedAt=date(2);
 r.evidence.push({...r.evidence[0],ground:'credit',availableAt:date(available)});
 return r;
}
test('one release straddling the prior assessment cannot count even through a different field',()=>{
 const rows=[earlierRelease(),splitRelease()];
 const fields=inspectRegimeCheckpoint(view(rows),rows[1].id).basis.fields;
 assert.deepEqual(fields.filter(x=>x.splitAvailability).map(x=>x.id).sort(),['credit','institution']);
 assert.equal(fields.find(x=>x.id==='institution').newlyAvailable,true);
 assert.equal(institution(rows).eligible,0);
 const x=joint(view(rows));
 assert.equal(x.summary.earningsOnly,1);
 assert.equal(x.summary.paired,0);
});
test('different times after the cutoff remain eligible, order and later outcomes do not affect classification',()=>{
 const r=splitRelease(4);
 const rows=[earlierRelease(),r];
 assert.equal(institution(rows).eligible,1);
 assert.equal(joint(view(rows)).summary.paired,1);
 r.evidence.reverse();
 assert.equal(joint(view([...rows,both(8)],{asOf:date(6)})).summary.paired,1);
});
test('a different source with the same timestamp cannot suppress a new release',()=>{
 const r=splitRelease();
 r.evidence[2].source='different';
 assert.equal(institution([earlierRelease(),r]).eligible,1);
 assert.equal(joint(view([earlierRelease(),r])).summary.paired,1);
});

import {riskDirectionRuns} from '../src/analysis/phase2-regime-review.mjs';
test('same score reached from opposite directions and a plateau without double counting intervals',()=>{
 const x=riskDirectionRuns(view([row(1,25),row(3,65),row(5,95),row(11,65),row(12,65)]),6);
 assert.deepEqual(x.arrivals.map(a=>a.rate),[20,-5,0]);
 assert.deepEqual(x.runs.map(r=>[r.trend,r.intervals,r.rate]),[['worsening',2,17.5],['improving',1,-5],['unchanged',1,0]]);
 assert.equal(x.current.days,1);
});
test('missing final score, long gap and exact boundary never resurrect an old direction',()=>{
 const rows=[row(1,0),row(3,5),row(7,5),row(8,null)];
 const x=riskDirectionRuns(view(rows),2);
 assert.deepEqual([x.current,x.score,x.gaps,x.missing,x.runs.length,x.arrivals.length],[null,null,1,1,1,0]);
 const y=riskDirectionRuns(view(rows.slice(0,3)),2);
 assert.equal(y.current,null);assert.equal(y.arrivals.length,1);
 assert.throws(()=>riskDirectionRuns(view([]),0));
});
test('as-of cutoff fixes the ending score before a later reversal',()=>{
 const x=riskDirectionRuns(view([row(1,0),row(2,30),row(4,40),row(5,0)],{asOf:date(4)}),2);
 assert.equal(x.score,40);assert.equal(x.current.rate,40/3);
 assert.equal(x.arrivals[0].rate,5);
});

import {extendRegimeArchive} from '../src/analysis/phase2-regime-review.mjs';
const archiveRows=records=>({format:'INVESTLAB_REGIME_LOCAL_V1',records});
const mergeRows=(a,b)=>extendRegimeArchive(archiveRows(a),archiveRows(b),{consent:true,asOf:date(30)});
test('preserve old-only rows and append by method and ticker without duplicating the replay',()=>{
 const prior=[row(1,25),row(3,65)];
 const extra=row(2,80,'growth',{ticker:'SPX'});
 const next=[row(5,30),extra,row(3,65)];
 const x=mergeRows(prior,next);
 assert.deepEqual([x.priorCount,x.identical,x.added],[2,1,2]);
 assert.deepEqual(x.packet.records.slice(0,2),prior);
 assert.equal(mergeRows(x.packet.records,next).added,0);
 assert.deepEqual(readRegimePacket(x.packet,{consent:true}),x.packet.records);
});
test('one conflict blocks the entire combined export, including valid additions',()=>{
 const prior=[row(1,30),row(3,10)];
 for(const r of [row(1,31),row(3,10,'recovery'),row(2,20),row(1,30,'growth',{id:'alt'}),row(5,10,'growth',{id:'r1'})]){
  const x=mergeRows(prior,[r,row(7,40)]);
  assert.equal(x.packet,null);assert.equal(x.conflicts.length,1);assert.equal(x.added,0);
 }
});
test('evidence order is immaterial, edits are conflicts, no future import or unconsented archive',()=>{
 const evidence=['credit','earnings'].map(ground=>({ground,publishedAt:date(1),availableAt:date(2),direction:'mixed',source:'fixture',note:'test'}));
 const a=row(3,50,'growth',{evidence}),b=structuredClone(a);b.evidence.reverse();
 assert.equal(mergeRows([a],[b]).identical,1);
 b.evidence[0].note='edited';assert.equal(mergeRows([a],[b]).packet,null);
 assert.throws(()=>mergeRows([],[row(31,50)]));
 assert.throws(()=>extendRegimeArchive(archiveRows([]),archiveRows([a]),{asOf:date(30)}));
});

test('source exclusions never restore expired observations or count an empty remainder as agreement',()=>{
 const h=view([both(12,'other',2,'worsening')]);
 const full=ageReview(h,10),short=ageReview(h,9);
 assert.deepEqual(full.bySource.map(x=>x.effect),['sensitive','sensitive']);
 assert.deepEqual(short.bySource.map(x=>[x.effect,x.conflicting]),[['empty',null]]);
 assert.deepEqual(short.thresholds.map(x=>[x.days,x.publications,x.conflicting]),[[0,1,false],[10,2,true]]);
 assert.equal(short.confidenceScore,null);
});
test('a partial day rounds up only for the first integer limit and a shared release enters once',()=>{
 const r=both(12,'one',12,'worsening');
 for(const e of r.evidence)e.publishedAt='2024-01-11T11:59:59Z';
 const h=view([r]),x=ageReview(h,1);
 assert.deepEqual(x.bySource,[]);
 assert.deepEqual(x.thresholds,[{days:2,grounds:2,publications:1,sources:1,conflicting:true}]);
 assert.equal(ageReview(h,2).bySource[0].effect,'empty');
});
test('a conflict within one publication remains after another source is excluded',()=>{
 const r=both(12,'other',12,'improving');
 r.evidence.push({...r.evidence[0],ground:'valuation',direction:'worsening'});
 const x=ageReview(view([r]),0);
 assert.equal(x.bySource.find(s=>s.source==='other').effect,'persists');
 assert.equal(x.bySource.find(s=>s.source==='one').effect,'sensitive');
});

import {regimeMonthlyContext} from '../src/analysis/phase2-regime-checkpoints.mjs';
const monthlyPrices={ticker:'NDX',baseDate:'2024-01-31',rows:Array.from({length:215},(_,i)=>{
 const date=new Date(Date.UTC(2023,6,1+i)).toISOString().slice(0,10);
 return {date,close:date<'2023-12-01'?100:80};
})};
test('monthly regime context excludes same-day confirmation, later closes and outcomes',()=>{
 const r=view([row(1,20),row(2,30)]);
 const at=id=>regimeMonthlyContext(r,id,monthlyPrices);
 assert.equal(at('r1').date,'2023-11-30');
 assert.deepEqual(at('r2'),{status:'observed',through:'2024-01-01',date:'2023-12-31',confirmed:'2024-01-01',side:'below',direction:'down',comparable:true});
 assert.deepEqual(regimeMonthlyContext(r,'r2',{...monthlyPrices,rows:monthlyPrices.rows.slice(0,185)}),at('r2'));
});
test('monthly regime context respects file scope, ticker, gaps and missing last close',()=>{
 const r=view([row(2,20)]);
 const check=over=>regimeMonthlyContext(r,'r2',{...monthlyPrices,...over});
 assert.equal(check({ticker:'SPX'}),null);
 assert.equal(check({baseDate:'2023-12-31'}).date,'2023-11-30');
 assert.equal(check({rows:monthlyPrices.rows.filter(x=>!x.date.startsWith('2023-10'))}).status,'pending');
 assert.equal(check({rows:monthlyPrices.rows.map(x=>x.date==='2024-01-01'?{...x,close:null}:x)}).status,'missing');
});
test('22-46 separate transition pace and same-candidate acceleration on unequal intervals',()=>{
 const records=[row(1,20),row(6,30),row(16,60)];
 const a=gaps(view(records),10);
 assert.equal(a.withinRate,3);assert.equal(a.withinAcceleration,1/7.5);
 assert.equal(a.transitionRate,null);
 const b=gaps(view([...records,row(17,55,'slowing')]),10);
 assert.equal(b.transitionRate,-5);assert.equal(b.withinRate,null);assert.equal(b.withinAcceleration,null);
 const c=gaps(view([...records,row(17,55,'slowing'),row(19,55,'slowing')]),10);
 assert.equal(c.withinRate,0);assert.equal(c.withinAcceleration,null);
});
test('22-46 gaps, missing labels, missing scores and future judgments cannot supply acceleration',()=>{
 for(const first of [row(1,10),row(4,null),row(4,10,null)]){
  const x=gaps(view([first,row(6,30),row(8,28),row(9,99)],{asOf:date(8)}),2);
  assert.equal(x.withinRate,-1);assert.equal(x.withinAcceleration,null);
 }
 const y=gaps(view([row(1,20),row(6,30),row(16,60,'recovery')]),9);
 assert.equal(y.transitionRate,null);assert.equal(y.withinRate,null);
});


import {regimePublicationTrail as trail,regimeUpdateContrast as contrast} from '../src/analysis/phase2-regime-checkpoints.mjs';
const release=(day,extra={})=>({ground:'credit',direction:'improving',source:'fixture',note:'test',publishedAt:date(day),availableAt:date(day),...extra});
const assessment=(day,evidence,candidate='growth')=>row(day,40,candidate,{evidence});
test('22-49 historical trail counts decisions once and respects selected cutoff',()=>{
 const e=release(1),other=release(1,{ground:'earnings'});
 const r=view([assessment(1,[e,other]),assessment(2,[]),assessment(3,[{...e,direction:'mixed',availableAt:date(2)},other]),assessment(4,[e])]);
 const [g]=trail(inspectRegimeCheckpoint(r,'r3').history);
 assert.deepEqual([g.first,g.lastPrior,g.uses],[date(1),date(1),2]);
 assert.deepEqual(g.fields.map(x=>[x.changes,x.availabilityChanges]),[[1,1],[0,0]]);
 assert.equal(trail(r)[0].fields[0].changes,2);
 assert.deepEqual(trail(view([])),[]);
});
test('22-49 a different ground can cite a previously used release for the first time',()=>{
 const g=trail(view([assessment(1,[release(1)]),assessment(2,[release(1,{ground:'earnings',publishedAt:'2024-01-01T13:00:00+01:00'}),release(1,{source:'other'})])]));
 assert.deepEqual(g.map(x=>[x.uses,x.fields[0].prior]),[[2,null],[1,null]]);
});
const series=(extra={},candidate='growth')=>[assessment(1,[release(1)]),assessment(2,[release(2)]),assessment(3,[release(2,extra)],candidate),assessment(5,[],'slowing')];
test('22-47 compare next observed change in the same source, ground, direction and candidate',()=>{
 const r=contrast(view(series()),2);
 assert.equal(r.paired.length,1);
 assert.deepEqual(r.paired[0].updated,{total:1,changed:0,days:1});
 assert.deepEqual(r.paired[0].retained,{total:1,changed:1,days:2});
 assert.equal(r.excluded.pending,1);
 assert.equal(r.leadingVerified,false);
 assert.equal(r.modelEligible,false);
});
test('22-47 exclude altered declarations and unmatched rows',()=>{
 for(const change of [{source:'other'},{ground:'earnings'},{note:'edit'},{direction:'mixed'},{availableAt:date(3)}]){
  const r=contrast(view(series(change)),3);
  assert.equal(r.paired.length,0);
  assert.equal(r.unpaired,1);
 }
});
test('22-47 no bridge across gaps, absent candidate or prior transition',()=>{
 assert.throws(()=>contrast(view([]),0));
 assert.equal(contrast(view(series()),1).excluded.gap,1);
 assert.equal(contrast(view(series({},null)),3).excluded.unknown,2);
 assert.equal(contrast(view(series({},'recovery')),3).excluded.transition,1);
 assert.equal(contrast(view(series(),{asOf:date(3)}),3).paired.length,0);
});
test('22-47 historical cross-ground reuse cannot qualify as fresh',()=>{
 const rows=series();
 rows[0].evidence.push(release(1,{ground:'earnings'}));
 rows[0].evidence[0]=release(1,{publishedAt:'2024-01-01T10:00:00Z'});
 for(const r of rows.slice(1,3))r.evidence=[release(1,{availableAt:date(2)})];
 assert.equal(contrast(view(rows),3).paired.length,0);
});
test('22-47 match both intervals independently; never round elapsed time for matching',()=>{
 const matched=rows=>contrast(view(rows),4,{matchIntervals:true}).paired;
 assert.equal(matched(series()).length,0);
 const rows=series();
 rows[3]=assessment(4,[],'slowing');
 assert.deepEqual(matched(rows)[0].intervals,[1,1]);
 rows[0].asOf='2024-01-01T12:00:01Z';
 assert.equal(matched(rows).length,0);
 assert.equal(contrast(view(rows),4).paired.length,1);
});

test('22-50 same observations retain flat endpoints and distinct direction paths',()=>{
 const {rows,run}=pairedOutcomes();
 rows[6].close=110;rows[21].close=80;
 assert.deepEqual(run().paired[0].paths,[{signs:[1,-1,0],ids:['r1']}]);
 rows[40].close=null;
 assert.deepEqual(run().paired,[]);
});
test('22-50 use last matching peak, first equal trough, and first recovery even after another decline',()=>{
 const {rows,run}=pairedOutcomes();
 [110,110,88,88,110,99].forEach((v,i)=>rows[i+1].close=v);
 const p=run().paired[0].samples[0].periods[0];
 assert.equal(p.bottom,rows[3].date);
 assert.deepEqual(p.recovery,{status:'recovered',peak:rows[2].date,recoveredAt:rows[5].date,steps:2,declineSteps:1});
});
test('22-50 distinguish terminal trough, partial rebound and recovery outside the short window',()=>{
 const {rows,run}=pairedOutcomes();
 rows[6].close=80;rows[7].close=90;
 const periods=()=>run().paired[0].samples[0].periods;
 assert.equal(periods()[0].recovery.followed,0);
 assert.equal(periods()[1].recovery.steps,2);
 rows[5].close=75;
 assert.equal(periods()[0].recovery.followed,1);
 assert.equal(periods()[0].recovery.status,'unrecovered');
 assert.equal(periods()[0].recovery.recoveredAt,null);
});
test('22-50 recovery always targets the peak and cannot leak between horizons',()=>{
 const {rows,run}=pairedOutcomes();
 const periods=()=>run().paired[0].samples[0].periods;
 assert.ok(periods().every(p=>p.recovery.status==='no-decline'));
 rows[2].close=150;rows[3].close=80;
 const short=periods()[0];
 assert.equal(short.recovery.status,'unrecovered');
 rows[7].close=151;
 assert.deepEqual(periods()[0],short);
 assert.equal(periods()[1].recovery.recoveredAt,rows[7].date);
 rows[8].close=50;
 assert.equal(periods()[1].recovery.status,'unrecovered');
});

test('22-50 shared endpoints identify the winning assessment, not the last excluded one',()=>{
 const {rows}=pairedOutcomes();
 const r=view([row(1,10),row(3,20),row(6,30,'slowing'),row(7,40),row(8,60)]);
 const [g]=summarizeRegimeOutcomes(r,{ticker:'NDX',rows,baseDate:'2024-01-30'});
 assert.deepEqual(g.omitted.map(x=>[x.id,x.overlaps.id]),[['r3','r1'],['r6','r1'],['r8','r7']]);
 assert.equal(g.omitted[1].start,g.omitted[1].overlaps.end);
 assert.equal(g.excluded.overlap,g.omitted.length);
});
test('22-50 exclude incomplete observations before testing overlap and reconcile each horizon',()=>{
 const {rows}=pairedOutcomes();
 rows[8].close=null;
 const r=view([row(1,10),row(2,20,null),row(6,30),row(8,40),row(27,50)]);
 const groups=summarizeRegimeOutcomes(r,{ticker:'NDX',rows,baseDate:'2024-01-30'});
 assert.deepEqual(groups[0].omitted.map(x=>x.reason),['unknown','gap','missing','pending']);
 for(const g of groups){
  assert.equal(g.omitted.length+g.groups.reduce((a,b)=>a+b.count,0),r.records.length);
  assert.ok(g.omitted.every(x=>x.overlaps===null));
 }
});

import {regimeReliability} from '../src/analysis/phase2-regime-review.mjs';
const ratedEvidence=(ground,level='high',direction='improving')=>({ground,direction,source:'fixture',note:'test',publishedAt:date(1),availableAt:date(2),reliability:{level,basis:'review note',assessedAt:date(3)}});
test('22-49 original conflict remains after filtering, no fake confidence or neutral missing inputs',()=>{
 const a=ratedEvidence('earnings'),b=ratedEvidence('credit','low','worsening'),c=ratedEvidence('economy');delete c.reliability;
 const r=view([row(4,45,'growth',{evidence:[a,b,c]})]);
 const x=regimeReliability(r,'high');
 assert.deepEqual([x.rows.length,x.selected,x.unrated,x.missing,x.originalConflict,x.selectedConflict,x.confidenceScore],[8,1,1,5,true,false,null]);
 assert.equal(x.declarations,1);assert.deepEqual(x.divergent,[['earnings','credit']]);
 assert.equal(regimeReliability(r,'rated').selectedConflict,true);
 assert.equal(regimeReliability(view([])).selectedConflict,null);
 assert.equal(r.riskScore,45);assert.equal(r.confirmedRegime,null);
});
test('22-49 reliability evidence must exist when rated, and rating must precede decision',()=>{
 for(const patch of [{assessedAt:date(1)},{assessedAt:date(6)},{assessedAt:'bad'},{basis:''},{level:'verified'},{extra:true}]){
  const e=ratedEvidence('earnings');Object.assign(e.reliability,patch);
  assert.throws(()=>view([row(4,50,'growth',{evidence:[e]})]));
 }
 const e=ratedEvidence('earnings'),r=view([row(3,23,'growth',{evidence:[e]})]);
 e.reliability.level='low';assert.equal(regimeReliability(r).rows[0].level,'high');
});
test('22-49 recorded assessment changes survive archiving, no carryover between releases',()=>{
 const a=row(4,50,'growth',{evidence:[ratedEvidence('earnings')]}),b=row(5,50,'growth',{evidence:[ratedEvidence('earnings','medium')]});
 assert.equal(regimeReliability(view([a,b])).rows[0].previousLevel,'high');
 assert.equal(regimeReliability(view([a,b],{asOf:date(4)})).rows[0].level,'high');
 assert.equal(mergeRows([a],[{...a,evidence:b.evidence}]).packet,null);
 assert.equal(mergeRows([a],[b]).packet.records[1].evidence[0].reliability.level,'medium');
 b.evidence[0].source='other';assert.equal(regimeReliability(view([a,b])).rows[0].previousLevel,null);
});
import {regimeTransitionLeads} from '../src/analysis/phase2-regime-checkpoints.mjs';
test('multiple releases map to a single later change without counting the transition-day release',()=>{
 const rows=[releaseRow(1,1),releaseRow(4,2),releaseRow(6,2),releaseRow(8,7),releaseRow(10,9,'slowing'),releaseRow(11,10,'growth')];
 const r=regimeTransitionLeads(view(rows),3);
 assert.equal(r.withLeads,1);assert.equal(r.changes.length,2);
 assert.deepEqual(r.changes[0].leads.map(x=>[x.availableDays,x.assessmentDays,x.checks]),[[8,6,3],[3,2,1]]);
 assert.equal(r.changes[1].leads.length,0);
 assert.equal(regimeTransitionLeads(view(rows,{asOf:date(8)}),3).waiting,2);
 assert.equal(r.modelEligible,false);
});
test('cross-field references use latest availability and stop at gaps and missing candidates',()=>{
 const pair=d=>[release(d),release(d,{ground:'earnings',availableAt:date(d+1)})];
 const a=assessment(2,pair(1)),b=assessment(5,pair(3)),c=assessment(7,[],'slowing');
 const x=regimeTransitionLeads(view([a,b,c]),3).changes[0];
 assert.equal(x.leads.length,1);assert.equal(x.leads[0].availableDays,3);
 assert.equal(x.leads[0].grounds.length,2);
 for(const stop of [assessment(6,[],null),assessment(12,[])]){
  const r=regimeTransitionLeads(view([a,b,stop,assessment(13,[],'slowing')]),3);
  assert.equal(r.interrupted,1);assert.equal(r.withLeads,0);
 }
 assert.throws(()=>regimeTransitionLeads(view([]),0));
});
