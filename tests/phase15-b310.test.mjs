import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareDailyPrecheck} from '../src/market/phase15-daily-precheck.mjs';
const notes=JSON.parse(readFileSync(new URL('../docs/phase15-b307-public-research-notes-20261230.json',import.meta.url),'utf8'));
const recorded=JSON.parse(readFileSync(new URL('../docs/phase15-b310-daily-precheck-20261230.json',import.meta.url),'utf8'));
test('daily preparation covers all 47, not execution, retains only previous actual outcomes and separate notes',()=>{
 const p=prepareDailyPrecheck({preparedAt:recorded.preparedAt,publicResearch:notes});
 assert.deepEqual(p,recorded);assert.equal(p.items.length,47);assert.equal(p.actualRunToday,null);
 assert.ok(p.items.every(x=>x.todayRecorded===null&&x.previousRecorded?.checkedOn==='2026-12-29'));
 assert.equal(p.items.filter(x=>x.publicNotes.length).length,9);assert.equal(p.sectionPublicNotes.length,2);
 assert.equal(p.executionPerformedByPrecheck,false);assert.equal(p.formalOutcome,null);
 assert.equal(p.items.find(x=>x.id==='sp500').preparation,'reuse-existing-first');
 assert.equal(p.items.find(x=>x.id==='vix').publicNotes[0].sourceUrl,'https://finance.yahoo.com/quote/%5EVIX/history/');
 assert.throws(()=>prepareDailyPrecheck({preparedAt:'2026-12-31T00:00:00.000Z',publicResearch:notes}));
});
test('historical same-day execution is labeled recorded, not a new run',()=>{
 const p=prepareDailyPrecheck({preparedAt:'2026-12-29T01:00:00.000Z'});
 assert.ok(p.actualRunToday);assert.ok(p.items.every(x=>x.todayRecorded?.checkedOn==='2026-12-29'));
 assert.equal(p.executionPerformedByPrecheck,false);
});
