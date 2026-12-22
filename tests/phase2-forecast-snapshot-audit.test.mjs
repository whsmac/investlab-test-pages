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
const endpoint={...o,date:r.targetDate,availableAt:r.targetDate+'T21:00:00Z',close:105};
test('only identical versions isolate a target revision, with separate simulation and issuance',()=>{
 const old=packet([r,sim],[o,endpoint]),current=packet([r,sim,rev],[o,{...endpoint,close:98}]);
 const x=compareForecastSnapshots(old,current,opt);
 assert.deepEqual(x.impact.map(i=>i.mode),['declared-issued','historical-simulation']);
 assert.equal(x.impact[0].directionChanged,true);
 assert.equal(x.impact[0].errorChange,7);
 assert.equal(compareForecastSnapshots(current,old,opt).impact[0].errorChange,-7);
 current.forecasts[0]={...r,inputHash:'c'.repeat(64)};
 assert.deepEqual(compareForecastSnapshots(old,current,opt).impact.map(x=>x.seriesId),['sim']);
});
test('base availability, missing targets and retrospective declarations prevent false improvement',()=>{
 const original=packet([r],[o,endpoint]);
 const x=compareForecastSnapshots(original,packet([r],[{...o,availableAt:r.issuedAt},endpoint]),opt).impact[0];
 assert.equal(x.after.status,'baseline');assert.equal(x.errorChange,null);
 assert.equal(compareForecastSnapshots(original,packet([r]),opt).impact[0].after.status,'missing');
 const late={...r,recordedAt:endpoint.availableAt};
 const y=compareForecastSnapshots(packet([late],[o,endpoint]),packet([late],[o,{...endpoint,availableAt:r.targetDate+'T22:00:00Z'}]),opt).impact[0];
 assert.equal(y.before.status,'retrospective');assert.equal(y.after.status,'available');assert.equal(y.directionChanged,null);
});
test('target date is pending through UTC day and changing another ticker has no effect',()=>{
 const old=packet([r],[o]),current=packet([r],[o,endpoint]);
 const x=compareForecastSnapshots(old,current,{...opt,asOf:endpoint.availableAt}).impact[0];
 assert.equal(x.after.status,'pending');assert.equal(x.errorChange,null);
 assert.deepEqual(compareForecastSnapshots(old,packet([r],[o,{...endpoint,ticker:'SPX'}]),opt).impact,[]);
});

const paths=(a,b)=>compareForecastSnapshots(packet(a),packet(b),opt).pathEdits;
test('align intermediate points on dates and reverse the target change',()=>{
 const point=(d,value)=>({date:'2024-01-'+d,value});
 const a={...r,points:[point('05',103),point('08',104),point('12',111)]};
 const b={...r,points:[point('06',102),point('08',104),point('12',110)]};
 assert.deepEqual(paths([a],[b])[0].changes,[
  {date:'2024-01-05',target:false,from:103,to:null,kind:'removed',delta:null},
  {date:'2024-01-06',target:false,from:null,to:102,kind:'added',delta:null},
  {date:'2024-01-12',target:true,from:111,to:110,kind:'modified',delta:-1}]);
 assert.equal(paths([b],[a])[0].changes.at(-1).delta,1);
});
test('changed scope blocks numerical path comparison',()=>{
 const x=paths([r],[{...r,ticker:'SPX',targetDate:'2024-01-15',points:[{date:'2024-01-15',value:99}]}])[0];
 assert.deepEqual(x.blocked,['ticker','targetDate']);assert.deepEqual(x.changes,[]);
});
test('only a rewrite of an existing revision is shown',()=>{
 assert.deepEqual(paths([r],[r,rev]),[]);
 const [x]=paths([r,rev],[{...rev,points:r.points},r]);
 assert.equal(x.version,2);assert.equal(x.changes[0].delta,4);
});

