import test from 'node:test';import assert from 'node:assert/strict';
import {forecastView,forecastDateDetail,forecastInterimSummary} from '../src/analysis/phase2-forecast-view.mjs';
const h='a'.repeat(64),r={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[r,{...r,seriesId:'b',modelId:'B',points:[{date:'2024-01-12',value:103}]}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
const opt={consent:true,asOf:'2024-02-01T00:00:00Z',ticker:'NDX',mode:'declared-issued',baseDate:r.baseDate,targetDate:r.targetDate,from:r.baseDate,to:r.targetDate,models:['A']};
test('target point only; actual observation retained; exact date detail',()=>{const v=forecastView(packet,opt);assert.equal(v.observed.length,3);assert.equal(v.series.length,1);assert.equal(v.series[0].visiblePoints.length,1);assert.equal(forecastDateDetail(v,'2024-01-05').forecasts[0].predicted,null);assert.equal(forecastDateDetail(v,'2024-01-12').forecasts[0].errorPoints,5);});
test('date viewport and model hiding do not invent outcomes',()=>{let v=forecastView(packet,{...opt,to:'2024-01-05'});assert.equal(v.series[0].targetInView,false);assert.equal(v.series[0].visiblePoints.length,0);v=forecastView(packet,{...opt,models:[]});assert.equal(v.observed.length,3);assert.equal(v.series.length,0);});
test('invalid selection rejected; mode separate',()=>{assert.throws(()=>forecastView(packet,{...opt,from:'2023-12-01'}));assert.equal(forecastView(packet,{...opt,mode:'historical-simulation'}).series.length,0);});

test('24-8 multiple, none, and restored model selections retain observations and exact date details',()=>{const full=forecastView(packet,{...opt,models:['A','B']});const a=forecastView(packet,{...opt,models:['A']});const b=forecastView(packet,{...opt,models:['B']});const none=forecastView(packet,{...opt,models:[]});for(const view of [a,b,none])assert.deepEqual(view.observed,full.observed);assert.deepEqual(full.series.map(s=>s.modelId).sort(),['A','B']);assert.deepEqual(a.series.map(s=>s.modelId),['A']);assert.deepEqual(b.series.map(s=>s.modelId),['B']);assert.deepEqual(none.series,[]);assert.deepEqual(forecastDateDetail(none,'2024-01-12'),{date:'2024-01-12',observed:105,forecasts:[]});assert.deepEqual(forecastView(packet,{...opt,models:['A','B']}),full);assert.equal(full.actualForecastCount,0);assert.equal(full.modelPromotionAllowed,false);});

test('24-6 exact stored base selection and first/latest/all records cannot mix distinct bases or modes',()=>{const old={...r,seriesId:'old-base',baseDate:'2023-12-29',baseClose:90,issuedAt:'2023-12-29T22:00:00Z',recordedAt:'2023-12-29T22:00:00Z',inputAvailableThrough:'2023-12-29T21:00:00Z',points:[{date:r.targetDate,value:101}]};const revision={...old,version:2,revisionOf:1,issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:r.targetDate,value:104}]};const p={...packet,forecasts:[...packet.forecasts,old,revision,{...old,seriesId:'sim-old',mode:'historical-simulation'}],observations:[{ticker:'NDX',date:old.baseDate,close:90,availableAt:old.inputAvailableThrough,sourceRef:'fixture'},...packet.observations]};const o={...opt,baseDate:old.baseDate,from:old.baseDate};for(const [version,expected] of [['first',[1]],['latest',[2]],['all',[1,2]]]){const v=forecastView(p,{...o,version});assert.deepEqual(v.series.map(s=>s.version),expected);assert.ok(v.series.every(s=>s.seriesId==='old-base'));assert.equal(v.actualForecastCount,0);}assert.deepEqual(forecastView(p,opt).series.map(s=>s.seriesId),['a']);assert.deepEqual(forecastView(p,{...o,mode:'historical-simulation'}).series.map(s=>s.seriesId),['sim-old']);assert.equal(forecastView(p,{...o,ticker:'SPX'}).series.length,0);assert.deepEqual(forecastView(p,{...o,ticker:'SPX'}).dates,[]);});

