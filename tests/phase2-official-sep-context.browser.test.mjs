import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const rows=[];let price=100;for(let t=Date.parse('2023-01-02T00:00:00Z');t<=Date.parse('2026-12-18T00:00:00Z');t+=86400000){const d=new Date(t);if([0,6].includes(d.getUTCDay()))continue;price*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][rows.length%10];rows.push({date:d.toISOString().slice(0,10),close:price,open:price*.99,high:price*1.01,low:price*.98});}
const dataset={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
const json=x=>({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
const h='a'.repeat(64);
const forecast=base=>({seriesId:'fixture-'+base,version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:base,baseClose:100,targetDate:'2026-12-18',issuedAt:base+'T22:00:00Z',recordedAt:base+'T22:00:00Z',inputAvailableThrough:base+'T21:00:00Z',points:[{date:'2026-12-18',value:110}]});
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:['2026-12-09','2026-12-10'].map(forecast),observations:[['2026-12-09',100],['2026-12-10',100],['2026-12-18',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
test('same existing official SEP reference across five actual research screens, no future or network use',async()=>{
 const b=await chromium.launch();try{
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'}),outside=[],errors=[];
  await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.clock.setFixedTime(new Date('2026-12-25T00:00:00Z'));
  const panel=p.locator('#officialSepResearchContext'),out=panel.locator('[data-sep-context-output]');
  const verify=async(date,release)=>{
   const row=out.locator('[data-sep-context-date="'+date+'"]');await row.waitFor({state:'attached'});
   assert.equal(await row.getAttribute('data-sep-context-status'),'reference-only');
   assert.match(await row.textContent(),new RegExp('마지막 발표 '+release));
   assert.equal(await row.locator('a').getAttribute('href'),'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl'+release.replaceAll('-','')+'.htm');
  };
  await p.goto(origin+'/market-research-overview.html');await p.locator('#priceFile').setInputFiles(json(dataset));await p.locator('#chartNDX svg').waitFor();await verify('2026-12-18','2026-12-09');
  await p.goto(origin+'/pattern-research.html');await p.locator('#advancedControls > summary').click();await p.locator('#file').setInputFiles(json(dataset));await p.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));
  if(await p.locator('#latestWindow').isEnabled())await p.locator('#latestWindow').click();
  await p.locator('#analyze').click();await p.locator('#result').waitFor({state:'visible'});assert.equal(await p.locator('#windowEnd').inputValue(),'2026-12-18');await verify('2026-12-18','2026-12-09');
  await p.goto(origin+'/long-risk-research.html');
  const scenario=async date=>{await p.locator('#lsDate').fill(date);await p.locator('#lsLevel').fill('100');for(const [s,v] of [['optimistic','10'],['base','3'],['pessimistic','-10']]){await p.locator('#ls-'+s+'-index').fill(v);await p.locator('#ls-'+s+'-asset').fill(v);}await p.locator('#lsRun').click();await p.locator('#lsOutput').waitFor({state:'visible'});};
  await scenario('2026-12-10');await verify('2026-12-10','2026-12-09');await panel.locator('summary').click();assert.match(await panel.innerText(),/모형·위험 점수·경보에는 사용하지 않습니다/);
  await scenario('2026-12-09');await verify('2026-12-09','2026-09-16');assert.equal(await out.locator('[data-sep-context-date="2026-12-10"]').count(),0);
  await scenario('2026-09-16');assert.equal(await out.locator('[data-sep-context-status="no-release"]').count(),1);assert.equal(await out.locator('a').count(),0);
  await p.goto(origin+'/market-inflection-research.html');await p.locator('#file').setInputFiles(json(dataset));await p.locator('#results').waitFor({state:'visible'});
  if(!(await p.locator('#edManualEvent').evaluate(e=>e.open)))await p.locator('#edManualEvent summary').click();
  await p.locator('#edManualEventTicker').selectOption('NDX');await p.locator('#edManualEventFrom').fill('2026-12-04');await p.locator('#edManualEventDate').fill('2026-12-10');await p.locator('#edManualEventTo').fill('2026-12-18');await p.locator('#edManualEventOpen').click();await verify('2026-12-10','2026-12-09');
  await p.goto(origin+'/model-review.html');await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(json(packet));await p.locator('#fvControls').waitFor({state:'visible'});
  await p.locator('#fvBase').selectOption('2026-12-10');await verify('2026-12-10','2026-12-09');await p.locator('#fvBase').selectOption('2026-12-09');await verify('2026-12-09','2026-09-16');
  await p.locator('#fvConsent').uncheck();assert.equal(await out.locator('[data-sep-context-date]').count(),0);assert.match(await out.textContent(),/선택된 연구 기준일 없음/);
  assert.deepEqual(errors,[]);assert.ok(!outside.some(u=>u.includes('federalreserve.gov')));await c.close();
 }finally{await b.close();}
});
