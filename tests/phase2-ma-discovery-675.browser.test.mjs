import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const periods=[5,10,20,50,60,120,200,240],rows=[...Array(260).fill(100),150,20].map((close,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close}));
const series=ticker=>({status:'ok',ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows});
// Synthetic-only values. The legacy transport validator requires these two literal schema labels; they are not actual provenance.
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:series('NDX'),SPX:series('SPX')}};
test('675: all 8 daily periods and all 28 structural pairs recalculate without another data load',async()=>{
 const b=await chromium.launch();try{for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:850}});try{
   await c.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'not found'});}});
   const page=await c.newPage();await page.goto(root+'market-inflection-research.html');await page.locator('#file').setInputFiles({name:'synthetic-only-ma.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await page.locator('#results').waitFor({state:'visible'});
   await page.locator('#edIndex').selectOption('NDX');await page.locator('#edListMonths').selectOption('36');await page.locator('#edKind').selectOption('daily-ma');await page.locator('#edMA').selectOption('all');
   const groups=()=>page.locator('[data-ma-confirm-group]').evaluateAll(rs=>rs.map(r=>[r.dataset.maConfirmGroup,Number(r.dataset.candidates),Number(r.dataset.eligible)]));
   assert.deepEqual(await groups(),periods.flatMap(p=>['up','down'].map(dir=>[p+'/'+dir,1,262-p])));
   await page.locator('#edMA').selectOption('240');assert.deepEqual(await groups(),[['240/up',1,22],['240/down',1,22]]);
   await page.locator('#edIndex').selectOption('SPX');assert.deepEqual(await groups(),[['240/up',1,22],['240/down',1,22]]);
   await page.locator('#edKind').selectOption('ma-pair');await page.locator('#edStructureProfile').selectOption('all');
   const pairs=await page.locator('[data-ma-pair]').evaluateAll(rs=>rs.map(r=>[r.dataset.maPair,Number(r.dataset.eligible),Number(r.cells[2].textContent),Number(r.cells[3].textContent)]));
   assert.deepEqual(pairs,periods.flatMap((a,i)=>periods.slice(i+1).map(z=>[a+'/'+z,262-z,1,1])));
   await page.locator('#edDirection').selectOption('up');assert.equal(await page.locator('#edRows button').count(),28);
   await page.locator('#edDirection').selectOption('down');assert.equal(await page.locator('#edRows button').count(),28);
  }finally{await c.close();}}
 }finally{await b.close();}
});
