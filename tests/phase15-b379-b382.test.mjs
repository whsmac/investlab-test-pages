import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {publicResearchUrl,preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {mergePublicResearchHistory,parsePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {prepareArchivedReferenceNotes} from '../scripts/prepare-phase15-archived-reference-notes.mjs';
const doc=name=>JSON.parse(readFileSync(new URL('../docs/'+name,import.meta.url)));
const prior=doc('phase15-b328-public-research-history-20261230.json'),notes=doc('phase15-b382-archive-reference-notes-20261230.json');
const h=doc('phase15-b382-public-research-history-20261230.json'),at=h.knownAt;
test('known public article paths are accepted only for related indicators and exact safe URLs',()=>{
 const url='https://www.trendforce.com/presscenter/news/20261229-13342.html';
 assert.equal(publicResearchUrl('inventory',url),url);assert.equal(publicResearchUrl('dram_price',url),url);
 for(const invalid of ['https://www.trendforce.com/presscenter/news/20260230-13342.html',url+'?token=a',url+'#x','https://www.trendforce.com/research/download/RP123','https://evil.example/presscenter/news/20261229-13342.html'])assert.equal(publicResearchUrl('inventory',invalid),null);
 assert.equal(publicResearchUrl('vix',url),null);
 assert.equal(publicResearchUrl('hbm_price','https://semixclub.com/report/2026-12-29'),'https://semixclub.com/report/2026-12-29');
 assert.equal(publicResearchUrl('nand_price','https://semixclub.com/report/2026-12-29'),null);
});
test('actual verified archive metadata extends prior record without a new public check or official observation',()=>{
 assert.equal(notes.items.length,20);assert.ok(notes.items.every(r=>r.origin==='archive-review'));
 assert.deepEqual(mergePublicResearchHistory([prior,notes],{knownAt:at}),h);
 assert.equal(parsePublicResearchHistory(h,Date.parse(at)).uniqueReferences,31);
 assert.equal(h.days[0].publicReferences,0);assert.equal(h.days[0].archiveReferences,31);
 assert.equal(h.tracked,47);assert.equal(h.formalOutcome,null);
 assert.ok(notes.items.filter(r=>r.id==='hbm_price'||r.id==='algo_buying'||r.id==='inventory').every(r=>r.asOf===null));
});
test('only current-day recorded articles are extra tasks; asOf and kind not fabricated',()=>{
 const q=preparePublicSourceQueue({knownAt:at,publicHistory:h});
 assert.deepEqual(q,doc('phase15-b382-public-source-queue-20261230.json'));
 assert.equal(q.uniqueSourceTasks,43);assert.equal(q.explicitGapCount,14);
 const item=q.tasks.find(x=>x.sourceUrl==='https://semixclub.com/report/2026-12-28');assert.equal(item.action,'review-existing-before-new-check');assert.equal(item.targets[0].referenceAsOf,null);
 const later=preparePublicSourceQueue({knownAt:'2026-12-31T00:00:00.000Z',publicHistory:h});
 assert.equal(later.uniqueSourceTasks,29);assert.equal(later.tasks.find(x=>x.sourceUrl===item.sourceUrl),undefined);
});
test('missing or corrupted local archives do not create fabricated notes; existing same-day metadata is reused',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-archive-'));
 try{
  await writeFile(join(dir,'SOX_forward_PE_public_reports_20261229.json'),'{}');
  const r=await prepareArchivedReferenceNotes({dir,completedAt:at,publicHistory:h});
  assert.ok(r.files.every(x=>x.status==='missing-or-invalid'));assert.equal(r.notes.items.length,0);assert.equal(r.sameDayAlreadyRecorded,3);
  assert.equal(r.collectionExecuted,false);
 }finally{await rm(dir,{recursive:true,force:true});}
});
