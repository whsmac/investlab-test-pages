import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2000,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('911-913 local case scope and uncertain overlap on desktop and narrow mobile',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width===320});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#evtTab3').click();await p.locator('#mcStudy summary').click();
 // Inject a deliberate interrupted local price segment; the comparison still enters through its upload control.
 await p.evaluate(async data=>{(await import('/src/ui/phase2-market-case-compare-panel.mjs')).setMarketCaseData(data);},{series:{NDX:{status:'ok',rows:rows.map((r,i)=>i===3?{...r,close:null}:r)}}});
 await p.locator('#mcConsent').check();
 const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic',unit:'points',maxAgeDays:100}],records:[]};
 const mc={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:rows[25].date,horizon:5,thresholdPct:10,anchors:[{id:'floor',date:rows[0].date},{id:'near',date:rows[4].date},{id:'later',date:rows[15].date}],rules:[{indicatorId:'I10',direction:'increasing'}],risk};
 await p.locator('#mcFile').setInputFiles({name:'synthetic-comparison.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(mc))});
 const floor=p.locator('[data-mc-priority-case="floor"]');const detail=p.locator('[data-mc-case-detail="floor"]');await detail.waitFor();
 if(width===320){await floor.waitFor();assert.match(await floor.innerText(),/후속 관측 부족/);assert.match(await p.locator('[data-mc-priority-case="near"]').innerText(),/중첩 미확인/);assert.match(await p.locator('[data-mc-priority-case="later"]').innerText(),/제공 관측창 중첩 없음/);await floor.getByRole('button').click();}
 else{assert.equal(await floor.isHidden(),true);const summaryRow=(id,state)=>p.locator('#mcOutput tr').filter({has:p.getByRole('cell',{name:id,exact:true})}).filter({hasText:state});for(const [id,state] of [['floor','후속 관측 부족'],['near','중첩 미확인'],['later','제공 관측창 중첩 없음']]){const row=summaryRow(id,state);await row.waitFor();assert.match(await row.innerText(),new RegExp(state));}await detail.locator('summary').click();}
 assert.equal(await detail.getAttribute('open'),'');assert.equal(await detail.getByText('범위 밖',{exact:true}).count(),6);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await p.locator('#mcConsent').uncheck();assert.equal(await p.locator('#mcMobileSummary').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
