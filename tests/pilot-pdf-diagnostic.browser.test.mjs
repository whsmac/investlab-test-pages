import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
test('real browser password workflow, no document upload or storage',async()=>{
 const root=process.cwd(),requests=[];
 const server=createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  requests.push({method:req.method,path:pathname});
  const target=path.resolve(root,'.'+pathname);
  if(!target.startsWith(root+path.sep)||req.method!=='GET'){res.writeHead(403).end();return;}
  try{const data=await readFile(target);res.writeHead(200,{'content-type':({'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.wasm':'application/wasm'})[path.extname(target)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch();
 try{
  for(const viewport of [{width:1280,height:850},{width:390,height:844}]){
   const context=await browser.newContext({viewport});
   try{
    await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    const p=await context.newPage();await p.goto(origin+'/statement-pdf-test.html');
    await p.locator('#pdfFile').setInputFiles(process.env.PDF_FIXTURE);
    await p.locator('#pdfRead').click();await p.waitForFunction(()=>document.querySelector('#pdfStatus').textContent.includes('암호'),null,{timeout:20000});
    await p.locator('#pdfPassword').fill('wrong');await p.locator('#pdfRead').click();
    await p.waitForFunction(()=>document.querySelector('#pdfStatus').textContent.includes('올바르지'),null,{timeout:20000});
    await p.locator('#pdfPassword').fill('fixture-only-123');await p.locator('#pdfRead').click();
    await p.waitForFunction(()=>document.querySelector('#pdfStatus').textContent==='PDF 읽기 성공',null,{timeout:20000});
    assert.match(await p.locator('#pdfSummary').innerText(),/총 2페이지/);
    assert.equal(await p.locator('#pdfPassword').inputValue(),'');
    assert.equal(await p.locator('#pdfText').innerText(),'');
    await p.locator('#pdfShow').click();assert.match(await p.locator('#pdfText').innerText(),/SYNTHETIC/);
    await p.locator('#pdfPage').selectOption('1');assert.match(await p.locator('#pdfText').innerText(),/SECOND/);
    await p.locator('#pdfClear').click();assert.equal(await p.locator('#pdfText').innerText(),'');assert.equal(await p.locator('#pdfFile').inputValue(),'');
    assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   }finally{await context.close();}
  }
  assert.ok(requests.every(r=>r.method==='GET'&&!r.path.includes('fixture')));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
