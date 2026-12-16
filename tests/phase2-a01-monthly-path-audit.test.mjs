import test from 'node:test';import assert from 'node:assert/strict';
import {auditMonthlyPath,auditMonthlyPathFollowup,auditMonthlyCompound200} from '../scripts/phase2-a01-monthly-path-audit.mjs';
const csv=Array.from({length:214},(_,i)=>{const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);const close=date==='2020-06-05'?90:date==='2020-06-20'?110:date.startsWith('2020-07')?80:100;return date+','+close.toFixed(6);}).join('\n');
const opts={ticker:'SPX',from:'2020-01-01',to:'2020-08-01'};
test('A-01 independent exact decimal reconciliation outputs aggregate only, no observations/price series',()=>{
 const out=auditMonthlyPath('Date,Close\n'+csv,opts);
 assert.deepEqual([out.eligibleMonths,out.nextMonthObserved,out.pendingMonths,out.downMonths,out.recoveredDownMonths,out.stillBelowDownMonths,out.monthlyDownCandidates],[4,3,1,2,1,1,1]);
 assert.equal(out.matched,true);assert.equal(out.calendarVerified,false);assert.equal(out.sourceVerified,false);assert.equal(out.modelEligible,false);
 assert.ok(Object.values(out).every(x=>typeof x!=='object'));
 const us=csv.split('\n').map(s=>s.slice(5,7)+'/'+s.slice(8,10)+'/'+s.slice(0,4)+s.slice(10)).join('\n');assert.deepEqual(auditMonthlyPath(us,opts),out);
});
test('A-01 audit no cutoff leakage, explicit exclusions only and input validation',()=>{
 const before=auditMonthlyPath(csv,{...opts,to:'2020-06-05'});
 assert.equal(before.pendingDownMonths,1);assert.equal(before.monthlyDownCandidates,0);
 const excluded=auditMonthlyPath(csv,{...opts,excludeDates:['2020-06-05']});
 assert.equal(excluded.excludedCount,1);assert.equal(excluded.retainedObservations,213);assert.equal(excluded.downMonths,1);
 assert.throws(()=>auditMonthlyPath(csv,{...opts,excludeDates:['2020-08-02']}),/exclusion/);
 for(const bad of [csv.replace('2020-01-02','2020-01-01'),csv.replace('100.000000','0.000000'),csv.replace('2020-01-01','1999-12-31'),csv.split('\n').filter(x=>!(x>='2020-03-01'&&x<'2020-03-15')).join('\n')])assert.throws(()=>auditMonthlyPath(bad,opts));
});

test('692 retrospective cohort defined only at next-month first observation; forward return and MDD not month-close anchored',()=>{
 const out=auditMonthlyPathFollowup(csv,opts),g=out.cohorts;
 assert.deepEqual(Object.values(g).map(v=>v[0].total),[1,1,1]);
 assert.equal(g['confirmed-monthly-down'][0].observed,0);assert.equal(g['confirmed-monthly-down'][0].censored,1);assert.equal(g['confirmed-monthly-down'][0].meanReturn,null);
 assert.equal(g['provisional-down-recovered'][0].observed,1);assert.equal(g['provisional-down-recovered'][0].meanReturn,25);assert.equal(g['provisional-down-recovered'][0].meanMDD,0);
 assert.equal(g['other-completed-month'][0].observed,1);assert.ok(Math.abs(g['other-completed-month'][0].meanReturn+20)<1e-10);
 assert.ok(Math.abs(g['other-completed-month'][0].meanMDD-100*(80/110-1))<1e-10);assert.equal(out.independentDrawdownChecks,2);
 for(const rows of Object.values(g))for(const r of rows){assert.equal(r.observed+r.censored,r.total);assert.ok(r.negative<=r.observed);}
 assert.ok(!out.modelEligible&&!out.sourceVerified&&!out.calendarVerified);
});
test('692 follow-up cutoff equivalent to prefix; unfinished months cannot enter any cohort',()=>{
 const to='2020-06-30',r=auditMonthlyPathFollowup(csv,{...opts,to}),prefix=csv.split('\n').filter(line=>line.slice(0,10)<=to).join('\n');
 assert.deepEqual(r,auditMonthlyPathFollowup(prefix,{...opts,to}));assert.equal(r.cohorts['provisional-down-recovered'][0].total,0);assert.equal(r.cohorts['confirmed-monthly-down'][0].total,0);assert.equal(r.independentDrawdownChecks,0);
});

test('694 same-month daily 200 and monthly five down cohorts require both prior windows and confirmation',()=>{
 const d=Array.from({length:400},(_,i)=>{const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);const close=date.startsWith('2020-09')?80:date.startsWith('2020-10')?120:date==='2020-11-10'?70:100;return date+','+close.toFixed(6);}).join('\n');
 const o={ticker:'SPX',from:'2020-01-01',to:'2021-02-03'},r=auditMonthlyCompound200(d,o);
 assert.equal(r.completedMonthlyObservations,9);assert.equal(r.eligibleMonths,6);assert.equal(r.insufficientDailyWarmupMonths,3);
 assert.equal(r.cohorts['both-down'][0].total,1);assert.equal(r.cohorts['both-down'][0].observed,1);assert.ok(Math.abs(r.cohorts['both-down'][0].meanReturn-100*(100/120-1))<1e-10);assert.ok(r.cohorts['daily200-only'][0].total>=1);
 assert.equal(Object.values(r.cohorts).reduce((n,hs)=>n+hs[0].total,0),r.eligibleMonths);assert.ok(r.independentDailyMatch&&!r.modelEligible&&!r.calendarVerified);
});
test('694 insufficient daily warmup never becomes a negative compound condition; cutoff withholds unfinished month',()=>{
 const unavailable=auditMonthlyCompound200(csv,opts);assert.equal(unavailable.eligibleMonths,0);assert.equal(unavailable.insufficientDailyWarmupMonths,3);assert.equal(Object.values(unavailable.cohorts).reduce((n,hs)=>n+hs[0].total,0),0);assert.equal(unavailable.independentDrawdownChecks,0);assert.equal(unavailable.dailyAuditPerformed,false);assert.equal(unavailable.independentDailyMatch,null);
 const to='2020-07-31',r=auditMonthlyCompound200(csv,{...opts,to}),p=csv.split('\n').filter(s=>s.slice(0,10)<=to).join('\n');assert.deepEqual(r,auditMonthlyCompound200(p,{...opts,to}));
});
