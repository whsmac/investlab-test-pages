import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=[];let p=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<2400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:p,open:p*.99,high:p*1.01,low:p*.98});d.setUTCDate(d.getUTCDate()+1);}
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},BITU:{status:'unavailable'}}};

data.asOf=new Date(Date.parse(rows.at(-1).date)+2*86400000).toISOString().slice(0,10);
data.series.SPX={...data.series.NDX,ticker:'SPX',source_symbol:'^GSPC',rows:rows.slice(0,-3),last:rows.at(-4).date,count:rows.length-3};
// Optional local replay of the existing phase-one file. The default fixture needs no network access.
for(const width of [320,390,1280])test(width+' date editing preserves the committed result and returns to latest supplied observation',async()=>{
 const input=process.env.INVESTLAB_LOCAL_PATTERN_HISTORY?JSON.parse(await readFile(process.env.INVESTLAB_LOCAL_PATTERN_HISTORY,'utf8')):data;
 const b=await chromium.launch();
 try{
 const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage(),errors=[];
 page.setDefaultTimeout(8000);
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(root+'pattern-research.html');
 const field=id=>page.locator('#'+id);
 await page.locator('#advancedControls summary').first().click();
 await field('file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(input))});
 await page.waitForFunction(()=>!document.getElementById('windowStart').disabled);
 for(const ticker of ['NDX','SPX']){
  if(input.series[ticker]?.status!=='ok')continue;
  await field('symbol').selectOption(ticker);
  const prices=input.series[ticker].rows;
  const source=await field('source').textContent();
  assert.ok(source.includes('파일 기준일 '+input.asOf));
  assert.ok(source.includes(ticker+' 마지막 입력 관측일 '+prices.at(-1).date));
  const gap=(Date.parse(input.asOf)-Date.parse(prices.at(-1).date))/86400000;
  if(gap>0)assert.ok(source.includes('기준일보다 '+gap+'일 전'));
  if(!process.env.INVESTLAB_LOCAL_PATTERN_HISTORY){
   const previous=await field('limits').textContent();
   await field('windowStart').fill('2024-07-02');
   await field('windowEnd').fill('2024-07-05');
   assert.match(await field('windowStatus').textContent(),/4개 관측 · 예정 거래일 3일 · 휴장일 입력 1일 .*2024-07-04/);
   assert.equal(await field('limits').textContent(),previous);
  }
  const start=prices.at(-90).date,end=prices.at(-54).date;
  await field('windowStart').fill(start);await field('windowEnd').fill(end);
  assert.match(await field('windowStatus').textContent(),/날짜 편집 중/);
  await field('applyWindow').click();
  assert.ok((await field('limits').textContent()).includes(start+' ~ '+end));
  const old=await field('limits').textContent();
  const periods=field('patternPeriods').locator('button');
  assert.equal(await periods.count(),6);
  await field('windowStart').fill('2025-01-11');
  assert.ok(await periods.first().isDisabled());
  await field('applyWindow').click();
  assert.match(await field('windowStatus').textContent(),/주말/);
  assert.equal(await field('limits').textContent(),old);
  await field('windowEnd').fill(prices.at(-95).date);
  await field('applyWindow').click();
  assert.match(await field('windowStatus').textContent(),/변경하지 않았습니다/);
  assert.equal(await field('windowEnd').inputValue(),end);
  assert.equal(await field('limits').textContent(),old);
  await field('latestWindow').click();
  assert.equal(await field('windowStart').inputValue(),prices.at(-37).date);
  assert.equal(await field('windowEnd').inputValue(),prices.at(-1).date);
  assert.ok((await field('limits').textContent()).includes(prices.at(-1).date));
  assert.equal(await field('latestWindow').isDisabled(),true);
  await field('windowEnd').fill(end);
  assert.equal(await field('latestWindow').isEnabled(),true);
  await field('latestWindow').click();
  assert.equal(await field('windowEnd').inputValue(),prices.at(-1).date);
  assert.equal(await field('latestWindow').isDisabled(),true);
  await field('horizon').selectOption((await field('horizon').inputValue())==='5'?'10':'5');
  assert.equal(await field('latestWindow').isEnabled(),true);
  await field('latestWindow').click();
  assert.ok((await field('limits').textContent()).includes(prices.at(-37).date+' ~ '+prices.at(-1).date));
  assert.equal(await field('latestWindow').isDisabled(),true);
  assert.equal(await field('pastOutcomePanel').isHidden(),true);
  for(const [i,n] of [5,10,20,60,120,240].entries()){
   await periods.nth(i).click();
   assert.equal(await periods.nth(i).getAttribute('aria-pressed'),'true');
   assert.equal(await field('windowStart').inputValue(),prices.at(-n).date);
   assert.equal(await field('windowEnd').inputValue(),prices.at(-1).date);
   assert.ok((await field('limits').textContent()).includes(prices.at(-n).date+' ~ '+prices.at(-1).date));
  }
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
