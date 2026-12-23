import "./event-domain-heatmap.test.mjs";
import test from 'node:test';import assert from 'node:assert/strict';
import {eventRiskStudy} from '../src/analysis/phase2-event-risk-study.mjs';
const row=(date,value,release=date,extra={})=>({seriesId:'I10',sourceId:'fixture',versionId:'v1',value,observationDate:date,publishedAt:release+'T12:00:00Z',availableAt:release+'T12:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true,...extra});
const raw={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'fixture',unit:'points',maxAgeDays:90}],records:[row('2020-01-01',10),row('2020-01-20',20),row('2020-01-29',30,'2020-02-01'),row('2020-01-20',99,'2020-02-01',{versionId:'v2'})]};
const opts={consent:true,eventDate:'2020-02-01',asOf:'2020-03-01T00:00:00Z'};
test('six prior-day checkpoints and 16/40 registry, exclude event-day releases and revisions',()=>{const r=eventRiskStudy(raw,opts);assert.equal(r.snapshots.length,6);assert.equal(r.domains.length,16);assert.equal(r.snapshots.at(-1).asOf,'2020-01-31T23:59:59.999Z');const i=r.snapshots.at(-1).indicators.find(x=>x.id==='I10');assert.equal(i.latest.value,20);assert.equal(i.change,10);assert.equal(r.domains.find(x=>x.id==='R03').cells.at(-1).increasing,1);assert.equal(r.actualRiskScore,null);assert.equal(r.independentlyVerified,false);});
test('missing/stale data cannot be counted as risk direction or zero risk',()=>{const r=eventRiskStudy({...raw,bindings:[{...raw.bindings[0],maxAgeDays:1}]},opts);const c=r.domains.find(x=>x.id==='R03').cells.at(-1);assert.equal(c.stale,1);assert.equal(c.available,0);assert.equal(c.increasing,0);assert.equal(c.riskScore,null);assert.equal(r.domains[0].cells[0].unavailable,5);});
test('reject consent absence, private extra fields, invalid dates and future event',()=>{assert.throws(()=>eventRiskStudy(raw,{...opts,consent:false}));assert.throws(()=>eventRiskStudy({...raw,account:'private'},opts));assert.throws(()=>eventRiskStudy(raw,{...opts,eventDate:'2020-02-30'}));assert.throws(()=>eventRiskStudy(raw,{...opts,eventDate:'2020-04-01'}));});

test('907 early 2000 event keeps six visual slots but never analyses before research floor',()=>{
 const r=eventRiskStudy({...raw,records:[row('1999-12-31',99),row('2000-01-01',10)]},{...opts,eventDate:'2000-01-03'});
 assert.equal(r.snapshots.length,1);assert.equal(r.snapshots[0].label,'D-1');assert.equal(r.checkpointScope.length,6);const cells=r.domains.find(d=>d.id==='R03').cells;
 assert.equal(cells.length,6);assert.ok(cells.slice(0,5).every(c=>c.scope==='outside-research-period'&&c.available===null&&c.riskScore===null));assert.equal(cells[5].available,1);
 assert.equal(r.snapshots[0].indicators.find(i=>i.id==='I10').change,null);assert.throws(()=>eventRiskStudy(raw,{...opts,eventDate:'2000-01-01'}),/연구범위/);
});
test('908 carried, revised, new and resumed observations are distinct across checkpoints',()=>{
 const r=eventRiskStudy({...raw,records:[row('2019-10-01',1),row('2019-11-01',3),row('2019-12-01',5),row('2019-12-01',6,'2020-01-05',{versionId:'v2'}),row('2020-01-20',9),row('2020-01-20',null,'2020-01-24',{versionId:'v2'}),row('2020-01-29',10)]},opts);
 const states=r.snapshots.map(s=>s.indicators.find(i=>i.id==='I10').checkpointUpdate);
 assert.deepEqual(states,['initial','new-observation','carried','latest-revised','unavailable','resumed']);
 // The unavailable transition is tested separately; prior samples are not reused as new.
 const cells=r.domains.find(d=>d.id==='R03').cells;assert.equal(cells[0].updates.initial,1);assert.equal(cells[2].updates.carried,1);assert.equal(cells[3].updates['latest-revised'],1);assert.equal(cells[5].updates.resumed,1);
});
test('909 comparison revision and same observation dates are not evidence of simultaneous release',()=>{
 const bindings=[...raw.bindings,{seriesId:'I11',sourceId:'fixture',unit:'points',maxAgeDays:90}];
 const records=[row('2019-11-01',1),row('2019-12-01',5),row('2019-12-01',4,'2020-01-04',{versionId:'v2'}),row('2020-01-01',8),row('2020-01-01',10,'2020-01-01',{seriesId:'I11'}),row('2020-01-25',12,'2020-01-26'),row('2020-01-25',12,'2020-01-27',{seriesId:'I11'})];
 const r=eventRiskStudy({...raw,bindings,records},opts),v=r.snapshots[3].indicators.find(i=>i.id==='I10');assert.equal(v.checkpointUpdate,'comparison-revised');assert.ok(Number.isFinite(v.accelerationPerCalendarDaySquared));
 const last=r.snapshots.at(-1);assert.deepEqual(last.newObservationDateGroups,[{observationDate:'2020-01-25',indicatorIds:['I10','I11']}]);assert.equal(last.sameObservationDateGroups,1);assert.equal(last.releaseSimultaneityVerified,false);assert.equal(last.riskCooccurrenceVerified,false);
});

