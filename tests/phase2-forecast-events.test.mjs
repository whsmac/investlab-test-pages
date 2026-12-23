import test from 'node:test';import assert from 'node:assert/strict';
import {forecastEventContext,validateEventAnchorSet,eventAnchorKey} from '../src/analysis/phase2-forecast-events.mjs';
const packet={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-2024-01-05',observation_date:'2024-01-05',context_cutoff_date:'2024-01-08',kind:'weekly_below'},{id:'MA-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-15',kind:'weekly_above'}]};
const view={observed:[{date:'2024-01-05',value:100}],series:[{seriesId:'a',modelId:'A',version:1,visiblePoints:[{date:'2024-01-04',errorReturnPctPoints:1},{date:'2024-01-06',errorReturnPctPoints:-3},{date:'2024-01-10',errorReturnPctPoints:2}]}]};
const opt={ticker:'NDX',from:'2024-01-02',to:'2024-01-15',asOf:'2024-01-16T00:00:00Z'};
test('shared anchor identity, date and later confirmation preserved',()=>{const r=forecastEventContext([packet],view,opt);assert.equal(r.events.length,2);assert.equal(r.events[0].key,'NDX|MA-2024-01-05');assert.equal(r.events[0].observed,100);assert.equal(r.events[1].observed,null);assert.equal(r.errors.length,1);assert.equal(r.errors[0].increasePctPoints,2);assert.deepEqual(r.errors[0].related,[{key:'NDX|MA-2024-01-05',number:1,confirmationAfterError:true}]);assert.equal(r.causalityVerified,false);});
test('yesterday KST cutoff excludes today and unconfirmed weekly signals',()=>{const r=forecastEventContext([packet],view,{...opt,asOf:'2024-01-14T16:00:00Z'});assert.equal(r.through,'2024-01-14');assert.equal(r.events.length,1);});
test('filter and duplicate or future packet rejection',()=>{assert.equal(forecastEventContext([packet],view,{...opt,ticker:'SPX'}).events.length,0);assert.equal(forecastEventContext([packet],view,{...opt,kind:'none'}).events.length,0);assert.throws(()=>forecastEventContext([packet,packet],view,opt));assert.throws(()=>forecastEventContext([packet],view,{...opt,asOf:'2024-01-14T00:00:00Z'}));});
test('no fabricated errors or causal relation, missing points and subsequent events excluded',()=>{const r=forecastEventContext([packet],{...view,series:[{...view.series[0],visiblePoints:[{date:'2024-01-04',errorReturnPctPoints:1},{date:'2024-01-05',errorReturnPctPoints:null},{date:'2024-01-06',errorReturnPctPoints:2}]}]}, {...opt,windowDays:1});assert.equal(r.errors[0].previousDate,'2024-01-04');assert.equal(r.errors[0].related.length,1);assert.equal(r.modelEligible,false);});

test('24-19 event change uses previous displayed input observation only; provenance and no causal claim',()=>{const v={...view,observed:[{date:'2024-01-01',value:70},{date:'2024-01-04',value:80},{date:'2024-01-05',value:100},{date:'2024-01-15',value:120}]};const r=forecastEventContext([packet],v,opt);const e=r.events[0];assert.equal(e.priorObservedDate,'2024-01-04');assert.equal(e.priorObservedValue,80);assert.equal(e.observedChangePct,25);assert.equal(e.sourceAsOf,packet.data_as_of);assert.equal(e.sourceFirstDate,packet.first_observation);assert.equal(e.sourceLastDate,packet.last_observation);assert.equal(e.causalImpactVerified,false);assert.equal(r.events[1].observedChangePct,null);const cropped=forecastEventContext([packet],v,{...opt,from:'2024-01-05'});assert.equal(cropped.events[0].priorObservedDate,null);assert.equal(cropped.events[0].observedChangePct,null);assert.equal(r.causalityVerified,false);});

test('24-20 related filter keeps original event numbers and common error statistics; no importance claim',()=>{const full=forecastEventContext([packet],view,opt),filtered=forecastEventContext([packet],view,{...opt,relatedOnly:true});assert.equal(filtered.totalEventCount,2);assert.deepEqual(filtered.events.map(e=>[e.id,e.number]),[['MA-2024-01-05',1]]);assert.deepEqual(filtered.errors,full.errors);assert.equal(filtered.causalityVerified,false);assert.throws(()=>forecastEventContext([packet],view,{...opt,relatedOnly:'true'}));});
test('24-21 error interval reports exact endpoint input values and missing intermediate points',()=>{const v={...view,series:[{...view.series[0],visiblePoints:[{date:'2024-01-04',errorReturnPctPoints:1,observed:100,predicted:101},{date:'2024-01-05',errorReturnPctPoints:null,observed:null,predicted:102},{date:'2024-01-06',errorReturnPctPoints:-3,observed:100,predicted:97}]}]};const r=forecastEventContext([packet],v,opt),e=r.errors[0];assert.equal(e.elapsedCalendarDays,2);assert.equal(e.missingBetween,1);assert.deepEqual([e.previousObserved,e.previousPredicted,e.observed,e.predicted],[100,101,100,97]);assert.equal(e.increasePctPoints,2);assert.equal(e.related[0].confirmationAfterError,true);assert.equal(forecastEventContext([packet],v,{...opt,from:'2024-01-05'}).errors.length,0);});

test('24-17 exact date scope, KST yesterday and no date substitution on a missing price date',()=>{const p={...packet,mode:'decline',events:['2024-01-04','2024-01-05','2024-01-06','2024-01-07','2024-01-08'].map(date=>({id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'})),data_as_of:'2024-01-08',last_observation:'2024-01-08'};const r=forecastEventContext([p],view,{...opt,from:'2024-01-05',to:'2024-01-09',asOf:'2024-01-07T15:01:00Z'});assert.equal(r.through,'2024-01-07');assert.deepEqual(r.events.map(e=>e.date),['2024-01-05','2024-01-06','2024-01-07']);assert.equal(r.events[1].observed,null);assert.equal(r.events[2].observed,null);const cropped=forecastEventContext([p],view,{...opt,from:'2024-01-06',to:'2024-01-06',asOf:'2024-01-08T00:00:00Z'});assert.deepEqual(cropped.events.map(e=>e.date),['2024-01-06']);assert.equal(cropped.events[0].observed,null);});

test('24-25 exact duplicate versus conflicting source version, independent ticker and mode',()=>{const reordered=Object.fromEntries(Object.entries(structuredClone(packet)).reverse());assert.throws(()=>validateEventAnchorSet([packet,reordered],{latestDate:'2024-01-16'}),/동일 이벤트 파일 중복/);assert.throws(()=>forecastEventContext([packet,{...packet,events:packet.events.slice(0,1)}],view,opt),/서로 다른 자료 버전/);assert.equal(forecastEventContext([packet,{...packet,ticker:'SPX'}],view,opt).events.length,2);assert.throws(()=>validateEventAnchorSet([packet],{latestDate:'2024-01-14'}),/기준일 이후/);});

test('472 research cutoff preserves older anchor originals but excludes pre-2000 events, warmup and errors',()=>{
 const historical={...packet,mode:'decline',first_observation:'1999-01-01',last_observation:'2000-01-05',data_as_of:'2000-01-05',observation_count:200,events:['1999-12-31','2000-01-01','2000-01-03'].map(date=>({id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'}))};
 const before=structuredClone(historical),v={observed:[{date:'1999-12-31',value:50},{date:'2000-01-01',value:100},{date:'2000-01-03',value:110}],series:[{seriesId:'a',modelId:'A',version:1,visiblePoints:[{date:'1999-12-31',errorReturnPctPoints:1},{date:'2000-01-01',errorReturnPctPoints:3},{date:'2000-01-03',errorReturnPctPoints:5}]}]};
 const opts={ticker:'NDX',from:'1999-12-31',to:'2000-01-05',asOf:'2000-01-06T00:00:00Z'};
 const r=forecastEventContext([historical],v,opts);
 assert.deepEqual(r.events.map(e=>e.date),['2000-01-01','2000-01-03']);assert.equal(r.coverage[0].from,'2000-01-01');assert.equal(r.events[0].sourceFirstDate,'1999-01-01');assert.equal(r.events[0].priorObservedDate,null);assert.equal(r.events[0].observedChangePct,null);assert.equal(r.events[1].priorObservedDate,'2000-01-01');assert.ok(Math.abs(r.events[1].observedChangePct-10)<1e-9);assert.equal(r.errors.length,1);assert.equal(r.errors[0].previousDate,'2000-01-01');assert.equal(r.errors[0].date,'2000-01-03');assert.deepEqual(historical,before);
 const past=forecastEventContext([historical],v,{...opts,to:'1999-12-31'});assert.deepEqual(past.events,[]);assert.deepEqual(past.errors,[]);assert.deepEqual(past.coverage,[]);
 const oldOnly={...historical,last_observation:'1999-12-31',data_as_of:'1999-12-31',events:historical.events.slice(0,1)};
 assert.deepEqual(forecastEventContext([oldOnly],v,opts).coverage,[]);
});

 test('23-93 candidate references distinguish ticker and kind while source revisions remain separate',()=>{const date='2024-01-05',ids=['DD-','UP-','MA-'].map(prefix=>prefix+date),keys=['NDX','SPX'].flatMap(ticker=>ids.map(id=>eventAnchorKey(ticker,id)));assert.equal(new Set(keys).size,6);assert.equal(eventAnchorKey('NDX',ids[0]),'NDX|DD-'+date);assert.throws(()=>eventAnchorKey('TQQQ',ids[0]));assert.throws(()=>eventAnchorKey('NDX','DD-2024-02-30'));assert.throws(()=>eventAnchorKey('NDX','bad-'+date));const spx={...packet,ticker:'SPX'};assert.equal(forecastEventContext([packet,spx],view,opt).events[0].key,'NDX|MA-'+date);assert.equal(forecastEventContext([packet,spx],view,{...opt,ticker:'SPX'}).events[0].key,'SPX|MA-'+date);assert.throws(()=>validateEventAnchorSet([packet,{...packet,events:packet.events.slice(0,1)}],{latestDate:'2024-01-16'}),/서로 다른 자료 버전/);});

import {errorEventTimeline} from '../src/analysis/phase2-forecast-events.mjs';
test('widening preserves signed endpoints, later confirmation and independent snapshot date',()=>{
 const {events,errors:[e]}=forecastEventContext([packet],view,opt);
 assert.deepEqual(e.direction,{before:1,current:-3,crossed:true});
 assert.deepEqual(e.follow,{date:'2024-01-10',absolute:2});
 const [t]=errorEventTimeline(e,events);
 assert.deepEqual([t.observedPhase,t.confirmedPhase,t.sourcePhase],['between','later','later']);
 assert.equal(t.availabilityVerified,false);
 assert.deepEqual(errorEventTimeline(e,[]),[]);
 assert.equal(forecastEventContext([packet],view,{...opt,to:e.date}).errors[0].follow,null);
});
test('missing immediate point stays missing, with no replacement by a later close',()=>{
 const v=structuredClone(view);
 v.series[0].visiblePoints.splice(2,0,{date:'2024-01-07',errorReturnPctPoints:null});
 assert.deepEqual(forecastEventContext([packet],v,opt).errors[0].follow,{date:'2024-01-07',absolute:null});
});
test('prior occurrence, same-day confirmation and a later source are distinct',()=>{
 const {events,errors:[e]}=forecastEventContext([packet],view,opt);
 const [x]=errorEventTimeline({...e,previousDate:'2024-01-05',date:'2024-01-08'},events);
 assert.deepEqual([x.observedPhase,x.confirmedPhase,x.sourcePhase],['prior','same','later']);
});

import {screenForecastEvents} from '../src/analysis/phase2-forecast-events.mjs';
test('major display uses shared daily bands, stable ids, and never a multi-day change',()=>{
 const events=[3,-2,1,8,null].map((observedChangePct,i)=>({number:i+1,key:'e'+i,date:'2024-01-05',priorObservedDate:i===3?'2024-01-02':'2024-01-04',observedChangePct}));
 const v={events,errors:[{increasePctPoints:4,related:events.map(({key})=>({key}))}]};
 const run=(k,l)=>screenForecastEvents(v,k,l);
 assert.deepEqual(run('NDX','major').events.map(x=>x.number),[1]);
 const s=run('SPX','major');
 assert.deepEqual(s.importanceCounts,{major:2,other:1,unknown:2});
 assert.deepEqual(s.errors[0].related.map(x=>x.key),['e0','e1']);
 assert.deepEqual(run('SPX','unknown').events.map(x=>x.number),[4,5]);
 assert.deepEqual(run('SPX','all').errors,v.errors);
 assert.equal(v.events[0].importance,undefined);
 assert.throws(()=>run('NDX','missing'));
});

import {explainErrorIncrease} from '../src/analysis/phase2-forecast-events.mjs';
const parts=(previousObserved,observed,previousPredicted,predicted,missingBetween=0)=>
 explainErrorIncrease({previousObserved,observed,previousPredicted,predicted,missingBetween});
test('forecast can offset part of a price move despite increasing absolute error',()=>{
 const x=parts(99,105,98,103);
 assert.deepEqual([x.observedMove,x.predictedMove,x.before,x.after,x.change],[6,5,1,2,1]);
 assert.deepEqual([x.frozenForecast,x.frozenMarket,x.observedPart,x.predictedPart],[7,4,2,-1]);
 assert.equal(x.orderSensitive,true);assert.equal(x.causal,false);
});
test('symmetric contribution arithmetic, fixed endpoints and a crossing',()=>{
 for(const [a,b,p,q] of [[100,100,100,101],[100,105,100,100],[100,90,99,103],[100,105,102,100]]){
  const x=parts(a,b,p,q,2),y=parts(p,q,a,b);
  assert.equal(x.change,x.observedPart+x.predictedPart);
  assert.equal(x.predictedPart,y.observedPart);assert.equal(x.missingBetween,2);
 }
 assert.equal(parts(100,100,100,101).observedPart,0);
 assert.equal(parts(100,105,100,100).predictedPart,0);
});
test('incomplete, unchanged or shrinking endpoint errors have no increase explanation',()=>{
 for(const v of [null,NaN,Infinity,0,-1,undefined])assert.equal(parts(100,v,101,109),null);
 assert.equal(parts(100,105,101,104),null);assert.equal(parts(100,105,102,105),null);
});

test('24-17 confirmation and snapshot cutoffs precede error linking and include equality',()=>{
 const read=(to,confirmation)=>forecastEventContext([packet],view,{...opt,to,confirmation});
 const early=read('2024-01-06','confirmed');
 assert.equal(early.events.length,0);
 assert.deepEqual(early.errors[0].related,[]);
 assert.deepEqual(early.excluded,{confirmation:1,snapshot:0});
 assert.equal(read('2024-01-06','retrospective').events.length,1);
 assert.equal(read('2024-01-08','confirmed').events.length,1);
 assert.deepEqual(read('2024-01-12','snapshot').excluded,{confirmation:1,snapshot:1});
 const same=read('2024-01-15','snapshot');
 assert.equal(same.events.length,2);
 assert.equal(same.firstAvailableVerified,false);
 assert.equal(same.errors[0].related[0].confirmationAfterError,true);
 assert.throws(()=>read('2024-01-15','other'));
});
test('Korea midnight still limits confirmation even when requested end is later',()=>{
 const before=forecastEventContext([packet],view,{...opt,asOf:'2024-01-15T14:59:59Z',confirmation:'snapshot'});
 assert.equal(before.through,'2024-01-14');
 assert.equal(before.events.length,0);
 assert.equal(forecastEventContext([packet],view,{...opt,asOf:'2024-01-15T15:00:00Z',confirmation:'snapshot'}).events.length,2);
});

function datedErrors(recordedAt,mode='declared-issued'){
 const series={...view.series[0],mode,recordedAt,visiblePoints:view.series[0].visiblePoints.map(p=>({...p,availableAt:p.date+'T21:00:00Z'}))};
 return {...view,series:[series]};
}
test('24-21 recording at either close fails the prior-only test including offset equality',()=>{
 const read=(stamp,priorOnly=false,mode)=>forecastEventContext([packet],datedErrors(stamp,mode),{...opt,priorOnly,relatedOnly:true});
 assert.equal(read('2024-01-04T20:59:59Z',true).errors.length,1);
 assert.equal(read('2024-01-05T06:00:00+09:00').errors[0].timing,'previousKnown');
 assert.equal(read('2024-01-06T21:00:00Z').errors[0].timing,'currentKnown');
 for(const [at,mode] of [['2024-01-04T21:00:00Z'],['2024-01-06T21:00:00Z'],[null],['2024-01-03T21:00:00Z','historical-simulation']]){
  const r=read(at,true,mode);
  assert.deepEqual([r.errors.length,r.events.length],[0,0]);
 }
});
test('24-21 strict exclusion retains the next actual comparison endpoint',()=>{
 const v=datedErrors('2024-01-02T20:00:00Z'),points=v.series[0].visiblePoints;
 points.splice(1,0,{date:'2024-01-05',errorReturnPctPoints:null});
 points.at(-1).errorReturnPctPoints=5;
 const r=forecastEventContext([packet],v,{...opt,priorOnly:true});
 assert.equal(r.timingCounts.gaps,1);
 assert.deepEqual(r.errors.map(e=>[e.previousDate,e.increasePctPoints]),[['2024-01-06',2]]);
 assert.equal(forecastEventContext([packet],v,opt).errors.length,2);
});

import {eventDateForecasts} from '../src/analysis/phase2-forecast-events.mjs';
test('24-22 event date is fixed before confirmation, no same-day or retrospective forecasts',()=>{
 const event={date:'2024-01-05',confirmationDate:'2024-01-08',observed:99};
 const make=recordedAt=>({seriesId:'a',modelId:'A',version:1,mode:'declared-issued',recordedAt,confirmedBase:100,
  visiblePoints:[{date:event.date,predicted:102,observed:99,errorReturnPctPoints:3,availableAt:'2024-01-05T21:00:00Z'}]});
 const v=make('2024-01-05T08:59:59+09:00');
 const result=eventDateForecasts(event,{series:[v,make('2024-01-05T09:00:00+09:00'),make('2024-01-05T21:00:00Z'),{...v,mode:'historical-simulation'},make(null)]});
 assert.deepEqual(result.rows.map(x=>x.status),['prior','sameOrLater','retrospective','simulation','unknown']);
 assert.equal(result.prior,1);
 assert.equal(result.rows[0].matches,false);
 assert.equal(result.rows[0].error,3);
 assert.ok(result.rows.slice(1).every(x=>!Object.hasOwn(x,'error')));
});
test('24-22 no nearest-date replacement or scoring on mismatched observations',()=>{
 const v=datedErrors('2024-01-02T20:00:00Z'),s=v.series[0];
 s.confirmedBase=100;
 assert.equal(eventDateForecasts({date:'2024-01-05',observed:100},v).rows[0].status,'missingPoint');
 Object.assign(s.visiblePoints[0],{predicted:101,observed:100});
 assert.equal(eventDateForecasts({date:'2024-01-04',observed:99},v).rows[0].status,'missingBaseOrClose');
});

import {eventFlankErrors} from '../src/analysis/phase2-forecast-events.mjs';
test('24-21 prior and following observations use fixed versions, no substitution or late records',()=>{
 const [prior,anchor,next]=[4,5,8].map(i=>{
  const date='2024-01-0'+i;return {date,close:100,availableAt:date+'T21:00:00Z'};
 });
 const path={prior,anchor,follow:[{step:1,point:next}]};
 const series=['A','B'].map(modelId=>({modelId,seriesId:modelId,version:1,mode:'declared-issued',
  confirmedBase:100,recordedAt:'2024-01-03T20:00:00Z',
  visiblePoints:[prior,anchor,next].map(({date,availableAt},i)=>({date,availableAt,observed:100,predicted:[99,103,98][i],errorReturnPctPoints:[-1,3,-2][i]}))}));
 const read=()=>eventFlankErrors({series},path);
 assert.deepEqual(read().map(x=>[x.common,x.rows[0].increase]),[[true,2],[true,-1]]);
 series[1].recordedAt=prior.availableAt;
 assert.deepEqual(read().map(x=>x.common),[false,true]);
 series[1].visiblePoints[2].date='2024-01-09';
 assert.equal(read()[1].rows.length,1);
 next.availableAt=null;
 assert.equal(read()[1].rows.length,0);
 path.prior=null;
 assert.equal(read()[0],null);
});
import {eventErrorContinuity as track} from '../src/analysis/phase2-forecast-events.mjs';
test('24-21 simultaneous paths cannot borrow the opposite flank from a revision or another series',()=>{
 const x={seriesId:'one',modelId:'A',version:1,before:1,after:3},y={...x,before:3,after:2};
 const join=(rows,to='d')=>track([{rows:[x],to},{rows,from:'d'}]);
 for(const patch of [{seriesId:'two'},{modelId:'B'},{version:2},{before:4},{after:NaN}])
  assert.deepEqual(join([{...y,...patch}]).rows,[]);
 assert.deepEqual(join([y,y]).rows,[]);
 assert.equal(join([y],'other'),null);
 assert.equal(track([null,null]),null);
});
test('24-21 only the common version distinguishes sustained, partial and complete reversals',()=>{
 const a={seriesId:'one',modelId:'A',version:1,before:1,after:3};
 for(const [last,state] of [[5,'wider'],[3,'unchanged'],[2,'partial'],[1,'recovered'],[0,'recovered'],[1+1e-12,'recovered']]){
  const y={...a,before:3,after:last};
  const r=track([{to:'d',rows:[a,{...a,version:2}]},{from:'d',rows:[{...y,version:3},y]}]);
  assert.equal(r.rows.length,1);assert.equal(r.rows[0].state,state);
  assert.equal(r.rows[0].net,last-1);assert.equal(r.causalityVerified,false);
 }
 assert.equal(track([{to:'d',rows:[{...a,before:4}]},{from:'d',rows:[{...a,before:3}]}]).rows[0].state,'noOnset');
});
test('24-19 exact seven-day boundary, longer gaps retain provenance only',()=>{
 const read=date=>forecastEventContext([packet],{...view,observed:[...view.observed,{date,value:80}]},{...opt,from:'2023-12-28'}).events[0];
 assert.equal(read('2023-12-29').observedChangePct,25);
 const x=read('2023-12-28');
 assert.equal(x.observedChangePct,null);assert.equal(x.priorObservedDate,'2023-12-28');
 assert.equal(x.observed,100);assert.equal(x.causalImpactVerified,false);
});
test('24-19 explicit missing observation interrupts change but keeps event and error measures',()=>{
 for(const value of [null,0,NaN]){
  const r=forecastEventContext([packet],{...view,observed:[{date:'2024-01-03',value:80},{date:'2024-01-04',value},...view.observed]},opt);
  assert.equal(r.events[0].priorObservedDate,null);
  assert.equal(r.events[0].observedChangePct,null);
  assert.equal(r.events[0].observed,100);
  assert.deepEqual(r.errors,forecastEventContext([packet],view,opt).errors);
 }
});

import {sharedErrorIntervals} from '../src/analysis/phase2-forecast-events.mjs';
test('same endpoints group distinct models, preserve versions and count each visible event once',()=>{
 const e={key:'e',number:3},a={date:'2024-01-12',previousDate:'2024-01-05',modelId:'A',seriesId:'a',version:1,related:[e,{key:'hidden'}]};
 const v={events:[e],errors:[a,{...a,version:2},{...a,modelId:'B',previousDate:'2024-01-02'}]};
 assert.deepEqual(sharedErrorIntervals(v),[]);
 const b={...a,modelId:'B',seriesId:'b'};
 v.errors.push(b);
 const [g]=sharedErrorIntervals(v);
 assert.equal(g.modelCount,2);assert.equal(g.versions.length,3);assert.deepEqual(g.events,[e]);
 assert.equal(sharedErrorIntervals({...v,events:[]})[0].events.length,0);
 assert.equal(a.related.length,2);
});

import {summarizeErrorLinks} from '../src/analysis/phase2-forecast-events.mjs';
test('24-16 indexed date windows preserve ties and inclusive bounds across kinds and models',()=>{
 const dates=Array.from({length:14},(_,i)=>'2024-01-'+String(i+2).padStart(2,'0'));
 const decline={...packet,mode:'decline',events:dates.map(d=>({id:'DD-'+d,observation_date:d,context_cutoff_date:d,kind:'decline'}))};
 const visiblePoints=dates.map((date,i)=>({date,errorReturnPctPoints:i}));
 const series=['A','A','B'].map((modelId,i)=>({modelId,seriesId:'s'+i,version:i+1,visiblePoints}));
 for(const windowDays of [1,3,7])for(const confirmation of ['retrospective','confirmed','snapshot']){
  const r=forecastEventContext([packet,decline],{observed:[],series},{...opt,to:'2024-01-13',windowDays,confirmation,relatedOnly:true});
  const all=forecastEventContext([packet,decline],{observed:[],series:[]},{...opt,to:'2024-01-13',windowDays,confirmation});
  for(const row of r.errors){
   const expected=all.events.filter(e=>e.date<=row.date&&Date.parse(row.date)-Date.parse(e.date)<=windowDays*86400000);
   assert.deepEqual(row.related.map(x=>x.key),expected.map(x=>x.key));
  }
  assert.deepEqual(r.events,all.events);
 }
});
test('24-16 filtered event counts separate models, date pairs, versions and missing references',()=>{
 const a={key:'a'},b={key:'b'},selected=new Map([['a',a]]);
 const row={previousDate:'2024-01-03',date:'2024-01-05',modelId:'A',related:[a,b]};
 const errors=[row,{...row,version:2},{...row,modelId:'B'},{...row,previousDate:'2024-01-02'},{...row,related:[b]}];
 assert.deepEqual(summarizeErrorLinks(errors,selected),{links:4,linkedEvents:1,intervals:2,models:2,linkedRows:4,unlinkedRows:1,causalityVerified:false});
 assert.equal(summarizeErrorLinks(errors,new Map()).unlinkedRows,5);
});

import {statementDates} from '../src/analysis/phase2-statement-dates.mjs';
import {readFileSync} from 'node:fs';
test('24-16 preserve the statement archive and use only unique exact observation dates',()=>{
 const input=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url)));
 const opts={from:'2000-01-01',to:'2025-01-01',asOf:'2024-01-01T00:00:00Z'};
 const events=statementDates({...opts,observed:[{date:'2018-12-20',value:80},{date:'2019-01-30',value:100},
  {date:'2020-03-03',value:70},{date:'2020-03-03',value:71}]});
 assert.equal(events.length,7);
 assert.deepEqual(events.map(({date,value,...rest})=>rest),input.records.map(({effectiveDateSource,...rest})=>rest));
 assert.deepEqual(events.map(x=>x.value),[null,100,null,null,null,null,null]);
 assert.equal(events[0].date,'2018-12-19');
 assert.equal(events[0].effectiveDate,'2018-12-20');
});
test('24-17 bound the automatic overlay by display range, base date, KST yesterday and publication instant',()=>{
 const opts={from:'2023-07-26',to:'2023-09-20',asOf:'2023-09-20T18:00:00Z',observed:[]};
 for(const delta of [{asOf:'2023-09-20T14:59:59Z'},{asOf:'2023-09-20T17:59:59Z'},
                     {baseDate:'2023-09-19'},{to:'2023-09-19'}]){
  assert.deepEqual(statementDates({...opts,...delta}).map(e=>e.date),['2023-07-26']);
 }
 assert.deepEqual(statementDates(opts).map(e=>e.date),['2023-07-26','2023-09-20']);
 assert.deepEqual(statementDates({...opts,from:opts.to}).map(e=>e.date),['2023-09-20']);
});

import {eventDisplayClock,statementDates as visibleStatements} from '../src/analysis/phase2-statement-dates.mjs';
test('24-17 KST midnight advances the date, not a later New York announcement',()=>{
 const at=s=>eventDisplayClock(Date.parse(s));
 const end=at('2023-09-20T14:59:59.999Z');
 assert.equal(end.yesterday,'2023-09-19');
 assert.equal(end.next,Date.parse('2023-09-20T15:00:00Z'));
 const midnight=eventDisplayClock(end.next);
 assert.equal(midnight.yesterday,'2023-09-20');
 assert.equal(midnight.next,Date.parse('2023-09-20T18:00:00Z'));
 const events=clock=>visibleStatements({from:'2023-09-20',to:'2023-09-20',observed:[],asOf:clock.asOf});
 assert.equal(events(midnight).length,0);
 assert.equal(events(eventDisplayClock(midnight.next-1)).length,0);
 assert.equal(events(eventDisplayClock(midnight.next)).length,1);
 assert.equal(eventDisplayClock(midnight.next).next,Date.parse('2023-09-21T15:00:00Z'));
});

import {additionalMarketDates,archivedClosures} from '../src/analysis/phase2-statement-dates.mjs';
test('24-17 four releases and four closures retain archived date, issuer and precision',()=>{
 const read=name=>JSON.parse(readFileSync(new URL('../docs/phase2/'+name,import.meta.url)));
 const closed=read('financial-shock-anchor-evidence-v2-20261215.json').exchangeCheckpoints.filter(x=>x.expected==='closed');
 assert.deepEqual(archivedClosures,closed.map(({exchange,date,expected,sourceUrl})=>({exchange,date,expected,sourceUrl})));
 const opts={from:'2000-01-01',to:'2026-12-24',asOf:'2026-12-24T00:00:00Z',observed:[]};
 const releases=read('macro-release-samples-20261215.json').records;
 const events=additionalMarketDates({...opts,ticker:'SPX'});
 assert.deepEqual(events,releases.map(({publishedAt,kind,referencePeriod,sourceUrl,changeBp})=>({publishedAt,date:publishedAt.slice(0,10),kind,referencePeriod,sourceUrl,changeBp,value:null})));
 assert.equal(additionalMarketDates({...opts,ticker:'NDX'}).length,8);
 for(const e of events){
  const stamp=Date.parse(e.publishedAt),at=t=>additionalMarketDates({...opts,ticker:'NDX',from:e.date,to:e.date,asOf:new Date(t).toISOString()});
  assert.equal(at(stamp-1).length,0);
  const midnight=Date.parse(e.date)+15*3600000;
  assert.equal(at(Math.max(stamp,midnight)-1).length,0);
  assert.equal(at(Math.max(stamp,midnight)).length,1);
 }
});
test('24-17 two closed dates stay separate, conflicting quotes never supply adjacent prices',()=>{
 const opts={ticker:'NDX',from:'2012-10-26',to:'2012-10-31',asOf:'2012-11-01T00:00:00Z',
  observed:['2012-10-26','2012-10-29','2012-10-31'].map(date=>({date,value:100}))};
 const rows=additionalMarketDates(opts);
 assert.deepEqual(rows.map(x=>[x.date,x.prior,x.next,x.value,x.conflict]),[
  ['2012-10-29','2012-10-26','2012-10-31',null,true],['2012-10-30','2012-10-26','2012-10-31',null,false]]);
 const narrow=additionalMarketDates({...opts,from:'2012-10-30',to:'2012-10-30'});
 assert.equal(narrow.length,1);assert.equal(narrow[0].prior,null);assert.equal(narrow[0].next,null);
});

import {marketDateGroups} from '../src/analysis/phase2-statement-dates.mjs';
test('24-16 shared overlay respects the analysis cutoff across both collections',()=>{
 const scope={from:'2023-09-20',to:'2025-01-10',asOf:'2025-02-01T00:00:00Z',ticker:'NDX',
  observed:[{date:'2024-08-14',value:100},{date:'2024-09-06',value:200}]};
 const dates=options=>marketDateGroups({...scope,...options}).flat().map(e=>e.date).sort();
 assert.deepEqual(dates({baseDate:'2023-09-19'}),[]);
 assert.deepEqual(dates({baseDate:'2024-08-14'}),['2023-09-20','2024-08-14']);
 assert.deepEqual(dates({ticker:'SPX'}),['2023-09-20','2024-08-14','2024-09-06','2024-09-18']);
 assert.equal(dates({}).at(-1),'2025-01-09');
 assert.equal(marketDateGroups({...scope,baseDate:'2025-01-09'})[1].at(-1).next,null);
});
