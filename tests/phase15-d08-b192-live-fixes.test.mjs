import test from 'node:test';import assert from 'node:assert/strict';
import {h41BasisReference} from '../src/market/phase15-h41-basis-reference.mjs';
import {INDEPENDENT_CHIP_GLOSSARY} from '../src/market/phase15-independent-glossary.mjs';
import {renderTextSections} from '../src/ui/phase15-editions-ui.mjs';
import {renderCloseBriefing} from '../src/ui/phase15-overview-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
import {INDICATORS} from '../src/market/phase15-registry.mjs';
test('B192 same H.4.1 release reference preserves weekly average and Wednesday distinction, exact observation only',()=>{
 const a=h41BasisReference('bank_reserves','2026-12-23'),b=h41BasisReference('tga','2026-12-23');
 assert.equal(a.average,2950373);assert.equal(a.wednesday,3006153);assert.equal(a.averageWeeklyChange,-45340);
 assert.equal(b.average,900374);assert.equal(b.wednesday,872525);assert.equal(b.averageWeeklyChange,50698);
 assert.equal(a.publication,'2026-12-28');assert.equal(h41BasisReference('tga','2026-12-30'),null);assert.equal(h41BasisReference('sofr','2026-12-23'),null);
});
test('B192 no original glossary does not mean no independent content, fourteen terms and no fabricated collection',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const root=new Node('div'),views=renderTextSections({glossary:root},{rows:[],routes:new Map(),knownAt:'2026-12-29T00:00:00Z'});assert.equal(views.get('glossary').status,'독립 참고 풀이');assert.equal(views.get('glossary').edition,null);assert.equal(INDEPENDENT_CHIP_GLOSSARY.length,14);assert.equal(descendants(root).filter(x=>x.tag==='dt').length,14);assert.match(root.textContent,/원문·판본 복제 아님/);assert.doesNotMatch(root.textContent,/수집 성공/);}
 finally{globalThis.document=old;}
});
test('B192 historical common-close direction is explicitly dated, never claimed as actual previous session',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const root=new Node('div'),items=new Map(['sp500','nasdaq100'].map(id=>{const d=INDICATORS.find(x=>x.id===id);return [id,{...d,status:'정상',rows:[{date:'2026-12-23',value:100},{date:'2026-12-24',value:101}]}]}));const data=renderCloseBriefing(root,items);assert.equal(data.current,'2026-12-24');assert.match(root.textContent,/2026-12-24 관측 기준 · 두 지수 상승/);assert.match(root.textContent,/실제 전날 미국장 마감과 동일 날짜라고 확인되지 않았습니다/);}
 finally{globalThis.document=old;}
});
