import test from 'node:test';
import assert from 'node:assert/strict';
import {candidate,amplitudeStudy,amplitudeWeight} from '../src/phase25/walk-amplitude.mjs';

const row={close:100,publicValue:101,low:103,high:104,actual:102};
test('preserve the public direction on conflicts, neutral cases and same-side bands',()=>{
 assert.equal(candidate(row),103);
 assert.equal(candidate({...row,low:99}),101);
 assert.equal(candidate({...row,publicValue:99}),99);
 assert.equal(candidate({...row,publicValue:100}),100);
 assert.equal(candidate({...row,publicValue:99,low:97,high:98}),98);
 assert.equal(candidate({...row,publicValue:103.5}),103.5);
});
test('bounded percentage loss fit uses only preceding outcomes',()=>{
 assert.equal(amplitudeWeight([row]),.5);
 assert.equal(amplitudeWeight([{...row,actual:99}]),0);
 assert.equal(amplitudeWeight([{...row,actual:110}]),1);
 assert.equal(amplitudeWeight([{...row,actual:99},{...row,actual:110}]),0);
 const rows=Array.from({length:20},(_,i)=>({...row,origin:i,last:i+1}));
 const {next}=amplitudeStudy({rows,next:row});
 assert.equal(next.amplitude,102);
 assert.equal(next.through,20);
 rows.push({...row,actual:105});
 assert.equal(amplitudeStudy({rows}).rows[0].amplitude,next.amplitude);
 assert.equal(amplitudeStudy({rows:rows.slice(0,19),next:row}).next,null);
});
