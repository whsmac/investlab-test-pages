import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {publicResearchUrl} from '../src/market/phase15-public-research-notes.mjs';
const doc=name=>JSON.parse(readFileSync(new URL('../docs/'+name,import.meta.url)));
test('archived reports contribute metadata only and remain separate from official prices and actual trades',()=>{
 const prior=doc('phase15-b382-public-research-history-20261230.json'),notes=doc('phase15-b391-archive-reference-notes-20261230.json'),h=doc('phase15-b391-public-research-history-20261230.json');
 assert.equal(notes.items.length,20);
 assert.ok(notes.items.every(r=>r.origin==='archive-review'&&r.outcome==='different-definition'&&r.asOf===null));
 assert.deepEqual(mergePublicResearchHistory([prior,notes],{knownAt:h.knownAt}),h);
 assert.equal(h.uniqueReferences,51);assert.equal(h.days[0].publicReferences,0);assert.equal(h.tracked,47);
 assert.equal(h.collectionExecuted,false);assert.equal(h.formalOutcome,null);
 assert.deepEqual(preparePublicSourceQueue({knownAt:h.knownAt,publicHistory:h}),doc('phase15-b391-public-source-queue-20261230.json'));
 assert.equal(publicResearchUrl('hbm_price','https://www.btcc.com/en-CA/news/deep-article/15983'),null);
 assert.equal(publicResearchUrl('hbm_price','https://view.asiae.co.kr/article/2025122909401938862?token=x'),null);
});
