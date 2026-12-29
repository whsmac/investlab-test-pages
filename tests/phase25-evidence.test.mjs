import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceQueue} from '../src/phase25/route-checks.mjs';
import {attachSourceQueueAudit} from '../src/market/phase15-public-source-queue.mjs';
import {creditSignals} from '../src/phase25/credit.mjs';
import {priceAlignment} from '../src/phase25/observation-review.mjs';

test('B382 groups shared references and keeps access separate from payment',()=>{
 const q=sourceQueue(null,'2026-12-29T17:56:44.227Z');
 assert.equal(new Set(q.tasks.map(t=>t.sourceUrl)).size,43);
 assert.equal(q.tasks.length,43);
 const sourceUrl='https://irates.today/cds_series.json';
 const check={sourceUrl,httpStatus:403};
 const items=new Map([['cdx_ig',[check,check]]]);
 const audit=attachSourceQueueAudit(q,{items,sectionChecks:new Map(),itemOmitted:new Map(),sectionOmitted:new Map()});
 const raw=audit.tasks.find(t=>t.sourceUrl===sourceUrl);
 assert.equal(raw.action,'review-access-failure-no-bypass');
 assert.equal(raw.targets.flatMap(t=>t.collectorChecks).length,1);
 assert.equal(audit.collectionExecuted,false);
});

test('v54 lowers HY weight without changing public values or prior models',()=>{
 const args=['2026-12-28','2026-12-29',new Date('2026-12-29T17:00Z')];
 const before=creditSignals(...args),[ig,hy]=creditSignals(...args,true);
 assert.equal(ig.sign,0);
 assert.equal(hy.strength,15/70);
 assert.equal(hy.sign,-1);
 assert.deepEqual(hy.fields,before[1].fields);
 assert.equal(before[1].strength,undefined);
 assert.equal(creditSignals(args[0],args[1],new Date('2026-12-30T00:00Z'),true),null);
});

test('v55 counts only common, unambiguous months in a fixed year',()=>{
 const pair={period:'2026-11',family:'cpi',source:'BLS',basis:'비조정'};
 const held=['headline','core'].map(k=>({id:'cpi_'+k,source:'BLS',
  priceHistory:['2025-11','2026-02','2026-10','2026-11'].map(period=>({period,basis:pair.basis,mom:'상승'}))}));
 held[0].priceHistory.pop();
 held[1].priceHistory.push(held[1].priceHistory[1]);
 const result=priceAlignment(held,pair);
 assert.equal(result.start,'2025-12');
 assert.equal(result.counts.mom.up,1);
 assert.equal(result.counts.mom.missing,11);
 assert.equal(result.counts.yoy.missing,12);
});

test('v57 keeps archived article date separate from an unknown observation date',()=>{
 const q=sourceQueue(null,'2026-12-29T17:56:44.227Z');
 const targets=q.tasks.flatMap(t=>t.targets);
 assert.ok(targets.some(t=>t.recordedArticle&&t.referenceAsOf===null&&t.archiveToday&&!t.publicToday));
 assert.equal(new Set(q.tasks.map(t=>t.sourceUrl)).size,q.tasks.length);
});

test('v60 combines crossed scenarios and includes unset bounds in direction',async()=>{
 const {jointEnvelope}=await import('../src/phase25/held-scenario.mjs');
 const make=(low,value,high)=>Array.from({length:10},(_,i)=>({session:i+1,low,value,high}));
 const a=make(101,102,103),b=make(102,103,104),c=make(99,101,102);
 assert.equal(jointEnvelope(100,a,a,b,b)[0].direction,'모두 상승');
 assert.deepEqual(jointEnvelope(100,a,a,b,c)[9],{session:10,low:99,high:104,direction:'방향 미확정',combined:101});
 assert.equal(jointEnvelope(100,a,a,b,null),null);
});

test('v61 adds archived articles only after review and does not repeat them tomorrow',()=>{
 const read=at=>sourceQueue(null,at).tasks;
 assert.equal(read('2026-12-29T18:03:14.136Z').length,43);
 const today=read('2026-12-29T18:03:14.137Z');
 assert.equal(today.length,55);
 assert.equal(new Set(today.map(t=>t.sourceUrl)).size,55);
 assert.equal(read('2026-12-30T18:03:14.137Z').length,29);
});

test('v66 B397 distinguishes review, publication and observation dates',async()=>{
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const r=sourceReview(null,'2026-12-29T18:03:14.137Z');
 assert.deepEqual([r.total,r.published,r.dated],[51,33,16]);
 assert.equal(r.comparison.totals.publicToday,0);
 assert.equal(r.comparison.marketValueComparison,false);
});

