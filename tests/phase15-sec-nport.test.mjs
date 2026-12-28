import test from 'node:test';
import assert from 'node:assert/strict';
import {SEC_NPORT_FILINGS} from '../src/market/phase15-sec-nport-data.mjs';
import {secNportView,validateNportFiling} from '../src/market/phase15-sec-nport.mjs';
import {projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
import {adaptPhase1} from '../src/market/phase15-model.mjs';
import {renderSecFiling} from '../src/ui/phase15-overview-ui.mjs';
const now=new Date('2026-12-28T09:00:00Z');
test('actual SEC complete filed positions reconcile to reported NAV, including non-equity exposures without rescaling',()=>{
 const expected={DIA:[30,30],QQQ:[104,101],SOXX:[33,30]};
 for(const f of SEC_NPORT_FILINGS){
  assert.equal(validateNportFiling(f),f);
  const d=secNportView(f.etf,{now,filings:[f]});
  assert.deepEqual([d.recordCount,d.tiles.length],f.accession==='0002071691-26-029080'?[34,31]:f.accession==='0001067839-26-000030'?[105,102]:expected[f.etf]);
  assert.equal(d.tiles.every(t=>t.ticker===null&&t.change===null),true);
  assert.equal(d.breadth,null);assert.equal(d.history.length,0);assert.equal(d.collectionAt,null);
  assert.equal(d.pointInTimeEligible,false);
 }
 assert.ok(secNportView('QQQ',{now}).total>100);
 assert.ok(secNportView('SOXX',{now}).total>100);
 assert.ok(secNportView('SOXX',{now}).tiles.some(r=>r.securityId.startsWith('ISIN:')));
});
test('unknown ETF, conflicting snapshot, early date, bad source/identity, incomplete row count and altered weights fail closed',()=>{
 const f=SEC_NPORT_FILINGS[0];
 for(const change of [{sourceUrl:'https://example.invalid'},{cik:'99'},{recordCount:29},{rows:f.rows.slice(1)},{rows:[{...f.rows[0],weight:9},...f.rows.slice(1)]},{rows:[{...f.rows[0],securityId:null},...f.rows.slice(1)]}]){
  assert.equal(secNportView('DIA',{now,filings:[{...f,...change}]}).tiles.length,0);
 }
 assert.equal(secNportView('DIA',{now,filings:[f,f]}).tiles.length,0);
 assert.equal(secNportView('SPY',{now}).tiles.length,0);
 assert.equal(secNportView('DIA',{now:new Date('2026-12-27T09:00:00Z')}).tiles.length,0);
});
test('SEC dated snapshot enters section status without falsely claiming collection, live prices or acceptance',()=>{
 const d=secNportView('DIA',{now});
 const ledger=projectUpdateLedger(adaptPhase1({today:now}),{knownAt:now.toISOString(),sectionViews:new Map([['heatmap_dia',d]])});
 const status=ledger.find(x=>x.id==='heatmap_dia');
 assert.equal(status.readStatus,'부분 자료');assert.equal(status.asOf,d.date);assert.equal(status.collectedAt,null);
 assert.equal(status.collectionStatus,'수집 기록 미확인');
 assert.match(status.detail,/현재 구성\/가격\/장기 상승비율 미확인/);
 assert.equal(ledger.filter(x=>x.id!=='gold').length,59);
});
test('actual public filed equity snapshot renders source, complete number, unlinked prices and residual area',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this.attrs[k]=String(v);}}
 const previous=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const d=secNportView('DIA',{now}),root=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)];
  renderSecFiling(root,d);
  const all=flat(root);
  assert.equal(all.filter(n=>n.tag==='li').length,30);
  assert.equal(all.filter(n=>n.tag==='rect').length,31);
  assert.ok(all.some(n=>n.href===d.sourceUrl));
  assert.ok(all.some(n=>String(n.textContent).includes('최신 일별 구성 아님')));
  assert.ok(all.some(n=>String(n.textContent).includes('등락 미확인')));
 }finally{globalThis.document=previous;}
});
