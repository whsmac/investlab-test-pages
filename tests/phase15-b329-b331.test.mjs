import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parsePublicResearchHistory,publicResearchHistorySummary} from '../src/market/phase15-public-research-history.mjs';
import {parseIntakeAuditPreview,createIntakeAuditPreview,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
const doc=name=>JSON.parse(readFileSync(new URL('../docs/'+name,import.meta.url)));
const history=doc('phase15-b328-public-research-history-20261230.json');
const note=doc('phase15-b307-public-research-notes-20261230.json');
const now=Date.parse('2026-12-30T11:00:00.000Z');
const file=raw=>{const bytes=new TextEncoder().encode(JSON.stringify(raw));return {name:'review.json',size:bytes.byteLength,arrayBuffer:async()=>bytes.buffer}};
test('actual cumulative record is previewable, 47 retained, no new collection',()=>{
 const h=parsePublicResearchHistory(history,now);
 assert.equal(h.tracked,47);assert.equal(h.uniqueReferences,11);assert.equal(h.days[0].publicReferences,0);
 assert.match(publicResearchHistorySummary(h,'inventory'),/구매 안 함/);
 assert.match(publicResearchHistorySummary(h,'vix'),/공개 원문 점검 기록 0일/);
 const p=parseIntakeAuditPreview(history,now);assert.equal(p.researchOnly,true);assert.equal(p.researchHistory.tracked,47);
});
test('reject changed counts, false execution, unsafe sources, duplicates and missing dates',()=>{
 for(const mutate of [x=>x.days[0].publicReferences=1,x=>x.formalOutcome='PASS',x=>x.collectionExecuted=true,x=>x.references[0].sourceUrl='https://example.org/',x=>{x.references.push(x.references[0]);x.uniqueReferences++},x=>x.references[0].lastArchiveAt='2026-12-31T01:00:00.000Z',x=>x.references[0].value=12,x=>x.items[0].uniqueReferences=99,x=>x.days[0].day='2026-02-30']){
  const x=structuredClone(history);mutate(x);assert.throws(()=>parsePublicResearchHistory(x,now));
 }
});
test('multiple note and aggregate files combine, repeated reference is not duplicated; unrelated inputs fail safely',async()=>{
 const reader=createIntakeAuditPreview({clock:()=>now});
 const later=structuredClone(note);later.completedAt=new Date(now).toISOString();later.items=later.items.slice(0,1).map(r=>({...r,checkedAt:later.completedAt,origin:'public-check'}));
 await reader.openMany([file(note),file(later),file(note)]);
 assert.equal(reader.view().status,'ready');const h=reader.view().data.researchHistory;
 assert.equal(h.uniqueReferences,note.items.length);assert.equal(h.days[0].publicReferences,1);assert.equal(h.days[0].archiveReferences,note.items.length);
 assert.match(intakeAuditSummary(reader,'vix'),/공개 원문 점검 기록 1일/);
 await reader.openMany([file(note),file(history)]);assert.equal(reader.view().status,'ready');assert.equal(reader.view().data.researchHistory.uniqueReferences,history.uniqueReferences);
 await reader.openMany([file(note),file({format:'unrelated'})]);assert.equal(reader.view().status,'error');assert.equal(reader.view().data,null);
 await reader.open(file(history));assert.equal(reader.view().status,'ready');
 let finish;const slow=file(note);slow.arrayBuffer=()=>new Promise(r=>finish=r);const pending=reader.openMany([slow,file(note)]);reader.clear();finish(await file(note).arrayBuffer());await pending;assert.equal(reader.view().status,'idle');
});
