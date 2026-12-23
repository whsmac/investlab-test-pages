import test from 'node:test';import assert from 'node:assert/strict';
import {readTransitionPacket,reviewPolicyTransitions,TRANSITION_KINDS,transitionCohorts,compareTransitionSigns} from '../src/analysis/phase2-policy-transition.mjs';
const d=i=>new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10);
const e=(id,i,kind='hold')=>({id,kind,publishedAt:d(i)+'T19:00:00Z',decisionAt:null,sourceUrl:'https://example.org/synthetic',preCloseDate:d(i-1),firstAffectedDate:d(i)});
const p=events=>({format:'INVESTLAB_POLICY_TRANSITION_LOCAL_V1',events});
const rows=Array.from({length:100},(_,i)=>({date:d(i),close:i<20?100:i<23?103:i===25?90:105}));
const opts={consent:true,ticker:'NDX',rows,asOf:'2021-01-01T00:00:00Z'};
test('all six types, distinct kinds at same instant, lag is confirmation not onset, later failure retained',()=>{
 const r=reviewPolicyTransitions(p(TRANSITION_KINDS.map(k=>e(k,20,k))),opts);
 assert.equal(r.cases.length,6);const c=r.cases[0];assert.equal(c.pre.lowNotRenewed,true);assert.equal(c.pre.aboveMA20,false);assert.equal(c.recovery.confirmationOffset,3);assert.equal(c.recovery.confirmationDate,d(22));assert.equal(c.windows[1].renewedLow,true);assert.ok(c.windows[1].maxDrawdownPct<0);assert.ok(r.cases.every(x=>x.overlap));assert.equal(r.modelEligible,false);assert.equal(r.currentAnchorLinked,false);
});
test('missing gap, insufficient history, incomplete outcome and future publication never treated as failures',()=>{
 const r=reviewPolicyTransitions(p([e('short',5),e('late',95),e('missing',120)]),opts);
 assert.equal(r.cases[0].pre,null);assert.equal(r.cases[1].status,'incomplete');assert.equal(r.cases[1].windows[3].status,'not-observed');assert.equal(r.cases[2].status,'missing-anchor');
 const g=rows.map((x,i)=>i===20?{...x,close:null}:x);assert.equal(reviewPolicyTransitions(p([e('gap',20)]),{...opts,rows:g}).cases[0].status,'missing-anchor');
 const z=reviewPolicyTransitions(p([e('future',20)]),{...opts,asOf:d(19)+'T23:00:00Z'});assert.equal(z.cases[0].status,'future-publication');
});
test('decision date independent; future decision withheld; no same-day anchor or private fields',()=>{
 const x={...e('remarks',20,'dovish-remarks'),decisionAt:d(30)+'T19:00:00Z'};
 const r=reviewPolicyTransitions(p([x]),{...opts,asOf:d(25)+'T23:00:00Z'});assert.equal(r.cases[0].decisionAt,null);assert.equal(r.cases[0].recovery.confirmationOffset,3);assert.equal(r.cases[0].windows[0].status,'observed');assert.equal(r.cases[0].windows[1].status,'not-observed');
 assert.throws(()=>readTransitionPacket(p([{...x,preCloseDate:d(20)}]),opts));assert.throws(()=>readTransitionPacket(p([{...x,account:'private'}]),opts));assert.throws(()=>readTransitionPacket(p([x,{...x,id:'duplicate'}]),opts));assert.throws(()=>readTransitionPacket(p([x])));
});
test('no candidate over full window vs right-censored, no look-ahead in pre evidence',()=>{
 const flat=rows.map(x=>({...x,close:100}));const a=reviewPolicyTransitions(p([e('a',20)]),{...opts,rows:flat}).cases[0];assert.equal(a.recovery.status,'not-met');
 const b=reviewPolicyTransitions(p([e('a',20)]),{...opts,rows:flat,asOf:d(25)+'T23:00:00Z'}).cases[0];assert.equal(b.recovery.status,'censored');assert.deepEqual(b.pre,a.pre);
});

test('completed windows separate first confirmation, subsequent anchor break, holding and mixed without future leakage',()=>{
 const r=reviewPolicyTransitions(p([e('case',20)]),opts).cases[0];
 assert.equal(r.windows[0].recoveryPath,'held-at-end');assert.equal(r.windows[0].firstAnchorBreakDate,null);
 assert.equal(r.windows[1].recoveryPath,'anchor-broken');assert.equal(r.windows[1].firstAnchorBreakDate,d(25));
 const cut=reviewPolicyTransitions(p([e('case',20)]),{...opts,asOf:d(25)+'T23:00:00Z'}).cases[0];
 assert.deepEqual(cut.windows[0],r.windows[0]);assert.equal(cut.windows[1].recoveryPath,'unassessed');
 const make=vals=>rows.map((x,i)=>({...x,close:i<20?100:vals[i-20]??100}));
 const ending=reviewPolicyTransitions(p([e('a',20)]),{...opts,rows:make([100,100,103,103,103])}).cases[0].windows[0];assert.equal(ending.recoveryPath,'confirmed-at-end');
 const mixed=reviewPolicyTransitions(p([e('a',20)]),{...opts,rows:make([103,103,103,101,101])}).cases[0].windows[0];assert.equal(mixed.recoveryPath,'mixed');
 const flat=reviewPolicyTransitions(p([e('a',20)]),{...opts,rows:make([])}).cases[0].windows[0];assert.equal(flat.recoveryPath,'not-confirmed');
});

