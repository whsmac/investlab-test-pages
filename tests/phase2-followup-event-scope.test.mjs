import test from 'node:test';
import assert from 'node:assert/strict';
import {followupObservedScope} from '../src/analysis/phase2-followup-event-scope.mjs';
test('820 exact retrospective date uses raw positive close, not return or projected value; baseline and cutoff excluded',()=>{
 const prices=[{date:'2024-01-01',close:100},{date:'2024-01-02',close:95},{date:'2024-01-03',close:100},{date:'2024-01-04',close:102},{date:'2024-01-06',close:null},{date:'2024-01-07',close:106},{date:'2024-01-08',close:108}];
 const plotted=[{date:'2024-01-01',actual:0},{date:'2024-01-02',actual:-5},{date:'2024-01-03',actual:0},{date:'2024-01-04',actual:null,median:2},{date:'2024-01-05',actual:3},{date:'2024-01-06',actual:4},{date:'2024-01-07',actual:6},{date:'2024-01-08',actual:8}];
 const old=JSON.stringify([prices,plotted]);
 assert.deepEqual(followupObservedScope(prices,plotted,{baseDate:'2024-01-01',cutoff:'2024-01-07'}),[{date:'2024-01-02',close:95},{date:'2024-01-03',close:100},{date:'2024-01-07',close:106}]);assert.equal(JSON.stringify([prices,plotted]),old);
 assert.deepEqual(followupObservedScope([...prices,{date:'2024-01-02',close:96}],plotted,{baseDate:'2024-01-01',cutoff:'2024-01-03'}),[{date:'2024-01-03',close:100}]);
 for(const opts of [{baseDate:'1999-12-31',cutoff:'2024-01-07'},{baseDate:'2024-01-08',cutoff:'2024-01-07'},{baseDate:'2024-02-30',cutoff:'2024-03-01'}])assert.deepEqual(followupObservedScope(prices,plotted,opts),[]);
});
