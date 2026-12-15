import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {laborReadinessFixture} from './fixtures/labor-sector-readiness-local.mjs';
import {sectorComparisonFixture as fixture} from './fixtures/sector-comparison-local.mjs';
test('private sector result review in existing market event page, mobile and desktop',async()=>{
 const root='https://research.invalid/',site=path.resolve('.'),b=await chromium.launch();
 try{for(const width of [390,1280]){const c=await b.newContext({viewport:{width,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 // The panel belongs to the existing third research tab; open its owning tab.
 const tab=await page.locator('#secCmpStudy').evaluate(n=>n.closest('[role=tabpanel]').id.replace('evtPanel','evtTab'));await page.locator('#'+tab).click();
 await page.locator('#secCmpStudy summary').click();assert.equal(await page.locator('#secCmpFile').isDisabled(),true);
 await page.locator('#secCmpConsent').check();
 const upload=async p=>page.locator('#secCmpFile').setInputFiles({name:'comparison.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
 await upload(fixture());await page.waitForFunction(()=>document.querySelector('#secCmpOutput table tbody')?.children.length===2);
 assert.match(await page.locator('#secCmpOutput').innerText(),/합성 예시 자료/);assert.match(await page.locator('#secCmpOutput').innerText(),/원본·거래일·표본 독립성 미검증/);
 await upload({...fixture(),modelEligible:true});await page.waitForFunction(()=>document.getElementById('secCmpStatus').textContent.includes('표시 보류'));assert.equal(await page.locator('#secCmpOutput').innerText(),'');
 await upload(fixture());await page.waitForFunction(()=>document.querySelector('#secCmpOutput table'));await page.locator('#secCmpClear').click();assert.equal(await page.locator('#secCmpOutput').innerText(),'');assert.equal(await page.locator('#secCmpFile').isDisabled(),true);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});

test('private labor coverage panel rejects tampering and clears on tab change, narrow mobile and desktop',async()=>{
 const origin='https://research.invalid',site=path.resolve('.'),b=await chromium.launch();
 try{for(const width of [320,390,1280]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const errors=[],requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/market-inflection-research.html');
 const tab=await p.locator('#laborReadinessStudy').evaluate(n=>n.closest('[role=tabpanel]').id.replace('evtPanel','evtTab'));await p.locator('#'+tab).click();
 await p.locator('#laborReadinessStudy summary').click();assert.equal(await p.locator('#lrFile').isDisabled(),true);
 await p.locator('#lrConsent').check();const upload=x=>p.locator('#lrFile').setInputFiles({name:'readiness.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
 await upload(laborReadinessFixture());await p.waitForFunction(()=>document.querySelector('#lrStatus').textContent.includes('전달 형식 검사만'));
 assert.match(await p.locator('#lrOutput').innerText(),/전체 계획 5건 · 기간 내 3건 · 경계 이탈 1건 · 지정기간 외 1건/);
 assert.match(await p.locator('#lrOutput').innerText(),/고유 월간 기간쌍 1건 · 반복 기준일 1건 · 두 집단 공통 월간 기간쌍 1건/);
 assert.match(await p.locator('#lrOutput').innerText(),/통계적 충분성 아님/);assert.match(await p.locator('#lrOutput').innerText(),/전체 유효 분석 사례 2건 · 기간 내 제외 1건/);
 await p.locator('#lrOutput details').first().locator('summary').click();assert.match(await p.locator('#lrOutput').innerText(),/fixture-other · 업종 자료 결측·지연 1건/);
 assert.equal(await p.locator('#laborReadinessStudy').evaluate(n=>n.scrollWidth>n.clientWidth+4),false);
 for(const bytes of [Buffer.alloc(0),Buffer.from([0xff,0xfe]),Buffer.from('{'),Buffer.alloc(1000001,32)]){
  await p.locator('#lrFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:bytes});
  await p.waitForFunction(()=>document.querySelector('#lrStatus').textContent.includes('표시 보류'));assert.equal(await p.locator('#lrOutput').innerText(),'');
 }
 await upload({...laborReadinessFixture(),backtestEligible:true});await p.waitForFunction(()=>document.querySelector('#lrStatus').textContent.includes('표시 보류'));assert.equal(await p.locator('#lrOutput').innerText(),'');
 await upload(laborReadinessFixture());await p.waitForFunction(()=>document.querySelector('#lrStatus').textContent.includes('전달 형식 검사만'));
 await p.locator(tab==='evtTab1'?'#evtTab2':'#evtTab1').click();await p.locator('#'+tab).click();assert.equal(await p.locator('#lrOutput').innerText(),'');assert.equal(await p.locator('#lrFile').isDisabled(),true);
 await p.locator('#lrConsent').check();
 // Hold the file read until an explicit release, then invalidate consent by
 // hiding and showing the tab in one task. The stale bytes must not reappear.
 await p.evaluate(()=>{const original=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){const self=this;return new Promise(resolve=>{window.__releaseRead=()=>resolve(original.call(self));});};});
 await upload(laborReadinessFixture());await p.waitForFunction(()=>typeof window.__releaseRead==='function');
 await p.evaluate(()=>{const tab=document.querySelector('#laborReadinessStudy').closest('[role=tabpanel]');tab.hidden=true;tab.hidden=false;});
 await p.waitForFunction(()=>!document.querySelector('#lrConsent').checked);
 await p.evaluate(()=>window.__releaseRead());await p.waitForFunction(()=>document.querySelector('#lrStatus').textContent==='자료 미연결');
 assert.equal(await p.locator('#lrOutput').innerText(),'');assert.equal(await p.locator('#lrFile').isDisabled(),true);
 assert.ok(requests.every(u=>u.startsWith(origin+'/')));assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
