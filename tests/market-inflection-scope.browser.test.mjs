import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
test('903-904 specialist source boundary and gap never become observed decline',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 const origin='https://research.invalid',root=path.resolve('.');
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/market-inflection-research.html');
 const rows=[{date:'1999-12-30',close:200},{date:'1999-12-31',close:190},{date:'2000-01-03',close:100},...Array.from({length:110},(_,i)=>({date:new Date(Date.UTC(2000,1,i+1)).toISOString().slice(0,10),close:70}))];
 const packet={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
 await page.locator('#file').setInputFiles({name:'scope-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('2000-01-03'));
 assert.match(await page.locator('#summary').textContent(),/후보 사례 0개/);assert.doesNotMatch(await page.locator('#status').textContent(),/1999/);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
