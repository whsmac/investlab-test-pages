import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('policy evidence before publication on three widths',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#results').waitFor({state:'visible'});
 await page.locator('#evtTab3').click();await page.locator('#ptStudy > details > summary').click();
 await page.locator('#ptConsent').check();
 const events=[5,20,35].map(i=>({id:'case'+i,kind:'hold',publishedAt:rows[i].date+'T19:00:00Z',decisionAt:null,sourceUrl:'https://example.org/fixture',preCloseDate:rows[i-1].date,firstAffectedDate:rows[i].date}));
 await page.locator('#ptFile').setInputFiles({name:'transition.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_POLICY_TRANSITION_LOCAL_V1',events}))});
 const buttons=page.locator('#ptRows button'),result=page.locator('#ptPriorSigns');
 await buttons.first().click({timeout:6000});assert.match(await result.innerText(),/비교 보류/);
 assert.match(await page.locator("#ptOrder").innerText(),/이전 저점 미확인/);
 await buttons.nth(1).click();assert.match(await result.innerText(),/최초 돌파일 미확인.*변동성 비교 보류/s);
 assert.match(await page.locator("[data-order-window='5']").innerText(),/반등 미확인 · 최초 저점 이탈 2020-01-22/);
 await buttons.last().click();assert.match(await result.innerText(),/고점 변화.*저점 변화.*표준편차/s);
 const parent=page.locator('#pcStudy');
 await parent.locator('summary').first().click();
 await page.locator('#pcId').fill('policy-local');await page.locator('#pcVersion').fill('v1');
 await page.locator('#pcDate').fill(rows[39].date);await page.locator('#pcCutoff').fill(rows[90].date+'T20:00:00Z');
 await page.locator('#pcChoose input[value="case20"]').check();
 await page.locator('#pcConsent').check();
 const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I06',sourceId:'fixture',unit:'%',maxAgeDays:30}],records:[]};
 await page.locator('#pcFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(risk))});
 await page.waitForFunction(()=>document.querySelector('#pcStatus').textContent.includes('파일 선택'),null,{timeout:6000});
 await page.locator('#pcRun').click();
 const scope=page.locator('[data-policy-boundary="case20"]');
 assert.match(await scope.innerText({timeout:6000}),/현재 기준일과 겹쳐 제외 2건/);
 assert.equal(await page.locator('#pcExport').isEnabled(),true);
 await page.locator('#pcDate').fill(rows[20].date);await page.locator('#pcRun').click();
 assert.match(await scope.innerText(),/과거 비교 제외/);
 assert.equal(await page.locator('#pcExport').isDisabled(),true);
 assert.match(await page.locator('#pcStatus').innerText(),/참조 저장 보류.*case20/);
 assert.equal(await page.locator('#pcOutput table:not([data-policy-price])').count(),0);
 await page.locator('#ptConsent').uncheck();assert.equal(await result.count(),0);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
