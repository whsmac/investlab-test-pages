import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewDeviationCalendar as run} from '../src/analysis/phase2-deviation-calendar.mjs';
const day=i=>'2024-01-0'+i;
const archive={format:'INVESTLAB_BLS_ARCHIVE_VINTAGE_REVIEW_V1',seriesId:'LNS14000000',
 rows:[...[2,2,4,6].map(i=>({status:'official-archive-headline-reviewed',embargoDate:day(i)})),{status:'not-published',embargoDate:null}]};
const block=(start,...positions)=>({status:'complete',observations:positions.map((position,i)=>({date:day(start+i),position}))});
test('duplicate labels, unpublished month, outside bounds and same-run carry across coverage start',()=>{
 const r=run([block(1,'below','below','within','above','below')],archive);
 assert.deepEqual([r.reviewed,r.unique,r.unpublished,r.outside],[4,3,1,1]);
 assert.deepEqual(r.unmatched,[day(6)]);
 assert.deepEqual([r.marked.n,r.marked.continued,r.marked.above,r.marked.startFraction],[2,1,1,.5]);
 assert.equal(r.other.reversals,1);
 assert.equal(r.modelEligible,false);
});
test('an independent frozen block resets state, order of blocks irrelevant',()=>{
 const x=block(2,'above','above'),y=block(4,'above','below','within');
 assert.deepEqual(run([x,y],archive),run([y,x],archive));
 assert.equal(run([x,y],archive).marked.above,2);
 assert.throws(()=>run([x,x],archive));
});
test('partial windows excluded, no substitution, no implicit zero rate',()=>{
 const r=run([{...block(2,'above'),status:'partial'},block(3,'below')],archive);
 assert.equal(r.incomplete,1);assert.equal(r.marked.startFraction,null);assert.equal(r.other.n,1);
});
test('release values or revisions cannot affect a retrospective date match',()=>{
 const b=[block(2,'below')];
 assert.deepEqual(run(b,archive),run(b,{...archive,rows:archive.rows.map(r=>({...r,headlineTenthsPercent:999,annualRevisionTenthsPercent:1000}))}));
});
test('same weekday and observation index required, repeated labels do not multiply controls',()=>{
 const label=embargoDate=>({status:'official-archive-headline-reviewed',embargoDate});
 const dates={...archive,rows:['2024-01-01','2024-01-08','2024-01-29'].map(label)};
 const single=(date,position)=>({status:'complete',observations:[{date,position}]});
 const blocks=[single('2024-01-01','above'),single('2024-01-08','within'),single('2024-01-15','below'),single('2024-01-16','within'),
  {status:'complete',observations:[{date:'2024-01-21',position:'within'},{date:'2024-01-22',position:'within'}]}];
 assert.deepEqual(run(blocks,dates).matched,{dates:2,starts:1,controls:1,strata:1,otherFraction:1,markedFraction:.5});
 assert.equal(run(blocks.slice(0,2),dates).matched.otherFraction,null);
});
