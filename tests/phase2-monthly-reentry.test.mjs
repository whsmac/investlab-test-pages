import test from 'node:test';
import assert from 'node:assert/strict';
import {monthlyReentry,scoreMonthly} from '../src/analysis/phase2-monthly-reentry.mjs';

const rows=Array.from({length:580},(_,i)=>{
 const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);
 const close=({'2020-07-01':120,'2020-07-05':60,'2020-08-01':110})[date]??
 (date.startsWith('2020-06')?80:100);
 return {date,close};
});
const opts={ticker:'NDX',from:'2020-01-01',to:'2020-06-30',asOf:'2021-07-01'};
test('unconfirmed month and later observations excluded',()=>{
 assert.deepEqual(monthlyReentry(rows,{...opts,asOf:opts.to}),[]);
 const o={...opts,asOf:'2020-07-31'};
 const cases=monthlyReentry(rows,o);
 assert.deepEqual(cases,monthlyReentry(rows.filter(x=>x.date<=o.asOf),o));
 assert.equal(cases[0].recovery,null);
 assert.deepEqual(cases[0].outcomes,[]);
 assert.equal(scoreMonthly(cases,1).pending,1);
});
test('first confirmation to next confirmation with daily drawdown and reentry despite negative return',()=>{
 const cases=monthlyReentry(rows,opts);
 assert.equal(cases.length,1);
 const [c]=cases;
 assert.deepEqual(c.recovery,{months:1,date:'2020-07-31',known:'2020-08-01'});
 assert.deepEqual(c.outcomes.map(x=>x.months),[1,3,6,12]);
 const [o]=c.outcomes;
 assert.ok(Math.abs(o.change+100/12)<1e-8);
 assert.equal(o.mdd,-50);
 assert.equal(o.hit,true);
 assert.equal(o.reentered,true);
 assert.equal(c.outcomes.at(-1).end,opts.asOf);
});
test('a break in the path censors recovery and follow-up',()=>{
 for(const data of [rows.map(r=>r.date==='2020-07-09'?{...r,close:null}:r),rows.filter(r=>r.date<'2020-07-09'||r.date>'2020-07-19')]){
  const [c]=monthlyReentry(data,opts);
  assert.equal(c.recovery,null);
  assert.equal(c.outcomes.length,0);
 }
});
test('equality is not a reentry and actual recovery beyond horizon is separated',()=>{
 const [c]=monthlyReentry(rows.map(r=>r.date==='2020-07-31'?{...r,close:95}:r),opts);
 assert.equal(c.outcomes[0].reentered,false);
 assert.equal(c.recovery.months,2);
 assert.equal(c.outcomes[1].reentered,true);
});
test('first nonoverlapping observation pairs and same-sample benchmark',()=>{
 const cases=monthlyReentry(rows,{...opts,to:'2020-07-31'});
 assert.equal(cases[1].direction,'up');
 assert.equal(scoreMonthly(cases,1).eligible,2);
 assert.deepEqual(scoreMonthly(cases,3),{eligible:1,overlap:1,pending:0,hits:1,rising:0,flat:0,down:1,reentered:1});
 assert.throws(()=>scoreMonthly(cases,2));
});

import {monthlyOutcomeReview as inspect} from '../src/analysis/phase2-monthly-reentry.mjs';
test('MA reentry and recovery of the confirmation price are different events',()=>{
 const x=inspect(monthlyReentry(rows,opts),1);
 assert.equal(x.down.reentered.below,1);assert.equal(x.down.fell,1);assert.equal(x.down.returned,0);
 assert.equal(x.audit[0].outcome.firstReturn,null);
 const equal=rows.map(r=>r.date==='2020-07-15'?{...r,close:120}:r);
 const y=inspect(monthlyReentry(equal,opts),1);
 assert.equal(y.down.returned,1);assert.equal(y.down.relapsed,1);
 assert.equal(y.audit[0].outcome.firstReturn,'2020-07-15');
});
test('selected horizon cannot inherit a later reentry or later losses',()=>{
 const changed=rows.map(r=>r.date==='2020-07-31'?{...r,close:95}:r);
 const x=inspect(monthlyReentry(changed,opts),1);
 assert.equal(x.audit[0].outcome.reentryKnown,null);
 assert.equal(x.down.notReentered.below,1);
 assert.deepEqual(x,inspect(monthlyReentry(changed,{...opts,asOf:'2020-08-01'}),1));
});
test('overlap audit is chronological and shares the endpoint with the following window',()=>{
 const cases=monthlyReentry(rows,{...opts,to:'2020-07-31'});
 const a=inspect(cases,3);assert.deepEqual(a,inspect([...cases].reverse(),3));
 assert.equal(a.audit[1].overlaps,cases[0].date);
 assert.equal(inspect(cases,1).scores.eligible,2);
 assert.equal(inspect(cases,1).scores.down,1);
});

test('a re-entry must retain the line and finish above the initial confirmation close',()=>{
 const run=price=>inspect(monthlyReentry(rows.map(x=>x.date==='2020-08-01'?{...x,close:price}:x),opts),1);
 assert.equal(run(119).breaks.unconfirmed,1);
 assert.equal(run(120).breaks.unconfirmed,1);
 assert.equal(run(121).breaks.candidate,1);
 const short=inspect(monthlyReentry(rows,{...opts,asOf:'2020-07-31'}),1);
 assert.equal(short.audit[0].breakReview,undefined);
 assert.equal(short.scores.pending,1);
});
test('later re-break is bounded by the selected horizon even if prices recover again',()=>{
 const prices=rows.map(x=>({...x,close:({'2020-08-01':125,'2020-08-31':60,'2020-09-30':130,'2020-10-01':132})[x.date]??x.close}));
 const cases=monthlyReentry(prices,opts);
 assert.equal(inspect(cases,1).breaks.candidate,1);
 assert.equal(inspect(cases,1).audit[0].outcome.secondBreak,null);
 const r=inspect(cases,3);
 assert.equal(r.audit[0].outcome.secondBreak,'2020-09-01');
 assert.equal(r.audit[0].outcome.endSide,'above');
 assert.equal(r.breaks.recrossed,1);
 assert.equal(r.breaks.candidate,0);
 assert.equal(Object.values(r.breaks).reduce((a,b)=>a+b,0),r.scores.down);
});
