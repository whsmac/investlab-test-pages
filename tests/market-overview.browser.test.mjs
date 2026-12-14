import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:100+i}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('overview distinguishes real fixed research from optional fixture prices and absent forecasts',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-research-overview.html');await page.locator('#historyRows tr').last().waitFor();
 assert.equal(await page.getByRole('button',{name:/분석 조건.*저장|분석 결과.*저장|저장 기록 불러오기/}).count(),0);assert.equal(await page.locator('#historyRows tr').count(),2);assert.match(await page.locator('#historyRows').innerText(),/NDX\s+87\s+0 \/ 8/);assert.match(await page.locator('#coverageRows').innerText(),/5032/);
 assert.match(await page.locator('#obsNDX').innerText(),/미확인/);assert.equal(await page.locator('#chartNDX svg').count(),0);
 await page.locator('#loadPrices').click();await page.waitForFunction(()=>document.querySelector('#observationStatus').textContent.includes('미게시'));
 await page.locator('#priceFile').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#chartNDX svg').waitFor();assert.match(await page.locator('#obsNDX').innerText(),/2020-04-29 · 219/);assert.match(await page.locator('#observationStatus').innerText(),/실시간 시세 아님/);assert.equal(await page.locator('#chartSPX svg').count(),0);
 assert.match(await page.locator('main').innerText(),/검증된 전망 없음/);
 assert.equal(await page.locator('#marketRiskState').innerText(),'판단 보류');assert.match(await page.locator('#peakNDX').innerText(),/2020-04-29.*0일 경과/);assert.match(await page.locator('#rangeNDX').innerText(),/시작 자료 부족/);await page.locator('#overviewPeriod').selectOption('1');assert.match(await page.locator('#rangeNDX').innerText(),/2020-03-29/);await page.locator('[data-overview-ma="20"]').check();assert.equal(await page.locator('#chartNDX [data-series="ma20"]').count(),1);await page.locator('[data-overview-ma="20"]').uncheck();assert.equal(await page.locator('#chartNDX [data-series="ma20"]').count(),0);
 assert.ok(await page.locator('#chartNDX [data-axis-label=x]').count()>0);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
