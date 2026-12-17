import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const h='a'.repeat(64),r={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[r,{...r,version:2,revisionOf:1,modelVersion:'v2',issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]},{...r,seriesId:'b',modelId:'B',points:[{date:'2024-01-05',value:98},{date:'2024-01-12',value:103}]},{...r,seriesId:'sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
const file=x=>({name:'forecast.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});

const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2024-01-05',observation_date:'2024-01-05',context_cutoff_date:'2024-01-05',kind:'decline'}]};
async function fixtureContext(browser,width){
 const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<=390,serviceWorkers:'block'});
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 return c;
}
async function crop(g,from,to){const inputs=g.locator('.event-range-controls input[type=date]');await inputs.first().fill(from);await inputs.last().fill(to);await g.getByRole('button',{name:'기간 적용'}).click();}
test('739 long and forecast display-only calendar controls preserve original research conditions and dates',async()=>{
 const browser=await chromium.launch();try{for(const width of [1280,390]){
  const c=await fixtureContext(browser,width);try{
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(origin+'/long-risk-research.html');await p.locator('#lsDate').fill('2024-01-12');
   await p.locator('details').filter({has:p.locator('#lhFile')}).locator('summary').first().click();
   await p.locator('#lhConsent').check();await p.locator('#lhSource').fill('synthetic local');
   await p.locator('#lhFile').setInputFiles({name:'history.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n2024-01-02,100\n2024-01-03,101\n2024-01-04,\n2024-01-05,98\n2024-01-12,105\n')});
   const lg=p.locator('#lhChart .event-range');await lg.waitFor();assert.equal(await lg.locator('[data-observed-path]').count(),2);
   const longStatus=await p.locator('#lhStatus').textContent(),longDetail=await p.locator('#lhDetail').textContent(),past=await p.locator('#lhPast').inputValue(),future=await p.locator('#lhFuture').inputValue();
   await crop(lg,'2024-01-05','2024-01-05');assert.equal(await lg.locator('[data-observed-point]').getAttribute('data-observed-point'),'2024-01-05');assert.equal(await lg.locator('[data-base-date]').count(),0);
   await crop(lg,'2024-02-01','2024-02-20');assert.match(await lg.locator('.event-range-surface').innerText(),/입력 관측·전망점 없음/);
   assert.equal(await p.locator('#lhStatus').textContent(),longStatus);assert.equal(await p.locator('#lhDetail').textContent(),longDetail);assert.equal(await p.locator('#lhPast').inputValue(),past);assert.equal(await p.locator('#lhFuture').inputValue(),future);assert.equal(await p.locator('#lsDate').inputValue(),'2024-01-12');
   await lg.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await lg.locator('[data-observed-path]').count(),2);assert.equal(await lg.locator('[data-base-date]').count(),1);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   await p.goto(origin+'/model-review.html');await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
   const fg=p.locator('#fvChart .event-range');assert.equal(await fg.locator('[data-fv-observation-date]').count(),3);assert.equal(await fg.locator('[data-fv-point]').count(),3);
   await p.locator('#fvEvents > summary').click();await p.locator('#feFile').setInputFiles(file(anchor));await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 1건'));assert.equal(await fg.locator('[data-fe-marker]').count(),1);
   const frozen={rows:await p.locator('#fvRows').textContent(),detail:await p.locator('#fvDetail').textContent(),event:await p.locator('#feDetail').textContent(),selected:await p.locator('#feSelected').inputValue(),status:await p.locator('#feStatus').textContent(),date:await p.locator('#fvDate').inputValue()};
   await crop(fg,'2024-01-02','2024-01-05');assert.equal(await fg.locator('[data-fv-observation-date]').count(),2);assert.equal(await fg.locator('[data-fv-point]').count(),1);assert.equal(await fg.locator('[data-fe-marker]').count(),1);assert.equal(await fg.locator('[data-fv-date-cursor]').getAttribute('visibility'),'hidden');
   assert.equal(await p.locator('#fvFrom').inputValue(),'2024-01-02');assert.equal(await p.locator('#fvTo').inputValue(),'2024-01-12');assert.equal(await p.locator('#fvDate').inputValue(),frozen.date);assert.equal(await p.locator('#fvRows').textContent(),frozen.rows);assert.equal(await p.locator('#fvDetail').textContent(),frozen.detail);assert.equal(await p.locator('#feDetail').textContent(),frozen.event);assert.equal(await p.locator('#feSelected').inputValue(),frozen.selected);assert.equal(await p.locator('#feStatus').textContent(),frozen.status);
   await p.locator('#feShowMarkers').uncheck();assert.equal(await fg.locator('[data-fe-marker]').count(),0);assert.equal(await fg.locator('.event-range-controls input[type=date]').last().inputValue(),'2024-01-05');await p.locator('#feShowMarkers').check();
   await crop(fg,'2024-01-06','2024-01-11');assert.match(await fg.locator('.event-range-surface').innerText(),/자료 없음/);
   await fg.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await fg.locator('[data-fv-observation-date]').count(),3);assert.equal(await fg.locator('[data-fv-point]').count(),3);assert.equal(await fg.locator('[data-fe-marker]').count(),1);assert.equal(await fg.locator('[data-fv-date-cursor]').getAttribute('visibility'),'visible');
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});
