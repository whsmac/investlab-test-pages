import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const h='a'.repeat(64),r={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[r,{...r,version:2,revisionOf:1,modelVersion:'v2',issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]},{...r,seriesId:'b',modelId:'B',points:[{date:'2024-01-05',value:98},{date:'2024-01-12',value:103}]},{...r,seriesId:'sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
const file=x=>({name:'forecast.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
test('1093 shared institution and model cutoff, reset and timing across screen widths',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,768,390,320]){
  const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390,serviceWorkers:'block'});try{
   const requests=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');
   await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();assert.equal(await p.locator('#fvFile').isDisabled(),true);
   await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
   await p.locator('#fvInstitution > summary').click();
   const inst={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[{id:'i1',groupId:'g',institution:'Fixture institution',ticker:'NDX',publishedAt:'2024-01-02T21:30:00Z',target:'2024-01-12',precision:'day',scenario:'base',unit:'index_points',value:103,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'}]};
   await p.locator('#fiConsent').check();await p.locator('#fiFile').setInputFiles(file(inst));
   await p.waitForFunction(()=>document.querySelector('#fiStatus').textContent.includes('로컬 대조 2건'));
   assert.match(await p.locator('#fiRows').textContent(),/기관 오차 -2 %p/);
   await p.locator('#fiRows details').first().locator('summary').click();
   assert.match(await p.locator('#fiRows details').first().innerText(),/기관 대비 절대오차 감소 -3 %p/);
   await p.locator('#fiCohort > summary').click();
   assert.match(await p.locator('#fcStatus').textContent(),/공통 표본 1\/1건/);
   assert.match(await p.locator('#fcMetrics').textContent(),/자체 MAE 5 %p · 기관 MAE 2 %p/);
   const timing=p.locator('#fcInputTiming');
   await timing.locator('summary').first().click({timeout:6000});
   assert.match(await timing.innerText(),/시각 조건 충족 0\/1건/);
   assert.match(await timing.innerText(),/마감 후 발표만 1건/);
   assert.equal(await timing.locator('[data-input-comparison]').count(),0);
   inst.records[0].publishedAt='2024-01-02T21:00:00Z';
   await p.locator('#fiFile').setInputFiles(file(inst));
   await timing.filter({hasText:'시각 조건 충족 1/1건'}).waitFor({state:'attached',timeout:6000});
   await timing.locator('summary').first().click();
   assert.equal(await timing.locator('[data-input-comparison]').count(),2);
   assert.match(await timing.innerText(),/자체 5 · 기관 2 · 보합 5/);
   assert.match(await timing.innerText(),/기관 대비 감소 -3/);
   await timing.locator('details summary').click();
   assert.match(await timing.innerText(),/입력 마감 2024-01-02T21:00:00Z/);
   await p.locator('#fiClear').click();
   assert.equal(await timing.count(),0);assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});
