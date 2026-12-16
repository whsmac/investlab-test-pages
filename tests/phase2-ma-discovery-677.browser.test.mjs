import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const periods=[5,10,20,50,60,120,200,240],rows=[...Array(260).fill(100),150,151,20].map((close,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close}));
const series=ticker=>({status:'ok',ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows});
// Synthetic-only values. The legacy transport validator requires these two literal schema labels; they are not actual provenance.
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:series('NDX'),SPX:series('SPX')}};
test('677: local all-eight and custom sequence and failure windows, exact cohort accounting',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850}});try{
  await c.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'not found'});}});
  const page=await c.newPage();await page.goto(root+'market-inflection-research.html');await page.locator('#file').setInputFiles({name:'synthetic-only-ma-677.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await page.locator('#results').waitFor({state:'visible'});
  await page.locator('#edIndex').selectOption('NDX');await page.locator('#edListMonths').selectOption('36');await page.locator('#edKind').selectOption('ma-sequence');await page.locator('#edStructureProfile').selectOption('all');
  const ids=()=>page.locator('#edRows tr').evaluateAll(rs=>rs.map(r=>r.dataset.eventId));
  const setWindow=async(id,v)=>{await page.locator(id).fill(String(v));await page.locator('#edRun').click();};
  for(const n of [1,60]){await setWindow('#edSequenceWindow',n);assert.deepEqual(await ids(),['MAS-NDX-ma-sequence-'+periods.join('/')+'-'+rows[262].date+'-down','MAS-NDX-ma-sequence-'+periods.join('/')+'-'+rows[260].date+'-up']);}
  await page.locator('#edStructureProfile').selectOption('custom');for(const p of [5,240])await page.locator('#edStructurePeriods input[value="'+p+'"]').check();for(const p of [20,50,120,200])await page.locator('#edStructurePeriods input[value="'+p+'"]').uncheck();
  assert.deepEqual(await ids(),['MAS-NDX-ma-sequence-5/240-'+rows[262].date+'-down','MAS-NDX-ma-sequence-5/240-'+rows[260].date+'-up']);
  await page.locator('#edStructureProfile').selectOption('all');await page.locator('#edKind').selectOption('ma-failure');
  const cohorts=()=>page.locator('[data-failure-cohort]').evaluateAll(rs=>rs.map(r=>[r.dataset.failureCohort,...Array.from(r.cells).slice(1,7).map(c=>Number(c.textContent))]));
  await setWindow('#edFailureWindow',1);assert.equal((await ids()).length,0);assert.deepEqual(await cohorts(),periods.flatMap(p=>[[p+'/up',1,0,1,0,0,1],[p+'/down',1,0,0,1,0,0]]));
  await setWindow('#edFailureWindow',2);assert.equal((await ids()).length,8);assert.deepEqual(await cohorts(),periods.flatMap(p=>[[p+'/up',1,1,0,0,0,1],[p+'/down',1,0,0,1,0,0]]));
  await page.locator('#edIndex').selectOption('SPX');assert.equal((await ids()).length,8);assert.ok((await ids()).every(id=>id.startsWith('MAS-SPX-ma-failure-')));
 }finally{await c.close();}}finally{await b.close();}
});
