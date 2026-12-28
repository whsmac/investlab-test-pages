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
 }finally{globalThis.document=previous;}
});
