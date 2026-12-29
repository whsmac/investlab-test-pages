import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceQueue} from '../src/phase25/route-checks.mjs';
import {attachSourceQueueAudit} from '../src/market/phase15-public-source-queue.mjs';
import {creditSignals} from '../src/phase25/credit.mjs';
import {priceAlignment} from '../src/phase25/observation-review.mjs';

test('B375 groups shared references and keeps access separate from payment',()=>{
 const q=sourceQueue(null,'2026-12-29T17:47:30.457Z');
 assert.equal(new Set(q.tasks.map(t=>t.sourceUrl)).size,29);
 assert.equal(q.tasks.length,29);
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
