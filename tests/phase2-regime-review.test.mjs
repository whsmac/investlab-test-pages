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
