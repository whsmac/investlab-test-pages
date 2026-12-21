import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../src/ui/pilot-strategy-tracker-page.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../investment-strategy-tracker.html',import.meta.url),'utf8');
function setup(){
 class Element{
  children=[];style={};classList={add(){}};
  setAttribute(){}
  replaceChildren(){this.children=[]}
  append(...items){this.children.push(...items)}
  get value(){return this.options?.[this.selectedIndex]??''}
  set value(v){this.selectedIndex=this.options.indexOf(v)}
  text(){return (this.textContent??'')+this.children.map(x=>typeof x==='string'?x:x.text()).join(' ')}
 }
 const nodes=new Map();
 function $(id){
  assert.ok(html.includes('id="'+id+'"'),id);
  if(!nodes.has(id))nodes.set(id,new Element());
  return nodes.get(id);
 }
 const risk={strategyReturn:4,holdReturn:3,strategyMdd:-2,holdMdd:-1,excess:1};
 const points=[{date:'실제 체결',costUsd:2,risk},{date:'2026-01-02',costUsd:null,unpricedTrades:1,relativeUsd:10,risk:null},{date:'현재',costUsd:3,relativeUsd:5}];
 $('strategyPoint').options=points.map(x=>x.date);$('strategyPoint').selectedIndex=0;
 const ctx={$,comparisonSnapshot:{points,symbolPoints:[],bases:[]},
  document:{createElement:()=>new Element(),createTextNode:x=>x},fmt:(x,d)=>x.toFixed(d),
  drawTrackerChart(root,rows,series,opts){if(opts.onSelect)opts.onSelect(rows[opts.selectedIndex])}};
 runInNewContext(source.slice(source.indexOf('function appendStrategyRisk('),source.indexOf("$('comparisonBasis').onchange=drawComparison;"))+'\ndrawComparison();',ctx);
 return {ctx,$,text:()=>$('chartComparisonDetail').text()};
}
test('switching comparison dates replaces risk, incomplete costs and live details',()=>{
 const {$,text}=setup();
 assert.ok($('strategyPrev').disabled);
 assert.match(text(),/최대 낙폭/);assert.match(text(),/1.00%p/);
 $('strategyNext').onclick();
 assert.match(text(),/비용 미확인 1건/);assert.match(text(),/10.00/);
 assert.doesNotMatch(text(),/1.00%p/);
 $('strategyPoint').value='현재';$('strategyPoint').onchange();
 assert.ok($('strategyNext').disabled);
 assert.doesNotMatch(text(),/비용 미확인 1건/);
 $('strategyPrev').onclick();assert.equal($('strategyPoint').value,'2026-01-02');
});
