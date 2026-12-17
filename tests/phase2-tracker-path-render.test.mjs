import test from 'node:test';import assert from 'node:assert/strict';
import {trackerPathGroups} from '../src/ui/pilot-tracker-chart.mjs';
test('738 dense path preserves per-pixel extrema, exact endpoints, order and missing breaks',()=>{
 const rows=Array.from({length:12000},(_,i)=>({close:100+Math.sin(i)*10}));rows[83].close=10000;rows[84].close=.01;rows[3999].close=null;rows[6000].gapBefore=true;
 const copy=JSON.stringify(rows),p=trackerPathGroups(rows,'close',240);assert.equal(p.dense,true);assert.equal(p.groups.length,3);assert.ok(p.rendered<=4*240+12);assert.equal(p.groups[0][0],0);assert.equal(p.groups[0].at(-1),3998);assert.equal(p.groups[1][0],4000);assert.equal(p.groups[1].at(-1),5999);assert.equal(p.groups[2][0],6000);assert.equal(p.groups[2].at(-1),11999);
 for(const run of p.groups)assert.ok(run.every((i,j)=>j===0||i>run[j-1]));assert.ok(p.groups[0].includes(83));assert.ok(p.groups[0].includes(84));assert.equal(JSON.stringify(rows),copy);
 for(const [a,z] of [[0,3998],[4000,5999],[6000,11999]])for(let bucket=0;bucket<240;bucket++){const ids=Array.from({length:z-a+1},(_,i)=>i+a).filter(i=>Math.floor(i*240/rows.length)===bucket);if(!ids.length)continue;const samples=p.groups.flat();const min=ids.reduce((x,y)=>rows[x].close<=rows[y].close?x:y),max=ids.reduce((x,y)=>rows[x].close>=rows[y].close?x:y);assert.ok(samples.includes(min)&&samples.includes(max)&&samples.includes(ids[0])&&samples.includes(ids.at(-1)));}
 const sparse=trackerPathGroups([{close:1},{close:null},{close:2},{close:3,gapBefore:true}], 'close',100);assert.equal(sparse.dense,false);assert.deepEqual(sparse.groups,[[0],[2],[3]]);
});
