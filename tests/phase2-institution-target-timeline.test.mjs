import test from 'node:test';import assert from 'node:assert/strict';
import {targetSpan,buildInstitutionTargetTimeline} from '../src/analysis/phase2-institution-target-timeline.mjs';
const a={id:'a',groupId:'blackrock',institution:'fixture A',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-06-28',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
const opts={ticker:'SPX',asOf:'2024-02-01T12:00:00Z',observations:[{date:'2024-01-30',close:98},{date:'2024-01-31',close:99},{date:'2024-02-01',close:100}]};
test('month and year spans do not invent exact target dates',()=>{assert.deepEqual(targetSpan('2024-02','month'),{start:'2024-02-01',end:'2024-02-29'});assert.deepEqual(targetSpan('2025','year'),{start:'2025-01-01',end:'2025-12-31'});assert.throws(()=>targetSpan('2024-02-30','day'));});
test('different targets, latest publication, observation cutoff and no generated path',()=>{const r=buildInstitutionTargetTimeline([a,{...a,id:'b',publishedAt:'2024-01-20T12:00:00Z',value:110},{...a,id:'c',target:'2025',precision:'year',groupId:'g2'},{...a,id:'d',publishedAt:'2024-02-02T12:00:00Z',value:999},{...a,id:'e',target:'2024-01-20'}],opts);assert.deepEqual(r.points.map(x=>[x.id,x.start,x.end]),[['b','2024-06-28','2024-06-28'],['c','2025-01-01','2025-12-31']]);assert.deepEqual(r.observed.map(x=>x.value),[98,99]);assert.equal(r.points[0].change,10);assert.equal(r.forecastPath,null);assert.equal(r.sourceVerified,false);});
test('defaults to no more than eight supplied groups, explicit none keeps observations',()=>{const rows=Array.from({length:10},(_,i)=>({...a,id:'x'+i,groupId:'g'+i}));const r=buildInstitutionTargetTimeline(rows,opts);assert.equal(r.selectedGroups.length,8);assert.equal(r.groups.length,10);const none=buildInstitutionTargetTimeline(rows,{...opts,selectedGroups:[]});assert.equal(none.points.length,0);assert.equal(none.observed.length,2);assert.equal(buildInstitutionTargetTimeline([a],opts).selectedGroups.length,1);});
test('conflicts, mismatched units and stale latest excluded; invalid duplicates rejected',()=>{const b={...a,id:'b',institution:'other division'};assert.equal(buildInstitutionTargetTimeline([a,b],opts).points.length,0);assert.equal(buildInstitutionTargetTimeline([a,{...a,id:'c'}],opts).excluded[0].reason,'ambiguous');assert.equal(buildInstitutionTargetTimeline([a],{...opts,since:'2024-01-15T00:00:00Z'}).points.length,0);assert.equal(buildInstitutionTargetTimeline([{...a,unit:'return_pct'}],opts).points.length,0);assert.throws(()=>buildInstitutionTargetTimeline([a,a],opts));});

import {buildInstitutionHistory} from '../src/analysis/phase2-institution-history.mjs';
import {reviewInstitutionUnitConversion} from '../src/analysis/phase2-institution-outlook.mjs';
test('27-17 27-23 no invented targets or future path across target, publication and conversion engines',()=>{
 const rows=[{...a,id:'day',target:'2025-03-31',value:120},{...a,id:'month',target:'2025-06',precision:'month',value:130},{...a,id:'year',target:'2026',precision:'year',value:150},{...a,id:'pct',target:'2027',precision:'year',unit:'return_pct',value:20,baseDate:'2023-12-29',baseValue:100},{...a,id:'future',target:'2028',precision:'year',publishedAt:'2024-03-01T12:00:00Z'},{...a,id:'late',target:'2023',precision:'year'}];
 const observations=[{date:'2023-12-28',close:80},{date:'2023-12-29',close:100},{date:'2024-01-31',close:110}];
 const scope={ticker:'SPX',asOf:'2024-02-01T12:00:00Z',observations};
 const t=buildInstitutionTargetTimeline(rows,scope);
 assert.deepEqual(t.points.map(x=>[x.id,x.target,x.precision,x.value]),[['day','2025-03-31','day',120],['month','2025-06','month',130],['year','2026','year',150]]);
 assert.deepEqual(t.observed.map(x=>x.date),observations.map(x=>x.date));assert.equal(t.forecastPath,null);
 const h=buildInstitutionHistory(rows,scope);assert.equal(h.forecastPath,null);assert.ok(h.histories.every(x=>x.forecastPath===null));assert.deepEqual(h.histories.flatMap(x=>x.entries.map(e=>e.record.id)).sort(),['day','late','month','year']);
 const c=reviewInstitutionUnitConversion(rows,{...scope,referenceDate:'2023-12-28',consent:true});
 assert.deepEqual(c.rows.map(x=>x.record.id).sort(),['day','late','month','pct','year']);assert.equal(c.rows.find(x=>x.record.id==='late').impliedTarget,null);
 const p=c.rows.find(x=>x.record.id==='pct');assert.equal(p.impliedTarget,120);assert.equal(p.commonReturn,50);assert.equal(p.record.target,'2027');assert.equal(p.record.precision,'year');assert.equal(p.record.value,20);
 assert.equal(c.forecastAdjustment,null);assert.equal(c.modelEligible,false);
 assert.equal(buildInstitutionTargetTimeline(rows,{...scope,target:'2025-09-30'}).points.length,0);
 assert.equal(buildInstitutionHistory(rows,{...scope,target:'2025-09-30'}).histories.length,0);
 assert.equal(reviewInstitutionUnitConversion(rows,{...scope,target:'2025-09-30',referenceDate:'2023-12-28',consent:true}).rows.length,0);
});


test('597 retains exact original numeric values and day/month/year identities on the same timeline',()=>{
 const rows=[{...a,id:'day',target:'2024-06-28',value:101.234567},{...a,id:'month',target:'2024-06',precision:'month',value:202.123456},{...a,id:'year',target:'2025',precision:'year',value:303.987654}];
 const r=buildInstitutionTargetTimeline(rows,opts);
 assert.deepEqual(r.points.map(x=>[x.id,x.target,x.precision,x.value,x.start,x.end]),[['month','2024-06','month',202.123456,'2024-06-01','2024-06-30'],['day','2024-06-28','day',101.234567,'2024-06-28','2024-06-28'],['year','2025','year',303.987654,'2025-01-01','2025-12-31']]);
 assert.equal(r.forecastPath,null);
 assert.equal(buildInstitutionTargetTimeline(rows,{...opts,target:'2024-06'}).points[0].id,'month');
});


test('600 distinct institutions retain individual target dates and original publication instants',()=>{
 const rows=[{...a,id:'a',publishedAt:'2024-01-01T23:30:00-05:00',target:'2024-06-28'},{...a,id:'b',groupId:'g2',institution:'fixture B',publishedAt:'2024-01-20T09:15:00+09:00',target:'2024-09',precision:'month',value:120},{...a,id:'c',groupId:'g3',institution:'fixture C',publishedAt:'2024-01-31T12:00:00Z',target:'2025',precision:'year',value:150}];
 const r=buildInstitutionTargetTimeline(rows,opts);
 assert.deepEqual(r.points.map(x=>[x.id,x.groupId,x.target,x.publishedAt]),rows.map(x=>[x.id,x.groupId,x.target,x.publishedAt]));
 assert.deepEqual(r.points.map(x=>[x.start,x.end]),[['2024-06-28','2024-06-28'],['2024-09-01','2024-09-30'],['2025-01-01','2025-12-31']]);
 assert.deepEqual(buildInstitutionTargetTimeline(rows,{...opts,target:'2024-09'}).points.map(x=>x.id),['b']);
 assert.deepEqual(buildInstitutionTargetTimeline(rows,{...opts,selectedGroups:['g3']}).points.map(x=>x.id),['c']);
 assert.equal(r.forecastPath,null);
});
test('27-27 default priority comes from eligible groups only, manual display stays distinct',()=>{
 const many=Array.from({length:10},(_,i)=>({...a,id:'desk'+i,groupId:'aaa'+i}));
 const x=buildInstitutionTargetTimeline([...many,a],opts);
 assert.equal(x.selectedGroups.length,8);assert.equal(x.selectedGroups[0],'blackrock');
 assert.equal(x.defaultSelection,true);assert.equal(x.priorityCount,1);
 const y=buildInstitutionTargetTimeline([a],{...opts,selectedGroups:[]});
 assert.equal(y.defaultSelection,false);assert.equal(y.priorityCount,0);
});

test('supplied point bounds are never inferred or carried to another release',()=>{
 const bounded={...a,targetLow:92.75,targetHigh:115,scenarioCondition:'base case'};
 const next={...a,id:'next',publishedAt:'2024-01-31T12:00:00Z',value:107};
 const r=buildInstitutionTargetTimeline([bounded],opts);
 assert.equal(r.points[0].targetLow,92.75);
 assert.equal(r.points[0].targetHigh,115);
 assert.equal(r.forecastPath,null);
 const updated=buildInstitutionTargetTimeline([bounded,next],opts).points[0];
 assert.equal(updated.change,7);
 assert.equal(updated.targetLow,undefined);
 assert.equal(updated.targetHigh,undefined);
});
test('reject incomplete, inconsistent or non-index bounds',()=>{
 for(const patch of [{targetLow:90},{targetHigh:120},{targetLow:0,targetHigh:110},{targetLow:100,targetHigh:100},{targetLow:101,targetHigh:110},{targetLow:90,targetHigh:99},{unit:'return_pct',targetLow:90,targetHigh:110},{targetLow:90,targetHigh:Infinity}]){
  assert.throws(()=>buildInstitutionTargetTimeline([{...a,...patch}],opts),/범위/);
 }
});

import {readInstitutionPacket,readTargetDisplayPacket} from '../src/analysis/phase2-institution-outlook.mjs';
test('range only display holds the entire affected numeric series, without leaking future revisions',()=>{
 const interval={...a,id:'r',value:null,targetLow:92,targetHigh:111,publishedAt:'2024-01-15T00:00:00Z'};
 const other={...a,id:'other',groupId:'second'};
 const raw={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,interval,other]};
 const view=asOf=>readTargetDisplayPacket(raw,{consent:true,asOf});
 assert.throws(()=>readInstitutionPacket(raw,{consent:true}));
 assert.deepEqual(view('2024-01-10T00:00:00Z').scorable.map(r=>r.id),['a','other']);
 assert.deepEqual(view(opts.asOf).scorable.map(r=>r.id),['other']);
 const [r]=buildInstitutionTargetTimeline(raw.records,opts).points;
 assert.equal(r.id,'r');assert.equal(r.value,null);assert.equal(r.change,null);
 const [next]=buildInstitutionTargetTimeline([interval,{...a,publishedAt:'2024-01-25T00:00:00Z'}],opts).points;
 assert.equal(next.change,null);
 assert.throws(()=>buildInstitutionTargetTimeline([{...a,value:null}],opts));
});
import {targetStatementHistory} from '../src/analysis/phase2-institution-target-timeline.mjs';
test('selected publication history isolates the original scope and keeps conflicting sources',()=>{
 const next=(id,day,value)=>({...a,id,publishedAt:'2024-01-'+day+'T12:00:00Z',value});
 const rows=[a,next('b','02',101),next('c','02',102),next('d','03',110),next('e','04',105),next('f','05',130),
  {...a,id:'g',institution:'another'},{...a,id:'h',scenario:'another'},{...a,id:'i',ticker:'NDX'}];
 const history=targetStatementHistory(rows,'e',opts.asOf);
 assert.deepEqual(history.map(x=>x.record.id),['e','d','b','c','a']);
 assert.deepEqual(history.map(x=>x.delta),[-5,null,null,null,null]);
 assert.deepEqual(history.map(x=>x.conflict),[false,false,true,true,false]);
 assert.throws(()=>targetStatementHistory(rows,'e',a.publishedAt));
 const interval={...next('j','03',null),targetLow:99,targetHigh:110};
 assert.deepEqual(targetStatementHistory([a,interval,rows[4]],'e',opts.asOf).map(x=>x.delta),[null,null,null]);
});

