import test from 'node:test';
import assert from 'node:assert/strict';
import {studyWithScores} from '../src/analysis/event-domain-heatmap.mjs';
import {scoredEvent} from './fixtures/event-domain-scores.mjs';
const opts={eventDate:'2024-05-01',ticker:'NDX',asOf:'2024-05-02T00:00:00Z',consent:true};
const sample=()=>scoredEvent(opts.eventDate);
const run=p=>studyWithScores(p,opts).heatmap;
test('six score columns preserve zero, compare adjacent rates and count rising domains',()=>{
 const p=sample();p.reviews.reverse();
 const {columns,rows}=run(p);
 assert.equal(rows.length,16);
 assert.deepEqual(rows.at(-1).cells.map(x=>x.score),[0,30,60,50,60,100]);
 assert.deepEqual(rows.at(-1).cells.map(x=>x.span),[0,30,60,0,7,13]);
 assert.equal(rows.at(-1).cells[1].rate,1);
 assert.deepEqual(columns.map(x=>x.rising),[0,2,2,0,2,2]);
 assert.equal(columns[3].comparable,2);
 assert.equal(rows[0].cells[1].score,null);
 assert.equal(studyWithScores(p,opts).actualRiskScore,null);
 assert.equal(run(p.risk),undefined);
});
test('late, absent and changed methods never bridge comparisons',()=>{
 const p=sample();p.reviews[1].recordedAt=p.reviews[2].asOf;
 p.reviews[4].method='다른 기준';p.reviews.splice(3,1);
 const {columns,rows}=run(p);
 assert.equal(columns[1].reason,'사후 기록');
 assert.equal(rows.at(-1).cells[1].domain,null);
 assert.ok(columns.every(c=>c.comparable===0));
});
test('incomplete evidence, stale series and missing inputs do not become low scores',()=>{
 const p=sample();p.reviews[0].domains[0].counter=[];
 p.reviews[1].domains[0].components.level=null;
 p.risk.bindings[0].maxAgeDays=40;
 assert.deepEqual(run(p).rows.at(-1).cells.slice(0,3).map(x=>x.reason),['evidence-missing','component-missing','indicator-unavailable']);
});
test('wrong index, event, duplicates, extra fields and missing consent fail closed',()=>{
 for(const edit of [p=>p.reviews[0].ticker='SPX',p=>p.reviews[0].asOf=opts.asOf,p=>p.reviews[1]=p.reviews[0],p=>p.extra=1]){
  const p=sample();edit(p);assert.throws(()=>run(p));
 }
 assert.throws(()=>studyWithScores(sample(),{...opts,consent:false}));
});