test('v70 B408 counts 3 checked references separately from archive and never infers market dates',async()=>{
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const s=sourceReview(null,'2026-12-29T18:19:20.427Z');
 assert.deepEqual([s.total,s.published,s.dated,s.queue.uniqueSourceTasks],[54,34,16,57]);
 assert.equal(s.comparison.totals.publicToday,3);
 assert.equal(s.comparison.totals.archiveToday,51);
});

test('B417 preserves distinct inventory populations under the same URL',async()=>{
 const {sourceReview,museDetail}=await import('../src/phase25/route-checks.mjs');
 const {default:muse}=await import('../src/phase25/reviewed-muse.mjs');
 const r=sourceReview(null,muse.completedAt);
 assert.deepEqual([r.total,r.published,r.dated,r.queue.uniqueSourceTasks],[67,40,21,65]);
 assert.equal(r.comparison.totals.publicToday,3);
 assert.ok(muse.items.every(museDetail));
 const find=date=>museDetail(muse.items.find(t=>t.id==='inventory'&&t.asOf===date));
 assert.match(find('2026-09-30'),/삼성전자 그룹/);
 assert.match(find('2026-09'),/SK하이닉스 회사/);
 assert.doesNotMatch(find('2026-09'),/삼성전자 그룹/);
});

test('v78 B423 reconciles the 47 daily routes without claiming a run',async()=>{
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const r=sourceReview(null,'2026-12-29T18:37:05.144Z');
 assert.deepEqual([r.total,r.published,r.dated,r.queue.uniqueSourceTasks],[69,40,21,67]);
 assert.equal(new Set(r.routes.items.map(x=>x.id)).size,47);
 assert.equal(r.routes.uniqueAccountFeeds,26);
 assert.equal(r.routes.collectionExecuted,false);
 assert.equal(r.routes.actualRunToday,null);
 assert.equal(r.routes.items.filter(x=>x.next==='use-existing-recurring-route').length,24);
});

test('B429 references and B434 release groups are dated, deduplicated and read only',async()=>{
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const r=sourceReview(null,'2026-12-29T18:43:41.868Z');
 assert.deepEqual([r.total,r.published,r.dated,r.queue.uniqueSourceTasks],[75,44,23,69]);
 const {reuseGroups,recurringGroups,accountGroups,collectionExecuted,stored}=r.lanes;
 assert.deepEqual([reuseGroups.length,recurringGroups.length,recurringGroups.flatMap(g=>g.lanes).length,accountGroups.length],[4,13,28,26]);
 assert.equal(collectionExecuted,false);
 assert.equal(stored,false);
 assert.equal(sourceReview(null,'2026-12-29T18:43:41.867Z').lanes,null);
});

test('NDX post-review uses dated points only, never before receipt or on the other index',async()=>{
 const {ndxStudy}=await import('../src/phase25/ndx-valuation-study.mjs');
 const rows=['15','21','28'].map((d,i)=>({date:'2026-12-'+d,close:100+i}));
 const id='nasdaq100_forward_pe',time='2026-12-29T18:43:41.868Z';
 const coverage={used:[],excluded:[{id}],adjustment:{availableAt:time}};
 const f={coverage,estimates:Array.from({length:10},(_,i)=>({close:i%2?110:94}))};
 const run=()=>ndxStudy('NDX',rows,f,time);
 assert.equal(ndxStudy('NDX',rows,f,'2026-12-29T18:43:41.867Z'),null);
 assert.equal(ndxStudy('SPX',rows,f,time),null);
 const result=run();
 assert.equal(result.change,100*(18.2/16.8-1));
 assert.deepEqual(result.compression.slice(0,2),[94,108]);
 assert.deepEqual(result.momentum.slice(0,2),[96,110]);
 assert.equal(f.estimates[1].close,110);
 coverage.used.push({id});assert.equal(run(),null);
 coverage.used.pop();rows.shift();assert.equal(run(),null);
});

test('B461 adds a single hedge fund reference only after it was checked',async()=>{
 const {sourceReview}=await import('../src/phase25/route-checks.mjs');
 const before=sourceReview(null,'2026-12-29T19:24:36.278Z');
 const after=sourceReview(null,'2026-12-29T19:24:36.279Z');
 assert.equal(before.total,75);
 assert.deepEqual([after.total,after.published,after.dated,after.queue.uniqueSourceTasks],[76,45,24,70]);
 assert.equal(after.routes.collectionExecuted,false);
});
