import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const rows=Array.from({length:220*7},(_,i)=>({date:new Date(Date.UTC(2020,0,6+i)).toISOString().slice(0,10),close:i<1407?100:i<1442?75:125}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('845 specialist decline/surge/weekly display controls remap exact anchors without altering research',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390,serviceWorkers:'block'});try{
 const origin='https://research.invalid',site=path.resolve('.'),errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await p.locator('#results').waitFor({state:'visible'});
 for(const mode of ['decline','surge','weekly']){
  await p.locator('#mode').selectOption(mode);await p.locator('#detail').waitFor({state:'visible'});
  const chart=p.locator('#chart .event-range'),from=chart.locator('input[type=date]').first(),to=chart.locator('input[type=date]').last(),detail=chart.locator('.event-range-surface p[aria-live="polite"]');
  if(width<=390){const sizes=await chart.locator('.event-range-controls label,.event-range-controls input,.event-range-controls select,:scope > .buttons > button,:scope > label > input').evaluateAll(nodes=>nodes.map(n=>({tag:n.tagName,font:parseFloat(getComputedStyle(n).fontSize),h:n.getBoundingClientRect().height,visible:n.getBoundingClientRect().width>0})));assert.ok(sizes.length>=9);for(const s of sizes){assert.ok(s.visible);assert.ok(s.font>=17,JSON.stringify(s));if(s.tag!=='LABEL')assert.ok(s.h>=48,JSON.stringify(s));}}
  const originalStart=await from.inputValue(),originalEnd=await to.inputValue();assert.ok(originalStart<originalEnd);
  const anchor=(await detail.textContent()).slice(0,10);assert.ok(anchor>=originalStart&&anchor<=originalEnd);
  const invariant=async()=>Promise.all(['#summary','#title','#dates','#stages','#limits','#events','#edScope','#edSummary'].map(id=>p.locator(id).textContent()));
  assert.match(await p.locator('#status').textContent(),/나스닥100 \(NDX\)/);const before=await invariant();const initialMarkers=await chart.locator('[data-event-marker]').count();assert.ok(initialMarkers>0);
  const choose=async(a,z)=>{await from.fill(a);await to.fill(z);await chart.getByRole('button',{name:'기간 적용'}).click();};
  await choose(anchor,anchor);assert.equal(await from.inputValue(),anchor);assert.equal(await to.inputValue(),anchor);assert.match(await chart.getByRole('status').textContent(),/1 사례 입력 관측점/);assert.ok((await detail.textContent()).startsWith(anchor));assert.ok(await chart.locator('[data-event-marker]').count()>=1);
  const other=originalEnd!==anchor?originalEnd:originalStart;await choose(other,other);assert.ok((await detail.textContent()).startsWith(other));assert.equal(await chart.locator('[data-event-marker="T=0"],[data-event-marker="교차 관측"]').count(),0);
  assert.deepEqual(await invariant(),before);
  await chart.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await from.inputValue(),originalStart);assert.equal(await to.inputValue(),originalEnd);assert.ok((await detail.textContent()).startsWith(anchor));assert.equal(await chart.locator('[data-event-marker]').count(),initialMarkers);
  await chart.getByRole('button',{name:'확대 +',exact:true}).click();assert.ok(Number(await chart.locator('input[type=range]').getAttribute('max'))>0);
  await chart.locator('input[type=range]').fill(await chart.locator('input[type=range]').getAttribute('max'));assert.equal(await to.inputValue(),originalEnd);
  await chart.getByRole('button',{name:'초기 기간'}).click();assert.deepEqual(await invariant(),before);
  await p.locator('#specialistShowMarkers').uncheck();assert.equal(await chart.locator('[data-marker-symbol]:visible').count(),0);await chart.getByRole('button',{name:'확대 +',exact:true}).click();assert.equal(await chart.locator('[data-marker-symbol]:visible').count(),0);await p.locator('#specialistShowMarkers').check();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }
 await p.locator('#ticker').selectOption('SPX');assert.equal(await p.locator('#chart .event-range').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
