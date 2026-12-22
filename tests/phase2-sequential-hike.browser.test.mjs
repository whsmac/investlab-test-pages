import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('holdout separates hike counts from windows',async()=>{
 const b=await chromium.launch();try{for(const width of [390]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#results').waitFor({state:'visible'});
 await page.locator('#evtTab3').click();
 await page.locator('#svStudy > details > summary').click();
 await page.locator('#svConsent').check();
 const date=i=>rows[i].date;
 const records=[];
 for(let i=0;i<36;i++)for(const seriesId of ['I10','I13'])records.push({seriesId,sourceId:'synthetic',versionId:'v'+i,value:i,observationDate:date(i),publishedAt:date(i)+'T10:00:00Z',availableAt:date(i)+'T11:00:00Z',evidenceRef:'fixture-'+i,firstAvailableVerified:true});
 const packet={format:'INVESTLAB_SEQUENTIAL_VALIDATION_LOCAL_V1',ticker:'NDX',start:date(6),split:date(18),end:date(35),horizon:5,thresholdPct:10,outcome:'decline',
 baseline:{indicatorId:'I10',direction:'increasing'},additional:[{indicatorId:'I13',direction:'increasing'}],
 risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:['I10','I13'].map(seriesId=>({seriesId,sourceId:'synthetic',unit:'points',maxAgeDays:3})),records},
 hikes:{format:'INVESTLAB_POLICY_HIKE_LOCAL_V1',events:[{id:'a',publishedAt:date(5)+'T19:00:00Z',previousUpperPct:1,newUpperPct:1.25,sourceUrl:'https://example.org/synthetic',preCloseDate:date(4),firstAffectedDate:date(6)}]},hikeLookbackDays:60};
 await page.locator('#svFile').setInputFiles({name:'local.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 await page.locator('#svOutput > p').first().waitFor({timeout:5000});
 const out=await page.locator('#svOutput').innerText();
 assert.match(out,/개발 · 공통 평가 2구간 · 서로 다른 인상 1건/);
 assert.match(out,/후행 검증 · 공통 평가 0구간 · 서로 다른 인상 0건 · 분리 전 발표 제외 3구간/);
 assert.match(out,/개발 · 구간별 차이 0%p · 인상별 동일 비중 0%p · 한 건씩 제외 미산출/);
 assert.match(out,/후행 검증 · 구간별 차이 미산출 · 인상별 동일 비중 미산출/);
 await page.getByText('인상별 오경보 감소와 추가 미탐 1건',{exact:true}).click();
 assert.match(await page.locator('#svOutput details').first().innerText(),/놓친 평균 선행 관측점/);
 await page.locator('#svConsent').uncheck();
 assert.equal(await page.locator('#svOutput').innerText(),'');
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
