import test from 'node:test';
import assert from 'node:assert/strict';
import {secFilingView} from '../src/market/phase15-sec-annual.mjs';
import {compareSecComposition} from '../src/market/phase15-sec-composition-compare.mjs';
import {referenceSecPrices} from '../src/market/phase15-sec-price-reference.mjs';
import {renderSecCompositionComparison} from '../src/ui/phase15-overview-ui.mjs';
const now=new Date('2026-12-28T09:00:00Z');
test('B131 QQQ matches 99 exact IDs and one verified Ferrovial dual identifier, not a false change of membership',()=>{
 const v=secFilingView('QQQ',{now}),o=v.previousFilings[0],c=compareSecComposition(v,o);
 assert.equal(c.status,'공시 구성 비교');assert.equal(c.exactIdCount,99);assert.equal(c.verifiedAliasCount,1);
 assert.equal(c.matched.length,100);assert.equal(c.previousOnly.length,2);assert.equal(c.currentOnly.length,1);
 const fer=c.matched.find(x=>x.identityKind==='verified-isin-cusip');
 assert.equal(fer.previous.securityId,'ISIN:NL0015001FS8');assert.equal(fer.current.securityId,'CUSIP:N3168P101');
 assert.equal(fer.weightChangePp,fer.current.weight-fer.previous.weight);
 assert.ok(fer.identitySource.sourceUrl.startsWith('https://www.sec.gov/'));
 assert.equal(c.previous.count,102);assert.equal(c.current.count,101);
 assert.equal(c.breadth,null);assert.equal(c.pointInTimeEligible,false);
 assert.ok(c.previousOnly.every(x=>!Object.hasOwn(x,'weightChangePp')));
 assert.ok(c.currentOnly.every(x=>!Object.hasOwn(x,'weightChangePp')));
 assert.deepEqual(compareSecComposition(referenceSecPrices(v,null,'1d',{now}),o),c);
});
test('B131 SOXX actual complete two-plate comparison stays separate from returns and other assets',()=>{
 const v=secFilingView('SOXX',{now}),o=v.previousFilings[0],c=compareSecComposition(v,o);
 assert.equal(c.matched.length,28);assert.equal(c.exactIdCount,28);assert.equal(c.verifiedAliasCount,0);
 assert.equal(c.previousOnly.length,2);assert.equal(c.currentOnly.length,3);
 assert.equal(c.previous.count,30);assert.equal(c.current.count,31);
 assert.ok(c.matched.every(x=>x.current.securityId===x.previous.securityId&&x.weightChangePp===x.current.weight-x.previous.weight));
 assert.equal(c.breadth,null);
});
test('B131 altered, missing, duplicate, wrong-ETF, reversed and unsupported annual rows fail closed',()=>{
 const v=secFilingView('QQQ',{now}),o=v.previousFilings[0];
 for(const altered of [{...v,sourceUrl:'https://example.invalid'}, {...v,acceptedAt:null}, {...v,tiles:v.tiles.slice(1)}, {...v,tiles:[v.tiles[1],...v.tiles.slice(1)]}, {...v,tiles:[{...v.tiles[0],weight:v.tiles[0].weight+0.01},...v.tiles.slice(1)]}, {...v,tiles:[{...v.tiles[0],name:o.tiles[0].name+' other'},...v.tiles.slice(1)]}])assert.equal(compareSecComposition(altered,o).status,'보류');
 assert.equal(compareSecComposition(o,v).status,'보류');assert.equal(compareSecComposition(v,secFilingView('SOXX',{now}).previousFilings[0]).status,'보류');
 const d=secFilingView('DIA',{now});assert.equal(compareSecComposition({...d,tiles:d.tiles.slice(1)},d.previousFilings[0]).status,'보류');
 assert.equal(compareSecComposition({...d,acceptedAt:'2026-12-28T00:00:00Z'},d.previousFilings[0]).status,'보류');
});
test('B131 DOM reveals exact identity evidence and explicitly distinguishes %p and one-edition-only rows',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';}append(...n){this.children.push(...n);}}
 const previous=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const v=secFilingView('QQQ',{now}),root=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)],c=compareSecComposition(v,v.previousFilings[0]);renderSecCompositionComparison(root,c);
  const nodes=flat(root);
  assert.equal(nodes.filter(n=>n.tag==='li').length,103);
  assert.ok(nodes.some(n=>n.textContent.includes('편입·매도·상장폐지를 단정하지 않습니다')));
  assert.ok(nodes.some(n=>n.textContent.includes('2026-06-30')&&n.textContent.includes('2026-09-30')));
  assert.ok(nodes.some(n=>n.textContent.includes('비중 차이(%p)')));
  assert.ok(nodes.some(n=>n.href===c.matched.find(x=>x.identitySource).identitySource.sourceUrl));
  const d=secFilingView('DIA',{now}),x=new Node('div');renderSecCompositionComparison(x,compareSecComposition(d,d.previousFilings[0]));assert.ok(flat(x).some(n=>n.textContent.includes('후속 19개 식별 미확인')));
  assert.equal(flat(x).filter(n=>n.tag==='li').length,11);
 }finally{globalThis.document=previous;}
});

test('B131 offline price audit reports composition comparisons separately even with no useful price observations',async()=>{
 const {auditExistingEtfPrices}=await import('../scripts/audit-phase15-etf-existing-prices.mjs');
 const observations=[{ticker:'AAPL',source_symbol:'AAPL',trading_date:'2026-12-24',close_price:100,currency:'USD',price_basis:'unadjusted_close'}];
 const report=auditExistingEtfPrices({mode:'MARKET_TRENDS_REVIEW_ONLY',source:'Yahoo Finance',generated_on:'2026-12-26',database_writes:0,writes_performed:0,observations,row_count:1},'2026-12-28');
 assert.equal(report.groups.QQQ.previousFilings[0].composition.matched,100);
 assert.equal(report.groups.SOXX.previousFilings[0].composition.matched,28);
 assert.equal(report.groups.DIA.previousFilings[0].composition.status,'부분 공시 구성 비교');
 assert.equal(report.groups.QQQ.previousFilings[0].periods['1d'].priceCount,0);
 assert.equal(report.acceptance,false);
});

test('B131 DIA partial comparison uses 11 original annual row and CUSIP share-class anchors; 19 unresolved per filing',()=>{
 const v=secFilingView('DIA',{now}),p=v.previousFilings[0],c=compareSecComposition(v,p);
 assert.equal(c.status,'부분 공시 구성 비교');assert.equal(c.matched.length,11);
 assert.equal(c.previousUnresolved,19);assert.equal(c.currentUnresolved,19);
 assert.equal(c.previousOnly,null);assert.equal(c.currentOnly,null);
 assert.equal(c.current.acceptedAt,null);
 assert.ok(c.matched.every(r=>r.identityKind==='verified-issuer-share-class'&&r.previous.securityId.startsWith('CUSIP:')&&r.current.securityId===null&&r.weightChangePp===r.current.weight-r.previous.weight&&r.identitySource.previousSourceUrl));
 assert.equal(c.pointInTimeEligible,false);assert.equal(c.breadth,null);
 assert.equal(compareSecComposition({...v,tiles:v.tiles.map((r,i)=>i?r:{...r,shares:r.shares+1})},p).status,'보류');
});
