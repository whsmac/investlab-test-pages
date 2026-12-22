import test from 'node:test';
import assert from 'node:assert/strict';
import {linkReversalContext,reversalAnchorReview,pairAnchorReviews} from '../src/analysis/phase2-reversal-context.mjs';
test('calendar context never imputes missing closes or promotes a retrospective explanation',()=>{
 const day=i=>'2025-01-0'+i;
 const cases=[{date:day(3),baseDate:day(2),turn:{date:day(5)},end:day(7),outcome:'temporary'}];
 const a=Array.from({length:8},(_,i)=>({id:i+1,anchor:{date:day(i+1),kind:'retrospective-event-candidate'}}));
 const [r]=linkReversalContext(cases,a,[{date:day(3),close:90},{date:day(5),close:null}]);
 assert.deepEqual(r.references.map(x=>x.phase),['base','hit','before-turn','turn','after-turn','end']);
 assert.deepEqual(r.references.filter(x=>x.observed).map(x=>x.id),[3]);
 assert.equal(r.causality,null);assert.equal(r.modelEligible,false);
 assert.ok(r.references.every(x=>x.timing==='retrospective-undated'));
});

const day=n=>'2024-01-'+String(n).padStart(2,'0');
const refs=[1,2,3,4,5,6,7,8].map(i=>({id:'s'+i,anchor:{date:day(i),kind:'retrospective-event-candidate'}}));
function input(direction='down',full=true){
 const c={date:day(3),baseDate:day(2),end:day(5),reservedEnd:day(7),turn:{date:day(5)},outcome:'restored'};
 return {rows:refs.map(({anchor},i)=>({date:anchor.date,close:i===3?null:100})),
  review:{sides:[{direction,cases:[c]}]},first:[{start:c.baseDate,date:c.date,end:c.reservedEnd,full,direction}]};
}
test('calendar match is distinct from a missing close, a later reservation and a simultaneous turn and resolution',()=>{
 const r=reversalAnchorReview(input(),refs,day(2),day(8));
 assert.deepEqual(r.map(x=>x.status),['outside','matched','matched','missing-close','matched','after-resolution','after-resolution','no-window']);
 assert.deepEqual(r.filter(x=>x.status==='matched').map(x=>x.hitLagDays),[1,0,-2]);
 assert.ok(r[4].onTurn&&r[4].onResolution);assert.equal(r[5].outcome,undefined);
 assert.equal(reversalAnchorReview(input('down',false),refs,day(2),day(8))[2].status,'short-window');
});
test('pair by anchor ID and date, never by order or nearby closes',()=>{
 const a=reversalAnchorReview(input(),refs,day(2),day(8));
 const b=reversalAnchorReview(input('up'),refs,day(2),day(8));
 b[2].status='missing-close';
 const x=pairAnchorReviews(a,[...b].reverse());
 assert.equal(x[1].sameDirection,false);assert.equal(x[1].samePhase,true);
 assert.equal(x[2].coverage,'ndx-only');assert.equal(x[2].sameDirection,null);
 assert.equal(x[5].coverage,'neither');assert.ok(x.every(c=>!c.forecastEligible&&c.causality===null));
 assert.throws(()=>pairAnchorReviews(a,b.slice(1)));
 assert.throws(()=>pairAnchorReviews(a,b.map(c=>({...c,date:day(1)}))));
 assert.throws(()=>pairAnchorReviews(a,[b[1],...b.slice(1)]));
});
