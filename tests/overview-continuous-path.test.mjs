import test from 'node:test';import assert from 'node:assert/strict';import {buildOverviewPath,overviewPeriodDisplay,OVERVIEW_HISTORY_SESSIONS} from '../src/analysis/overview-continuous-path.mjs';
const make=()=>({ticker:'NDX',asOf:'2024-01-03',close:100,recent:[{date:'2024-01-01',close:95},{date:'2024-01-02',close:null},{date:'2024-01-03',close:100}],periods:[{id:'short',window:20,horizon:20,thresholdPct:10,status:'UNPAIRED_INSUFFICIENT_MATCHES',models:[{id:'A',count:20,medianPath:Array.from({length:20},(_,i)=>i+1),terminal:20,frequency:.15},{id:'B',count:19,medianPath:Array(20).fill(10),terminal:10,frequency:.5},{id:'C',count:20,medianPath:Array(20).fill(-5),terminal:-5,frequency:.2},{id:'D',count:0,medianPath:null,terminal:null,frequency:null}]}]});
test('observations and paths share one exact anchor; future labels not calendar dates',()=>{const r=buildOverviewPath(make());assert.equal(r.anchorIndex,2);assert.equal(r.historyFrom,'2024-01-01');assert.equal(r.observedValueCount,2);assert.equal(r.missingObservationCount,1);assert.deepEqual(r.active.map(x=>x.id),['A','C']);assert.equal(r.rows[1].observed,null);assert.equal(r.rows[0].A,undefined);assert.equal(r.rows[2].A,100);assert.equal(r.rows[3].observed,null);assert.equal(r.rows[3].date,'D+1');assert.equal(r.rows.at(-1).A,120);assert.equal(r.profiles[0].endIndex,r.rows.at(-1).A);assert.equal(r.profiles[4].available,false);assert.equal(r.modelEligible,false);});
test('no model path for low counts or missing models; none selected is observation only',()=>{const s=make();for(const modelIds of [[],['B','E','F']]){const r=buildOverviewPath(s,{modelIds});assert.equal(r.rows.length,3);assert.equal(r.scenarioAvailable,false);}assert.equal(buildOverviewPath(s,{modelIds:['C']}).active.length,1);});
test('invalid base, mismatched horizon and malformed path fail safely',()=>{const s=make();assert.throws(()=>buildOverviewPath({...s,close:99}));assert.throws(()=>buildOverviewPath({...s,asOf:'2024-01-04'}));assert.throws(()=>buildOverviewPath(s,{period:'long'}));s.periods[0].models[0].terminal=99;assert.equal(buildOverviewPath(s).profiles[0].available,false);s.periods[0].models[2].medianPath[0]=-100;assert.equal(buildOverviewPath(s).scenarioAvailable,false);});

test('832 approved observation windows preserve actual dates and legacy factorial horizons',()=>{const s=make(),recent=Array.from({length:252},(_,i)=>({date:new Date(Date.UTC(2023,0,i+1)).toISOString().slice(0,10),close:100}));s.recent=recent;s.asOf=recent.at(-1).date;for(const n of OVERVIEW_HISTORY_SESSIONS){const r=buildOverviewPath(s,{historyCount:n});assert.equal(r.historyCount,n);assert.equal(r.historyFrom,recent.at(-n).date);assert.equal(r.anchorIndex,n-1);}assert.equal(buildOverviewPath(s,{historyCount:252}).historyCount,252);for(const [k,h,n] of [['short',20,20],['long',63,60],['half',126,120],['year',252,240]]){const x=overviewPeriodDisplay(k);assert.equal(x.horizon,h);assert.equal(x.standard,n);assert.equal(x.legacy,h!==n);}assert.equal(overviewPeriodDisplay('unknown'),null);});

import {describeOverviewPaths} from '../src/analysis/overview-continuous-path.mjs';
test('selected paths only, anchor drawdown, opposite signs and largest spread',()=>{
 const s=make(),v=describeOverviewPaths(buildOverviewPath(s));
 assert.deepEqual(v.models.map(m=>m.id),['A','C']);
 assert.equal(v.firstOpposing.step,1);
 assert.equal(v.widest.step,20);
 assert.equal(v.widest.points,25);
 assert.equal(v.models[0].from,null);
 assert.equal(v.models[1].from,0);
 assert.equal(v.models[1].to,1);
 assert.ok(Math.abs(v.models[1].worst+5)<1e-10);
 for(const modelIds of [[],['A'],['C','F']]){
  const x=describeOverviewPaths(buildOverviewPath(s,{modelIds}));
  assert.equal(x.widest,null);
  assert.equal(x.steps.length,0);
 }
});
test('peak-to-trough is relative to the peak, zero is neutral and ties use the first point',()=>{
 const s=make(),[a,,c]=s.periods[0].models;
 a.medianPath=[0,25,0,...Array(17).fill(25)];a.terminal=25;
 const x=describeOverviewPaths(buildOverviewPath(s));
 assert.equal(x.firstOpposing.step,2);
 assert.equal(x.widest.step,2);
 assert.ok(Math.abs(x.models[0].worst+20)<1e-9);
 assert.deepEqual([x.models[0].from,x.models[0].to],[2,3]);
 c.medianPath=a.medianPath.slice();c.terminal=25;
 const same=describeOverviewPaths(buildOverviewPath(s));
 assert.deepEqual(same.widest.lowIds,['A','C']);assert.equal(same.widest.spread,0);
 delete a.medianPath[3];
 assert.deepEqual(buildOverviewPath(s).active.map(m=>m.id),['C']);
});

import {resolveOverviewPublicReturn} from '../src/analysis/overview-continuous-path.mjs';
test('public overview return requires exact observed dates, count and available selected models',()=>{
 const s=make(),x={ticker:'NDX',base:'2024-01-03',from:'2024-01-01',observations:3,horizon:20,models:['C']};
 const next=resolveOverviewPublicReturn(s,x);assert.deepEqual(next,{period:'short',historyCount:5,modelIds:['C']});
 const result=buildOverviewPath(s,next);assert.deepEqual(result.active.map(m=>m.id),['C']);assert.equal(result.historyCount,3);
 for(const changed of [{ticker:'SPX'},{base:'2024-01-04'},{from:'2024-01-02'},{observations:2},{models:['B']}])assert.throws(()=>resolveOverviewPublicReturn(s,{...x,...changed}));
 assert.deepEqual(resolveOverviewPublicReturn(s,{...x,models:[]}).modelIds,[]);
});
