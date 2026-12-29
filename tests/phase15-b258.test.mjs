import test from 'node:test';
import assert from 'node:assert/strict';
import {Node} from './helpers/phase15-dom-fixture.mjs';
import {CDX_PUBLIC_DAILY as D} from '../src/market/phase15-cdx-public-daily.mjs';
import {renderPrimaryPublicReference as render} from '../src/ui/phase15-primary-public-reference.mjs';
globalThis.document={createElement:t=>new Node(t)};
test('B258 latest public CDX dated report is independent of series/quote, and HY price vs converted spread is explicit',()=>{
 assert.equal(D.asOf,'2026-12-28');assert.equal(D.stored,false);assert.equal(D.formalResult,null);
 assert.match(render({id:'cdx_ig'},'1m').textContent,/56\.1 bp.*보고.*2026-12-28/);
 const hy=render({id:'cdx_hy'},'1m').textContent;
 assert.match(hy,/105\.96 가격 포인트/);assert.match(hy,/346\.7 bp · 환산 추정/);assert.match(hy,/계정 원행\/정기수집 성공 아님/);
});
