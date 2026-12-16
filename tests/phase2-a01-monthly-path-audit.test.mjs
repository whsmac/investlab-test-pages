import test from 'node:test';import assert from 'node:assert/strict';
import {auditMonthlyPath} from '../scripts/phase2-a01-monthly-path-audit.mjs';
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
