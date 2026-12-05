// Public synthetic fixture only. Never use private user statements in CI.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {positionedWords,PDFJS_VERSION} from '../src/ledger/pilot-samsung-statement-pdf.mjs';
const pkg=process.argv[2];if(!pkg)throw Error('PDF.js package directory required');
const require=createRequire(import.meta.url);
const pdfjs=await import(pathToFileURL(resolve(pkg,'legacy/build/pdf.mjs')));
assert.equal(pdfjs.version,PDFJS_VERSION);
// Generate an actual one-page PDF containing an ASCII coordinate probe.
const stream='BT /F1 10 Tf 174 439 Td (Test coordinate) Tj ET\n';
const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
let pdf='%PDF-1.4\n',offsets=[0];
for(let i=0;i<objects.length;i++){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';}
const xref=pdf.length;pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
const task=pdfjs.getDocument({data:new TextEncoder().encode(pdf),isEvalSupported:false,useSystemFonts:false,standardFontDataUrl:resolve(pkg,'standard_fonts')+'/'});
try{
 const doc=await task.promise;assert.equal(doc.numPages,1);
 const page=await doc.getPage(1),viewport=page.getViewport({scale:1});assert.equal(viewport.width,842);assert.equal(viewport.height,595);
 const words=positionedWords(await page.getTextContent(),viewport);
 const first=words.find(w=>w.text.includes('Test'));assert.ok(first);assert.ok(Math.abs(first.x-174)<1);assert.ok(Math.abs(first.y-147)<1);
 console.log('PDFJS_RUNTIME_SMOKE_OK');
}finally{await task.destroy();}
