import test from 'node:test';
import assert from 'node:assert/strict';
import {positionedWords,verifyStatementPages,PDFJS_VERSION} from '../src/ledger/pilot-samsung-statement-pdf.mjs';
test('PDF text baseline to top-left coordinate',()=>{
 const v={convertToViewportPoint:(x,y)=>[x,595-y]};
 const r=positionedWords({items:[{str:'거래수량',transform:[10,0,0,10,174,545]},{str:'12.34',transform:[9,0,0,9,200,502.4]},{str:' ',transform:[9,0,0,9,100,100]}]},v);
 assert.equal(r.length,2);assert.equal(r[0].x,174);assert.equal(r[0].y,41);assert.ok(Math.abs(r[1].y-84.5)<1e-8);
});
const w=(text,x,y)=>({text,x,y});
const page1=[w('조회일자',458,119),w('2026-01',539,120),w('-01',575,120),w('~',592,120),w('2026-12-04',600,120),w('1/2',413,563)];
const page2=[w('2/2',413,563)];
test('period and page numbers checked',()=>assert.deepEqual(verifyStatementPages([page1,page2]),{start:'2026-01-01',end:'2026-12-04'}));
test('missing page rejected',()=>assert.throws(()=>verifyStatementPages([page1]),/페이지/));
test('swapped page rejected',()=>assert.throws(()=>verifyStatementPages([page1,[w('1/2',413,563)]]),/페이지/));
test('nonstandard rotation rejected',()=>assert.throws(()=>positionedWords({items:[{str:'x',transform:[0,9,-9,0,10,20]}]},{convertToViewportPoint:(x,y)=>[x,y]}),/회전/));
test('pinned PDF.js release',()=>assert.equal(PDFJS_VERSION,'6.5.438'));