test('24-3 two index units and target-only forecasts stay isolated; missing outcomes and dates are not invented',()=>{const sp={...r,ticker:'SPX',seriesId:'spx-only',baseClose:4000,points:[{date:r.targetDate,value:4120}]};const p={...packet,forecasts:[...packet.forecasts,sp],observations:[...packet.observations,{ticker:'SPX',date:r.baseDate,close:4000,availableAt:r.inputAvailableThrough,sourceRef:'fixture'},{ticker:'SPX',date:'2024-01-05',close:4050,availableAt:'2024-01-05T21:00:00Z',sourceRef:'fixture'}]};const a=forecastView(p,opt),s=forecastView(p,{...opt,ticker:'SPX'});assert.deepEqual(a.observed.map(o=>o.value),[100,99,105]);assert.deepEqual(s.observed.map(o=>o.value),[4000,4050]);assert.deepEqual(s.series.map(x=>x.seriesId),['spx-only']);assert.equal(s.series[0].visiblePoints.length,1);assert.equal(s.series[0].status,'missing-target-observation');assert.deepEqual(forecastDateDetail(s,'2024-01-05'),{date:'2024-01-05',observed:4050,forecasts:[{seriesId:'spx-only',modelId:'A',version:1,predicted:null,errorPoints:null,errorReturnPctPoints:null}]});assert.equal(forecastDateDetail(s,r.targetDate).observed,null);assert.equal(forecastDateDetail(s,r.targetDate).forecasts[0].predicted,4120);assert.equal(forecastDateDetail(s,r.targetDate).forecasts[0].errorPoints,null);assert.equal(s.actualForecastCount,0);});

test('24-7 interim observed point errors exclude target, missing points and current/future dates',()=>{const s={targetDate:'2024-01-12',visiblePoints:[{date:'2024-01-03',errorReturnPctPoints:2},{date:'2024-01-04',errorReturnPctPoints:null},{date:'2024-01-05',errorReturnPctPoints:-4},{date:'2024-01-06',errorReturnPctPoints:10},{date:'2024-01-12',errorReturnPctPoints:20}]};assert.deepEqual(forecastInterimSummary(s,'2024-01-06T12:00:00Z'),{plannedVisiblePoints:3,comparedPoints:2,missingPoints:1,firstDate:'2024-01-03',lastDate:'2024-01-05',maePctPoints:3,independentlyVerified:false});assert.equal(forecastInterimSummary(s,'2024-01-03T00:00:00Z').maePctPoints,null);assert.equal(forecastInterimSummary(s,'2024-02-01T00:00:00Z').comparedPoints,3);});

import {interimByRecording} from '../src/analysis/phase2-forecast-view.mjs';
const interimSeries={...r,recordedAt:'2024-01-05T21:00:00Z',points:[{date:'2024-01-05',value:119},{date:'2024-01-08',value:102},{date:'2024-01-10',value:101},...r.points]};
function splitTiming(row=interimSeries,options={}){
 const data={...packet,forecasts:[row],observations:[...packet.observations,{ticker:'NDX',date:'2024-01-08',close:100,availableAt:'2024-01-08T21:00:00Z',sourceRef:'fixture'}]};
 const result=forecastView(data,{...opt,mode:row.mode,...options});
 return interimByRecording(result.series[0],opt.asOf);
}
test('interim splits equality at release and missing point from earlier records',()=>{
 const x=splitTiming();
 assert.deepEqual(x.prior,{count:1,dates:['2024-01-08'],mae:2});
 assert.deepEqual(x.retrospective,{count:1,dates:['2024-01-05'],mae:20});
 assert.equal(x.missing,1);assert.equal(x.actualForecastCount,0);
});
test('interim uses instants and current viewport without promoting simulations',()=>{
 const x=splitTiming({...interimSeries,recordedAt:'2024-01-06T05:59:59+09:00'});
 assert.equal(x.prior.mae,11);
 const sim=splitTiming({...interimSeries,mode:'historical-simulation'});
 assert.equal(sim.prior.count+sim.retrospective.count,0);assert.equal(sim.simulation.mae,11);
 const cropped=splitTiming(interimSeries,{to:'2024-01-05'});
 assert.equal(cropped.prior.mae,null);assert.equal(cropped.retrospective.count,1);assert.equal(cropped.missing,0);
});

