import test from 'node:test';
import assert from 'node:assert/strict';
import {eventErrorPaths} from '../src/analysis/phase2-event-error-paths.mjs';
const e={key:'NDX|DD-2024-01-03',date:'2024-01-03',confirmationDate:'2024-01-04',sourceAsOf:'2024-01-05'};
const point=(day,n,version=1)=>({seriesId:'a',modelId:'A',version,previousDate:'2024-01-02',date:'2024-01-0'+day,related:[{key:e.key}],increasePctPoints:n,missingBetween:0});
test('chronological onset differs from max, earliest tie, order preserved',()=>{
 const input=[point(6,4),point(5,4),point(3,2)];
 const {paths:[p]}=eventErrorPaths(e,input);
 assert.equal(p.first.date,input[2].date);
 assert.equal(p.largest.date,input[1].date);
 assert.equal(p.first.lagDays,0);
 assert.equal(p.largest.lagDays,2);
 assert.equal(input[0].date,'2024-01-06');
});
test('confirmation, source and missing comparisons stay separate',()=>{
 const {paths:[{items}]}=eventErrorPaths(e,[point(3,1),{...point(4,1),missingBetween:1},{...point(5,1),previousDate:e.date}]);
 assert.deepEqual(items.map(x=>[x.position,x.confirmation,x.snapshot,x.missingBetween]),[['same','later','later',0],['between','same','later',1],['prior','earlier','same',0]]);
});
test('isolate revisions, filters and ticker even with repeated local IDs',()=>{
 const r=eventErrorPaths(e,[point(3,1),point(4,1,2),{...point(4,2),related:[]},{...point(4,3),related:[{key:'SPX|DD-2024-01-03'}]}]);
 assert.deepEqual([r.paths.length,r.total,r.availabilityVerified,r.causalityVerified],[2,2,false,false]);
});
test('chronological grouping uses all observations before display pagination',()=>{
 const errors=Array.from({length:61},(_,i)=>({...point(5,5),seriesId:'s'+i}));
 errors.push({...point(3,1),seriesId:'s60'});
 const r=eventErrorPaths(e,errors);
 assert.equal(r.total,62);assert.equal(r.paths.length,61);assert.equal(r.paths[0].first.seriesId,'s60');
 assert.equal(r.paths[0].largest.date,'2024-01-05');
});
