import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {decodeSecSnapshot} from '../src/market/load-sec-static-snapshot.mjs';
const raw=readFileSync(new URL('../data/sec-financial-review-20261124.txt',import.meta.url),'utf8');
const r=JSON.parse(readFileSync(new URL('../docs/phase2/sec-saved-accession-crosscheck-20261215.json',import.meta.url),'utf8'));
test('stored accession inventory matches unchanged existing Pilot asset and retains missing slots',()=>{
 const headers=raw.trimEnd().split('\n').filter(l=>l.startsWith('@')).map(l=>{const [ticker,ids]=l.slice(1).split(' ');return [ticker,ids.split(',').length]});
 assert.deepEqual(r.issuers.map(x=>[x.ticker,x.headerIds]),headers);
 assert.equal(r.totals.headerIds,91);assert.equal(r.totals.matchedIds,91);assert.equal(r.totals.unmatchedIds,0);
 assert.equal(r.totals.quarters,117);assert.equal(r.totals.metricRefs,349);
 assert.equal(r.totals.allRefsMatched,349);assert.equal(r.totals.exactTagAllRefsMatched,311);
 assert.equal(r.totals.withTargetPeriodTagRef,311);assert.equal(r.metricSlotsWithoutExactTagAllRefs,38);
 assert.equal(r.metricSlotsWithoutReference,2);
 assert.equal(r.totals.metricRefs+r.metricSlotsWithoutReference,r.totals.quarters*3);
 for(const k of Object.keys(r.totals))assert.equal(r.issuers.reduce((n,x)=>n+x[k],0),r.totals[k]);
 assert.ok(r.issuers.every(x=>x.matchedIds<=x.headerIds&&x.withTargetPeriodTagRef<=x.allRefsMatched&&x.exactTagAllRefsMatched<=x.allRefsMatched&&x.metricRefs+x.missingRefSlots===x.quarters*3));
 assert.ok(decodeSecSnapshot(raw));
});
test('accession metadata overlap cannot establish original filing or vintage reconciliation',()=>{
 for(const k of ['originalFilingsReconciled','valuesReconciled','firstAvailableVerified','sourceServerVerified','modelEligible'])assert.equal(r[k],false);
 assert.equal(r.actualEmpiricalResults,null);
 for(const k of ['originalFilingBodiesRead','newProviderRequests','databaseWrites','privateArchiveWrites'])assert.equal(r[k],0);
 assert.equal(r.originalFilingBodiesInPinnedArchiveInventory,0);
 assert.ok(r.inventoryScope.includes('does not establish absence elsewhere'));
});