import {forecastPointContext} from '../src/analysis/phase2-forecast-view.mjs';
test('selected target keeps the original denominator outside the visible range',()=>{
 const [s]=forecastView(packet,{...opt,from:r.targetDate}).series;
 const x=forecastPointContext(s,r.targetDate);
 assert.deepEqual([x.stage,x.timing,x.predictedReturn,x.observedReturn],['target','prior',10,5]);
 assert.equal(forecastPointContext(s,'2024-01-05'),null);
});
test('the same version can be retrospective at an interim point and prior at target',()=>{
 const date='2024-01-05',item={...r,recordedAt:date+'T21:00:00Z',points:[{date,value:100},...r.points]};
 const [s]=forecastView({...packet,forecasts:[item]},opt).series;
 const x=forecastPointContext(s,date);
 assert.deepEqual([x.stage,x.timing,x.predictedReturn,x.observedReturn],['interim','retrospective',0,-1]);
 assert.equal(forecastPointContext(s,r.targetDate).timing,'prior');
});
test('missing base or outcome never supplies a zero return, simulations stay separate',()=>{
 const context=(observations,mode=r.mode)=>forecastPointContext(forecastView({ ...packet,observations,forecasts:[{...r,mode}]},{...opt,mode}).series[0],r.targetDate);
 const missing=context(packet.observations.slice(1));
 assert.deepEqual([missing.predictedReturn,missing.observedReturn],[null,null]);
 const pending=context(packet.observations.slice(0,-1));
 assert.deepEqual([pending.timing,pending.predictedReturn,pending.observedReturn],['unknown',10,null]);
 assert.equal(context(packet.observations,'historical-simulation').timing,'simulation');
});

import {commonInterimErrors} from '../src/analysis/phase2-forecast-view.mjs';
function pairedInput(){
 const p=structuredClone(packet);
 p.forecasts[0].points.unshift({date:'2024-01-05',value:101});
 p.forecasts[1].points.unshift({date:'2024-01-05',value:98});
 return p;
}
const pairedOptions={...opt,models:['A','B']};
test('common intermediate errors retain signs, exclude target and follow display range',()=>{
 const p=pairedInput(),v=forecastView(p,pairedOptions);
 const result=commonInterimErrors(v,opt.asOf);
 assert.deepEqual(result.dates,['2024-01-05']);
 assert.deepEqual(result.rows,[{eligible:1,mae:2,bias:2},{eligible:1,mae:1,bias:-1}]);
 assert.deepEqual(commonInterimErrors(forecastView(p,{...pairedOptions,from:'2024-01-06'}),opt.asOf).dates,[]);
 assert.equal(commonInterimErrors(forecastView(p,opt),opt.asOf),null);
});
test('common dates exclude an equal-time record, missing path or unconfirmed baseline',()=>{
 for(const mutate of [s=>s.recordedAt='2024-01-05T21:00:00Z',s=>s.points.shift(),s=>s.baseClose=99]){
  const p=pairedInput();mutate(p.forecasts[1]);
  const result=commonInterimErrors(forecastView(p,pairedOptions),opt.asOf);
  assert.deepEqual(result.dates,[]);
  assert.deepEqual(result.rows.map(x=>x.mae),[null,null]);
 }
});
test('flat benchmark separates direction from magnitude and counts equality once',()=>{
 const p=pairedInput();
 const result=commonInterimErrors(forecastView(p,pairedOptions),opt.asOf);
 assert.deepEqual(result.flat,[
  {mae:1,gain:-1,better:0,worse:1,tied:0,matched:0},
  {mae:1,gain:0,better:0,worse:0,tied:1,matched:1}
 ]);
 p.forecasts[1].points[0].value=97;
 const overshoot=commonInterimErrors(forecastView(p,pairedOptions),opt.asOf).flat[1];
 assert.deepEqual([overshoot.matched,overshoot.worse,overshoot.gain],[1,1,-1]);
 p.observations[1].close=100;
 p.forecasts[0].points[0].value=100;
 const flat=commonInterimErrors(forecastView(p,pairedOptions),opt.asOf).flat;
 assert.equal(flat[0].matched,1);
 assert.equal(flat[0].tied,1);
 assert.equal(flat[1].matched,0);
 assert.equal(flat[1].gain,-3);
});
test('common benchmark averages use only the intersection even after cropping',()=>{
 const p=pairedInput(),date='2024-01-08';
 p.observations.push({...p.observations[1],date,close:104,availableAt:date+'T21:00:00Z'});
 for(const s of p.forecasts)s.points.splice(1,0,{date,value:103});
 const get=from=>commonInterimErrors(forecastView(p,{...pairedOptions,from}),opt.asOf).flat[0];
 assert.deepEqual(get(r.baseDate),{mae:2.5,gain:1,better:1,worse:1,tied:0,matched:1});
 assert.equal(get(date).gain,3);
 assert.equal(get(r.targetDate),null);
});
import './phase2-forecast-session-durations.test.mjs';
