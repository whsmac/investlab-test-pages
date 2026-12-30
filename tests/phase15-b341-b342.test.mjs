import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLocalCumulativeCompare,CUMULATIVE_COMPARE_FORMAT} from '../src/market/phase15-local-cumulative-compare.mjs';
import {prepareCumulativeReviewSummary,parseCumulativeReviewSummary} from '../src/market/phase15-cumulative-review-summary.mjs';
import {buildReviewHandoff,attachCumulativeReviewSummary} from '../tools/phase15-hansuk-handoff.mjs';
const day='2026-12-30',fact={id:'dram_price',label:'합성 현물 비공개설명',source:'합성 원천',unit:'USD',kind:'reported-spot',target:null,asOf:'2026-12-24',sourceDate:null,dateKind:'발표일 미확인',url:'https://example.test/report',values:[123456]};
const read=f=>JSON.parse(readFileSync(new URL('../docs/'+f,import.meta.url),'utf8'));
async function summary(){
 const reader=createLocalCumulativeCompare({getExisting:()=>({ready:true,epoch:1,items:new Map(),supplemental:[fact]}),now:()=>new Date('2026-12-30T01:00:00Z')});
 const s=JSON.stringify({format:CUMULATIVE_COMPARE_FORMAT,rows:[fact]});const f={size:s.length,text:async()=>s};
 await reader.openMany([f,f]);return prepareCumulativeReviewSummary(reader.view().result);
}
test('local export contains only count/date metadata, never source values, labels or account identifiers',async()=>{
 const p=await summary();assert.equal(p.items.length,47);assert.equal(p.sections.length,2);
 assert.equal(p.rawTrackerRows,2);assert.equal(p.duplicateTrackerRows,1);assert.equal(p.trackerTotal,1);
 assert.equal(p.items.find(r=>r.id==='dram_price').reportMatches,1);assert.equal(p.formalResult,null);
 assert.deepEqual(parseCumulativeReviewSummary(JSON.parse(JSON.stringify(p)),day),p);
 assert.doesNotMatch(JSON.stringify(p),/123456|비공개설명|합성 원천|example\.test|"values"/);
 for(const change of [x=>x.formalAccepted=1,x=>x.items[0].inputRows=1,x=>x.items[0].next='compare-existing-first',x=>x.items[0].localReportCounts.same=1,x=>x.sections[0].value=2,x=>x.duplicateTrackerRows=9,x=>x.checkedOn='2026-12-31']){
  const q=structuredClone(p);change(q);assert.throws(()=>parseCumulativeReviewSummary(q,day));
 }
});
test('handoff joins only per-ID review metadata, existing historical decisions and unresolved counts unchanged',async()=>{
 const base=buildReviewHandoff(read('phase15-b192-live-acceptance-20261229.json'),read('phase15-b285-evidence-overlay-20261229.json'));
 const p=attachCumulativeReviewSummary(base,await summary(),{knownOn:day});
 assert.deepEqual(p.baseline,base.baseline);assert.deepEqual(p.remainingBlockedByCriterion,base.remainingBlockedByCriterion);
 assert.equal(p.groups.priority18.length,18);assert.equal(p.groups.provisional10.length,10);
 for(const k of Object.keys(base.groups))assert.deepEqual(p.groups[k].map(({cumulativeReview,...r})=>r),base.groups[k]);
 assert.equal(p.cumulativeReview.verifiedAgainstOriginal,false);assert.equal(p.formalResult,null);assert.equal(p.realExecution,false);
 assert.ok(Object.values(p.groups).flat().some(r=>r.coordinate.startsWith('dram_price@')&&r.cumulativeReview?.reportMatches===1));
});

test('one consolidated tracker file deduplicates identical facts without suppressing different values or dates',async()=>{
 const reader=createLocalCumulativeCompare({getExisting:()=>({ready:true,epoch:1,items:new Map(),supplemental:[fact]}),now:()=>new Date('2026-12-30T01:00:00Z')});
 const rows=[fact,{...fact},{...fact,values:[-7]},{...fact,asOf:'2026-12-25'}];
 const s=JSON.stringify({format:CUMULATIVE_COMPARE_FORMAT,rows});await reader.open({size:s.length,text:async()=>s});
 const r=reader.view().result;assert.deepEqual([r.selectedFiles,r.rawTrackerRows,r.duplicateTrackerRows,r.trackerTotal],[1,4,1,3]);
 assert.equal(r.counts['same-date-conflict'],1);assert.equal(r.counts['tracker-only'],1);
 const p=prepareCumulativeReviewSummary(r);assert.equal(p.duplicateTrackerRows,1);assert.equal(p.items.find(x=>x.id===fact.id).inputRows,3);assert.equal(p.formalResult,null);
});
