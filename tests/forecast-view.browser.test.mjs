import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const h='a'.repeat(64),r={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[r,{...r,version:2,revisionOf:1,modelVersion:'v2',issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]},{...r,seriesId:'b',modelId:'B',points:[{date:'2024-01-05',value:98},{date:'2024-01-12',value:103}]},{...r,seriesId:'sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
const file=x=>({name:'forecast.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
test('D7 chart local import, filters, revision, date detail and privacy across four screen widths',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,768,390,320]){
  const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
   const requests=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');
   assert.equal(await p.locator('#fvControls').isHidden(),true);
   await p.locator('#forecastView > details summary').click();assert.equal(await p.locator('#fvFile').isDisabled(),true);
   await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
   assert.equal(await p.locator('#fvChart [data-fv-observed]').count(),1);
   assert.equal(await p.locator('#fvChart [data-fv-forecast]').count(),1);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),3);
   assert.match(await p.locator('#fvDetail').textContent(),/오차 5 포인트/);
   await p.locator('#fvInstitution > summary').click();
   const inst={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[{id:'i1',groupId:'g',institution:'Fixture institution',ticker:'NDX',publishedAt:'2024-01-02T21:30:00Z',target:'2024-01-12',precision:'day',scenario:'base',unit:'index_points',value:103,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'}]};
   await p.locator('#fiConsent').check();await p.locator('#fiFile').setInputFiles(file(inst));
   await p.waitForFunction(()=>document.querySelector('#fiStatus').textContent.includes('로컬 대조 2건'));
   assert.match(await p.locator('#fiRows').textContent(),/기관 오차 -2 %p/);
   await p.locator('#fiRows details').first().locator('summary').click();
   assert.match(await p.locator('#fiRows details').first().innerText(),/기관 대비 절대오차 감소 -3 %p/);
   await p.locator('#fiClear').click();assert.equal(await p.locator('#fiRows details').count(),0);

   assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 1\/1건/);
   assert.match(await p.locator('#fpMetrics').textContent(),/평균 절대오차 5 %p/);
   assert.equal(await p.locator('#fpTrend [data-fp-point]').count(),2);
   await p.locator('#fvEvents > summary').click();
   const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2024-01-05',observation_date:'2024-01-05',context_cutoff_date:'2024-01-05',kind:'decline'}]};
   await p.locator('#feFile').setInputFiles(file(anchor));await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 1건'));
   assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);
   assert.match(await p.locator('#feDetail').textContent(),/DD-2024-01-05/);
   await p.locator('#feKind').selectOption('none');assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);
   await p.locator('#feKind').selectOption('all');assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);
   await p.locator('#feClear').click();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);

   await p.locator('#fvDate').selectOption('2024-01-05');
   assert.match(await p.locator('#fvDetail').textContent(),/예측 미확보/);
   await p.locator('#fvVersion').selectOption('latest');await p.locator('#fvDate').selectOption('2024-01-12');
   assert.match(await p.locator('#fvDetail').textContent(),/v2 · 예측 106 · 오차 1 포인트/);
   assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 0\/1건/);
   await p.locator('#fvVersion').selectOption('all');
   assert.match(await p.locator('#fpStatus').textContent(),/최초 또는 최신/);
   assert.equal(await p.locator('#fvRows > details').count(),3);
   await p.locator('#fvModels label').filter({hasText:'기술적 분석'}).locator('input').uncheck();
   assert.equal(await p.locator('#fvRows > details').count(),1);
   assert.equal(await p.locator('#fvChart [data-fv-observed]').count(),1);
   await p.locator('#fvTo').fill('2024-01-05');
   assert.match(await p.locator('#fvRows').textContent(),/목표일이 조회범위 밖/);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),1);
   await p.locator('#fvMode').selectOption('historical-simulation');
   assert.equal(await p.locator('#fvRows > details').count(),1);
   assert.match(await p.locator('#fvLegend').textContent(),/sim/);
   await p.locator('#fvTicker').selectOption('SPX');
   assert.equal(await p.locator('#fvChart svg').count(),0);
   assert.match(await p.locator('#fvStatus').textContent(),/입력 예측 없음/);
   await p.locator('#fvTicker').selectOption('NDX');await p.locator('#fvMode').selectOption('declared-issued');
   assert.equal(await p.locator('#fvRows > details').count(),3);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   await p.locator('#fvFile').setInputFiles(file({...packet,forecasts:[{...r,baseClose:0}]}));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('등록 보류'));
   assert.equal(await p.locator('#fvChart svg').count(),0);
   await p.locator('#fvFile').setInputFiles(file(packet));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('개 버전'));
   await p.locator('#fvConsent').uncheck();
   assert.equal(await p.locator('#fvControls').isHidden(),true);
   assert.equal(await p.locator('#fvChart svg').count(),0);
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
   assert.ok(requests.every(u=>u.startsWith(origin+'/')));assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});