const priorSigns=values=>reviewPolicyTransitions(p([e('before',values.length)]),{...opts,rows:[...values,100].map((close,i)=>({date:d(i),close}))}).cases[0].pre;
test('higher closing high and low are distinct from a confirmed moving average crossing',()=>{
 const x=priorSigns([...Array(10).fill(100),...Array(10).fill(105)]);
 assert.ok(Math.abs(x.highChange-5)<1e-9);assert.equal(x.highChange,x.lowChange);
 assert.equal(x.volatility,null);assert.equal(x.maRun.lowerBound,true);
});
test('20-close equality and exact reentry use only consecutive history',()=>{
 const x=priorSigns([...Array(20).fill(100),101,102]);
 assert.deepEqual(x.maRun,{count:2,from:d(20),lowerBound:false});
 assert.equal(priorSigns(Array(21).fill(100)).maRun.count,0);
 assert.equal(priorSigns(Array(19).fill(101)),null);
});
test('volatility compares disjoint 10-return blocks and is invariant to future prices',()=>{
 const a=Array.from({length:21},(_,i)=>i<10&&i%2?90:100);
 const x=priorSigns(a);assert.ok(x.volatility.prior>0);assert.equal(x.volatility.current,0);
 const b=[...a,1000,10,500].map((close,i)=>({date:d(i),close}));
 assert.deepEqual(reviewPolicyTransitions(p([e('prior',21)]),{...opts,rows:b}).cases[0].pre,x);
 b[8].close=null;assert.equal(reviewPolicyTransitions(p([e('prior',21)]),{...opts,rows:b}).cases[0].pre,null);
});

const orderCase=(post,prior=Array(20).fill(100))=>reviewPolicyTransitions(p([e('seq',prior.length)]),
 {...opts,rows:[...prior,...post].map((close,i)=>({date:d(i),close}))}).cases[0].windows;
test('a later low cannot leak into a completed shorter rebound window',()=>{
 const [a,b]=orderCase([90,103,103,103,100,99,80,105,105,105]);
 assert.equal(a.sequence.beforeLow,d(20));assert.equal(a.sequence.confirmation,d(23));
 assert.equal(a.sequence.afterLow,null);assert.equal(a.sequence.followCount,1);
 assert.equal(b.sequence.afterLow,d(25));assert.equal(b.sequence.firstLow,d(20));
});
test('breaking anchor is not breaking a lower earlier low, equality included',()=>{
 const [x]=orderCase([103,103,103,95,90],[90,...Array(19).fill(100)]);
 assert.equal(x.firstAnchorBreakDate,d(23));assert.equal(x.renewedLow,false);
 assert.equal(x.sequence.afterLow,null);
});
test('no comparison after last-day confirmation, incomplete window or unknown prior low',()=>{
 const [a,b]=orderCase([99,99,103,103,103]);
 assert.equal(a.sequence.followCount,0);assert.equal(b.sequence,undefined);
 const [x]=orderCase([90,90,90,90,90],Array(19).fill(100));
 assert.equal(x.sequence.priorLowKnown,false);assert.equal(x.renewedLow,null);
});

test('shared endpoint is excluded per kind and window, fixed sample stays constant',()=>{
 const events=[e('second',25),e('first',20),e('cut',20,'cut'),e('third',31),e('short',90)];
 const run=es=>transitionCohorts(reviewPolicyTransitions(p(es),opts));
 const groups=run(events);
 assert.deepEqual(groups,run(events.slice().reverse()));
 const [hold,cut]=groups;
 const [a,b,,z]=hold.windows;
 assert.deepEqual(a.available.ids,['first','third','short']);
 assert.deepEqual(a.overlaps,[{id:'second',withId:'first'}]);
 assert.deepEqual(b.available.ids,['first','third','short']);
 assert.deepEqual(cut.windows[0].available.ids,['cut']);
 assert.deepEqual(z.available.ids,['first']);
 for(const w of hold.windows){
  assert.deepEqual(w.fixed.ids,z.available.ids);
  assert.equal(w.incomplete+w.overlaps.length+w.available.ids.length,hold.total);
 }
 assert.deepEqual(a.fixed.paths,{'held-at-end':1});
 assert.deepEqual(b.fixed.paths,{'anchor-broken':1});
 assert.equal(a.fixed.renewed,0);assert.equal(b.fixed.renewed,1);
});
test('unreleased cases, missing history and incomplete windows cannot dilute results',()=>{
 const r=reviewPolicyTransitions(p([e('early',3),e('later',21,'cut')]),{...opts,asOf:d(12)+'T16:00:00Z'});
 const g=transitionCohorts(r);
 assert.equal(g.length,1);
 const [a,b]=g[0].windows;
 assert.equal(a.available.lowKnown,0);
 assert.equal(a.available.median,0);
 assert.equal(b.available.median,null);
 assert.equal(b.available.worst,null);
 assert.deepEqual(a.fixed.ids,[]);
});

