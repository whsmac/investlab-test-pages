import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptPhase1,periodView} from '../src/market/phase15-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {closeBriefing,groupChanges,balanceWindows,monthlyBalanceWindows,inflationRates,monthlyReference,flowWindow,etfHeatmap,weightRectangles,ETF_IDS} from '../src/market/phase15-analytics.mjs';
const rows=(...pairs)=>pairs.map(([date,close])=>({date,close}));
const values=(...pairs)=>rows(...pairs).map(r=>({date:r.date,value:r.close}));
const today=new Date('2026-12-26');
const two=rows(['2026-12-22',100],['2026-12-23',110]);
const make=(ndx=two)=>adaptPhase1({today,indices:new Map([['SPX',two],['NDX',ndx]]),trends:{series:new Map([['^TNX',rows(['2026-12-22',4.1],['2026-12-23',4.2])],['CL=F',rows(['2026-12-21',65],['2026-12-23',66])]]),stale:new Set()}});
test('market summary requires exact matching latest and prior index dates, excludes mismatched optional data',()=>{
 const b=closeBriefing(make());assert.equal(b.direction,'두 지수 상승');assert.equal(b.current,'2026-12-23');assert.equal(b.baseline,'2026-12-22');
 assert.deepEqual(b.lines.map(x=>x.id),['sp500','nasdaq100','us10y']);assert.equal(b.lines[2].change.unit,'bp');assert.ok(b.lines[0].sourceUrl.startsWith('https://'));
 const m=closeBriefing(make(rows(['2026-12-21',100],['2026-12-23',90])));assert.equal(m.current,null);assert.equal(m.lines.length,0);
 assert.equal(closeBriefing(make(rows(['2026-12-21',100],['2026-12-22',90]))).current,null);
});
test('stale or insufficient index data does not produce a summary',()=>{
 const m=make();m.get('sp500').status='지연';assert.equal(closeBriefing(m).current,null);
 assert.equal(closeBriefing(make(rows(['2026-12-23',100]))).current,null);
});
test('group heatmap uses only direction, never converts bp into percent or colors missing stale data',()=>{
 const m=make();m.get('nasdaq100').status='지연';const tile=Object.fromEntries(groupChanges(m,'1d').flatMap(g=>g.tiles).map(t=>[t.id,t]));
 assert.equal(Object.keys(tile).length,48);assert.equal(tile.sp500.direction,'up');assert.equal(tile.us10y.change.unit,'bp');assert.equal(tile.nasdaq100.direction,'unknown');assert.equal(tile.vix.change,null);
});
test('4/13/52 week balance comparisons use true observation date and preserve missing baseline',()=>{
 const rows=Array.from({length:53},(_,i)=>({date:new Date(Date.UTC(2025,11,24+i*7)).toISOString().slice(0,10),value:100+i}));
 const overrides={'2026-09-23':150,'2026-11-25':180,'2026-12-23':200};
 for(const r of rows)r.value=overrides[r.date]??r.value;
 const r=balanceWindows(byId.get('fed_assets'),rows);
 assert.equal(balanceWindows(byId.get('fed_assets'),rows.filter(r=>r.date!=='2026-12-09'))[0].amount,null);
 assert.equal(balanceWindows(byId.get('fed_assets'),rows.filter(r=>r.date!=='2026-11-25'))[0].amount,null);
 assert.deepEqual(r.map(x=>x.baseline),['2026-11-25','2026-09-23','2025-12-24']);assert.deepEqual(r.map(x=>x.amount),[20,50,100]);
 assert.equal(balanceWindows(byId.get('fed_assets'),values(['2026-01-01',100],['2026-12-23',200]))[0].amount,null);
 assert.deepEqual(balanceWindows(byId.get('m2'),values(['2026-12-01',200])),[]);
});
test('inflation rates derive only from explicit monthly index levels and exact monthly observations',()=>{
 const r=values(['2025-12-01',100],['2026-09-01',105],['2026-10-01',106],['2026-11-01',107],['2026-12-01',108]);
 assert.equal(inflationRates(r,{basis:'yoy-rate'}),null);
 const x=inflationRates(r,{basis:'monthly-index-level'});assert.ok(Math.abs(x.yoy.value-8)<1e-10);assert.ok(Math.abs(x.mom.value-(108/107-1)*100)<1e-10);assert.ok(Math.abs(x.annualized3m.value-((108/105)**4-1)*100)<1e-10);
 assert.equal(inflationRates(r.filter(a=>a.date!=='2026-10-01'),{basis:'monthly-index-level'}).annualized3m,null);
 assert.equal(inflationRates([...r,{date:'2026-12-15',value:109}],{basis:'monthly-index-level'}),null);
});
test('monthly reference average and percentile require entire calendar window with no duplicate or gaps',()=>{
 const r=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2017,i,1)).toISOString().slice(0,10),value:i+1}));
 const x=monthlyReference(r,10);assert.equal(x.average,60.5);assert.equal(x.observations,120);assert.ok(x.percentile>99);
 assert.equal(monthlyReference(r.filter((_,i)=>i!==20),10),null);
});
test('flow sum requires contiguous disjoint coverage, same units and period basis',()=>{
 const r=[{start:'2026-12-01',end:'2026-12-07',value:8,unit:'USD m',basis:'net period',estimated:true},{start:'2026-12-08',end:'2026-12-14',value:-2,unit:'USD m',basis:'net period',estimated:false}];
 const opt={start:'2026-12-01',end:'2026-12-14',unit:'USD m',basis:'net period'};
 const x=flowWindow(r,opt);assert.equal(x.total,6);assert.equal(x.estimated,true);assert.deepEqual(x.crossings,['2026-12-14']);
 assert.equal(flowWindow([r[1]],opt),null);assert.equal(flowWindow([r[0],{...r[1],start:'2026-12-07'}],opt),null);assert.equal(flowWindow(r,{...opt,unit:'KRW'}),null);
});
const holdings={etf:'SPY',date:'2026-12-23',source:'Synthetic fixture',sourceUrl:'https://example.invalid/holdings',version:'fixture-v1',complete:true,members:[{ticker:'A',name:'Synthetic A',weight:60},{ticker:'B',name:'Synthetic B',weight:25},{ticker:'C',name:'Synthetic C',weight:10}]};
const series=new Map([['SPY',two],['A',two],['B',rows(['2026-12-21',120],['2026-12-23',100])],['C',rows(['2026-12-22',100],['2026-12-23',100])]]);
const opt={approved:true,asOf:'2026-12-23'};
test('four distinct ETF views do not accept missing eligibility, wrong ETF, date or composition weights',()=>{
 assert.deepEqual(ETF_IDS,['SPY','QQQ','DIA','SOXX']);
 for(const id of ETF_IDS)assert.equal(etfHeatmap(id,null,series,'1d',opt).status,'보류');
 assert.equal(etfHeatmap('SPY',holdings,series,'1d',{...opt,approved:false}).status,'보류');
 assert.equal(etfHeatmap('QQQ',holdings,series,'1d',opt).status,'보류');
 assert.equal(etfHeatmap('SPY',{...holdings,date:'2026-12-22'},series,'1d',opt).status,'보류');
 assert.equal(etfHeatmap('SPY',{...holdings,members:[...holdings.members,{ticker:'D',name:'Synthetic D',weight:10}]},series,'1d',opt).status,'보류');
 assert.equal(etfHeatmap('SPY',{...holdings,members:[...holdings.members,holdings.members[0]]},series,'1d',opt).status,'보류');
});
test('true observed ETF weight, coverage and same date breadth; missing is gray not zero',()=>{
 const x=etfHeatmap('SPY',holdings,series,'1d',opt);assert.equal(x.unallocated,5);assert.equal(x.tiles[1].change,null);assert.equal(x.tiles[2].change,0);
 assert.deepEqual(x.breadth,{up:1,down:0,flat:1,known:2,total:3,knownWeight:70});
 const y=etfHeatmap('SPY',holdings,series,'1d',{...opt,stale:new Set(['SPY'])});assert.equal(y.breadth.known,0);
 const z=etfHeatmap('SPY',holdings,series,'1w',opt);assert.equal(z.breadth.known,0);
});
test('treemap rectangles preserve actual weights including residual without minimum-area distortion',()=>{
 const tiles=[...holdings.members,{ticker:'other',weight:5}];const r=weightRectangles(tiles);
 assert.equal(r.length,4);
 for(const t of r){assert.ok(Math.abs(t.w*t.h/600000*100-t.weight)<1e-9);assert.ok(t.x>=0&&t.y>=0&&t.x+t.w<=1000+1e-9&&t.y+t.h<=600+1e-9);}
 assert.ok(Math.abs(r.reduce((s,t)=>s+t.w*t.h,0)-600000)<1e-7);
});

