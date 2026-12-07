import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {TICKERS} from '../src/analysis/research-dashboard.mjs';
const root='https://research.invalid/',site=path.resolve('.');
const metric={n:80,recall:.7,precision:.4,falsePositiveRate:.5,brier:.2,baselineBrier:.21};
const s={observedThrough:'2026-12-04',v2:20,v3:40,matches:30,training:100,v2Status:'RESEARCH_BLOCKED',v3Status:'RESEARCH_BLOCKED',issues:['LOW_PRECISION'],v2Metrics:metric,v3Metrics:metric};
const fixture={shadowProgress:{format:'INVESTLAB_SHADOW_PROGRESS_V1',notificationsEnabled:false,latestSession:'2026-12-04',recordCount:1,overlappingWindows:true,byTicker:Object.fromEntries(TICKERS.map(k=>[k,{recorded:1,matured:0}]))},format:'INVESTLAB_RESEARCH_DASHBOARD_V1',asOf:'2026-12-05',observedThrough:'2026-12-04',sourceRun:47607409680,modelCommit:'a'.repeat(40),notificationsEnabled:false,retrospective:true,series:Object.fromEntries(TICKERS.map(k=>[k,{...s}]))};
const dist={n:30,median:5,p10:-10,p90:20,positiveFrequency:60,upsideTouchFrequency:40,downsideTouchFrequency:20};
const result={n:80,mae:6,intervalCoverage:.7,positiveBrier:.25,upsideBrier:.2};
fixture.returnResearch={format:'INVESTLAB_RETURN_RESEARCH_V1',asOf:'2026-12-05',observedThrough:'2026-12-04',performanceAsOf:'2026-12-04',sourceRun:47607409680,notificationsEnabled:false,retrospective:true,series:Object.fromEntries(TICKERS.map(k=>[k,{status:'RESEARCH_ONLY',observedThrough:'2026-12-04',matches:30,notificationsEnabled:false,horizons:{5:dist,10:dist,20:dist},performance:Object.fromEntries([5,10,20].map(h=>[h,{eligible:80,similar:result,baseline:result}]))}]))};
test('dashboard: local settings, no network writes, fail-closed stale/missing data, responsive',async()=>{
 const b=await chromium.launch();try{
 for(const width of [1280,390,320]){
  const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});let summary=fixture,fail=false;const unexpected=[];
  try{
   await c.route('**/*',async r=>{
    const u=new URL(r.request().url());if(u.origin!==new URL(root).origin||r.request().method()!=='GET'){unexpected.push(u.href);return r.abort();}
    if(u.pathname==='/research/research-summary.json')return r.fulfill({status:fail?404:200,contentType:'application/json',body:JSON.stringify(summary)});
    const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();
    try{return await r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}
   });
   const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
   await p.goto(root+'research-dashboard.html');await p.locator('#scores tr').last().waitFor();assert.equal(await p.locator('#scores tr').count(),5);assert.match(await p.locator('#shadowStatus').innerText(),/관측 거래일 1회/);assert.equal(await p.locator('#shadowRows tr').count(),5);assert.equal(await p.locator('#returnRows tr').count(),5);await p.locator('#returnHorizon').selectOption('5');assert.match(await p.locator('#returnStatus').innerText(),/5거래일/);assert.match(await p.locator('#returnRows tr').first().innerText(),/\+5\.0%/);
   await p.locator('#metricTicker').selectOption('TSLA');assert.match(await p.locator('#issues').innerText(),/정밀도 부족/);
   await p.locator('[data-ticker="TSLA"][data-field="selected"]').check();
   await p.locator('[data-ticker="TSLA"][data-field="threshold"]').fill('35');await p.locator('#preview').click();
   assert.match(await p.locator('#previewRows').innerText(),/시험 조건 충족.*실제 알림 없음/);
   await p.reload();await p.locator('#scores tr').last().waitFor();assert.equal(await p.locator('[data-ticker="TSLA"][data-field="threshold"]').inputValue(),'35');
   await p.clock.setFixedTime(new Date('2026-12-20T12:00:00Z'));await p.locator('#preview').click();assert.match(await p.locator('#previewRows').innerText(),/자료 지연/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   await p.locator('#reset').click();assert.equal(await p.locator('[data-ticker="TSLA"][data-field="selected"]').isChecked(),false);
   fail=true;await p.reload();await p.locator('#source').getByText(/확인 불가/).waitFor();assert.equal(await p.locator('#preview').isDisabled(),true);
   assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
  }finally{await c.close();}
 }
 }finally{await b.close();}
});
