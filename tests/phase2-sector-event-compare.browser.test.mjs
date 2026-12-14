import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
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
