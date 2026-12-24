import test from 'node:test';import assert from 'node:assert/strict';
import {compareMarketCases,CASE_COMPARE_FORMAT} from '../src/analysis/phase2-market-case-compare.mjs';
const date=i=>new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10);
const rows=Array.from({length:40},(_,i)=>({date:date(i),close:[6,16].includes(i)?80:i===30?50:100}));
const data={series:{NDX:{status:'ok',rows}}};
const record=(i,v,changes={})=>({seriesId:'I10',sourceId:'synthetic',versionId:'v'+i,value:v,observationDate:date(i),publishedAt:date(i)+'T12:00:00Z',availableAt:date(i)+'T13:00:00Z',evidenceRef:'synthetic-'+i,firstAvailableVerified:true,...changes});
const packet={format:CASE_COMPARE_FORMAT,ticker:'NDX',comparisonDate:date(30),horizon:5,thresholdPct:10,anchors:[{id:'drop1',date:date(5)},{id:'drop2',date:date(15)},{id:'control',date:date(22)},{id:'partial',date:date(28)}],rules:[{indicatorId:'I10',direction:'increasing'},{indicatorId:'I13',direction:'increasing'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic',unit:'points',maxAgeDays:100}],records:[record(1,10),record(2,20),record(12,25),record(20,30),record(29,40),record(30,999)]}};
const opt={consent:true,asOf:'2024-03-01T00:00:00Z'};
test('selected drop/control/unknown remain separate and shared direction is not predictive',()=>{const x=compareMarketCases(packet,data,opt);assert.deepEqual(x.cases.map(c=>c.outcome),['event','event','control','unknown']);assert.equal(x.cases[3].observed,1);assert.equal(x.cases[3].minReturnPct,null);assert.equal(x.summary[0].pattern,'common');assert.deepEqual(x.summary[0].event,{match:2,different:0,unknown:0});assert.deepEqual(x.summary[0].control,{match:1,different:0,unknown:0});assert.equal(x.summary[1].pattern,'insufficient');assert.equal(x.current.rules[0].points.at(-1).observationDate,date(29));assert.equal(x.current.simultaneous.at(-1).all,'unknown');assert.deepEqual(x.cases[0].currentRelations.map(r=>r.relation),['same','unknown']);assert.equal(x.probability,null);assert.equal(x.modelEligible,false);assert.equal(x.calendarVerified,false);});
test('missing anchor, explicit gap and cutoff exclude incomplete outcomes',()=>{const d={series:{NDX:{status:'ok',rows:rows.map((r,i)=>i===7?{...r,close:null}:r)}}};const x=compareMarketCases(packet,d,opt);assert.equal(x.cases[0].outcome,'unknown');const q={...packet,anchors:[{id:'missing',date:'2023-12-31'},...packet.anchors]};assert.equal(compareMarketCases(q,data,opt).cases[0].outcome,'unknown');const changed={series:{NDX:{status:'ok',rows:rows.map(r=>r.date>=packet.comparisonDate?{...r,close:1}:r)}}};assert.deepEqual(compareMarketCases(packet,changed,opt).cases,xForOriginal());function xForOriginal(){return compareMarketCases(packet,data,opt).cases;}});
test('case-specific classification requires known direction in all selected event cases; overlapping windows marked',()=>{const q={...packet,risk:{...packet.risk,records:[record(1,10),record(2,20),record(12,15),record(20,30)]}};assert.equal(compareMarketCases(q,data,opt).summary[0].pattern,'single-case');const o={...packet,anchors:[...packet.anchors,{id:'overlap',date:date(4)}]};assert.equal(compareMarketCases(o,data,opt).cases[0].overlap,true);assert.throws(()=>compareMarketCases({...packet,anchors:[packet.anchors[0],{id:'dup',date:packet.anchors[0].date}]},data,opt));assert.throws(()=>compareMarketCases(packet,data,{...opt,consent:false}));assert.throws(()=>compareMarketCases({...packet,rules:[{indicatorId:'I99',direction:'increasing'}]},data,opt));});

import {DIRECTION_COHORT_FORMAT} from '../src/analysis/phase2-direction-cohort-review.mjs';
function cohortFixture(){const p=structuredClone(packet),d=i=>new Date(Date.UTC(2023,6,1+i)).toISOString().slice(0,10);p.risk.records=Array.from({length:215},(_,i)=>({seriesId:'I10',sourceId:'synthetic',versionId:'v1',value:i+1,observationDate:d(i),publishedAt:d(i)+'T12:00:00Z',availableAt:d(i)+'T13:00:00Z',evidenceRef:'synthetic-'+i,firstAvailableVerified:true}));p.directionCohort={format:DIRECTION_COHORT_FORMAT,ticker:p.ticker,horizon:p.horizon,thresholdPct:p.thresholdPct,developmentThrough:'2023-08-01',evaluationFrom:'2024-01-01',evaluationTo:'2024-01-30',anchors:structuredClone(p.anchors),directionPlan:{format:'INVESTLAB_INDICATOR_DIRECTION_REVIEW_V1',ticker:p.ticker,recordedAt:'2023-08-02T00:00:00Z',rules:[{indicatorId:'I10',sourceId:'synthetic',unit:'points',orientation:'high',baseline:'pooled',enterPercentile:90,exitPercentile:70,minObservations:2,maxGapDays:40,rationale:'synthetic only'}]}};return p;}
test('declared fixed cohort connects D-1 condition to complete outcomes, not actual performance',()=>{const x=compareMarketCases(cohortFixture(),data,opt).directionCohort,m=x.metrics[0];assert.equal(x.plannedCount,4);assert.equal(x.eligibleCount,3);assert.deepEqual([m.tp,m.fn,m.fp,m.tn,m.unknownEvent,m.unknownControl],[2,0,1,0,0,0]);assert.equal(m.recall,1);assert.equal(m.falsePositiveRate,1);assert.equal(x.audit[3].status,'outcome-unknown');assert.equal(x.audit[0].firstBreachDate,date(6));assert.equal(x.audit[0].signals[0].leadCalendarDays,61);assert.equal(x.actualPerformanceVerified,false);assert.equal(x.modelEligible,false);});
test('missing signal is unknown, not absent; overlap excluded; changed cohort or late declaration rejected',()=>{let p=cohortFixture();p.directionCohort.directionPlan.rules[0].sourceId='missing';let x=compareMarketCases(p,data,opt).directionCohort,m=x.metrics[0];assert.deepEqual([m.fn,m.tn,m.unknownEvent,m.unknownControl],[0,0,2,1]);assert.equal(m.recall,null);assert.deepEqual(m.recallBounds,[0,1]);p=cohortFixture();p.anchors.push({id:'overlap',date:date(4)});p.directionCohort.anchors=structuredClone(p.anchors);x=compareMarketCases(p,data,opt).directionCohort;assert.equal(x.audit[0].status,'overlap-excluded');assert.equal(x.eligibleCount,2);p=cohortFixture();p.directionCohort.anchors[0].date=date(4);assert.throws(()=>compareMarketCases(p,data,opt));p=cohortFixture();p.directionCohort.directionPlan.recordedAt='2024-01-01T00:00:00Z';assert.throws(()=>compareMarketCases(p,data,opt));});

function pathFixture({shared=false,gap=false}={}){
 const p=structuredClone(packet),d=i=>new Date(Date.UTC(2023,7,1+i)).toISOString().slice(0,10);
 p.risk.bindings=[{seriesId:'I10',sourceId:'synthetic-vix',unit:'points',maxAgeDays:5},{seriesId:'I13',sourceId:'synthetic-credit',unit:'pct',maxAgeDays:5}];
 p.risk.records=p.risk.bindings.flatMap(b=>Array.from({length:184},(_,i)=>({seriesId:b.seriesId,sourceId:b.sourceId,versionId:'v1',value:gap&&b.seriesId==='I13'&&d(i)===date(29)?null:i+1,observationDate:d(i),publishedAt:d(i)+'T12:00:00Z',availableAt:d(i)+'T13:00:00Z',evidenceRef:shared?'shared-synthetic':b.sourceId+'-'+i,firstAvailableVerified:true})));
 return p;
}
test('residual 82: fixed path uses six as-of checks, equal source units, event and control kept separate',()=>{
 const p=pathFixture(),before=JSON.stringify(p),r=compareMarketCases(p,data,opt);
 assert.equal(r.cases[0].pathComparison.expectedChecks,12);
 assert.equal(r.cases[0].pathComparison.sameChecks,12);assert.equal(r.cases[0].pathComparison.descriptiveAgreementPct,100);
 assert.equal(r.pathComparisonSummary.event,2);assert.equal(r.pathComparisonSummary.control,1);assert.equal(r.pathComparisonSummary.unknownOutcome,1);
 const q=r.cases[0].pathComparison.indicators[0].points.at(-1);
 assert.equal(q.days,1);assert.equal(q.historicalRate,1);assert.equal(q.currentRate,1);assert.equal(q.rateDifference,0);assert.equal(q.currentObservationDate,date(29));
 assert.equal(r.cases[0].pathComparison.modelEligible,false);assert.equal(r.pathComparisonSummary.ranking,null);assert.equal(r.pathComparisonSummary.probability,null);assert.equal(JSON.stringify(p),before);
 const revised=structuredClone(p);revised.risk.records.push({...revised.risk.records.find(x=>x.seriesId==='I10'&&x.observationDate===date(29)),versionId:'future',value:999,publishedAt:date(30)+'T12:00:00Z',availableAt:date(30)+'T13:00:00Z'});assert.deepEqual(compareMarketCases(revised,data,opt).cases.map(c=>c.pathComparison),r.cases.map(c=>c.pathComparison));
});
test('residual 82: shared lineage collapses groups and missing observations withhold agreement',()=>{
 const common=compareMarketCases(pathFixture({shared:true}),data,opt).cases[0].pathComparison;
 assert.equal(common.sourceGroupCount,1);assert.equal(common.expectedChecks,6);assert.equal(common.descriptiveAgreementPct,null);
 const missing=compareMarketCases(pathFixture({gap:true}),data,opt).cases[0].pathComparison;
 assert.equal(missing.unknownChecks,1);assert.equal(missing.descriptiveAgreementPct,null);
 assert.equal(missing.indicators[1].points.at(-1).currentRate,null);
});

function compoundFixture({shared=false,missing=false}={}){
 const p=cohortFixture(),sourceId='synthetic-credit';
 p.risk.bindings.push({seriesId:'I13',sourceId,unit:'points',maxAgeDays:100});
 p.risk.records.push(...p.risk.records.map(r=>({...r,seriesId:'I13',sourceId,evidenceRef:shared?r.evidenceRef:'credit-'+r.evidenceRef,value:r.observationDate===date(21)?(missing?null:0):r.value})));
 const d=p.directionCohort;d.directionPlan.rules.push({...d.directionPlan.rules[0],indicatorId:'I13',sourceId});
 d.compound={baselineId:'I10',indicatorIds:['I10','I13'],mode:'all-active',recordedAt:d.directionPlan.recordedAt};return p;
}
test('residual 83: same paired outcomes show reduced false positives without claiming forecast skill',()=>{
 const x=compareMarketCases(compoundFixture(),data,opt).directionCohort.compound;
 assert.equal(x.eligibleCount,3);assert.equal(x.pairedCount,3);
 assert.deepEqual([x.baseline.tp,x.baseline.fn,x.baseline.fp,x.baseline.tn],[2,0,1,0]);
 assert.deepEqual([x.compound.tp,x.compound.fn,x.compound.fp,x.compound.tn],[2,0,0,1]);
 assert.equal(x.recallDelta,0);assert.equal(x.falsePositiveRateDelta,-1);
 assert.equal(x.rows[0].compoundLeadDays,x.rows[0].baselineLeadDays);
 assert.equal(x.modelEligible,false);assert.equal(x.actualPerformanceVerified,false);assert.equal(x.probability,null);
});
test('residual 83: duplicate lineage and missing observations are excluded from both paired denominators',()=>{
 let x=compareMarketCases(compoundFixture({shared:true}),data,opt).directionCohort.compound;
 assert.equal(x.pairedCount,0);assert.equal(x.unknownEvent,2);assert.equal(x.unknownControl,1);assert.equal(x.baseline.recall,null);
 x=compareMarketCases(compoundFixture({missing:true}),data,opt).directionCohort.compound;
 assert.equal(x.pairedCount,2);assert.equal(x.unknownControl,1);assert.equal(x.falsePositiveRateDelta,null);
});
test('residual 83: reject late compound declaration, duplicate source or nonmember baseline',()=>{
 let p=compoundFixture();p.directionCohort.compound.recordedAt='2024-01-01T00:00:00Z';assert.throws(()=>compareMarketCases(p,data,opt));
 p=compoundFixture();p.directionCohort.directionPlan.rules[1].sourceId='synthetic';assert.throws(()=>compareMarketCases(p,data,opt));
 p=compoundFixture();p.directionCohort.compound.baselineId='I08';assert.throws(()=>compareMarketCases(p,data,opt));
});

test('residual 84: diagnostics distinguish filtered false alarm, lost hit and unchanged cases',()=>{
 let p=compoundFixture(),x=compareMarketCases(p,data,opt).directionCohort.diagnostics;
 assert.equal(x.pairCounts['false-alarm-filtered'],1);assert.equal(x.pairCounts.unchanged,2);assert.equal(x.pairCounts.excluded,1);
 const control=x.rows.find(r=>r.id==='control');
 assert.equal(control.paired.baseline,'false-alarm');assert.equal(control.paired.compound,'correct-control');
 assert.deepEqual(control.paired.blockingIndicators,['I13']);
 assert.equal(control.indicators.find(i=>i.indicatorId==='I13').condition,'exit-condition-met');
 assert.equal(x.indicatorEvaluationCounts['false-alarm'],1);assert.equal(x.causalAttribution,null);assert.equal(x.automaticModelUpdate,false);
 p.risk.records.find(r=>r.seriesId==='I13'&&r.observationDate===date(4)).value=0;
 x=compareMarketCases(p,data,opt).directionCohort.diagnostics;
 assert.equal(x.pairCounts['hit-lost'],1);assert.equal(x.rows[0].paired.change,'hit-lost');
 assert.equal(x.rows[0].indicators.find(i=>i.indicatorId==='I13').classification,'miss');
});
test('residual 84: unavailable and excluded are not misses; diagnostics do not modify evidence or plan',()=>{
 const p=compoundFixture({shared:true}),before=JSON.stringify(p),r=compareMarketCases(p,data,opt),x=r.directionCohort.diagnostics;
 assert.equal(x.pairCounts.unavailable,3);assert.equal(x.pairCounts['hit-lost'],0);assert.equal(x.rows[0].paired.reason,'common-or-missing-lineage');assert.equal(x.rows[3].paired.change,'excluded');
 assert.equal(JSON.stringify(p),before);assert.equal(x.modelEligible,false);
 const y=compareMarketCases(compoundFixture({missing:true}),data,opt).directionCohort.diagnostics;
 const control=y.rows.find(r=>r.id==='control');assert.equal(control.indicators.find(i=>i.indicatorId==='I13').classification,'unavailable');assert.equal(control.paired.change,'unavailable');
});

import {reviewLongHistoryCases} from '../src/analysis/phase2-long-history.mjs';
test('578 reuse the local history with matching case cutoff and preserve input gaps',()=>{
 const p=pathFixture(),ctx={ticker:'NDX',baseDate:p.comparisonDate,rows,consent:true,asOf:'2024-03-01T00:00:00Z'},before=JSON.stringify({p,rows});
 const expected=compareMarketCases(p,data,{consent:true,asOf:p.comparisonDate+'T00:00:00Z'}),r=reviewLongHistoryCases(p,ctx);
 assert.deepEqual(r.summary,expected.pathComparisonSummary);assert.deepEqual(r.cases.map(c=>[c.id,c.outcome,c.agreementPct]),expected.cases.map(c=>[c.id,c.outcome,c.pathComparison.descriptiveAgreementPct]));
 assert.equal(r.forecastAdjustment,null);assert.equal(r.probability,null);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify({p,rows}),before);
 assert.throws(()=>reviewLongHistoryCases(p,{...ctx,ticker:'SPX'}));assert.throws(()=>reviewLongHistoryCases(p,{...ctx,baseDate:date(29)}));assert.throws(()=>reviewLongHistoryCases(p,{...ctx,consent:false}));assert.throws(()=>reviewLongHistoryCases(p,{...ctx,asOf:'2024-01-01T00:00:00Z'}));
 const changed=rows.map(x=>x.date>p.comparisonDate?{...x,close:1}:x);assert.deepEqual(reviewLongHistoryCases(p,{...ctx,rows:changed}),r);
 const gap=rows.map((x,i)=>i===7?{...x,close:null}:x);assert.equal(reviewLongHistoryCases(p,{...ctx,rows:gap}).cases[0].outcome,'unknown');
});

test('734 strict pre-anchor price and technical paths: scale, opposite, gap, unknown, no future leakage',()=>{
 const make=(year,fn)=>Array.from({length:75},(_,i)=>({date:new Date(Date.UTC(year,0,i+1)).toISOString().slice(0,10),close:fn(i)}));
 const up=make(2021,i=>100+i),down=make(2022,i=>200-i),now=make(2024,i=>2*(100+i));
 const q={...packet,comparisonDate:now[70].date,anchors:[{id:'up',date:up[70].date},{id:'down',date:down[70].date},{id:'early',date:now[12].date},{id:'overlap',date:now[65].date},{id:'missing',date:'2023-01-01'}]};
 const run=segments=>compareMarketCases(q,{series:{NDX:{status:'ok',segments}}},{consent:true,asOf:'2024-04-01T00:00:00Z'});
 const x=run([up,down,now]),[same,opposite,early,overlap,missing]=x.cases;
 for(const p of same.pricePathComparison){assert.equal(p.status,'complete');assert.equal(p.sameSteps,p.window-1);assert.equal(p.meanAbsoluteGapPct,0);assert.equal(p.returnDifferencePct,0);assert.equal(p.drawdownDifferencePct,0);assert.equal(p.maGapDifferencePct,0);assert.equal(p.maSideRelation,'same');assert.equal(p.historical.endDate,up[69].date);assert.equal(p.current.endDate,now[69].date);assert.equal(p.overlap,false);assert.equal(p.current.maSide,'above');}
 for(const p of opposite.pricePathComparison){assert.equal(p.sameSteps,0);assert.ok(p.meanAbsoluteGapPct>0);assert.ok(p.historical.maxDrawdownPct<0);assert.equal(p.historical.maSide,'below');assert.equal(p.maSideRelation,'different');}
 assert.equal(early.pricePaths[0].observed,12);assert.equal(early.pricePathComparison[0].meanAbsoluteGapPct,null);assert.equal(missing.pricePaths[0].status,'missing-anchor');assert.equal(overlap.pricePathComparison[1].overlap,true);
 const changed=run([up.map((r,i)=>i>=70?{...r,close:1}:r),down,now.map((r,i)=>i>=70?{...r,close:1}:r)]);
 assert.deepEqual(changed.cases[0].pricePathComparison,same.pricePathComparison);assert.deepEqual(changed.current.pricePaths,x.current.pricePaths);
 const gap=run([up.map((r,i)=>i===60?{...r,close:null}:r),down,now]);assert.equal(gap.cases[0].pricePaths[0].observed,9);assert.equal(gap.cases[0].pricePathComparison[0].sameSteps,null);
 const extreme=run([up.map((r,i)=>i===50?{...r,close:Number.MIN_VALUE}:r),down,now]);assert.equal(extreme.cases[0].pricePaths[0].status,'numeric-limit');assert.equal(extreme.cases[0].pricePathComparison[0].meanAbsoluteGapPct,null);
 assert.equal(x.calendarVerified,false);assert.equal(x.modelEligible,false);
});

test('911 2000 boundary retains fixed comparison slots without early data',()=>{
 const dates=Array.from({length:20},(_,i)=>new Date(Date.UTC(2000,0,i+1)).toISOString().slice(0,10)),p={...packet,comparisonDate:dates[19],anchors:[{id:'floor',date:dates[0]},{id:'early',date:dates[7]}],risk:{...packet.risk,records:[record(1,10,{observationDate:'1999-12-31',publishedAt:'1999-12-31T12:00:00Z',availableAt:'1999-12-31T13:00:00Z'}),record(2,20,{observationDate:dates[0],publishedAt:dates[0]+'T12:00:00Z',availableAt:dates[0]+'T13:00:00Z'})]}};
 const d={series:{NDX:{status:'ok',rows:dates.map(date=>({date,close:100}))}}};const r=compareMarketCases(p,d,opt);
 assert.equal(r.cases[0].outcome,'control');assert.equal(r.cases[0].rules[0].points.length,6);assert.ok(r.cases[0].rules[0].points.every(x=>x.scope==='outside-research-period'&&x.state==='unknown'&&x.observationDate===null));
 assert.equal(r.cases[1].rules[0].points.at(-1).scope,'in-scope');assert.equal(r.cases[1].rules[0].points.at(-1).direction,null);
 assert.throws(()=>compareMarketCases({...p,anchors:[{id:'old',date:'1999-12-31'},p.anchors[1]]},d,opt));
});
test('912 incomplete overlap is not treated as verified disjoint or eligible',()=>{
 const p=cohortFixture(),d={series:{NDX:{status:'ok',rows:rows.map((r,i)=>i===7?{...r,close:null}:r)}}};p.anchors.splice(1,0,{id:'near',date:date(8)});p.directionCohort.anchors=structuredClone(p.anchors);
 const r=compareMarketCases(p,d,opt),a=r.cases.find(c=>c.id==='drop1'),b=r.cases.find(c=>c.id==='near');
 assert.equal(a.outcome,'unknown');assert.equal(a.overlapUnresolved,true);assert.equal(b.overlapUnresolved,true);assert.equal(b.overlap,false);assert.equal(r.directionCohort.audit.find(c=>c.id==='near').status,'overlap-unresolved');assert.equal(r.cases.find(c=>c.id==='drop2').overlapUnresolved,false);
 const q={...packet,anchors:[{id:'first',date:date(5)},{id:'missing',date:date(6)}]};const gap={series:{NDX:{status:'ok',rows:rows.filter(r=>r.date!==date(6))}}};const x=compareMarketCases(q,gap,opt);assert.equal(x.cases[1].outcomeStatus,'missing-anchor');assert.equal(x.cases[0].overlap,true);
});
test('913 numeric and observation limits are not control outcomes',()=>{
 const d={series:{NDX:{status:'ok',rows:rows.map((r,i)=>i===5?{...r,close:Number.MIN_VALUE}:r)}}};const x=compareMarketCases(packet,d,opt);assert.equal(x.cases[0].outcome,'unknown');assert.equal(x.cases[0].outcomeStatus,'numeric-limit');assert.equal(x.cases[0].minReturnPct,null);assert.equal(x.cases[3].outcomeStatus,'cutoff-limited');
});

test('913 follow-up status and overlap never depend on observations after comparison day',()=>{const x=compareMarketCases(packet,data,opt);const d={series:{NDX:{status:'ok',rows:rows.filter(r=>r.date<=packet.comparisonDate)}}};assert.deepEqual(compareMarketCases(packet,d,opt).cases,x.cases);});

test('914 known alert denominator differs from control outcome denominator; zero alerts are unknown',()=>{
 const c=compareMarketCases(compoundFixture(),data,opt).directionCohort,m=c.metrics[0];
 assert.equal(m.falsePositiveRate,1);assert.equal(m.knownAlertCount,3);assert.equal(m.precision,2/3);assert.equal(m.falseDiscoveryRate,1/3);
 assert.equal(c.compound.baseline.falseDiscoveryRate,1/3);assert.equal(c.compound.compound.knownAlertCount,2);assert.equal(c.compound.compound.precision,1);assert.equal(c.compound.compound.falseDiscoveryRate,0);
 const u=compareMarketCases(compoundFixture({shared:true}),data,opt).directionCohort.compound;
 for(const x of [u.baseline,u.compound]){assert.equal(x.knownAlertCount,0);assert.equal(x.precision,null);assert.equal(x.falseDiscoveryRate,null);}
 const p=cohortFixture();p.directionCohort.directionPlan.rules[0].sourceId='missing';const n=compareMarketCases(p,data,opt).directionCohort.metrics[0];
 assert.equal(n.knownAlertCount,0);assert.equal(n.precision,null);assert.equal(n.falseDiscoveryRate,null);
});
test('915 planned cohort status counts reconcile without double counting or treating exclusion as a miss',()=>{
 const p=cohortFixture(),r=compareMarketCases(p,data,opt).directionCohort;
 assert.deepEqual(r.statusCounts,{eligible:3,'outcome-unknown':1,'outside-evaluation':0,'overlap-excluded':0,'overlap-unresolved':0});
 p.anchors.splice(1,0,{id:'near',date:date(8)});p.directionCohort.anchors=structuredClone(p.anchors);
 const d={series:{NDX:{status:'ok',rows:rows.map((r,i)=>i===7?{...r,close:null}:r)}}},x=compareMarketCases(p,d,opt).directionCohort;
 assert.equal(x.statusCounts['overlap-unresolved'],1);assert.equal(x.statusCounts.eligible,x.eligibleCount);
 assert.equal(Object.values(x.statusCounts).reduce((a,b)=>a+b,0),x.plannedCount);
 assert.equal(x.metrics[0].eventCount+x.metrics[0].controlCount,x.eligibleCount);
});

test('selected common direction is visible in controls and missing directions block classification',()=>{
 const x=compareMarketCases(packet,data,opt);
 const a=x.summary[0].sensitivity,b=x.summary[1].sensitivity;
 assert.deepEqual(a.drops.match,['drop1','drop2']);assert.equal(a.pattern,'common');
 assert.equal(a.contrast,'also-control');assert.deepEqual(a.controls.match,['control']);
 assert.equal(b.pattern,'insufficient');assert.equal(b.contrast,'unknown');
 assert.deepEqual(x.excluded,[{id:'partial',reason:'outcome-unknown'}]);
});
test('overlapping drops are both removed before identifying a case-specific direction',()=>{
 const q={...packet,anchors:[...packet.anchors,{id:'overlap',date:date(4)}]};
 const x=compareMarketCases(q,data,opt);
 assert.equal(x.summary[0].pattern,'common');
 assert.equal(x.summary[0].sensitivity.pattern,'insufficient');
 assert.deepEqual(x.summary[0].sensitivity.drops.match,['drop2']);
 assert.deepEqual(x.excluded.filter(e=>e.reason==='overlap-excluded').map(e=>e.id).sort(),['drop1','overlap']);
});

import {cohortMembers,replayCasePoint} from '../src/analysis/phase2-market-case-compare.mjs';
test('audit traces cases to both false alarm denominators, misses and paired exclusions',()=>{
 for(const options of [{},{shared:true},{missing:true}]){
  const result=compareMarketCases(compoundFixture(options),data,opt),dc=result.directionCohort;
  for(const [key,m] of [...dc.metrics.map(m=>[m.indicatorId,m]),['baseline',dc.compound.baseline],['compound',dc.compound.compound]]){
   const a=cohortMembers(result,key);
   for(const b of ['tp','fn','fp','tn'])assert.equal(a.filter(x=>x.bucket===b).length,m[b]);
   assert.equal(a.find(x=>x.id==='partial').bucket,'outcome-unknown');
   assert.equal(a.find(x=>x.id==='control').margin,10);
  }
 }
});
test('threshold equality is a breach, while a near miss stays a control',()=>{
 for(const close of [90,90.001]){
  const d={series:{NDX:{status:'ok',rows:rows.map((r,i)=>i===24?{...r,close}:r)}}};
  const c=cohortMembers(compareMarketCases(cohortFixture(),d,opt),'I10').find(x=>x.id==='control');
  assert.equal(c.bucket,close===90?'tp':'fp');
  if(close===90)assert.equal(c.first,date(24));else assert.ok(c.margin>0&&c.margin<0.005);
 }
});
test('checkpoint replay masks later vintages and post-event prices and rejects a future availability',()=>{
 const p=compoundFixture(),c=compareMarketCases(p,data,opt).cases[0],point=replayCasePoint(c,0);
 assert.equal(point.label,'D-90');assert.equal('outcome' in point,false);
 for(const rec of p.risk.records)if(rec.availableAt>point.asOf)rec.value=9999;
 const d={series:{NDX:{status:'ok',rows:rows.map(r=>({...r,close:100}))}}};
 const changed=compareMarketCases(p,d,opt).cases[0];
 assert.notEqual(c.outcome,changed.outcome);assert.deepEqual(replayCasePoint(changed,0),point);
 assert.equal(replayCasePoint(c,5).compound,c.compoundSignal.state);
 c.directionSignals[0].points[0].availableAt=opt.asOf;
 assert.throws(()=>replayCasePoint(c,0));
});

import {compareCaseConditions} from '../src/analysis/phase2-market-case-compare.mjs';
test('checkpoint conditions separate shared observations from independent-looking matches and gaps',()=>{
 const p=structuredClone(packet);p.risk.records=p.risk.records.filter(x=>x.observationDate<=date(2));
 const r=compareMarketCases(p,data,opt),[x,y]=compareCaseConditions(r,0,1);
 assert.equal(x.category,'both');assert.equal(x.sharedObservation,true);assert.equal(x.sharedReference,true);
 assert.equal(y.category,'unknown');assert.equal(compareCaseConditions(r,0,90)[0].category,'unknown');
 assert.throws(()=>compareCaseConditions(r,0,3));
});
test('only one side meeting the declared condition swaps with the rule direction',()=>{
 const p=structuredClone(packet);p.risk.records.find(v=>v.observationDate===date(29)).value=1;
 const get=()=>compareCaseConditions(compareMarketCases(p,data,opt),0,1)[0].category;
 assert.equal(get(),'past');p.rules[0].direction='decreasing';assert.equal(get(),'current');
 p.rules[0].direction='unchanged';assert.equal(get(),'neither');
});

import {compareCauseNotes} from '../src/analysis/phase2-case-causes.mjs';
const note={date:date(5),domain:'R02',hypothesis:'긴축 우려',stance:'support',source:'sample',availableDate:date(1)};
test('23-139 same domain does not imply same cause, and later counter evidence stays separate',()=>{
 const result=compareMarketCases(packet,data,opt),unchanged=structuredClone(result);
 const current={...note,date:packet.comparisonDate,hypothesis:' 긴축  우려 '};
 const later={...note,availableDate:note.date,stance:'counter',source:'other'};
 const r=compareCauseNotes(result,[note,current,later,{...note,date:date(15),hypothesis:'물가'}],opt);
 assert.equal(r.cases[0].prior.pairs[0].relation,'support');
 assert.equal(r.cases[0].prior.pairs[0].sharedSource,true);
 assert.equal(r.cases[0].all.pairs[0].relation,'mixed');
 assert.deepEqual(r.cases[1].prior.commonDomains,['R02']);
 assert.equal(r.cases[1].prior.pairs.length,0);
 assert.equal(r.cases[2].all.comparable,false);
 assert.equal(r.modelEligible,false);assert.equal(r.causalityVerified,false);
 assert.deepEqual(result,unchanged);
});
test('23-139 reject invalid dates, unknown cases, duplicates and unconsented input',()=>{
 const r=compareMarketCases(packet,data,opt);
 for(const patch of [{availableDate:'2024-02-30'},{availableDate:'2024-03-02'},{domain:'R99'},{date:date(8)},{source:'  '},{verified:true},{stance:'new'}])
  assert.throws(()=>compareCauseNotes(r,[{...note,...patch}],opt));
 assert.throws(()=>compareCauseNotes(r,[note,{...note,source:' sample '}],opt));
 assert.throws(()=>compareCauseNotes(r,[note],{...opt,consent:false}));
 assert.throws(()=>compareCauseNotes(r,Array.from({length:11},(_,i)=>({...note,source:String(i)})),opt));
});

import {priorReturnVolatility} from '../src/analysis/phase2-case-causes.mjs';
test('I12 prior volatility distinguishes zero from gaps and uses sample degrees of freedom',()=>{
 const path={window:20,status:'complete',normalized:Array(20).fill(100)};
 assert.equal(priorReturnVolatility(path),0);
 path.normalized[19]=110;
 assert.ok(Math.abs(priorReturnVolatility(path)-10/Math.sqrt(19))<1e-10);
 assert.equal(priorReturnVolatility({...path,status:'insufficient'}),null);
 path.normalized[18]=Number.MIN_VALUE;
 assert.equal(priorReturnVolatility(path),null);
});

test('22-8 separate disjoint rate evidence from the six fixed checkpoints',()=>{
 const c=compareMarketCases(pathFixture(),data,opt).cases[0].pathComparison;
 const x=c.indicators[0];
 assert.equal(x.points.at(-1).historicalPriorDate,date(3));
 assert.equal(x.points.at(-1).currentPriorDate,date(28));
 assert.equal(x.distinctRates.kept,6);assert.equal(x.distinctRates.same,6);
 const missing=compareMarketCases(pathFixture({gap:true}),data,opt).cases[0].pathComparison.indicators[1];
 assert.equal(missing.distinctRates.unknown,1);
 assert.equal(missing.distinctRates.decisions.at(-1),'unknown');
});
test('22-8 shared endpoints and repeat windows excluded irrespective of agreement',()=>{
 const p=pathFixture();
 p.anchors[0].date=date(29);
 const x=compareMarketCases(p,data,opt).cases[0].pathComparison.indicators[0];
 assert.equal(x.distinctRates.shared,6);assert.equal(x.distinctRates.kept,0);
 p.anchors[0].date=date(24);
 const read=()=>compareMarketCases(p,data,opt).cases[0].pathComparison.indicators[0].distinctRates;
 const a=read();
 assert.equal(a.decisions.at(-1),'kept');assert.equal(a.decisions.at(-2),'reused');
 p.risk.records.find(r=>r.seriesId==='I10'&&r.observationDate===date(29)).value=0;
 assert.deepEqual(read().decisions,a.decisions);assert.equal(read().different,1);
});