test('checkpoint pairs compare visible values including revisions, no future substitution or bridging',()=>{
 const records=[row('2019-10-01',1),row('2019-11-01',3),row('2019-12-01',5),row('2019-12-01',6,'2020-01-05',{versionId:'v2'}),row('2020-01-20',9),row('2020-01-20',null,'2020-01-24',{versionId:'v2'}),row('2020-01-29',10)];
 const pairs=eventRiskStudy({...raw,records},opts).snapshots.map(s=>s.indicators.find(i=>i.id==='I10').checkpointComparison);
 assert.deepEqual(pairs.map(x=>x.delta),[null,2,0,1,null,null]);
 assert.deepEqual([pairs[1].previousValue,pairs[1].currentValue],[3,5]);
 assert.deepEqual([pairs[3].previousLabel,pairs[3].previousValue,pairs[3].currentValue],['D-30',5,6]);
 assert.equal(pairs[5].previousValue,null);
});
test('only the adjacent in-scope checkpoint can supply a comparison',()=>{
 const r=eventRiskStudy({...raw,records:[row('2000-01-01',0)]},{...opts,eventDate:'2000-01-03'});
 const x=r.snapshots[0].indicators.find(i=>i.id==='I10').checkpointComparison;
 assert.deepEqual([x.previousLabel,x.previousValue,x.currentValue,x.delta],[null,null,0,null]);
});

import {groupNewRiskObservations} from '../src/analysis/phase2-event-risk-study.mjs';
test('first non-flat checkpoint waits for both vintages, and does not move after later data',()=>{
 const records=[row('2020-01-01',3,'2020-01-22'),row('2020-01-15',5),row('2020-01-26',1)];
 const x=eventRiskStudy({...raw,records},opts).snapshots.map(s=>s.indicators.find(i=>i.id==='I10').firstVisibleChange);
 assert.ok(x.slice(0,4).every(v=>v===null));
 assert.deepEqual(x[4],{label:'D-7',observed:'2020-01-15',availableAt:'2020-01-22T12:00:00.000Z',leadHours:228,direction:'increasing'});
 assert.deepEqual(x[5],x[4]);
});
test('equal observation dates do not imply equal publication or equal availability, repeated values stay out',()=>{
 const bindings=[...raw.bindings,{...raw.bindings[0],seriesId:'I11'}];
 const records=[row('2020-01-01',5),row('2020-01-01',10,'2020-01-01',{seriesId:'I11'}),row('2020-01-25',6,'2020-01-26',{availableAt:'2020-01-27T12:00:00Z'}),row('2020-01-25',12,'2020-01-27',{seriesId:'I11',availableAt:'2020-01-27T21:00:00+09:00'})];
 const r=eventRiskStudy({...raw,bindings,records},opts);
 const x=groupNewRiskObservations(r.snapshots.at(-1).indicators);
 assert.deepEqual([x.count,x.observed.length,x.published.length,x.available.length],[2,1,0,1]);
 assert.deepEqual(x.available[0].ids,['I10','I11']);
 assert.equal(groupNewRiskObservations(r.snapshots.at(-2).indicators).count,0);
 assert.equal(groupNewRiskObservations(r.snapshots.at(-1).indicators.filter(i=>i.id==='I10')).available.length,0);
});

