import test from 'node:test';
import assert from 'node:assert/strict';
import {researchDateTicks,previousObservedChange,observedChangeText,calendarTickPolicy,visibleValueBounds,valueAxisFraction,valueAxisTick} from '../src/ui/phase2-date-axis.mjs';
const rows=[{date:'2025-12-31',close:100},{date:'2026-01-02',close:110},{date:'2026-01-05',close:99}];
test('actual dates preserve years, endpoints, and trading gaps',()=>{const t=researchDateTicks(rows,800,60,12);assert.deepEqual(t.map(x=>x.label),rows.map(x=>x.date));});
test('narrow axes keep full endpoints',()=>{const t=researchDateTicks(rows,180,60,12);assert.equal(t[0].label,'2025-12-31');assert.equal(t.at(-1).label,'2026-01-05');assert.equal(t.at(-1).line,1);});
test('single and relative labels never invent dates',()=>{assert.equal(researchDateTicks([{date:'D+5'}],320,60,12)[0].label,'D+5');assert.deepEqual(researchDateTicks([],320,60,12),[]);});
test('change compares previous observed row, not calendar interpolation',()=>{const c=previousObservedChange(rows,1);assert.equal(c.previousDate,'2025-12-31');assert.equal(c.delta,10);assert.ok(Math.abs(c.pct-10)<1e-8);assert.match(observedChangeText(rows,2),/2026-01-02/);});
test('missing or zero base stays explicit',()=>{assert.equal(previousObservedChange(rows,0),null);assert.equal(previousObservedChange([{date:'a',close:null},rows[1]],1),null);assert.equal(previousObservedChange([{date:'a',close:0},rows[1]],1).pct,null);});

test('percentage point delta does not present return-on-return ratio',()=>{const t=observedChangeText([{date:'2026-01-01',value:5},{date:'2026-01-02',value:6}],1,'value','%p',1,{relativePercent:false});assert.match(t,/\+1.0 %p/);assert.doesNotMatch(t,/20.00%/);});

test('residual 92: actual calendar positions avoid crowded date ticks without inventing dates',()=>{
 const rr=['2024-01-02','2024-01-03','2024-01-07','2024-01-12'].map(date=>({date}));
 const x=r=>51+278*(Date.parse(r.date)-Date.parse(rr[0].date))/864000000;
 const t=researchDateTicks(rr,350,51,21,{fontSize:9,position:x});
 assert.deepEqual(t.map(a=>a.label),['2024-01-02','2024-01-07','2024-01-12']);
 const narrow=researchDateTicks(rr,150,10,10,{fontSize:9,position:r=>10+30*(Date.parse(r.date)-Date.parse(rr[0].date))/864000000});
 assert.equal(narrow.length,2);assert.equal(narrow[1].line,1);
});

test('residual 92: a single actual date near an edge anchors inward',()=>{
 const r=[{date:'2024-01-12'}];assert.equal(researchDateTicks(r,350,51,21,{fontSize:9,position:()=>329})[0].anchor,'end');assert.equal(researchDateTicks(r,350,51,21,{fontSize:9,position:()=>10})[0].anchor,'start');
});

test('24-5 cross-year calendar positions preserve full supplied dates and adapt to the visible range',()=>{const r=['2023-12-29','2024-01-02','2024-01-05','2024-01-12'].map(date=>({date}));for(const w of [180,320,350,800]){const x=z=>30+(w-60)*(Date.parse(z.date)-Date.parse(r[0].date))/(Date.parse(r.at(-1).date)-Date.parse(r[0].date));const ticks=researchDateTicks(r,w,30,30,{fontSize:9,position:x});assert.equal(ticks[0].label,r[0].date);assert.equal(ticks.at(-1).label,r.at(-1).date);assert.ok(ticks.every(t=>t.label===r[t.i].date));}const cropped=r.slice(1,3);assert.deepEqual(researchDateTicks(cropped,350,51,21).map(t=>t.label),['2024-01-02','2024-01-05']);});

test('736 calendar cadence and exact bucket observations with visible-value bounds',()=>{
 const daily=Array.from({length:9500},(_,i)=>({date:new Date(Date.UTC(2000,0,i+1)).toISOString().slice(0,10),close:i+1,ma20:i?i:null}));
 for(const [n,expected] of [[30,'week'],[90,'week'],[180,'month'],[365,'month'],[1095,'quarter'],[1825,'year'],[3650,'year'],[7300,'2-year'],[9500,'5-year']]){
 const r=daily.slice(0,n),q=calendarTickPolicy(r,9);assert.equal(q.cadence,expected);assert.equal(q.indices[0],0);assert.equal(q.indices.at(-1),r.length-1);assert.ok(q.indices.length<=9);
 for(const w of [320,800,1280]){const ticks=researchDateTicks(r,w,60,12,{calendarCadence:true});assert.equal(ticks[0].label,r[0].date);assert.equal(ticks.at(-1).label,r.at(-1).date);assert.ok(ticks.every(x=>x.label===r[x.i].date));}}
 assert.equal(calendarTickPolicy([{date:'D+1'}],9),null);
 const crop=daily.slice(20,40);assert.deepEqual(visibleValueBounds(crop,['close','ma20']),[20,40]);assert.deepEqual(visibleValueBounds(crop,['close'],{fixed:[0,10000]}),[0,10000]);assert.deepEqual(visibleValueBounds(crop,['close'],{fixed:[25,35]}),[21,40]);assert.equal(visibleValueBounds([{close:null}],['close']),null);
 const x=visibleValueBounds([{close:Number.MAX_VALUE},{close:-Number.MAX_VALUE}],['close']);assert.ok(Number.isFinite(valueAxisTick(...x,.5)));assert.equal(valueAxisFraction(0,...x),.5);assert.ok(visibleValueBounds([{close:Number.MAX_VALUE}],['close']).every(Number.isFinite));
});
