import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const periods=[5,10,20,50,60,120,200,240];
const makeRows=(prices,start)=>prices.map((close,i)=>({date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),close}));
const fixture=rows=>{const series=ticker=>({status:'ok',ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows});
 // Synthetic values only. The two source/calendar literal labels below are required by the legacy transport validator, not verified provenance.
 return {format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:series('NDX'),SPX:series('SPX')}};};
async function load(c,rows){await c.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();await page.goto(root+'market-inflection-research.html');await page.locator('#file').setInputFiles({name:'synthetic-only-ma-679.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture(rows)))});await page.locator('#results').waitFor({state:'visible'});await page.locator('#edIndex').selectOption('NDX');await page.locator('#edListMonths').selectOption('600');return page;}
test('679: per-period actual observed duration and censored lower bound in local detail and summary',async()=>{
 const d=makeRows([...Array(250).fill(100),...Array.from({length:90},(_,i)=>95-i/2),120,121],'2024-01-01');
 const b=await chromium.launch();try{for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:850}});try{const p=await load(c,d);await p.locator('#edKind').selectOption('daily-ma');await p.locator('#edMA').selectOption('all');
   const gs=await p.locator('[data-ma-confirm-group]').evaluateAll(rs=>rs.map(r=>[r.dataset.maConfirmGroup,Number(r.dataset.durationEnded),Number(r.dataset.durationCensored),r.dataset.medianEndedDuration]));
   assert.deepEqual(gs,periods.flatMap(n=>[[n+'/up',0,1,''],[n+'/down',1,0,'90']]));
   await p.locator('#edRows tr[data-event-id="MA-NDX-5-'+d[250].date+'-down"] button').click();
   const ended=p.locator('#edHits [data-ma-duration="ended"]');if(!await ended.isVisible())await p.getByText('기준별 충족일 / 후속 유지 확인',{exact:true}).click();assert.equal(await ended.getAttribute('data-observed-sessions'),'90');assert.match(await ended.innerText(),/종료 확인/);assert.match(await p.locator('#edHits').innerText(),/최초 유지 종료/);
   await p.locator('#evtTab1').click();await p.locator('#edRows tr[data-event-id="MA-NDX-5-'+d[340].date+'-up"] button').click();
   const censored=p.locator('#edHits [data-ma-duration="right-censored"]');if(!await censored.isVisible())await p.getByText('기준별 충족일 / 후속 유지 확인',{exact:true}).click();assert.equal(await censored.getAttribute('data-observed-sessions'),'2');assert.match(await censored.innerText(),/2관측점 이상.*종료 미확인/s);
  }finally{await c.close();}}
 }finally{await b.close();}
});
test('679: existing range presets and explicit period expand all six MA structure kinds independently of graph/list range',async()=>{
 const prices=[...Array(260).fill(100),150,151,20,...Array(79).fill(20)],blocks=['2001-01-01','2016-01-01','2020-01-01','2024-01-01'].map(y=>makeRows(prices,y)),d=blocks.flat();
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850}});try{
  const p=await load(c,d);assert.equal(await p.locator('#edScopeMonths').inputValue(),'36');const count=async()=>Number((await p.locator('#edSummary').innerText()).match(/이평 구조 후보 (\d+)건/)[1]);
  for(const kind of ['ma-pair','ma-sequence','ma-failure','ma-slope','ma-order','ma-gap']){
   await p.locator('#edScopeMonths').selectOption('36');await p.locator('#edKind').selectOption(kind);const n=await count();assert.ok(n>0,kind);
   for(const [scope,mult] of [['60',2],['120',3],['600',4]]){await p.locator('#edScopeMonths').selectOption(scope);assert.equal(await count(),n*mult,kind);}
  }
  await p.locator('#edKind').selectOption('ma-pair');const all=await count();await p.locator('#edChartMonths').selectOption('1');await p.locator('#edListMonths').selectOption('1');assert.equal(await count(),all);assert.equal(await p.locator('#edScopeMonths').inputValue(),'600');
  await p.locator('#edListMonths').selectOption('600');await p.locator('#edScopeMonths').selectOption('custom');await p.locator('#edCustomFrom').fill(blocks[2][260].date);await p.locator('#edCustomTo').fill(blocks[2][262].date);await p.locator('#edRun').click();
  assert.equal(await count(),2);assert.match(await p.locator('#edScope').innerText(),/이평 구조·고점·복합 연구는 지정 종료일까지/);const dates=await p.locator('#edHistoricalRows tr button').allTextContents();assert.deepEqual(dates,[blocks[2][260].date,blocks[2][260].date]);
  await p.locator('#edScopeMonths').selectOption('36');assert.equal(await count(),all/4);assert.equal(await p.locator('#edCustomRange').isVisible(),false);
 }finally{await c.close();}}finally{await b.close();}
});
