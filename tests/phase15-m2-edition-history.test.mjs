import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBoardM2EditionHistory,m2EditionView} from '../src/market/phase15-m2-edition-history.mjs';
import {renderM2History} from '../src/ui/phase15-m2-history-ui.mjs';
const release=(releaseDate,rows)=>({releaseDate,rows,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+releaseDate.replaceAll('-','')+'/'});
const raw=[release('2026-11-24',[['2026-09','100.0'],['2026-10','101.0']]),release('2026-12-22',[['2026-10','102.0'],['2026-11','103.0']]),release('2027-01-26',[['2026-11','103.0'],['2026-12','104.0']])];
const history=buildBoardM2EditionHistory(raw);
test('prior stored edition preserved: new, revised and unchanged; input immutable',()=>{
 assert.equal(history.editions[0].rows[0].comparison,'new-to-stored-history');
 const revise=history.editions[1].rows[0];assert.equal(revise.priorValue,'101.0');assert.equal(revise.value,'102.0');assert.equal(revise.priorRelease,'2026-11-24');assert.equal(revise.comparison,'revised');
 assert.equal(history.editions[2].rows[0].comparison,'unchanged');
 assert.deepEqual(raw[0].rows,[['2026-09','100.0'],['2026-10','101.0']]);
});
test('selected publication date never shows later values or observation months; older months retained',()=>{
 const early=m2EditionView(history,{releaseDate:'2026-11-24',month:'2026-10'});
 assert.deepEqual(early.months,['2026-09','2026-10']);assert.equal(early.monthHistory.length,1);assert.equal(early.monthHistory[0].value,'101.0');
 const later=m2EditionView(history,{releaseDate:'2026-12-22',month:'2026-10'});
 assert.deepEqual(later.monthHistory.map(r=>r.value),['101.0','102.0']);
 const oldest=m2EditionView(history,{month:'2026-09'});assert.equal(oldest.monthHistory.length,1);assert.equal(oldest.month,'2026-09');
 assert.equal(m2EditionView(history,{releaseDate:'not-known'}).status,'보류');
});
test('detail controls select a cutoff and observation month; no later stored values leak into history',()=>{
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';}append(...items){this.children.push(...items);}replaceChildren(...items){this.children=items;}setAttribute(k,v){this[k]=v;}}
 const before=globalThis.document;globalThis.document={createElement:tag=>new Node(tag)};
 const all=n=>[n,...n.children.flatMap(all)],root=new Node('div'),selected=[];
 try{
  renderM2History(root,history,{releaseDate:'2026-11-24',month:'2026-10'},v=>selected.push(v));
  const nodes=all(root),selects=nodes.filter(n=>n.tag==='select');assert.equal(selects.length,2);
  assert.deepEqual(selects[1].children.map(n=>n.value),['2026-09','2026-10']);
  assert.equal(nodes.some(n=>String(n.textContent).includes('102.0')),false);
  assert.ok(nodes.some(n=>n.tag==='a'&&n.href.endsWith('20261124/')));
  selects[0].value='2026-12-22';selects[0].onchange();
  selects[1].value='2026-09';selects[1].onchange();
  assert.deepEqual(selected,[{releaseDate:'2026-12-22'},{releaseDate:'2026-11-24',month:'2026-09'}]);
 }finally{globalThis.document=before;}
});
