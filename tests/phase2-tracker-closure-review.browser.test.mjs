import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {trackerClosureFixture} from './fixtures/tracker-closure-review.mjs';
const root=path.resolve('.'),origin='https://research.invalid';
const input=(name,p)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
test('22-20 1단계 백업으로 개인 종료기록 대조, 동일기간 분리 및 철회',async()=>{
 const b=await chromium.launch();try{for(const width of [320,1280]){
  const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
   const outside=[],errors=[];await c.route('**/*',async r=>{
    const u=new URL(r.request().url());if(u.origin!==origin||r.request().method()!=='GET'){outside.push(u.href);return r.abort();}
    const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();
    try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}
   });
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.clock.setFixedTime(new Date('2026-12-25T02:00:00Z'));
   await p.goto(origin+'/long-risk-research.html#quarterlyPlan');const box=p.locator('#qpTrackerReview');await box.locator('summary').click();
   const a=p.locator('#qpTrackerFile'),l=p.locator('#qpTrackerLedger'),run=p.locator('#qpTrackerRun'),consent=p.locator('#qpTrackerConsent'),output=p.locator('#qpTrackerOutput');
   assert.equal(await a.isDisabled(),true);await consent.check();assert.equal(await run.isDisabled(),true);
   const {tracker,pilot}=trackerClosureFixture();await a.setInputFiles(input('tracker.json',tracker));await l.setInputFiles(input('ledger.json',pilot));await run.click();
   await p.waitForFunction(()=>document.querySelectorAll('#qpTrackerOutput [data-tracker-review-status="ledger-linked"]').length===3);
   assert.match(await output.innerText(),/종료 기록 수익률 10%.*실제 확보량 증가 -100%.*예상 전환량 증가 10%/s);
   assert.match(await output.innerText(),/입출금 배정 존재 · 전략 간 직접 비교 보류/);assert.match(await output.innerText(),/동일 기간 종료 기록 수치: synthetic a 10% \/ synthetic b 10%/);
   assert.doesNotMatch(await box.innerText(),/synthetic-owner|a-sell|b-buy/);assert.equal(await a.inputValue(),'');assert.equal(await l.inputValue(),'');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   await a.setInputFiles(input('tracker.json',tracker));await l.setInputFiles(input('wrong.json',{...pilot,ownerId:'different'}));await run.click();
   await p.waitForFunction(()=>document.querySelector('#qpTrackerStatus').textContent.includes('대조 보류'));assert.equal(await output.innerText(),'');
   await a.setInputFiles(input('tracker.json',tracker));await l.setInputFiles(input('ledger.json',pilot));await run.click();await p.waitForFunction(()=>document.querySelector('#qpTrackerStatus').textContent.includes('원장 연결 3건'));
   await consent.uncheck();assert.equal(await output.innerText(),'');assert.equal(await a.isDisabled(),true);assert.equal(await l.isDisabled(),true);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});
