import test from 'node:test';
import assert from 'node:assert/strict';
import {extractPdfPages,PDF_VERSION} from '../src/ledger/pilot-pdf-reader.mjs';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const bytes=new TextEncoder().encode('%PDF-test');
const file={name:'synthetic.pdf',size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(0)};
function mock({reason,empty=false}={}){
 let destroyed=0,options;let task;
 const lib={PasswordResponses:{NEED_PASSWORD:1,INCORRECT_PASSWORD:2},getDocument(o){options=o;task={destroy:async()=>{destroyed++},promise:Promise.resolve().then(()=>{if(reason){task.onPassword(()=>{},reason);throw Error('password');}return {numPages:1,getPage:async()=>({getViewport:()=>({width:600,height:800,transform:[1,0,0,-1,0,800]}),getTextContent:async()=>({items:empty?[]:[{str:'TEST',transform:[1,0,0,1,10,700],width:30,height:10}]}),cleanup(){}})};})};return task;}};
 return {engine:{lib,assetRoot:'file:///fixture/'},state:()=>({destroyed,options})};
}
test('memory only PDF extraction, coordinate conversion and cleanup',async()=>{const m=mock();const p=await extractPdfPages(file,{password:'synthetic-only',engine:m.engine});assert.deepEqual(p[0].items[0],{text:'TEST',x:10,y:100,width:30,height:10});assert.equal(m.state().options.password,'synthetic-only');assert.equal(m.state().options.url,undefined);assert.equal(m.state().destroyed,1);});
test('password missing and wrong, no automatic password retry',async()=>{for(const reason of [1,2]){const m=mock({reason});await assert.rejects(()=>extractPdfPages(file,{engine:m.engine}),reason===1?/암호를 입력/:/올바르지/);assert.ok(m.state().destroyed>=1);}});
test('empty scanned document, cancelled, invalid file rejected',async()=>{await assert.rejects(()=>extractPdfPages(file,{engine:mock({empty:true}).engine}),/텍스트 없음/);await assert.rejects(()=>extractPdfPages(file,{active:()=>false}),/취소/);await assert.rejects(()=>extractPdfPages({...file,name:'bad.exe'}),/PDF/);});
test('real encrypted synthetic PDF using pinned local PDF.js', {skip:!process.env.PDF_FIXTURE},async()=>{
 const lib=await import('pdfjs-dist/legacy/build/pdf.mjs');assert.equal(lib.version,PDF_VERSION);
 const b=await readFile(process.env.PDF_FIXTURE);
 const f={name:'fixture.pdf',size:b.length,arrayBuffer:async()=>Uint8Array.from(b).buffer};
 const engine={lib,assetRoot:pathToFileURL(process.cwd()+'/node_modules/pdfjs-dist/').href};
 await assert.rejects(()=>extractPdfPages(f,{engine}),/암호/);
 await assert.rejects(()=>extractPdfPages(f,{engine,password:'wrong'}),/암호/);
 const p=await extractPdfPages(f,{engine,password:'fixture-only-123'});
 assert.equal(p.length,2);assert.match(p[0].items.map(x=>x.text).join(' '),/SYNTHETIC/);assert.match(p[1].items.map(x=>x.text).join(' '),/SECOND/);
});