import {buildInstitutionPublicReturn} from '../src/analysis/institution-public-return.mjs';
test('historical institution return at declared cutoff excludes later revisions and never chooses a specific institution from public coordinates',()=>{
 const q={ticker:'SPX',base:'2024-02-01',cutoff:'2024-02-01T12:00:00.000Z',since:'2024-01-01T12:00:00.000Z',months:1,unit:'index_points',mode:'target',target:'2024-06-28',selectedTarget:'2024-06-28',published:'2024-01-01T12:00:00Z'};
 const future={...a,id:'future',publishedAt:'2024-02-01T12:00:00.001Z',value:999};
 const other={...a,id:'other',groupId:'g2',institution:'other',value:200};
 const outside={...a,id:'outside',groupId:'g3',publishedAt:'2024-01-01T11:59:59Z'};
 const now='2024-03-01T00:00:00.000Z';
 const x=buildInstitutionPublicReturn([a,future,other,outside],q,now);
 assert.deepEqual(x.selected.map(p=>p.id).sort(),['a','other']);assert.equal(x.selectedState,'multiple');assert.equal(x.eligible.some(y=>y.id==='future'||y.id==='outside'),false);assert.equal(x.modelEligible,false);
 assert.equal(buildInstitutionPublicReturn([a,future],q,now).selectedState,'one');
 assert.equal(buildInstitutionPublicReturn([future,other],{...q,published:'2024-01-02T12:00:00Z'},now).selectedState,'missing');
 assert.throws(()=>buildInstitutionPublicReturn([a],q,'2024-01-01T00:00:00Z'));
 const range={...a,id:'range',publishedAt:'2024-01-20T00:00:00Z',value:null,targetLow:90,targetHigh:110};
 const history=buildInstitutionPublicReturn([a,range,future,other,outside],{...q,mode:'history',selectedTarget:'',published:''},now);
 assert.deepEqual(history.eligible.map(y=>y.id).sort(),['a','other','range']);assert.equal(history.eligible.find(y=>y.id==='range').value,null);
 const revised=buildInstitutionPublicReturn([a,range,future],q,now);assert.equal(revised.selectedState,'missing');assert.equal(revised.eligible[0].id,'range');
});
