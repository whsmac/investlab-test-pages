import test from 'node:test';
import assert from 'node:assert/strict';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
import {TRACKER_SOURCE_ROUTES as R} from '../src/market/phase15-tracker-source-routes.mjs';
import {renderTrackerSourceRoute as render} from '../src/ui/phase15-tracker-source-route-ui.mjs';
globalThis.document={createElement:t=>new Node(t)};
test('B257 known public routes are separated from original tracker proof, paid scope, estimate and definitions',()=>{
 assert.equal(Object.keys(R).length,9);
 for(const id of Object.keys(R)){
  const p=render(id,true);assert.equal(p.open,true);assert.match(p.textContent,/트래커 원화면 출처 직접 확인 전/);
  assert.equal(descendants(p).filter(n=>n.tag==='a').length,R[id].routes.length);
  assert.ok(descendants(p).filter(n=>n.tag==='a').every(a=>new URL(a.href).protocol==='https:'&&a.rel==='noopener noreferrer'));
 }
 assert.match(render('nasdaq100_growth_margin').textContent,/순이익\/매출 비율/);assert.match(render('nasdaq100_growth_margin').textContent,/미확보/);
 assert.match(render('cdx_hy').textContent,/가격\(pt\).*스프레드\(bp\)/);
 assert.match(render('inventory').textContent,/리드타임은 제품 재고 아님/);
});