test('revision compares common future only, including flat points and excluding issue day',()=>{
 const point=(day,value)=>({date:'2024-01-'+day,value});
 const a={...r,points:[point('04',99),point('05',105),point('06',100),point('07',104),point('09',108),...r.points]};
 const b={...rev,points:[point('06',101),point('08',102),point('09',108),...rev.points]};
 const p=audit([a],[a,b]).series[0].additions[0].path;
 assert.deepEqual([p.elapsed,p.priorOnly,p.currentOnly,p.up,p.down,p.flat],[2,1,1,1,1,1]);
 assert.deepEqual(p.common.map(x=>x.delta),[1,0,-4]);
 assert.equal(p.targetDelta,-4);
});
test('multiple additions use immediate predecessor, not first version',()=>{
 const c={...rev,version:3,revisionOf:2,issuedAt:'2024-01-08T00:00:00Z',recordedAt:'2024-01-08T00:00:00Z',points:r.points};
 assert.deepEqual(audit([r],[c,rev,r]).series[0].additions.map(v=>v.path.targetDelta),[-4,4]);
});
test('no preserved revision path for new series or conflicting history',()=>{
 assert.equal(audit([],[r,rev]).series[0].additions[1].path,null);
 assert.equal(audit([{...r,modelVersion:'old'}],[r,rev]).series[0].additions[0].path,null);
});

const changes=(a,b)=>compareForecastSnapshots(packet(a),packet(b),opt).modelChanges;
test('same label with different settings remains visible without exposing hashes',()=>{
 const v={...rev,parametersHash:'b'.repeat(64),inputHash:'c'.repeat(64)};
 const [x]=changes([r],[r,v]);
 assert.equal(x.kind,'settings');assert.equal(x.inputChanged,true);assert.equal(x.appended,true);
 assert.equal(JSON.stringify(x).includes(v.parametersHash),false);
 assert.equal(changes([r,v],[r,v])[0].appended,false);
});
test('separate label and combined changes sorted by issuance across adjacent revisions',()=>{
 const v={...rev,modelVersion:'m2'};
 const w={...v,version:3,revisionOf:2,modelVersion:'v1',parametersHash:'c'.repeat(64),issuedAt:'2024-01-06T22:00:00Z',recordedAt:'2024-01-07T00:00:00Z'};
 const x=changes([r,v],[w,r,v]);
 assert.deepEqual(x.map(y=>[y.kind,y.appended,y.from,y.to]),[['both',true,'m2','v1'],['label',false,'v1','m2']]);
 assert.equal(x[0].recordedAt,w.recordedAt);
});
test('input alone, new series and rewritten history do not establish retained model changes',()=>{
 const v={...rev,modelVersion:'m2'};
 assert.deepEqual(changes([r],[r,{...rev,inputHash:'b'.repeat(64)}]),[]);
 assert.deepEqual(changes([],[r,v]),[]);
 assert.deepEqual(changes([{...r,modelVersion:'other'}],[r,v]),[]);
});

const gain=(from,to)=>compareForecastSnapshots(packet([r],[o,{...endpoint,close:from}]),packet([r],[o,{...endpoint,close:to}]),opt).impact[0].flatComparison;
test('a corrected close can reverse the winner with the prediction held fixed',()=>{
 const x=gain(104,108),y=gain(108,104);
 assert.deepEqual(x,{before:-2,after:6,reversal:true});
 assert.equal(x.before,y.after);assert.equal(x.after,y.before);assert.equal(y.reversal,true);
});
test('tie, same side are not evidence of a reversal',()=>{
 assert.deepEqual(gain(105,108),{before:0,after:6,reversal:false});
 assert.equal(gain(104.9999999999,108).reversal,false);
 assert.equal(gain(99,98).reversal,false);
});
test('no benchmark change without a comparable outcome on both sides',()=>{
 const x=compareForecastSnapshots(packet([r],[o]),packet([r],[o,endpoint]),opt).impact[0];
 assert.equal(x.flatComparison,null);
});

test('floating point noise at the midpoint is a tie',()=>{
 const d={...r,points:[{date:r.targetDate,value:100.1}]};
 const x=compareForecastSnapshots(packet([d],[o,{...endpoint,close:100.05}]),packet([d],[o,endpoint]),opt);
 assert.equal(x.impact[0].flatComparison.before,0);
});