test('monthly M2 amount and rate use exact contiguous 1/3/12 month comparisons, never weekly resampling',()=>{
 const rows=Array.from({length:13},(_,i)=>({date:new Date(Date.UTC(2025,10+i,1)).toISOString().slice(0,10),value:100+i}));
 const view=monthlyBalanceWindows(byId.get('m2'),rows);
 assert.deepEqual(view.map(x=>x.months),[1,3,12]);assert.deepEqual(view.map(x=>x.amount),[1,3,12]);
 assert.equal(view[2].baseline,'2025-11');assert.equal(view[2].asOf,'2026-11');assert.equal(view[2].percent,12);
 assert.deepEqual(balanceWindows(byId.get('m2'),rows),[]);
 const gap=rows.filter((_,i)=>i!==10);assert.equal(monthlyBalanceWindows(byId.get('m2'),gap)[1].amount,null);assert.equal(monthlyBalanceWindows(byId.get('m2'),gap)[0].amount,1);
 const duplicate=[...rows.slice(0,-1),{date:'2026-10-15',value:1},rows.at(-1)];assert.deepEqual(monthlyBalanceWindows(byId.get('m2'),duplicate),[]);
 assert.equal(monthlyBalanceWindows(byId.get('m2'),rows.map((r,i)=>i===11?{...r,breakBefore:true}:r))[1].amount,null);
 assert.equal(monthlyBalanceWindows(byId.get('m2'),rows.map((r,i)=>i===0?{...r,value:0}:r))[2].percent,null);
});

