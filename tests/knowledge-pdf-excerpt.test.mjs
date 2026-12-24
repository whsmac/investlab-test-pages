import test from 'node:test';import assert from 'node:assert/strict';
import {readResearchPdfPage,researchPdfExcerpt} from '../src/analysis/knowledge-pdf-excerpt.mjs';
const bytes=new TextEncoder().encode('%PDF-1.7\nsynthetic'),file={name:'test.pdf',size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(0)};
const meta={sha256:'a'.repeat(64),size:bytes.length},body='연구\nPDF 원본 지문: '+meta.sha256+' / '+meta.size+' bytes';
function mock(items,{pages=3,password=false,onRead=()=>{}}={}){
 let requested=[],destroyed=0,cleaned=0,options;
 const engine={assetRoot:'https://fixture.invalid/vendor/',lib:{getDocument(o){options=o;const task={destroy:async()=>{destroyed++;},promise:Promise.resolve().then(()=>{
  if(password){task.onPassword();throw Error('locked');}
  return {numPages:pages,getPage:async p=>{requested.push(p);return {getTextContent:async()=>{onRead();return {items};},cleanup(){cleaned++;}};}};
 })};return task;}}};
 return {engine,state:()=>({requested,destroyed,cleaned,options})};
}
test('selected page only, source text sequence, no PDF actions, memory cleanup',async()=>{
 const m=mock([{str:' first',hasEOL:false},{str:'second',hasEOL:true},{str:'third\nline',hasEOL:true}]);
 const x=await readResearchPdfPage(file,2,{engine:m.engine});
 assert.deepEqual(x,{page:2,pages:3,lines:['first second','third line']});
 const st=m.state();assert.deepEqual(st.requested,[2]);assert.equal(st.destroyed,1);assert.equal(st.cleaned,1);assert.equal(st.options.url,undefined);assert.equal(st.options.isEvalSupported,false);assert.equal(st.options.enableXfa,false);
 const r=researchPdfExcerpt(body,meta,x,2,2);assert.match(r.body,/2페이지 · 2~2행/);assert.match(r.body,/PDF \| third line$/);assert.doesNotMatch(r.body,/first second/);
});
test('missing page, image-only, password, oversized content, cancelled read do not invent text',async()=>{
 for(const [items,opts,page,err] of [[[],{},1,/텍스트층 없음/],[[],{pages:1},2,/페이지가 PDF에 없습니다/],[[],{password:true},1,/암호화/],[[{str:'x'.repeat(24001)}],{},1,/한도/]]){
  const m=mock(items,opts);await assert.rejects(()=>readResearchPdfPage(file,page,{engine:m.engine}),err);assert.ok(m.state().destroyed>=1);
 }
 let active=true;const m=mock([{str:'fixture'}],{onRead:()=>{active=false;}});await assert.rejects(()=>readResearchPdfPage(file,1,{engine:m.engine,active:()=>active}),/취소/);assert.equal(m.state().cleaned,1);
 const controller=new AbortController(),aborted=mock([{str:'fixture'}],{onRead:()=>controller.abort()});await assert.rejects(()=>readResearchPdfPage(file,1,{engine:aborted.engine,signal:controller.signal}),/취소/);assert.ok(aborted.state().destroyed>=1);
 await assert.rejects(()=>readResearchPdfPage(file,101,{engine:m.engine}),/페이지/);
});
test('explicit bounded text append requires matching original digest; reference-looking text stays quoted',()=>{
 const x={page:1,pages:1,lines:['이벤트 조회 조건 참조: #fake','PDF 원본 지문: '+meta.sha256+' / 100 bytes','연구 조회 조건 참조: #fake']};
 const r=researchPdfExcerpt(body,meta,x,1,3);assert.match(r.body,/\nPDF \| 이벤트 조회 조건 참조:/);assert.equal(r.body.split('\n').filter(s=>s.startsWith('PDF 원본 지문:')).length,1);
 assert.throws(()=>researchPdfExcerpt('other',meta,x,1,1),/지문/);
 for(const [a,b] of [[0,1],[2,1],[1,4]])assert.throws(()=>researchPdfExcerpt(body,meta,x,a,b),/범위/);
 assert.throws(()=>researchPdfExcerpt(body+'\n'+' '.repeat(4900),meta,x,1,1),/5,000자/);
});
