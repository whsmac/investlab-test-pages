import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';

// A three-page PDF fixture, with two text-layer pages and one blank page. No private data.
function fixture(){
 const stream=s=>'<< /Length '+Buffer.byteLength(s)+' >>\nstream\n'+s+'\nendstream';
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 3 /Kids [3 0 R 6 0 R 8 0 R] >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
  stream('BT /F1 12 Tf 50 700 Td (FIRST PAGE SYNTHETIC) Tj ET'),'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>',
  stream('BT /F1 12 Tf 50 700 Td (SECOND PAGE SYNTHETIC) Tj ET'),
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 9 0 R >>',stream('')];
 let s='%PDF-1.7\n',offsets=[0];for(const [i,o] of objects.entries()){offsets.push(Buffer.byteLength(s));s+=(i+1)+' 0 obj\n'+o+'\nendobj\n';}
 const start=Buffer.byteLength(s);s+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
 return Buffer.from(s);
}
test('390px attached PDF explicit page excerpt, blank-page refusal and no upload or automatic storage',async()=>{
 const root=path.resolve(process.env.INVESTLAB_TEST_SITE??process.cwd()),requests=[];
 const contentType={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.wasm':'application/wasm'};
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');requests.push({method:req.method,url:req.url});
  const f=path.resolve(root,'.'+url.pathname);if(req.method!=='GET'||!f.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{const bytes=await readFile(f);res.writeHead(200,{'content-type':contentType[path.extname(f)]??'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port,b=await chromium.launch();
 try{
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});const outside=[],errors=[];
  await c.route('**/*',r=>{if(!r.request().url().startsWith(origin+'/')||r.request().method()!=='GET'){outside.push(r.request().url());return r.abort();}return r.continue();});
  try{
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/knowledge-center.html');
   const body=p.locator('#quickDraftBody'),picker=p.locator('#privatePdfPicker'),preview=picker.getByLabel('PDF 선택 발췌 미리보기');
   await picker.locator('summary').click();await picker.locator('input[type=checkbox]').check();await body.fill('Synthetic note');
   await picker.locator('input[type=file]').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:fixture()});
   await picker.getByText(/원본 지문을 연결했습니다/).waitFor();const original=await body.inputValue();
   await picker.getByRole('button',{name:'텍스트 발췌',exact:true}).click();await picker.getByLabel('PDF 페이지',{exact:true}).fill('2');
   await picker.getByRole('button',{name:'선택 페이지 읽기'}).click();await p.waitForFunction(()=>document.getElementById('privatePdfExcerptStatus').textContent.includes('선택 텍스트 확인'),null,{timeout:30000});
   assert.match(await preview.inputValue(),/SECOND PAGE SYNTHETIC/);assert.doesNotMatch(await preview.inputValue(),/FIRST PAGE/);assert.equal(await body.inputValue(),original);
   await picker.getByLabel('PDF 페이지',{exact:true}).fill('3');await picker.getByRole('button',{name:'선택 페이지 읽기'}).click();await p.waitForFunction(()=>document.getElementById('privatePdfExcerptStatus').textContent.includes('텍스트층 없음'),null,{timeout:30000});
   assert.equal(await body.inputValue(),original);assert.equal(await picker.locator('#privatePdfExcerptMove').isHidden(),true);assert.equal(await picker.locator('#privatePdfExcerptMove').isDisabled(),true);
   await picker.getByLabel('PDF 페이지',{exact:true}).fill('1');await picker.getByRole('button',{name:'선택 페이지 읽기'}).click();await p.waitForFunction(()=>document.getElementById('privatePdfExcerptStatus').textContent.includes('선택 텍스트 확인'),null,{timeout:30000});
   await picker.getByRole('button',{name:'선택 발췌문 본문에 추가'}).click();assert.match(await body.inputValue(),/1페이지 · 1~1행/);assert.match(await body.inputValue(),/PDF \| FIRST PAGE SYNTHETIC/);assert.doesNotMatch(await body.inputValue(),/SECOND PAGE/);
   assert.equal(await p.locator('#results article').count(),0);
   await picker.getByRole('button',{name:'텍스트 발췌',exact:true}).click();await body.fill((await body.inputValue())+'\nEdited');assert.equal(await picker.locator('#privatePdfExcerpt').isHidden(),true);
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.ok(requests.every(x=>x.method==='GET'&&!x.url.includes('FIRST%20PAGE')&&!x.url.includes('synthetic.pdf')));
  }finally{await c.close();}
 }finally{await b.close();await new Promise(r=>server.close(r));}
});
