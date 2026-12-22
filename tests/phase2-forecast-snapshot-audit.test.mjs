import test from 'node:test';import assert from 'node:assert/strict';import {compareForecastSnapshots} from '../src/analysis/phase2-forecast-snapshot-audit.mjs';
const h='a'.repeat(64),r={seriesId:'s1',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const sim={...r,seriesId:'sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'},rev={...r,version:2,revisionOf:1,issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]};
const o={ticker:'NDX',date:'2024-01-02',close:100,availableAt:'2024-01-02T21:00:00Z',sourceRef:'fixture'};
const packet=(f=[r,sim],obs=[o])=>({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:f,observations:obs}),opt={consent:true,asOf:'2024-02-01T00:00:00Z'};
test('append a version without rewriting prior content, order and key order are irrelevant',()=>{const current=packet([rev,sim,Object.fromEntries(Object.entries(r).reverse())]);const x=compareForecastSnapshots(packet(),current,opt);assert.deepEqual(x.forecast.counts,{unchanged:2,changed:0,missing:0,added:1});assert.equal(x.retainedFirstCount,2);assert.equal(x.priorForecastContentRetained,true);assert.equal(x.chronologyVerified,false);assert.equal(x.actualForecastCount,0);assert.equal(x.immutableArchive,false);});
test('report altered first version and missing simulated record, separately report changed observations',()=>{const x=compareForecastSnapshots(packet(),packet([{...r,points:[{date:'2024-01-12',value:111}]}],[{...o,close:101}]),opt);assert.deepEqual(x.forecast.counts,{unchanged:0,changed:1,missing:1,added:0});assert.deepEqual(x.forecast.audit[0].changedFields,['points']);assert.equal(x.retainedFirstCount,0);assert.equal(x.priorForecastContentRetained,false);assert.deepEqual(x.observation.audit[0].changedFields,['close']);assert.equal(x.modes[1].missing,1);});
test('no prior content not an integrity pass and consent/invalid revisions rejected',()=>{const x=compareForecastSnapshots(packet([],[]),packet(),opt);assert.equal(x.priorForecastContentRetained,false);assert.equal(x.priorObservationContentRetained,false);assert.throws(()=>compareForecastSnapshots(packet(),packet([rev]),opt));assert.throws(()=>compareForecastSnapshots(packet(),packet(),{...opt,consent:false}));});

const audit=(before,after)=>compareForecastSnapshots(packet(before),packet(after),opt).lineage;
test('separates new series and multiple extensions from rewriting a prior revision',()=>{
 const third={...rev,version:3,revisionOf:2,modelVersion:'v2',parametersHash:'c'.repeat(64),issuedAt:'2024-01-06T22:00:00Z',recordedAt:'2024-01-06T22:00:00Z'};
 const x=audit([r],[third,sim,rev,r]);
 assert.deepEqual([x.newSeries,x.extended,x.preservedExtensions,x.conflicts],[1,1,2,0]);
 const v=x.series.find(s=>s.seriesId===r.seriesId).additions[1];
 assert.deepEqual([v.previousModelVersion,v.modelVersion,v.parametersChanged,v.inputChanged],['v1','v2',true,false]);
 const y=audit([r,rev],[r,{...rev,inputHash:'d'.repeat(64)},third]);
 assert.equal(y.series[0].status,'rewritten');assert.equal(y.preservedExtensions,0);
});
test('mode changes in either direction cannot be classified as an extension',()=>{
 const other={...r,mode:'historical-simulation'};
 for(const [before,after] of [[[other],[r,rev]],[[r],[other]]]){
  const x=audit(before,after);
  assert.deepEqual([x.modeChanges,x.conflicts,x.extended],[1,1,0]);
 }
});
test('shortened and missing series remain distinct from retained first versions',()=>{
 const x=audit([sim,r,rev],[r]);
 assert.deepEqual(x.series.map(s=>s.status),['shortened','missing']);
 assert.equal(x.conflicts,2);assert.equal(x.modeChanges,0);
});
