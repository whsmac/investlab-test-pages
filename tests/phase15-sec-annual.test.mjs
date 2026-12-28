import test from 'node:test';
import assert from 'node:assert/strict';
import {SEC_SPY_ANNUAL_REPORT} from '../src/market/phase15-sec-annual-data.mjs';
import {validateSpyAnnual,spyAnnualView,secFilingView} from '../src/market/phase15-sec-annual.mjs';
import {renderSecFiling} from '../src/ui/phase15-overview-ui.mjs';
const now=new Date('2026-12-28T09:00:00Z');
test('SPY actual complete 504 position values reconcile exactly to the disclosed investment subtotal and NAV',()=>{
 const f=SEC_SPY_ANNUAL_REPORT;
 assert.equal(validateSpyAnnual(f),f);
 assert.equal(f.rows.reduce((s,r)=>s+r.value,0),815719245429);
 const v=spyAnnualView({now});
 assert.equal(v.tiles.length,504);
 assert.equal(v.weightBasis,'calculated-nav');
 assert.ok(Math.abs(v.tiles.reduce((s,r)=>s+r.weight,0)-v.weight)<1e-10);
 assert.equal(v.tiles.every(r=>r.ticker===null&&r.securityId===null&&r.change===null),true);
 assert.equal(v.breadth,null);assert.equal(v.pointInTimeEligible,false);assert.equal(v.collectionAt,null);
 assert.deepEqual(['SPY','QQQ','DIA','SOXX'].map(id=>secFilingView(id,{now}).tiles.length),[504,101,30,31]);
});
test('SPY annual report row order, source and NAV mismatch reject incomplete or fabricated holdings',()=>{
 const f=SEC_SPY_ANNUAL_REPORT;
 for(const change of [{sourceUrl:'https://example.invalid'},{recordCount:503},{rows:f.rows.slice(1)},{netAssets:f.netAssets+1},{rows:[{...f.rows[0],value:f.rows[0].value+1},...f.rows.slice(1)]},{rows:[{...f.rows[0],name:f.rows[1].name},...f.rows.slice(1)]}]){
  assert.equal(spyAnnualView({now,filing:{...f,...change}}).tiles.length,0);
 }
 assert.equal(spyAnnualView({now:new Date('2026-12-27T09:00:00Z')}).tiles.length,0);
});
test('SPY render labels calculated weights, missing ticker and dated public filing, not live price coverage',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this.attrs[k]=String(v);}}
 const previous=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const root=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)],v=spyAnnualView({now});
  renderSecFiling(root,v);const all=flat(root);
  assert.equal(all.filter(n=>n.tag==='li').length,504);
  assert.ok(all.some(n=>String(n.textContent).includes('공시 개별 비중 직접 제공 아님')));
  assert.ok(all.some(n=>String(n.textContent).includes('증권 ID 미확인')));
  assert.ok(all.some(n=>n.href===v.sourceUrl));
  assert.ok(all.some(n=>String(n.textContent).includes('공시 주당 평가액 =')));
  assert.equal(all.filter(n=>String(n.textContent).includes('주당 평가액 USD')).length,504);
  assert.ok(all.some(n=>String(n.textContent).includes('종가 대조 0/504')));
 }finally{globalThis.document=previous;}
});

