import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('market and event tables keep columns and data, permit focused local scrolling',async()=>{
 const b=await chromium.launch();try{for(const width of [320,390,1280]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const origin='https://research.invalid',root=path.resolve('.'),writes=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(q.request().method()!=='GET'){writes.push(q.request().method());return q.abort();}if(u.origin!==origin)return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 async function check(id,cols,visible=true){
  const body=p.locator('#'+id),box=body.locator('xpath=ancestor::div[contains(@class,"research-table-scroll")][1]');
  assert.equal(await box.count(),1,id);assert.equal(await box.getAttribute('role'),'region');assert.equal(await box.getAttribute('tabindex'),'0');assert.equal(await box.getAttribute('aria-describedby'),id+'ScrollHint');assert.ok(await box.getAttribute('aria-label'));assert.equal(await box.locator('thead th').count(),cols);
  if(!visible)return;
  const before=await body.innerText();await box.focus();assert.equal(await box.evaluate(x=>document.activeElement===x),true);
  const sizes=await box.evaluate(x=>({font:parseFloat(getComputedStyle(x.querySelector('table')).fontSize),client:x.clientWidth,scroll:x.scrollWidth}));
  if(width<650){assert.ok(sizes.font>=16,id+JSON.stringify(sizes));assert.equal(await p.locator('#'+id+'ScrollHint').isVisible(),true);if(sizes.scroll>sizes.client){await box.evaluate(x=>x.scrollLeft=x.scrollWidth);assert.ok(await box.evaluate(x=>x.scrollLeft>0));}}
  assert.equal(await body.innerText(),before);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false,id);
 }
 await p.goto(origin+'/model-review.html#fixedHistoricalEvidence');await p.locator('#historyRows tr').last().waitFor();assert.equal(await p.locator('#historyRows tr').count(),2);assert.match(await p.locator('#historyRows').innerText(),/나스닥100 \(NDX\)\s+87\s+0 \/ 8/);await check('historyRows',6);await check('coverageRows',4);
 await p.goto(origin+'/market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});
 assert.equal(await p.locator('#edCountRows tr').count(),36);
 await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await check('edRows',6);await check('edHistoricalRows',6,false);await check('edCountRows',7,false);
 const button=p.locator('#edRows button').first();if(width<650){const s=await button.evaluate(x=>({font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height}));assert.ok(s.font>=17&&s.height>=48);}
 await button.click();assert.equal(await p.locator('#evtTab2').getAttribute('aria-selected'),'true');assert.equal(await p.locator('#edFollow tr').count(),6);assert.equal(await p.locator('#edRiskRows tr').count(),16);assert.equal(await p.locator('#edRiskIndicators tr').count(),40);assert.match(await p.locator('#edRiskStatus').innerText(),/독립 검증 0개/);
 await check('edHits',4,false);await check('edFollow',5);await check('edRiskRows',4);await check('edRiskIndicators',4,false);
 assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
