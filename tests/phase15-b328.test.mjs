import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {publicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
const first='2026-12-30T01:00:00.000Z',second='2026-12-30T03:00:00.000Z',third='2026-12-31T01:00:00.000Z';
const row={id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition'};
const file=(at,origin='archive-review',x={})=>preparePublicResearchNotes({completedAt:at,items:[{...row,checkedAt:at,origin,...x}]});
test('daily cumulative source notes dedup same reference, keep public versus archive days, no new observations',()=>{
 const a=file(first),b=file(second),c=file(third,'public-check');
 const p=publicResearchHistory([a,a,b,c],{knownAt:third});
 assert.equal(p.tracked,47);assert.equal(p.uniqueReferences,1);assert.equal(p.days.length,2);
 assert.deepEqual(p.days,[{day:'2026-12-30',archiveReferences:1,publicReferences:0,indicatorsWithNotes:1},{day:'2026-12-31',archiveReferences:0,publicReferences:1,indicatorsWithNotes:1}]);
 assert.deepEqual(p.references[0].archiveDays,['2026-12-30']);assert.equal(p.references[0].lastArchiveAt,second);
 assert.deepEqual(p.references[0].publicDays,['2026-12-31']);assert.equal(p.references[0].lastPublicAt,third);
 assert.equal(p.items.find(x=>x.id==='vix').lastPublicDay,'2026-12-31');assert.equal(p.items.find(x=>x.id==='sox').lastPublicDay,null);
 assert.equal(p.collectionExecuted,false);assert.equal(p.formalOutcome,null);
 assert.throws(()=>publicResearchHistory([a,file(first,'public-check')],{knownAt:third}));
 assert.throws(()=>publicResearchHistory([c],{knownAt:first}));
});

test('B331 reads repeated 1.5 notes once and rejects a forged cumulative count',async()=>{
 const {createIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const reader=createIntakeAuditPreview({clock:()=>Date.parse(third)});
 const wrap=data=>new File([JSON.stringify(data)],'review.json');
 await reader.openMany([wrap(file(first)),wrap(file(first)),wrap(file(second))]);
 const history=reader.view().data.researchHistory;
 assert.equal(history.uniqueReferences,1);
 await reader.open(wrap({...history,uniqueReferences:2}));
 assert.equal(reader.view().status,'error');
 reader.clear();
 assert.ok(!reader.view().data);
});