test('as-of history is limited to unique eligible editions of the selected source and date',()=>{
 const revised=row('2020-01-20',25,'2020-01-28',{versionId:'v1a'});
 const rows=[...raw.records,revised,{...revised},row('2020-01-20',800,'2020-01-24',{versionId:'unverified',firstAvailableVerified:false})];
 const pick=s=>s.indicators.find(x=>x.id==='I10').latest;
 const x=eventRiskStudy({...raw,records:rows},opts);
 assert.equal(pick(x.snapshots.at(-2)).history,undefined);
 const last=pick(x.snapshots.at(-1));
 assert.deepEqual(last.history.map(v=>v.value),[20,25]);
 assert.equal(last.value,25);
 assert.deepEqual(pick(eventRiskStudy({...raw,records:rows.reverse()},opts).snapshots.at(-1)),last);
});
test('conflicting latest editions never enable a history-based fallback',()=>{
 const bad=row('2020-01-20',88,'2020-01-20',{versionId:'v3'});
 const x=eventRiskStudy({...raw,records:[...raw.records,bad]},opts);
 assert.equal(x.snapshots.at(-1).indicators.find(i=>i.id==='I10').latest,null);
});

test('old observation revision can flip direction with no new observation and no change in latest level',()=>{
 const base=[row('2020-01-10',2),row('2020-01-18',4)];
 const run=records=>eventRiskStudy({...raw,records},opts).snapshots.at(-1).indicators.find(i=>i.id==='I10');
 assert.equal(run(base).directionPair.state,'carried');
 const x=run([...base,row('2020-01-10',7,'2020-01-29',{versionId:'v2'})]);
 assert.equal(x.checkpointComparison.delta,0);
 assert.deepEqual(x.directionPair,{from:'increasing',to:'decreasing',state:'opposite',basis:'comparison-revised',availableAt:'2020-01-29T12:00:00.000Z'});
 assert.deepEqual(run([...base,row('2020-01-10',7,'2020-02-01',{versionId:'v2'})]).directionPair,run(base).directionPair);
});
test('no direction pair across stale or missing data, flat is not a reversal',()=>{
 const records=[row('2020-01-10',2),row('2020-01-18',4),row('2020-01-31',4)];
 const run=maxAgeDays=>eventRiskStudy({...raw,records,bindings:[{...raw.bindings[0],maxAgeDays}]},opts).snapshots.at(-1).indicators.find(i=>i.id==='I10');
 assert.equal(run(90).directionPair.state,'flat');
 assert.equal(run(3).directionPair,null);
});

import {eventMarketAt} from '../src/analysis/phase2-event-risk-study.mjs';
test('checkpoint excludes later prices, uses the latest prior date and its exact volume',()=>{
 const rows=[100,100,100,100,120,999].map((close,i)=>({date:'2020-01-0'+(i===5?8:i+1),close}));
 const v=eventMarketAt(rows,'2020-01-07',date=>({date,changePct:0,status:'available'}));
 assert.equal(v.date,'2020-01-05');
 assert.ok(Math.abs(v.returns[0].pct-20)<1e-8);
 assert.equal(v.returns[1].pct,null);
 assert.ok(Math.abs(v.averages[0].pct-100*(120/104-1))<1e-8);
 assert.equal(v.averages[1].pct,null);assert.equal(v.volumePct,0);
 assert.equal(eventMarketAt(rows,'2020-01-05',()=>({date:'2020-01-08',changePct:1,status:'available'})).volumePct,null);
 assert.equal(eventMarketAt(rows,'2019-12-31'),null);
 assert.equal(eventMarketAt([{date:'1999-12-31',close:500},...rows],'2020-01-01').returns[0].pct,null);
});
