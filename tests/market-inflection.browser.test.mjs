import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('decline timeline loads local fixture and distinguishes recovery and incomplete outcome',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#results').waitFor({state:'visible'});
 assert.equal(await page.locator('#edScopeMonths').inputValue(),'36');assert.equal(await page.locator('#edChartMonths').inputValue(),'3');assert.equal(await page.locator('#edListMonths').inputValue(),'1');
 assert.equal(await page.locator('#edCountRows tr').count(),36);assert.match(await page.locator('#edStatus').innerText(),/S&P500 자료 미확보/);
 await page.locator('#edKind').selectOption('move');await page.locator('#edWindow').selectOption('1');assert.ok(await page.locator('#edRows button').count()>0);
 const marker=page.locator('#edChart [data-event-marker-button]').first();assert.ok(await marker.count());const markerDate=await marker.getAttribute('data-event-marker-button');await marker.focus();await marker.press('Enter');assert.equal(await page.locator('#edMarkerPicker').isVisible(),true);assert.match(await page.locator('#edMarkerTitle').innerText(),new RegExp(markerDate));await page.locator('#edMarkerPicker button').first().click();assert.equal(await page.locator('#edMarkerPicker').count(),0);assert.equal(await page.locator('#edDetail').isVisible(),true);assert.match(await page.locator('#edDetailTitle').innerText(),new RegExp(markerDate));
 await marker.focus();await marker.press('Space');assert.equal(await page.locator('#edMarkerPicker').isVisible(),true);await page.locator('#edMarkerPicker button').last().click();assert.equal(await page.locator('#edMarkerPicker').count(),0);
 await page.locator('#edRows button').first().click();assert.equal(await page.locator('#edDetail').isVisible(),true);assert.equal(await page.locator('#edRiskRows tr').count(),16);assert.equal(await page.locator('#edRiskIndicators tr').count(),40);assert.equal(await page.locator('#edFollow tr').count(),6);assert.match(await page.locator('#edRiskStatus').innerText(),/독립 검증 0개/);
 await page.locator('#erStudy summary').click();assert.equal(await page.locator('#erFile').isDisabled(),true);await page.locator('#erConsent').check();const riskRow=(date,value,release=date)=>({seriesId:'I10',sourceId:'fixture',versionId:'v1',value,observationDate:date,publishedAt:release+'T12:00:00Z',availableAt:release+'T12:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true});const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'fixture',unit:'points',maxAgeDays:365}],records:[riskRow('2019-12-01',10),riskRow('2019-12-15',20),riskRow('2020-12-01',999)]};await page.locator('#erFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(risk))});await page.waitForFunction(()=>document.querySelectorAll('#erMatrix tr').length===16);assert.equal(await page.locator('#erMatrix td').count(),96);assert.equal(await page.locator('#erIndicators tr').count(),40);assert.match(await page.locator('#erIndicators tr').filter({hasText:'VIX'}).first().innerText(),/20/);assert.doesNotMatch(await page.locator('#erIndicators').innerText(),/999/);assert.match(await page.locator('#erStatus').innerText(),/독립 검증 0건/);await page.locator('#erCheckpoint').selectOption('D-90');assert.equal(await page.locator('#erIndicators tr').count(),40);await page.locator('#erConsent').uncheck();assert.equal(await page.locator('#erMatrix tr').count(),0);

 await page.locator('#edKind').selectOption('daily-ma');assert.equal(await page.locator('#edDetail').isHidden(),true);await page.locator('#edKind').selectOption('monthly-ma');assert.match(await page.locator('#edMonthlyStatus').innerText(),/월말 미확인/);
 assert.equal(await page.locator('#events button').count(),2);assert.equal(await page.locator('#exportAnchors').isEnabled(),true);const downloadPromise=page.waitForEvent('download');await page.locator('#exportAnchors').click();const dl=await downloadPromise;assert.equal(dl.suggestedFilename(),'INVESTLAB-event-anchors-NDX-decline.json');const packet=JSON.parse(await readFile(await dl.path(),'utf8'));assert.equal(packet.events.length,2);assert.equal(packet.backtest_eligible,false);assert.ok(packet.events.every(e=>e.context_cutoff_date===e.observation_date));
 assert.match(await page.locator('#summary').innerText(),/후보 사례 2개 · 미회복 1개/);
 assert.match(await page.locator('#dates').innerText(),/관측 종료까지 미회복/);
 await page.locator('#events button').nth(1).click();
 assert.match(await page.locator('#dates').innerText(),/회복 2020-01-24/);
 assert.match(await page.locator('#stages').innerText(),/-30% 최초 관측/);
 assert.equal(await page.locator('#chart svg').count(),1);assert.equal(await page.locator('#chart [data-event-marker]').count(),4);assert.equal(await page.locator('#chart [data-event-marker="T=0"]').count(),1);assert.match(await page.locator('#chart p').last().innerText(),/%p/);
 assert.ok((await page.locator('#chart [data-axis-label=x]').allTextContents()).every(t=>/^\d{4}-\d{2}-\d{2}$/.test(t)));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await page.locator('#mode').selectOption('surge');assert.match(await page.locator('#summary').innerText(),/상승 후보/);assert.match(await page.locator('#method').innerText(),/20 관측일/);
 await page.locator('#mode').selectOption('weekly');assert.match(await page.locator('#summary').innerText(),/연속 200주 자료 부족/);assert.equal(await page.locator('#detail').isHidden(),true);
 await page.locator('#ticker').selectOption('SPX');assert.equal(await page.locator('#results').isHidden(),true);
 assert.match(await page.locator('#status').innerText(),/미확보/);assert.equal(await page.locator('#exportAnchors').isDisabled(),true);
 await page.locator('#edManual summary').click();await page.locator('#edCsvSource').fill('가상 시험 자료');await page.locator('#edCsvConsent').check();
 const csv='Date,Close\n'+rows.map(r=>r.date+','+r.close).join('\n');await page.locator('#edCsvFile').setInputFiles({name:'index.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await page.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('서버 전송 없음'));assert.equal(await page.locator('#exportAnchors').isDisabled(),true);assert.match(await page.locator('#edStatus').innerText(),/가상 시험 자료/);
 await page.locator('#edCsvTicker').selectOption('SPX');await page.locator('#edCsvFile').setInputFiles({name:'spx.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await page.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.startsWith('SPX'));assert.equal(await page.locator('#edCountRows tr').count(),72);
 await page.locator('#edCsvConsent').uncheck();assert.equal(await page.locator('#edRun').isDisabled(),true);assert.equal(await page.locator('#edRows tr').count(),0);assert.equal(await page.locator('#results').isHidden(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
