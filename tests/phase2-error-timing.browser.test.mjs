import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const h='a'.repeat(64),r={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[r,{...r,version:2,revisionOf:1,modelVersion:'v2',issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]},{...r,seriesId:'b',modelId:'B',points:[{date:'2024-01-05',value:98},{date:'2024-01-12',value:103}]},{...r,seriesId:'sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-11',110],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
const file=x=>({name:'forecast.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
test('1090 error direction and cutoffs across chart widths',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,768,390,320]){
  const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390,serviceWorkers:'block'});try{
   const requests=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');
   await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();assert.equal(await p.locator('#fvFile').isDisabled(),true);
   await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
   await p.locator('#fvEvents > summary').click();
   const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-12',kind:'decline'}]};
   assert.equal(await p.locator('#feImportance').inputValue(),'major');
   anchor.events.unshift({id:'DD-2024-01-05',observation_date:'2024-01-05',context_cutoff_date:'2024-01-05',kind:'decline'});
   await p.locator('#feFile').setInputFiles(file(anchor));await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 1건'));
   assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);
   const pathView=p.locator('#feDetail [data-error-path="b"]');
   await p.locator('#feDetail details > summary').click({timeout:5000});
   assert.match(await pathView.innerText({timeout:3000}),/최초 확대 2024-01-12 .*최대 증가 2024-01-12/);
   assert.match(await pathView.innerText(),/확인 확대 당일 · 자료 기준 확대 후/);
   const d=p.locator('#feErrors details').filter({has:p.locator('[data-error-direction="b"]')}).first();
   await d.evaluate(x=>x.open=true,{timeout:6000});
   assert.match(await d.innerText(),/과소 1 → 과소 2/);
   const parts=d.locator('[data-error-parts=b]');await parts.locator('summary').click();assert.match(await parts.innerText(),/지수 쪽 [+]2 · 예측 경로 쪽 -1 · 합계 [+]1포인트/);assert.match(await parts.innerText(),/순서에 따라 증감 방향/);
   assert.match(await d.innerText(),/다음 예측점 없음/);
   assert.match(await d.innerText(),/관측 2024-01-12 .확대일 당일.*자료 기준 2024-01-15 .확대일 이후/);
   assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-12');
   assert.match(await p.locator('#feDetail').textContent(),/일일 변동 중요도 · 주요 연구/);
   const observed=p.locator('[data-event-observed]');
   assert.match(await observed.innerText(),/입력 출처 fixture · 가용 시각 2024-01-12T21:00:00Z/);
   assert.match(await observed.innerText(),/후속 관측 부족 · 1·3·5·10·20관측점/);
   const before=await p.locator('#fvRows').textContent();
   await p.locator('#feImportance').selectOption('unknown');
   assert.equal(await pathView.count(),0);
   assert.match(await observed.innerText(),/이후 1관측점 .6달력일. · 2024-01-11/);
   assert.doesNotMatch(await observed.innerText(),/2024-01-12T21/);
   assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-05');
   assert.equal(await p.locator('[data-error-event-timing]').count(),0);
   await p.locator('#feImportance').selectOption('all');
   assert.equal(await p.locator('#feSelected option').count(),2);
   assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),2);
   assert.equal(await p.locator('#fvRows').textContent(),before);
   await p.locator('#feKind').selectOption('none');
   assert.equal(await observed.count(),0);
   assert.equal(await p.locator('[data-error-event-timing]').count(),0);
   assert.equal(await p.locator('[data-error-direction="b"]').count(),1);
   assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});
