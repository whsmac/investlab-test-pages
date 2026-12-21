import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
test('906 local coverage status distinguishes paired and missing declarations and clears on revoke',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,320]){
 const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const origin='https://research.invalid',root=path.resolve('.');
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/market-inflection-research.html');
 await page.locator('#edManual summary').click();await page.locator('#edCsvSource').fill('합성 자료');await page.locator('#edCsvVolumeDefinition').fill('합성 정의');await page.locator('#edCsvVolumeUnit').fill('합성 단위');await page.locator('#edCsvConsent').check();
 const csv='Date,Close,Volume\n1999-12-30,90,20\n2000-01-03,100,0\n2000-01-04,101,\n2000-01-05,,70\n2000-01-06,,\n2000-01-07,102,50';
 await page.locator('#edCsvFile').setInputFiles({name:'coverage-fixture.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('입력 5행'));
 const status=page.locator('#edCsvStatus');assert.match(await status.textContent(),/종가·거래량 2 · 종가만 1 · 거래량만 1 · 둘 다 결측 1 · 동시 가용 중 거래량 0 1/);
 assert.match(await status.textContent(),/공식 거래일 미검증/);
 await page.locator('#edCsvConsent').uncheck();assert.doesNotMatch(await status.textContent(),/입력 5행/);assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
