import test from 'node:test';
import assert from 'node:assert/strict';
import {byId} from '../src/market/phase15-registry.mjs';
import {periodView} from '../src/market/phase15-model.mjs';
import {renderScalarChart,pointDetail,nearestPointIndex} from '../src/ui/phase15-scalar-chart.mjs';
const a={date:'2026-12-22',value:1400,source:'Federal Reserve H.10 DEXKOUS'},b={date:'2026-12-23',value:1410,source:'Yahoo Finance KRW=X'};
test('point detail selects proper underlying observation, FX historical source and index value',()=>{
 const item=byId.get('usdkrw');
 const first=pointDetail(item,a,{...a,value:100}),last=pointDetail(item,b,{...b,value:100.714});
 assert.match(first.text,/2026-12-22 · 1,400 KRW\/USD · 지수화 100/);
 assert.match(first.sourceUrl,/portfolio-public-history\.json$/);assert.match(last.sourceUrl,/recent-usdkrw-history\.json$/);
 assert.notEqual(first.source,last.source);
 const invalid=pointDetail(item,{...a,source:'unknown'},a);assert.equal(invalid.sourceUrl,null);
 const monthly=pointDetail({...byId.get('m2'),datePrecision:'month'},{date:'2026-11-01',value:100,releaseDate:'2026-12-15',version:'v1',estimated:true,source:'fixture',sourceUrl:'javascript:bad'},{});
 assert.match(monthly.text,/2026-11 · 100/);assert.match(monthly.text,/발표일 2026-12-15 · 판본 v1 · 추정/);assert.equal(monthly.sourceUrl,null);
});
test('nearest actual observation uses non-uniform dates, ties stable, invalid coordinate rejected',()=>{
 const rows=[a,b,{date:'2026-12-27',value:1420}],x=d=>Date.parse(d)/86400000;
 assert.equal(nearestPointIndex(rows,x('2026-12-25'),x),1);
 assert.equal(nearestPointIndex(rows,x('2026-12-26'),x),2);
 assert.equal(nearestPointIndex(rows,NaN,x),-1);
});
class Node{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.events={};this.textContent='';}
 setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];if(k==='href')delete this.href;}
 append(...nodes){this.children.push(...nodes);}addEventListener(k,f){this.events[k]=f;}getBoundingClientRect(){return {left:0,width:400};}
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
test('interactive chart supports keyboard and touch with same point/source; sparkline has no hidden interaction',()=>{
 const previous=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(ns,t)=>new Node(t)};
 try{
  const item=byId.get('usdkrw'),view=periodView(item,[a,b],'1d');
  const root=renderScalarChart(item,view),all=flatten(root),svg=all.find(n=>n.tag==='svg'),info=all.find(n=>n.className==='chart-detail'),link=all.find(n=>n.tag==='a');
  assert.equal(svg.attrs.tabindex,'0');assert.match(info.textContent,/2026-12-23/);assert.match(link.href,/recent-usdkrw/);
  let prevented=false;svg.events.keydown({key:'Home',preventDefault(){prevented=true;}});
  assert.equal(prevented,true);assert.match(info.textContent,/2026-12-22/);assert.match(link.href,/portfolio-public/);
  svg.events.pointerdown({clientX:390});assert.match(info.textContent,/2026-12-23/);assert.match(link.href,/recent-usdkrw/);
  svg.events.keydown({key:'ArrowLeft',preventDefault(){}});assert.match(info.textContent,/2026-12-22/);
  for(const n of all)for(const v of Object.values(n.attrs))assert.doesNotMatch(v,/NaN|Infinity/);
  const spark=flatten(renderScalarChart(item,view,{interactive:false}));assert.equal(spark.find(n=>n.tag==='svg').attrs.tabindex,undefined);assert.equal(spark.some(n=>n.className==='chart-detail'),false);
 }finally{globalThis.document=previous;}
});
test('documented gap splits scalar paths and leaves no fake interpolation; source-less point has no link',()=>{
 const previous=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(ns,t)=>new Node(t)};
 try{
  const item=byId.get('us2y'),rows=[{date:'2023-12-29',value:4},{date:'2026-01-02',value:4.1,breakBefore:true},{date:'2026-12-23',value:4.2}];
  const chart=flatten(renderScalarChart(item,{points:rows,latest:rows.at(-1)}));
  assert.equal(chart.filter(n=>n.tag==='polyline').length,1);
  assert.equal(chart.find(n=>n.tag==='a').hidden,true);
 }finally{globalThis.document=previous;}
});
test('FX mixed-source window uses raw unit and neutral separated observations, same-source uses index',()=>{
 const previous=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(ns,t)=>new Node(t)};
 try{
  const item=byId.get('usdkrw');
  const mixed=periodView(item,[a,b],'1d'),all=flatten(renderScalarChart(item,mixed));
  assert.ok(all.some(n=>String(n.textContent).includes('KRW/USD · 원천 전환')));
  assert.equal(all.filter(n=>n.tag==='polyline').length,0);
  assert.doesNotMatch(all.find(n=>n.className==='chart-detail').textContent,/지수화/);
  assert.equal(all.find(n=>n.className==='chart-detail').textContent.includes('원천 전환'),true);
  const same=periodView(item,[b,{...b,date:'2026-12-24',value:1420}],'1d'),chart=flatten(renderScalarChart(item,same));
  assert.ok(chart.some(n=>n.textContent==='시작값=100'));assert.equal(chart.filter(n=>n.tag==='polyline').length,1);
 }finally{globalThis.document=previous;}
});
