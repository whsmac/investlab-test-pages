import test from 'node:test';import assert from 'node:assert/strict';
import {createCandidateObservationLookup} from '../src/analysis/phase2-candidate-observation-context.mjs';
import {FOLLOW_WINDOWS,followEvent} from '../src/analysis/phase2-event-discovery.mjs';
const rows=[['2024-01-02',100],['2024-01-03',110],['2024-01-04',105],['2024-01-05',120],['2024-01-06',90],['2024-01-07',null],['2024-01-08',95],['2024-01-18',115],['2024-01-19',120]].map(([date,close])=>({date,close}));
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-10);
test('exact observation context: prior close, follow-up and drawdown from same contiguous supplied segment',()=>{
 const lookup=createCandidateObservationLookup(rows,'2024-01-19'),x=lookup('2024-01-03');
 assert.equal(x.close,110);assert.equal(x.priorDate,'2024-01-02');assert.equal(x.priorClose,100);near(x.changePct,10);
 assert.equal(x.availableThrough,'2024-01-06');assert.deepEqual(x.follow.map(f=>f.sessions),FOLLOW_WINDOWS);assert.equal(x.follow[0].date,'2024-01-04');near(x.follow[0].returnPct,100*(105/110-1));near(x.follow[0].maxDrawdownPct,100*(105/110-1));assert.equal(x.follow[1].date,'2024-01-06');near(x.follow[1].returnPct,100*(90/110-1));near(x.follow[1].maxDrawdownPct,-25);
 assert.equal(x.pathByWindow[1].direction,'down');assert.equal(x.pathByWindow[3].direction,'down');assert.equal(x.pathByWindow[5],null);assert.equal(x.follow[2].status,'not-observed');assert.equal(lookup('2024-01-07'),null);assert.equal(lookup('2024-01-08').priorDate,null);assert.equal(lookup('2024-01-08').follow[0].status,'not-observed');assert.equal(lookup('2024-01-18').priorDate,null);assert.equal(x.modelEligible,false);assert.equal(x.causalImpactVerified,false);
});
test('no follow-up beyond review cutoff, no nearest date substitution, no invalid or duplicate rows',()=>{
 const lookup=createCandidateObservationLookup(rows,'2024-01-05');const x=lookup('2024-01-03');assert.equal(x.cutoff,'2024-01-05');assert.equal(x.follow[1].status,'not-observed');assert.equal(lookup('2024-01-06'),null);assert.equal(lookup('2024-01-01'),null);
 assert.equal(createCandidateObservationLookup([...rows,rows.at(-1)],'2024-01-19')('2024-01-03'),null);
 assert.equal(createCandidateObservationLookup([...rows,{date:'bad',close:100}],'2024-01-19')('2024-01-03'),null);
});
test('identical existing engine across all six completed horizons; input not modified',()=>{
 const large=Array.from({length:80},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:100+i%7-i*.2})),before=JSON.stringify(large),lookup=createCandidateObservationLookup(large,large.at(-1).date),x=lookup(large[8].date);
 assert.deepEqual(x.follow,followEvent(large,8));assert.ok(x.follow.every(f=>f.status==='observed'));assert.equal(JSON.stringify(large),before);
});
