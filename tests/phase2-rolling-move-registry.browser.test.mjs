import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=[...Array.from({length:100},(_,i)=>[new Date(Date.UTC(2023,0,i+1)).toISOString().slice(0,10),100]),['2023-12-23',100],['2023-12-24',90],['2026-12-23',100],['2026-12-24',90],['2026-12-25',120]].map(([date,close])=>({date,close}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('rolling registry advances KST day, retains aged IDs, rejects automatic manual-file registration and restores explicit backup',async()=>{
 const browser=await chromium.launch();try{for(const width of [320,1280]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width===320,acceptDownloads:true,serviceWorkers:'block'});
  try{let publicReads=0;const outside=[],errors=[];
   await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin||r.request().method()!=='GET'){outside.push(u.href);return r.abort();}
    if(u.pathname==='/research/public-price-history.json'){publicReads++;return r.fulfill({json:data});}
    const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();
    try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
   await p.clock.setFixedTime(new Date('2026-12-24T14:59:00Z'));
   await p.goto(root+'market-inflection-research.html');
   const box=p.locator('#edRollingRegistry'),sum=p.locator('#edRollingSummary'),range=p.locator('#edRollingRange'),filter=p.locator('#edRollingFilter'),status=p.locator('#edRollingStatus');
   await p.waitForFunction(()=>document.querySelector('#edRollingSummary').dataset.rollingTotal==='2');
   await box.locator(':scope > summary').click();await filter.selectOption('all');
   assert.match(await range.innerText(),/KST 오늘 2026-12-24 · 요청 2023-12-24 ~ 2026-12-24/);
   assert.equal(await sum.getAttribute('data-rolling-added'),'2');assert.equal(publicReads,1);
   const ids=()=>box.locator('[data-rolling-registry-id]').evaluateAll(nodes=>nodes.map(x=>x.dataset.rollingRegistryId));
   const initial=await ids();assert.equal(initial.length,2);assert.ok(initial.every(id=>!id.includes('2026-12-25')));
   await p.clock.setFixedTime(new Date('2026-12-24T15:01:00Z'));
   await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await p.waitForFunction(()=>document.querySelector('#edRollingSummary').dataset.rollingTotal==='3');
   assert.match(await range.innerText(),/KST 오늘 2026-12-25 · 요청 2023-12-25 ~ 2026-12-25/);
   assert.equal(await sum.getAttribute('data-rolling-outside'),'1');assert.equal(await sum.getAttribute('data-rolling-added'),'1');assert.equal(publicReads,1);
   const after=await ids();assert.ok(initial.every(id=>after.includes(id)));
   await filter.selectOption('outside');assert.deepEqual(await ids(),initial.filter(id=>id.includes('2023-12-24')));
   await filter.selectOption('all');await p.evaluate(()=>window.dispatchEvent(new Event('focus')));assert.deepEqual(await ids(),after);
   const download=p.waitForEvent('download');await p.locator('#edRollingSave').click();const backup=await readFile(await (await download).path());
   await p.locator('#file').setInputFiles({name:'manual.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await p.waitForFunction(()=>document.querySelector('#edRollingStatus').textContent.includes('다른 입력에는 자동 등록하지 않음'));
   assert.equal(await sum.innerText(),'보존 등록 3건');assert.equal(await sum.getAttribute('data-rolling-total'),null);assert.equal(publicReads,1);
   await p.locator('#load').click();await p.waitForFunction(()=>document.querySelector('#edRollingSummary').dataset.rollingTotal==='3');
   assert.equal(await sum.getAttribute('data-rolling-added'),'0');assert.equal(publicReads,2);assert.deepEqual(await ids(),after);
   await p.locator('#edRollingClear').click();assert.match(await status.innerText(),/등록본 비움/);assert.equal(await ids().then(x=>x.length),0);
   await p.locator('#edRollingLoad').setInputFiles({name:'registry.json',mimeType:'application/json',buffer:backup});
   await p.waitForFunction(()=>document.querySelector('#edRollingStatus').textContent.includes('개인 등록본 복원'));
   assert.deepEqual(await ids(),after);assert.equal(await sum.getAttribute('data-rolling-added'),'0');assert.equal(publicReads,2);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});
