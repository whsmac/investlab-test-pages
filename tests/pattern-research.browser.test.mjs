import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=[];let p=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<2400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:p,open:p*.99,high:p*1.01,low:p*.98});d.setUTCDate(d.getUTCDate()+1);}
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},BITU:{status:'unavailable'}}};
test('research page loads public fixture, changes horizons, suppresses unavailable statistics, no network or overflow',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'pattern-research.html');
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 assert.match(await page.locator('#indexPairStatus').innerText(),/모두 필요/);await page.locator('#analyze').click();await page.locator('#futurePanel').waitFor({state:'visible'});assert.ok(await page.locator('#matches tr').count()>=20);
 assert.equal(await page.locator('#historyChart svg').count(),1);assert.equal(await page.locator('#topCases button').count(),5);assert.equal(await page.locator('#longChart [data-case]').count(),5);assert.ok(await page.locator('#partialCases button').count()>=4);assert.match(await page.locator('#caseDates').innerText(),/현재 .*↔ 과거/);await page.locator('#partialCases button').first().click();assert.match(await page.locator('#caseTitle').innerText(),/P1/);assert.match(await page.locator('#caseFutureNote').innerText(),/부분 구간 참고용/);assert.match(await page.locator('#caseVolume').innerText(),/거래량 없음/);assert.ok(await page.locator('#technicalChart [data-candle="actual"]').count()>0);assert.equal(await page.locator('#technicalChart [data-volume="actual"]').count(),0);await page.locator('#window').selectOption('5');await page.locator('#analyze').click();assert.match(await page.locator('#status').innerText(),/연구용|부족/);await page.locator('#window').selectOption('20');await page.locator('#analyze').click();
 await page.locator('#threshold').selectOption('3');await page.locator('#horizon').selectOption('5');assert.equal(await page.locator('#result').isHidden(),true);
 await page.locator('#analyze').click();assert.match(await page.locator('#limits').innerText(),/이후 5거래일 중 -3%/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.deepEqual(await page.locator('#symbol option').evaluateAll(a=>a.map(x=>x.value)),['NDX','SPX','TSLA','QLD','USD']);await page.locator('#symbol').selectOption('SPX');await page.locator('#analyze').click();assert.match(await page.locator('#status').innerText(),/확보 실패/);assert.equal(await page.locator('#result').isHidden(),true);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
