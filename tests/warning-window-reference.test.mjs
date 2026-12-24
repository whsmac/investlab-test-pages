import test from 'node:test';
import assert from 'node:assert/strict';
import {warningWindowHash,readWarningWindow} from '../src/analysis/warning-window-reference.mjs';
const x={ticker:'NDX',start:'2023-10-03',anchor:'2024-01-02',cutoff:'2024-01-03T06:00:00+09:00'};
test('25-55 only dates, index and canonical UTC cutoff survive a window reference',()=>{
 const hash=warningWindowHash({...x,close:100,model:'A',source:'private'});
 assert.deepEqual(readWarningWindow(hash),{...x,cutoff:'2024-01-02T21:00:00.000Z'});
 assert.doesNotMatch(hash,/private|close|model/);
 for(const bad of ['&ticker=SPX','&next=other','#x','&source=secret'])assert.equal(readWarningWindow(hash+bad),null);
});
test('25-55 no ambiguous dates, identifiers or missing times',()=>{
 for(const patch of [{anchor:x.start},{start:'2023-02-29'},{ticker:'USD'},{cutoff:null},{cutoff:'2024-01-02'}])
  assert.equal(warningWindowHash({...x,...patch}),null);
 assert.equal(readWarningWindow('#warningWindow=1'),null);
});