test('pre-sign comparison keeps a counterexample and missing histories apart',()=>{
 const cases=p([e('early',4),e('positive',20),e('negative',26)]);
 const run=prices=>compareTransitionSigns(reviewPolicyTransitions(cases,{...opts,rows:prices}),{kind:'hold',observations:5,sign:'low'});
 const r=run(rows);
 assert.deepEqual(r.missing,['early']);
 assert.deepEqual(r.yes.ids,['positive']);assert.deepEqual(r.no.ids,['negative']);
 assert.ok(r.medianGap<0);
 assert.deepEqual(r,run(rows.map((v,i)=>i<31?v:{...v,close:40})));
 assert.equal(r.modelEligible,false);
});
test('21st price is needed only for volatility and shorter samples cannot enter fixed results',()=>{
 const review=reviewPolicyTransitions(p([e('early',20),e('late',90)]),opts);
 const check=(sign,fixed=false)=>compareTransitionSigns(review,{kind:'hold',observations:5,sign,fixed});
 assert.deepEqual(check('volatility').missing,['early']);
 assert.deepEqual(check('ma',true).no.ids,['early']);
 assert.deepEqual(check('high',true).no.ids,['early']);
 assert.equal(check('low',true).incomplete,1);
 assert.equal(check('volatility',true).medianGap,null);
 assert.throws(()=>check('constructor'));
});
test('lack of earlier evidence cannot promote a later overlapping case',()=>{
 const review=reviewPolicyTransitions(p([e('one',19),e('two',22)]),opts);
 const r=compareTransitionSigns(review,{kind:'hold',observations:5,sign:'ma'});
 assert.deepEqual(r.missing,['one']);assert.deepEqual(r.overlaps,[{id:'two',withId:'one'}]);
 assert.equal(r.yes.ids.length+r.no.ids.length,0);
});
test('early recovery breaks only once and a previously broken low leaves the next denominator',()=>{
 const flow=transitionCohorts(reviewPolicyTransitions(p([e('a',20)]),opts))[0].followThrough;
 assert.equal(flow[0].counts['new-break'],1);
 assert.equal(flow[0].newLows,1);assert.equal(flow[0].lowEligible,1);
 assert.equal(flow[1].counts['already-broken'],1);
 assert.equal(flow[1].lowEligible,0);
 assert.equal(flow[1].newLows,0);
});
test('longer horizon controls both endpoints, removing overlaps and incomplete tails',()=>{
 const g=transitionCohorts(reviewPolicyTransitions(p([e('b',27),e('a',20),e('tail',94)]),opts))[0];
 assert.equal(g.windows[0].available.ids.length,3);
 assert.deepEqual(g.followThrough[0].rows.map(x=>x.id),['a']);
 assert.equal(g.followThrough[0].excluded,1);assert.equal(g.followThrough[0].incomplete,1);
});
test('late confirmation does not count as early persistence and missing lows have no denominator',()=>{
 const series=rows.map((r,i)=>({...r,close:i<9?100:103}));
 const flow=transitionCohorts(reviewPolicyTransitions(p([e('a',5)]),{...opts,rows:series}))[0].followThrough;
 assert.equal(flow[0].counts.late,1);assert.equal(flow[0].lowEligible,0);
 assert.equal(flow[1].counts.held,1);
});
test('breadth and credit signs require exact pre-event sessions, identity and timely evidence',()=>{
 const a=e('a',20),b=e('b',50);
 const make=(eventId,i,metric,before,after)=>({eventId,ticker:'NDX',metric,from:d(i-11),to:d(i-1),before,after,availableAt:d(i)+'T18:00:00Z',firstAvailableVerified:true,sourceRef:'synthetic'});
 const x=make('a',20,'advancing-share-pct',40,60),y=make('b',50,'advancing-share-pct',60,60);
 const z=make('a',20,'credit-spread-bp',180,180),w=make('b',50,'credit-spread-bp',180,190);
 const run=(marketSigns,sign='breadth',observations=5)=>compareTransitionSigns(reviewPolicyTransitions({...p([a,b]),marketSigns},opts),{sign,kind:'hold',observations});
 for(const sign of ['breadth','credit'])for(const n of [5,10,20]){
  const r=run([x,y,z,w],sign,n);
  assert.deepEqual(r.yes.ids,['a']);assert.deepEqual(r.no.ids,['b']);
 }
 assert.deepEqual(run([x,y],'breadth',60).yes.ids,['a']);
 for(const changes of [{availableAt:a.publishedAt},{from:d(8)},{ticker:'SPX'},{firstAvailableVerified:false}]){
  assert.deepEqual(run([{...x,...changes},y]).missing,['a']);
 }
 assert.throws(()=>run([x,x]));
 assert.throws(()=>run([{...x,before:101}]));
});
