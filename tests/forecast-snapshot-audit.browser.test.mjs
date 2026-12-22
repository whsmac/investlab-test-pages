import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.'),h='a'.repeat(64);
const r={seriesId:'fixture-a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const rev={...r,version:2,revisionOf:1,issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]};
const sim={...r,seriesId:'fixture-sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'};
const packet=(f)=>({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:f,observations:[{ticker:'NDX',date:'2024-01-02',close:100,availableAt:'2024-01-02T21:00:00Z',sourceRef:'fixture'}]});
const file=v=>({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});
for(const width of [1280,390,320])test('890 forecast snapshot audit from actual local review page '+width,async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});const errors=[],external=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){external.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet([r,rev,sim])));
 await p.waitForFunction(()=>!document.querySelector('#fvSnapshotConsent').disabled);await p.locator('#fvSnapshotAudit > summary').click();assert.equal(await p.locator('#fvSnapshotFile').isDisabled(),true);await p.locator('#fvSnapshotConsent').check();
 await p.locator('#fvSnapshotFile').setInputFiles(file(packet([r,sim])));await p.waitForFunction(()=>document.querySelector('#fvSnapshotResult').textContent.includes('최초 버전 동일 2/2건'));assert.match(await p.locator('#fvSnapshotResult').textContent(),/변경 0 · 누락 0 · 추가 1/);
 await p.locator('#fvSnapshotFile').setInputFiles(file(packet([{...r,points:[{date:'2024-01-12',value:111}]},sim])));await p.waitForFunction(()=>document.querySelector('#fvSnapshotResult').textContent.includes('최초 버전 동일 1/2건'));assert.match(await p.locator('#fvSnapshotResult').textContent(),/이전 예측 변경 또는 누락/);assert.match(await p.locator('#fvSnapshotResult').textContent(),/변경 필드 points/);
 assert.match(await p.locator('[data-series-audit]').innerText(),/기존 전체 버전 보존 후 수정 0개 계열.*변경·누락 1개/);
 await p.locator('#fvSnapshotFile').setInputFiles(file(packet([{...r,mode:'historical-simulation'},sim])));
 await p.waitForFunction(()=>document.querySelector('[data-series-audit]')?.textContent.includes('발행 구분 변경 1개'));
 await p.locator('#fvSeriesChanges > summary').click();
 await p.locator('#fvSeriesChanges details summary').click();
 assert.match(await p.locator('#fvSeriesChanges').innerText(),/과거 모의 → 선언 발행.*실제 발행 증거로 사용할 수 없습니다.*v2 · 모델 v1 → v1/s);
 await p.locator('#fvConsent').uncheck();assert.equal(await p.locator('#fvSnapshotResult').textContent(),'');assert.equal(await p.locator('#fvSnapshotConsent').isDisabled(),true);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await b.close();}
});