test('flow period totals separate from price changes, actual covered end distinct from later observation date',()=>{
 const def={...byId.get('retail_buying'),cadence:'일간',unit:'USD m',flowSpec:{approved:true,unit:'USD m',basis:'net fixture'}};
 const a={date:'2026-12-21',start:'2026-12-15',end:'2026-12-20',value:8,unit:def.unit,basis:def.flowSpec.basis,estimated:true};
 const b={...a,date:'2026-12-23',start:'2026-12-21',end:'2026-12-21',value:-2,estimated:false};
 const x=periodView(def,[a,b],'1w');assert.equal(x.flow.total,6);assert.equal(x.flow.start,'2026-12-15');assert.equal(x.flow.end,'2026-12-21');assert.equal(x.latest.date,'2026-12-23');
 assert.equal(x.change,null);assert.equal(x.flow.estimated,true);assert.deepEqual(x.flow.crossings,['2026-12-21']);
 assert.equal(periodView(def,[a,b],'1d').flow.total,-2);assert.equal(periodView(def,[a,b],'1d').flow.start,'2026-12-21');
 assert.equal(periodView(def,[a,b],'1m').flow,null);
 for(const r of [{...b,start:'2026-12-20'},{...b,unit:'KRW'},{...b,breakBefore:true},{...b,date:'2026-12-20'},{...b,estimated:undefined}])assert.equal(periodView(def,[a,r],'1w').flow,null);
 assert.equal(periodView({...def,flowSpec:undefined},[a,b],'1w').flow,null);
 const items=new Map([[def.id,{...def,rows:[a,b],status:'정상'}]]);
 const tile=groupChanges(items,'1w').flatMap(g=>g.tiles).find(t=>t.id===def.id);
 assert.equal(tile.flow.total,6);assert.equal(tile.change,null);assert.equal(tile.direction,'unknown');
});

test('group heatmap renders cumulative flow as neutral distinct label, not price return or trend',async()=>{
 const {renderGroupChanges}=await import('../src/ui/phase15-overview-ui.mjs');
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}}
 const before=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const root=new Node('div'),def={...byId.get('retail_buying'),cadence:'일간',unit:'USD m',flowSpec:{approved:true,unit:'USD m',basis:'net fixture'},status:'정상',rows:[{date:'2026-12-23',start:'2026-12-22',end:'2026-12-22',unit:'USD m',basis:'net fixture',value:3,estimated:true}]};
  renderGroupChanges(root,new Map([[def.id,def]]),'1d');
  const all=n=>[n,...n.children.flatMap(all)],nodes=all(root);
  assert.ok(nodes.some(n=>n.textContent==='누적 3 USD m'));
  assert.ok(nodes.some(n=>n.textContent==='2026-12-22 → 2026-12-22 · 추정'));
  assert.ok(nodes.some(n=>n.className==='phase15-direction-tile direction-unknown'));
 }finally{globalThis.document=before;}
});