test('DIA October annual report exact reconciliation, publication clock unknown and old July NPORT retained',async()=>{
 const {SEC_DIA_ANNUAL_REPORT:f}=await import('../src/market/phase15-sec-dia-annual-data.mjs');
 const {validateDiaAnnual,diaAnnualView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 assert.equal(validateDiaAnnual(f),f);
 assert.equal(f.rows.reduce((sum,r)=>sum+r.value,0),44852604134);
 const v=secFilingView('DIA',{now});
 assert.equal(v.date,'2026-10-31');assert.equal(v.acceptedAt,null);assert.equal(v.indexUrl,null);assert.equal(v.pointInTimeEligible,false);
 assert.deepEqual(v.filingDates,['2026-07-31','2026-10-31']);
 assert.equal(v.previousFilings[0].date,'2026-07-31');
 assert.equal(v.previousFilings[0].tiles.length,30);
 assert.equal(secFilingView('SOXX',{now}).previousFilings[0].date,'2026-06-30');
 for(const mod of [{acceptedAt:'2026-12-27T10:00:00Z'},{indexUrl:'https://example.org'},{netAssets:1},{rows:f.rows.slice(1)},{rows:[{...f.rows[0],value:f.rows[0].value+1},...f.rows.slice(1)]}])
  assert.equal(diaAnnualView({now,filing:{...f,...mod}}).tiles.length,0);
 assert.equal(diaAnnualView({now:new Date('2026-12-27T12:00:00Z')}).tiles.length,0);
 const projected=referenceSecPrices(v,null,'1d',{now});
 assert.equal(projected.mappedCount,11);assert.equal(projected.priceCount,0);
 assert.ok(projected.tiles.every(t=>t.securityId===null));
 assert.equal(referenceSecPrices({...v,version:'incorrect'},null,'1d',{now}).mappedCount,0);
});
test('DIA public filing without acceptance time is explicitly partial and is not a collection success',async()=>{
 const {projectUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
 const {adaptPhase1}=await import('../src/market/phase15-model.mjs');
 const v=secFilingView('DIA',{now}),id='heatmap_dia',items=adaptPhase1({today:now});
 const lookup=(view,knownAt=now.toISOString())=>projectUpdateLedger(items,{knownAt,sectionViews:new Map([[id,view]])}).find(r=>r.id===id);
 const r=lookup(v);
 assert.equal(r.readStatus,'부분 자료');assert.equal(r.asOf,'2026-10-31');assert.equal(r.collectedAt,null);assert.equal(r.lastSuccessAt,null);
 assert.ok(r.detail.includes('정확 시각 미확인'));
 assert.equal(lookup({...v,sourceUrl:'https://example.org'}).version,null);
 assert.equal(lookup(v,'2026-12-27T23:59:59Z').version,null);
});

test('all annual schedule per-share valuations are actual arithmetic, not price series',()=>{
 for(const [id,count] of [['SPY',504],['DIA',30]]){
  const v=secFilingView(id,{now});assert.equal(v.tiles.length,count);
  for(const t of v.tiles){
   assert.equal(t.filingValuationPerShare,t.value/t.shares);
   assert.equal(t.change,null);assert.equal(t.ticker,null);
  }
 }
 assert.ok(secFilingView('QQQ',{now}).tiles.every(t=>t.filingValuationPerShare===undefined));
});

test('B124 date-specific comparison renders only verified prices without duplicating complete filing list',async()=>{
 const {renderFilingDatePrices}=await import('../src/ui/phase15-overview-ui.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';}append(...nodes){this.children.push(...nodes);}}
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const root=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)];
  const p={source:'Yahoo Finance',generatedOn:'2026-12-26',stale:new Set(),series:new Map([['AAPL',[{date:'2026-09-29',close:100},{date:'2026-09-30',close:105}]]])};
  const v=referenceSecPrices(secFilingView('SPY',{now}),p,'1d',{now,priceAtFilingDate:true});
  renderFilingDatePrices(root,v);const all=flat(root);
  assert.equal(all.filter(n=>n.tag==='li').length,1);
  assert.ok(all.some(n=>n.textContent.includes('2026-09-29 → 2026-09-30')));
  assert.ok(all.some(n=>n.textContent.includes('전체 상승비율 아님')));
  assert.ok(all.some(n=>n.textContent.includes('USD 100 → 105')));
  const empty=new Node('div');renderFilingDatePrices(empty,referenceSecPrices(secFilingView('DIA',{now}),p,'1d',{now,priceAtFilingDate:true}));
  assert.ok(flat(empty).some(n=>n.textContent.includes('다른 날짜로 대체하지 않음')));
  assert.equal(flat(empty).filter(n=>n.tag==='li').length,0);
 }finally{globalThis.document=old;}
});

test('DIA report valuation method and preceding observation label make date and accounting distinction explicit',async()=>{
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this.attrs[k]=String(v);}}
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const v=referenceSecPrices(secFilingView('DIA',{now}),{source:'Yahoo Finance',generatedOn:'2026-12-26',stale:new Set(),series:new Map([['AAPL',[{date:'2026-10-30',close:300}]]])},'1d',{now});
  const r=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)];renderSecFiling(r,v);const all=flat(r);
  assert.ok(all.some(n=>n.textContent.includes('공정가치 평가')));
  assert.ok(all.some(n=>n.textContent.includes('별도 날짜 2026-10-30 기존 종가 참고 1/30')));
  assert.ok(all.some(n=>n.textContent.includes('공시일 동일 날짜 종가 대조 0/30')));
  assert.ok(all.some(n=>n.textContent.includes('공시 평가일 2026-10-31 기준일과 다름')));
 }finally{globalThis.document=old;}
});

test('B130 QQQ retains separate June and September complete SEC reports, without latest/current or PIT promotion',()=>{
 const latest=secFilingView('QQQ',{now}),older=latest.previousFilings[0];
 assert.equal(latest.date,'2026-09-30');
 assert.equal(latest.tiles.length,101);
 assert.deepEqual(latest.filingDates,['2026-06-30','2026-09-30']);
 assert.equal(older.version,'0001067839-26-000030');
 assert.equal(older.date,'2026-06-30');
 assert.equal(older.acceptedAt,'2026-08-28T13:26:52Z');
 assert.equal(older.tiles.length,102);
 assert.equal(new Set(older.tiles.map(t=>t.securityId)).size,102);
 assert.equal(older.tiles.filter(t=>t.securityId.startsWith('ISIN:')).length,1);
 assert.equal(older.recordCount,105);
 assert.deepEqual(older.other.map(t=>t.category).sort(),['cash-vehicle','cash-vehicle','derivative']);
 assert.ok(Math.abs(older.total-100.282107353626)<1e-9);
 assert.ok(Math.abs(older.weight-99.926877505611)<1e-9);
 assert.equal(older.pointInTimeEligible,false);
 assert.equal(older.collectionAt,null);assert.equal(older.breadth,null);
 assert.equal(secFilingView('QQQ',{now,date:'2026-06-30'}).previousFilings.length,0);
 assert.equal(secFilingView('QQQ',{now,date:'2026-07-01'}).tiles.length,0);
});

test('B130 separate June QQQ composition renders 102 original equity rows and no false current price',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this.attrs[k]=String(v);}}
 const previous=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const v=secFilingView('QQQ',{now}).previousFilings[0],root=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)];
  renderSecFiling(root,v);const all=flat(root);
  assert.equal(all.filter(n=>n.tag==='li').length,102);
  assert.ok(all.some(n=>n.href===v.sourceUrl));
  assert.ok(all.some(n=>String(n.textContent).includes('2026-06-30')));
  assert.ok(all.some(n=>String(n.textContent).includes('최신 일별 구성 아님')));
  assert.ok(all.some(n=>String(n.textContent).includes('등락 미확인')));
 }finally{globalThis.document=previous;}
});
