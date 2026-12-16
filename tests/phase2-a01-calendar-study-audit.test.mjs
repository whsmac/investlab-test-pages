import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcileCalendarStudy} from '../scripts/phase2-a01-calendar-study-audit.mjs';
const dates=Array.from({length:102},(_,i)=>new Date(Date.UTC(2024,11,27+i)).toISOString().slice(0,10));
const rows=dates.map((d,i)=>d+','+(100+i%7)+'.000000');
const csv=rows.join('\n'),opt={ticker:'SPX',searchFrom:'2024-12-27',start:'2025-03-15',end:'2025-04-07'};
test('calendar study independently reconciles bounded, overlapping monthly, quarterly and yearly observations',()=>{
 const r=reconcileCalendarStudy(csv,opt);assert.equal(r.checksMatched,19);assert.equal(r.referenceExcluded,2);assert.equal(r.currentExcluded,1);assert.equal(r.referenceCount+r.currentCount+r.referenceExcluded+r.currentExcluded,r.studyCount);
 assert.deepEqual(r.groups.map(g=>[g.id,g.reference.count,g.current.count]),[['month-start',3,1],['month-end',3,1],['quarter-end',1,1],['year-end',1,0]]);
 assert.equal(r.currentBoundaryRowsMatched,2);assert.ok(r.groups.every(g=>g.medianDifferencePctPoints===null));assert.equal(r.calendarVerified,false);assert.equal(r.institutionalIntentVerified,false);assert.equal(r.modelEligible,false);
 assert.doesNotMatch(JSON.stringify(r),/2025-03-31|currentBoundaries|returnPct/);
});
test('future observations do not confirm last cutoff; strict invalid/exclusion checks',()=>{
 const a=reconcileCalendarStudy(csv,opt),b=reconcileCalendarStudy(csv+'\n2025-04-08,101\n2025-04-09,99',opt);
 assert.deepEqual({...b,inputCount:a.inputCount},a);
 assert.throws(()=>reconcileCalendarStudy(csv+'\n'+rows.at(-1),opt),/duplicate/);
 assert.throws(()=>reconcileCalendarStudy(csv.replace('2024-12-27,100.000000','2024-12-27,0'),opt),/date\/close scope/);
 assert.throws(()=>reconcileCalendarStudy(csv,{...opt,excludeDates:['2025-04-08']}),/exclusion/);
 const c=reconcileCalendarStudy(csv,{...opt,excludeDates:['2025-03-30']});assert.equal(c.exclusionCount,1);assert.equal(c.retainedCount,a.retainedCount-1);
});
test('gap and absent month do not create artificial boundary observations',()=>{
 const small='Date,Close\n2024-12-29,100\n2024-12-30,101\n2025-01-02,102\n2025-01-03,103\n2025-03-29,104\n2025-03-30,105\n2025-03-31,106\n2025-04-01,107\n2025-04-02,108';
 const r=reconcileCalendarStudy(small,{ticker:'NDX',searchFrom:'2024-12-29',start:'2025-03-29',end:'2025-04-02'});
 assert.deepEqual(r.groups.map(g=>[g.reference.count,g.current.count]),[[1,1],[1,1],[1,1],[1,0]]);assert.equal(r.currentExcluded,2);assert.equal(r.currentBoundaryRowsMatched,2);
});
