import test from 'node:test';
import assert from 'node:assert/strict';
import {etfArchiveView,appendHoldingsEdition} from '../src/market/phase15-etf-history.mjs';
import {etfHeatmap} from '../src/market/phase15-analytics.mjs';
const knownAt='2026-12-27T00:00:00Z',routes=new Map([['SPY','fixture'],['QQQ','fixture-qqq']]),options={knownAt,routes};
const make=(date,members,version='v1',collectedAt=date+'T22:00:00Z',extra={})=>({etf:'SPY',route:'fixture',date,version,collectedAt,source:'Synthetic fixture',sourceUrl:'https://example.invalid/holdings',method:'fixture',estimated:false,complete:true,residualKind:'non-equity',members:members.map(([ticker,weight])=>({ticker,name:ticker,weight})),...extra});
const d1='2026-12-22',d2='2026-12-23',d3='2026-12-24',prior='2026-12-21';
const series=new Map([
 ['SPY',[{date:prior,close:100},{date:d1,close:101},{date:d2,close:102},{date:d3,close:103}]],
 ['A',[{date:prior,close:10},{date:d1,close:12},{date:d2,close:9},{date:d3,close:8}]],
 ['B',[{date:prior,close:20},{date:d1,close:19},{date:d2,close:20},{date:d3,close:22}]],
 ['C',[{date:d2,close:19},{date:d3,close:21}]]
]);
test('historical breadth uses each historical composition, not current basket; date missing stays absent',()=>{
 const first=make(d1,[['A',100]]),last=make(d3,[['B',100]]);
 const x=etfArchiveView('SPY',[first,last],series,'1m',options);
 assert.deepEqual(x.history.map(r=>r.date),[d1,d3]);assert.deepEqual(x.history.map(r=>r.ratio),[100,100]);
 assert.equal(x.history[0].baseline,prior);assert.equal(x.history[1].baseline,d2);
 assert.equal(x.tiles[0].ticker,'B');assert.equal(x.history[0].version,'v1');
 assert.equal(etfArchiveView('QQQ',[first,last],series,'1m',options).status,'보류');
 const short=etfArchiveView('SPY',[first,last],series,'1d',options);assert.deepEqual(short.history.map(r=>r.date),[d3]);
});
test('partial price or unknown residual prevents deceptively complete breadth',()=>{
 const first=make(d1,[['A',60],['C',40]]),next=make(d2,[['B',90]],'v1',undefined,{residualKind:'unknown'}),last=make(d3,[['B',90]],'v1');
 const x=etfArchiveView('SPY',[first,next,last],series,'1m',options);
 assert.equal(x.history[0].ratio,null);assert.equal(x.history[0].known,1);assert.equal(x.history[0].total,2);
 assert.equal(x.history[1].ratio,null);assert.equal(x.history[1].known,1);assert.equal(x.history[2].ratio,100);
});
test('append-only edition selection, valid cutoff and ambiguity reject without changing past edition',()=>{
 const one=make(d1,[['A',100]]),two=make(d1,[['B',100]],'v2',d2+'T22:00:00Z');
 const log=appendHoldingsEdition(appendHoldingsEdition([],one,options),two,options);
 assert.equal(log.length,2);assert.equal(log[0].members[0].ticker,'A');assert.equal(appendHoldingsEdition(log,two,options).length,2);
 assert.equal(etfArchiveView('SPY',log,series,'1m',options).history[0].ratio,0);
 assert.equal(etfArchiveView('SPY',log,series,'1m',{...options,knownAt:d2+'T00:00:00Z'}).history[0].ratio,100);
 assert.throws(()=>appendHoldingsEdition(log,{...two,members:one.members},options),/충돌/);
 assert.equal(etfArchiveView('SPY',[one,two,{...two,version:'v3'}],series,'1m',options).status,'보류');
});
test('wrong route, unverified dates, estimated holdings and offline tickers rejected; no source acquisition',()=>{
 const one=make(d1,[['A',100]]);
 for(const row of [{...one,route:'wrong'},{...one,collectedAt:'invalid'},{...one,estimated:true},make(d1,[['^VIX',100]])])assert.throws(()=>appendHoldingsEdition([],row,options));
 assert.equal(etfArchiveView('SPY',[one],series,'1m',{knownAt,routes:new Map()}).status,'보류');
 assert.equal(etfHeatmap('SPY',make(d1,[['VXN',100]]),series,'1d',{approved:true,asOf:d1}).status,'보류');
});

test('breadth renderer draws only measured proportions, no connection across missing dates',async()=>{
 const {renderBreadthHistory}=await import('../src/ui/phase15-overview-ui.mjs');
 class Node{constructor(tag){this.tag=tag;this.attrs={};this.children=[];}setAttribute(k,v){this.attrs[k]=String(v);}append(...v){this.children.push(...v);}}
 const flatten=n=>[n,...n.children.flatMap(flatten)],prior=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const log=[make(d1,[['A',100]]),make(d2,[['C',100]]),make(d3,[['B',100]])];
  const view=etfArchiveView('SPY',log,series,'1m',options),root=new Node('root');
  renderBreadthHistory(root,view);const all=flatten(root);
  assert.equal(all.filter(n=>n.tag==='circle').length,2);assert.equal(all.filter(n=>n.tag==='polyline').length,0);
  assert.ok(all.some(n=>n.tag==='details'));
  for(const n of all)for(const v of Object.values(n.attrs))assert.doesNotMatch(v,/NaN|Infinity/);
 }finally{globalThis.document=prior;}
});

test('ETF status ledger uses same selected composition edition, but does not claim collection success',async()=>{
 const {projectUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
 const {adaptPhase1}=await import('../src/market/phase15-model.mjs');
 const view=etfArchiveView('SPY',[make(d1,[['A',100]]),make(d3,[['B',100]],'v2')],series,'1m',options);
 const items=adaptPhase1({today:new Date(knownAt)}),sectionViews=new Map([['heatmap_spy',view]]);
 const rows=projectUpdateLedger(items,{knownAt,sectionViews}),r=rows.find(x=>x.id==='heatmap_spy');
 assert.equal(r.readStatus,'부분 구현');assert.equal(r.asOf,d3);assert.equal(r.version,'v2');assert.equal(r.collectedAt,d3+'T22:00:00Z');assert.equal(r.collectionStatus,'수집 기록 미확인');
 assert.equal(rows.find(x=>x.id==='heatmap_qqq').version,null);
 assert.equal(projectUpdateLedger(items,{knownAt:d2+'T00:00:00Z',sectionViews}).find(x=>x.id==='heatmap_spy').version,null);
});
