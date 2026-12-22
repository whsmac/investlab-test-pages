import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('hike recovery, controls and missing periods on three widths',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#results').waitFor({state:'visible'});
 await page.locator('#evtTab3').click();
 await page.locator('#rhStudy > details > summary').click();await page.locator('#rhConsent').check();
 const events=[20,50,115].map(i=>({id:'case'+i,publishedAt:rows[i].date+'T19:00:00Z',previousUpperPct:1,newUpperPct:1.25,sourceUrl:'https://example.org/fixture',preCloseDate:rows[i-1].date,firstAffectedDate:rows[i].date}));
 await page.locator('#rhFile').setInputFiles({name:'hikes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_POLICY_HIKE_LOCAL_V1',events}))});
 const buttons=page.locator('#rhRows button'),result=page.locator('[data-hike-sessions="20"]');
 await buttons.first().click({timeout:6000});
 assert.match(await page.locator('[data-hike-period="2018년 4분기"]').innerText(),/발표 자료 없음/);
 assert.match(await page.locator('[data-hike-period="그 밖의 기간"]').innerText(),/하락 1건 · 대조 1건 .*관측 미완료 1건/);
 assert.match(await result.innerText(),/최초 충족 .*제1회.*기준 종가 회복 .*제4회/s);
 await buttons.nth(1).click();assert.match(await result.innerText(),/대조 사례/);
 await buttons.last().click();assert.match(await result.innerText(),/판정 보류/);
 const consent=page.locator('#rhRiskConsent');
 await consent.evaluate(n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});
 await consent.check();
 const bindings=['I10','I11'].map(seriesId=>({seriesId,unit:'points',sourceId:'fixture',maxAgeDays:15}));
 const records=bindings.flatMap(({seriesId})=>[8,12,18].map(i=>{
  const date=rows[i].date,time=date+'T12:00:00Z';
  return {seriesId,sourceId:'fixture',versionId:'v1',value:i,observationDate:date,publishedAt:time,availableAt:time,evidenceRef:'synthetic',firstAvailableVerified:true};
 }));
 await page.locator('#rhRiskFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings,records}))});
 await page.locator('#rhCompoundRules').evaluate(n=>n.closest('details').open=true);
 const extra=page.locator('#rhCompoundRules select').first();
 await extra.selectOption('I11',{timeout:5000});
 const pairs=page.locator('[data-hike-transitions] details').first();
 assert.match(await pairs.innerText(),/하락 기준 충족 · 공통 1건.*case20 .*양쪽 일치.*I10 일치 → 일치 · 새 관측/s);
 await extra.selectOption('I10');assert.equal(await pairs.count(),0);
 await extra.selectOption('I11');
 const legend=page.locator('#rhPathLegend'),elapsed=page.locator('#rhElapsed');
 await elapsed.selectOption('0');assert.match(await pairs.innerText(),/하락 기준 충족 · 공통 0건/);await consent.uncheck();assert.equal(await pairs.count(),0);assert.doesNotMatch(await legend.innerText(),/하락 기준 충족|기준 미충족/);
 await elapsed.selectOption('1');assert.match(await legend.innerText(),/case20 · 하락 기준 충족/);
 const anchor=page.locator('#rhCurrentAnchor');
 await anchor.fill(rows[115].date);await anchor.dispatchEvent('change');
 assert.doesNotMatch(await legend.innerText(),/case115/);
 assert.match(await page.locator('#rhPathStatus').innerText(),/제외 1건/);
 await anchor.fill('2019-01-01');await anchor.dispatchEvent('change');
 assert.equal(await legend.textContent(),'');assert.equal(await page.locator('[data-hike-path]').count(),0);
 await page.locator('#rhCurrentClear').click();assert.match(await legend.innerText(),/case115/);
 await page.locator('#rhConsent').uncheck();assert.equal(await result.count(),0);assert.equal(await page.locator('[data-hike-period]').count(),0);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
