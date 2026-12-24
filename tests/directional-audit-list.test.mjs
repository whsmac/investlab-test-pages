// DOM-free control-state regression; actual focus/geometry is tested in the
// warning and forecast browser suites.
import test from 'node:test';
import assert from 'node:assert/strict';
import {showAuditRows} from '../src/ui/directional-audit-list.mjs';

function fixture(search=false){
 const doc={activeElement:null,createElement(tag){
  return {tag,ownerDocument:doc,children:[],dataset:{},style:{},attrs:{},textContent:'',value:'',
   setAttribute(k,v){this.attrs[k]=v;},append(node){this.children.push(node);},
   replaceChildren(){this.children=[];},
   set disabled(v){this.inactive=v;if(v&&doc.activeElement===this)doc.activeElement=null;},
   get disabled(){return !!this.inactive;},
   focus(){if(!this.disabled)doc.activeElement=this;},
   click(){if(!this.disabled)this.onclick?.();}
  };
 }};
 const root=doc.createElement('div');
 const records=Object.freeze(Array.from({length:41},(_,i)=>Object.freeze({
  anchor:i<2?'2024-01-01':'2024-01-02',name:'Group '+(i+1),id:i+1
 })));
 showAuditRows(root,records,'audit',(parent,row)=>{
  const p=doc.createElement('p');p.textContent=String(row.id);parent.append(p);
 },{search,field:search?'기관명':'기준일',value:row=>search?row.name:row.anchor});
 const panel=root.children[0],input=panel.children.find(n=>n.tag==='label').children[0];
 const status=panel.children.find(n=>n.attrs.role==='status'),rows=panel.children.at(-1);
 const button=label=>panel.children.find(n=>n.tag==='button'&&n.textContent===label);
 return {doc,records,input,status,button,ids:()=>rows.children.map(n=>+n.textContent)};
}
test('focused paging control retains focus until disabled, then moves to page status',()=>{
 const f=fixture(),next=f.button('다음 20건'),prev=f.button('이전 20건');
 next.focus();next.click();assert.equal(f.doc.activeElement,next);
 assert.equal(f.ids()[0],21);
 next.click();assert.equal(next.disabled,true);assert.equal(f.doc.activeElement,f.status);
 assert.equal(f.status.tabIndex,-1);assert.deepEqual(f.ids(),[41]);
 prev.focus();prev.click();assert.equal(f.doc.activeElement,prev);
 prev.click();assert.equal(prev.disabled,true);assert.equal(f.doc.activeElement,f.status);
 assert.equal(f.ids()[0],1);assert.equal(f.records.length,41);
 assert.match(f.input.style.cssText,/min-height:48px;font-size:17px/);
});
test('search whitespace does not claim a filtered cohort, and clearing restores input focus',()=>{
 const f=fixture(true),clear=f.button('검색 해제');
 f.input.value='   ';f.input.oninput();assert.equal(f.status.textContent,'1~20 / 41건');
 assert.equal(clear.disabled,false);
 f.input.value='group 41';f.input.oninput();assert.deepEqual(f.ids(),[41]);
 f.input.value='missing';f.input.oninput();assert.deepEqual(f.ids(),[]);
 clear.focus();clear.click();assert.equal(clear.disabled,true);
 assert.equal(f.doc.activeElement,f.input);assert.equal(f.status.textContent,'1~20 / 41건');
 assert.equal(f.records.length,41);
});
