import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
const html=await readFile('long-risk-research.html','utf8'),section=html.slice(html.indexOf('<section id="securityPaths">'),html.indexOf('<section id="quarterlyPlan">'));
const path=[{date:'2024-02-01',fxKrwPerUsd:1000,returnsPct:{DEMO:0}}];
const fixture={format:'INVESTLAB_SECURITY_PATH_LOCAL_V1',ticker:'NDX',baseDate:'2024-01-31',months:3,fxKrwPerUsd:1000,cashKrw:0,cashUsd:0,instruments:[{id:'DEMO',currency:'KRW',quantity:1,price:100,mode:'direct',leverage:null}],scenarios:{optimistic:path,base:path,pessimistic:path},history:[{date:'2024-01-31',valueKrw:100,externalNetFlowKrw:null}]};
const file=r=>({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r))});
for(const width of [1280,390,320])test('888 declared history no interval versus observed zero flow '+width,async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://offline.test/**',async route=>{const p=new URL(route.request().url()).pathname;
 if(p==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><select id="lsTicker"><option>NDX</option></select><input id="lsDate" type="date" value="2024-01-31"><select id="lsHorizon"><option>3</option></select><button id="lsClear">clear</button>'+section+'<script type="module" src="/src/ui/phase2-security-paths-panel.mjs"></script>'});
 if(/^\/src\/(ui|analysis)\/[a-z0-9-]+\.mjs$/.test(p))return route.fulfill({contentType:'application/javascript',body:await readFile('.'+p,'utf8')});return route.abort();});
 await page.goto('http://offline.test/');await page.locator('#securityPaths>details>summary').click();await page.locator('#spConsent').check();await page.locator('#spFile').setInputFiles(file(fixture));await page.waitForFunction(()=>document.querySelector('#spOutput').textContent.includes('기준 평가점만'));let out=await page.locator('#spOutput').innerText();assert.match(out,/비교 구간 0개/);assert.match(out,/순외부입출금·투자 관련 변화·수익률은 미확인/);assert.doesNotMatch(out,/누적 순외부입출금 0원/);
 const crash=[{...path[0],returnsPct:{DEMO:-50}},{...path[0],date:'2024-02-02',returnsPct:{DEMO:100}}];
 const steady=crash.map(x=>({...x,returnsPct:{DEMO:0}}));
 await page.locator('#spFile').setInputFiles(file({...fixture,scenarios:{base:steady,optimistic:steady,pessimistic:crash}}));
 await page.waitForFunction(()=>document.querySelector('#spOutput').textContent.includes('기준 평가점만'));
 await page.selectOption('#spScenario','pessimistic');
 assert.match(await page.locator('#spImpact').innerText(),/손실 합계 50원.*상승률 100%.*첫 고점 회복 관측 2024-02-02/s);
 assert.match(await page.locator('#spImpact').innerText(),/저점에서 첫 고점 회복까지.*순변화 50원.*고점 초과액 0원/s);
 await page.locator('#spPeakOffset summary').click();
 assert.match(await page.locator('#spPeakOffset').innerText(),/낮은 종목 0개.*서로 상쇄된 금액 0원/s);
 await page.selectOption('#spScenario','base');assert.equal(await page.locator('#spPeakOffset').count(),0);assert.doesNotMatch(await page.locator('#spImpact').innerText(),/저점에서 첫 고점 회복까지/);assert.match(await page.locator('#spImpact').innerText(),/낙폭 없음/);
 await page.locator('#spFile').setInputFiles(file({...fixture,history:[{date:'2024-01-01',valueKrw:100,externalNetFlowKrw:null},{date:'2024-01-31',valueKrw:100,externalNetFlowKrw:0}]}));await page.waitForFunction(()=>document.querySelector('#spOutput').textContent.includes('비교 구간 1개'));out=await page.locator('#spOutput').innerText();assert.match(out,/누적 순외부입출금 0원/);assert.match(out,/수익률 미산출/);
 await page.locator('#spFile').setInputFiles(file({...fixture,history:[{date:'2024-01-30',valueKrw:100,externalNetFlowKrw:null}]}));await page.waitForFunction(()=>document.querySelector('#spOutput').textContent.includes('기준일 불일치'));assert.match(await page.locator('#spOutput').innerText(),/기준 평가액 일치/);await page.locator('#spConsent').uncheck();assert.equal(await page.locator('#spOutput').innerText(),'');assert.equal(await page.locator('#spFile').isDisabled(),true);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
