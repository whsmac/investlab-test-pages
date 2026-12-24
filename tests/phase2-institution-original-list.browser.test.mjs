import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const list={format:'INVESTLAB_ORIGINAL_REPORT_LIST_LOCAL_V1',listRef:'fixture existing list',reports:[{number:1,providerId:'blackrock',providerName:'Fixture',title:'Fixture original',sourceUrl:'https://example.invalid/a'},{number:3,providerId:null,providerName:'Unmapped',title:'Fixture second',sourceUrl:null}]};
test('original list import stays separate, exact missing positions and consent clear',async()=>{
 const browser=await chromium.launch();
 try{
 const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 const outside=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const p=path.resolve(root,u.pathname.slice(1));if(!p.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(p),contentType:p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');await p.locator('#institutionTab').selectOption('collection');await p.locator('#institutionCollectionReview > details > summary').click();const panel=p.locator('#icOriginalReportList');await panel.waitFor();assert.equal(await p.locator('#icFile').isDisabled(),true);await p.locator('#icConsent').check();
  const upload=async raw=>p.locator('#icFile').setInputFiles({name:'list.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
  await upload(list);await panel.locator('[data-original-report="1"]').waitFor();assert.match(await panel.textContent(),/입력 2\/26건/);assert.match(await panel.textContent(),/누락 번호: 2, 4/);assert.match(await panel.textContent(),/원문 검증 0건/);assert.equal(await p.locator('[data-original-report] a').count(),0);
  const baseline=await p.locator('#icStatus').textContent();assert.match(baseline,/자동수집 및 알림 미가동/);
  await upload({format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[],jobs:[],events:[]});await panel.locator('p').filter({hasText:'원본 목록 입력 없음'}).waitFor({state:'attached'});assert.equal(await p.locator('[data-original-report]').count(),0);
  await upload(list);await panel.locator('[data-original-report="1"]').waitFor();await p.locator('#icConsent').uncheck();assert.equal(await p.locator('[data-original-report]').count(),0);assert.equal(await p.locator('#icFile').isDisabled(),true);
  await p.locator('#icOriginalReportList > summary').click();assert.equal(await p.locator('#icCapturedReportList').isDisabled(),true);
  await p.locator('#icConsent').check();await p.locator('#icOriginalReportList > summary').click();
  await p.locator('#icCapturedReportList').click();
  const captured=p.locator('#icOriginalReportList');await captured.locator('[data-original-report="26"]').waitFor();
  assert.equal(await captured.locator('[data-original-report]').count(),26);
  assert.match(await captured.innerText(),/표시 접두부 26건 · 전체 URL 확인 0건 · 별첨 1건/);
  assert.match(await captured.locator('[data-original-report="1"]').innerText(),/블랙록 차트팩/);
  assert.match(await captured.locator('[data-original-report="17"]').innerText(),/컬럼비아 스레드니들.*기관 연결 미확인/s);
  assert.match(await captured.locator('[data-original-report="26"]').innerText(),/ml.com\/articles\/outlo\.\.\./);
  assert.equal(await captured.locator('[data-original-report] a').count(),0);
  assert.equal(await captured.locator('[data-report-acquisition]').count(),26);
  assert.equal(await captured.locator('[data-report-acquisition=retained-private]').count(),5);
  assert.equal(await captured.locator('[data-report-acquisition=rights-limited]').count(),11);
  assert.match(await captured.innerText(),/공식 대상 주소 25\/26/);
  assert.match(await captured.locator('[data-original-report="2"]').innerText(),/후보 허브 \(원문 아님\)/);
  await p.locator('#icConsent').uncheck();assert.equal(await captured.locator('[data-original-report]').count(),0);
  assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 }finally{if(browser)await browser.close();}
});
