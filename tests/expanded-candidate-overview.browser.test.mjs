import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {discoverMAStructure} from '../src/analysis/phase2-ma-structure-events.mjs';
import {createCandidateReferences} from '../src/analysis/phase2-event-candidate-references.mjs';
const origin='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:100+Math.round(10*Math.sin(i/4))+i}));
const spx=rows.map(r=>({...r,close:r.close*2})),through=rows.at(-1).date;
const context=(ticker,rows)=>({ticker,through,profile:'synthetic MA research',rows,candidates:discoverMAStructure(rows,{ticker,from:rows[0].date,to:through,periods:[5,10],pairs:[[5,10]],kinds:['ma-pair']}).events});
const contexts=[context('NDX',rows),context('SPX',spx)];
const makeData=(ndx=rows)=>({format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:through,requestedFrom:rows[0].date,database_writes:0,series:Object.fromEntries([['NDX',ndx,'^NDX'],['SPX',spx,'^GSPC']].map(([ticker,s,source_symbol])=>[ticker,{status:'ok',ticker,source_symbol,priceBasis:'index_close',count:s.length,first:s[0].date,last:s.at(-1).date,rows:s}]))});
const json=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
test('overview independently checks both complete prefixes and visible cutoff, preserves legacy layer and price chart',async()=>{
 const packet=await createCandidateReferences(contexts);assert.ok(contexts.every(c=>c.candidates.length>0));
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(origin).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'market-research-overview.html');
 await p.locator('#overviewPeriod').selectOption('12');await p.locator('#priceFile').setInputFiles(json('history.json',makeData()));await p.locator('#chartNDX svg').waitFor();
 await p.locator('#oeExpandedRefs > summary').click();await p.locator('#oeExpandedConsent').check();await p.locator('#oeExpandedFile').setInputFiles(json('refs.json',packet));
 const status=t=>p.locator('#oeExpandedList'+t+' [data-expanded-context-status]'),markers=t=>p.locator('#chart'+t+' [data-tracker-historical-layer] [data-history-event-marker]'),list=t=>p.locator('#oeExpandedList'+t+' [data-expanded-candidate]');
 async function waitStatus(t,s){await p.waitForFunction(({t,s})=>document.querySelector('#oeExpandedList'+t+' [data-expanded-context-status]')?.dataset.expandedContextStatus===s,{t,s});}
 for(const t of ['NDX','SPX']){await waitStatus(t,'observed-prefix-match');const expected=contexts.find(x=>x.ticker===t).candidates;assert.equal(await list(t).count(),expected.length);assert.ok(await markers(t).count()>0);const keys=await markers(t).evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.dataset.historyEventKeys)));assert.equal(new Set(keys).size,expected.length);}
 const graph=p.locator('#chartNDX .event-range'),dates=graph.locator('input[type=date]'),before=await dates.last().inputValue();
 const legacy={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:makeData().source,calendar:makeData().calendar,data_as_of:through,first_observation:rows[0].date,last_observation:through,observation_count:rows.length,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2020-04-05',observation_date:'2020-04-05',context_cutoff_date:'2020-04-05',kind:'decline'}]};
 await p.locator('#oePanel > summary').click();await p.locator('#oeConsent').check();await p.locator('#oeFile').setInputFiles(json('legacy.json',legacy));await p.waitForFunction(()=>document.querySelector('#oeStatus').textContent.includes('1개 연결'));await waitStatus('NDX','observed-prefix-match');
 const old=p.locator('#chartNDX [data-event-marker-button="2020-04-05"]');assert.equal(await old.count(),1);
 await p.locator('#oeShowMarkers').uncheck();assert.equal(await old.isVisible(),false);assert.equal(await markers('NDX').first().isVisible(),true);await p.locator('#oeShowMarkers').check();
 await markers('NDX').first().press('Enter');assert.ok(await p.locator('#oeExpandedListNDX details[data-expanded-candidate][open]').count()>0);
 await p.locator('#oeExpandedShow').uncheck();await waitStatus('NDX','observed-prefix-match');assert.equal(await markers('NDX').count(),0);assert.equal(await list('NDX').count(),contexts[0].candidates.length);assert.equal(await old.isVisible(),true);assert.equal(await dates.last().inputValue(),before);
 await p.locator('#oeExpandedShow').check();await waitStatus('NDX','observed-prefix-match');assert.ok(await markers('NDX').count()>0);
 await dates.last().fill(rows[80].date);await graph.getByRole('button',{name:'기간 적용',exact:true}).click();await waitStatus('NDX','record-after-cutoff');assert.equal(await list('NDX').count(),0);assert.equal(await markers('NDX').count(),0);assert.equal(await status('SPX').getAttribute('data-expanded-context-status'),'observed-prefix-match');
 await graph.getByRole('button',{name:'초기 기간'}).click();await waitStatus('NDX','observed-prefix-match');assert.ok(await markers('NDX').count()>0);
 await p.locator('#priceFile').setInputFiles(json('changed.json',makeData(rows.map((r,i)=>i?r:{...r,close:r.close+1}))));await waitStatus('NDX','prefix-mismatch');await waitStatus('SPX','observed-prefix-match');assert.equal(await markers('NDX').count(),0);
 await p.locator('#oeExpandedConsent').uncheck();await p.waitForFunction(()=>document.getElementById('oeExpandedListSPX').hidden);assert.equal(await markers('SPX').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
