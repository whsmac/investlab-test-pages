import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:100+i}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('user designated event uses exact range and existing local notebook export/import, not auto discovery',async()=>{
 const browser=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const external=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){external.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/market-inflection-research.html');
 assert.equal(await p.locator('#edManualEventOpen').isDisabled(),true);
 await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});
 const count=await p.locator('#edRows button').count();await p.locator('#edManualEvent summary').click();assert.equal(await p.locator('#edManualEventTicker option').count(),1);
 const from=rows[1].date,date=rows[4].date,to=rows[7].date,id='MANUAL-NDX-'+from+'-'+date+'-'+to;
 for(const [key,v] of Object.entries({edManualEventFrom:from,edManualEventDate:date,edManualEventTo:'2025-01-01'}))await p.locator('#'+key).fill(v);
 await p.locator('#edManualEventOpen').click();assert.match(await p.locator('#edManualEventStatus').innerText(),/열기 보류/);assert.equal(await p.locator('#edDetail').isHidden(),true);
 await p.locator('#edManualEventTo').fill(to);await p.locator('#edManualEventOpen').click();assert.match(await p.locator('#edDetailTitle').innerText(),new RegExp(id));assert.match(await p.locator('#edDetailNote').innerText(),/사용자 지정 사건.*기간 종가 변화/);assert.equal(await p.locator('#edHits tr').count(),3);assert.equal(await p.locator('#edDetailChart input[type=date]').first().inputValue(),from);assert.equal(await p.locator('#edDetailChart input[type=date]').last().inputValue(),to);assert.equal(await p.locator('#edRows button').count(),count);
 assert.equal(await p.locator('#edDetailNote [data-manual-span]').count(),3);
 assert.match(await p.locator('[data-manual-span=after]').innerText(),/3개 관측 간격.*최대낙폭 0[.]00%/);
 assert.equal(await p.locator('#edFollow tr').filter({hasText:'지정기간 내 사후 관측'}).count(),2);
 assert.equal(await p.locator('#edFollow tr').filter({hasText:'지정 종료일 이후 관측'}).count(),4);
 await p.locator('#edManualLevels > summary').click();
 assert.match(await p.locator('[data-manual-level]').nth(1).innerText(),/거래량 자료 미연결.*5일선 102.00 · 이격률 1.96%/s);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#epStudy > summary').click();
 await p.locator('#epConsent').check();
 const record={domainId:'R04',indicatorId:'I13',observedDate:from,publishedAt:from+'T00:00:00Z',sourceUrl:'https://example.org/test',sourceVersion:'v1',claim:'fixture'};
 const stages=Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]));
 stages.early={status:'hypothesis',note:'early fixture',evidenceIds:['a','b']};
 stages.recovery={status:'hypothesis',note:'recovery fixture',evidenceIds:['a']};
 const packet={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:id,ticker:'NDX',eventDate:date,caseType:'unknown',stages,
  evidence:[{...record,id:'a',availableAt:from+'T10:00:00Z',stance:'supports'},{...record,id:'b',availableAt:rows[3].date+'T00:00:00Z',stance:'contradicts'}]};
 await p.locator('#epFile').setInputFiles({name:'process.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 const sequence=p.locator('#epPriorSequence');
 await sequence.waitFor({timeout:6000});
 const recovery=p.locator('#epRecoveryEvidence');assert.match(await recovery.innerText(),/3% 이상 하락 미관측/);assert.match(await recovery.innerText(),/사전 근거 재사용/);
 assert.match(await sequence.innerText(),/지지와 반대가 모두 있는 단계 · 없음/);
 await sequence.locator('select').selectOption('1');
 assert.match(await sequence.innerText(),/지지와 반대가 모두 있는 단계 · 초기 이상징후/);
 await p.locator('#epConsent').uncheck();assert.equal(await sequence.count(),0);
 assert.equal(await recovery.count(),0);
 await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();for(const [key,v] of Object.entries({nbId:'synthetic-manual',nbTitle:'synthetic local manual study',nbReason:'synthetic period'}))await p.locator('#'+key).fill(v);await p.locator('#nbApply').click();assert.match(await p.locator('#nbOutput').innerText(),/사용자 지정 연구기간: 2024-01-02 ~ 2024-01-08/);
 const pending=p.waitForEvent('download');await p.locator('#nbExport').click();const saved=JSON.parse(await readFile(await (await pending).path(),'utf8'));assert.equal(saved.entries.length,1);assert.deepEqual(saved.entries[0].event,{id,ticker:'NDX',date});
 await p.locator('#nbClear').click();await p.locator('#nbConsent').check();await p.locator('#nbFile').setInputFiles({name:'synthetic-notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});await p.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('연구 1건'));await p.locator('#nbRecord').selectOption('synthetic-manual');assert.match(await p.locator('#nbOutput').innerText(),/사용자 지정 연구기간: 2024-01-02 ~ 2024-01-08/);
 await p.locator('#evtTab3').click();
 const study=p.locator('#mcStudy > details');if(!await study.evaluate(d=>d.open))await study.locator('summary').first().click();
 await p.locator('#mcConsent').check();
 const comparison={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:rows[40].date,horizon:5,thresholdPct:10,
  anchors:[{id,date},{id:'different',date:rows[20].date}],rules:[{indicatorId:'I10',direction:'increasing'}],
  risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic',unit:'points',maxAgeDays:100}],records:[]}};
 await p.locator('#mcFile').setInputFiles({name:'local-cases.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(comparison))});
 const conditions=p.locator('#mcConditions');await conditions.locator('summary').click({timeout:6000});
 const pick=conditions.locator('select').first();await pick.selectOption('1');assert.equal(await conditions.locator('button').count(),0);
 await pick.selectOption('0');await conditions.locator('select').last().selectOption('90');
 assert.match(await conditions.innerText(),/비교 보류/);
 await conditions.locator('button').click();const dialog=p.locator('#mcNoteDialog');
 assert.match(await dialog.innerText(),/synthetic local manual study/);
 await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
 await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();
 assert.equal(await conditions.locator('button').count(),0);
 await p.locator('#evtTab1').click();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 }finally{await c.close();}}
 }finally{await browser.close();}
});
