import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {createCandidateReferences} from '../src/analysis/phase2-event-candidate-references.mjs';
const origin='https://research.invalid',site=path.resolve('.');
const rows=[];let price=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<1900;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);price*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:price,open:price*.99,high:price*1.01,low:price*.98});d.setUTCDate(d.getUTCDate()+1);}
const source='Yahoo Finance unofficial chart endpoint',calendar='XNYS exchange_calendars 4.11.1 (US session proxy)',asOf=rows.at(-1).date;
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source,calendar,asOf,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:asOf,rows},BITU:{status:'unavailable'}}};
const json=(name,obj)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
const i=1536,dt=n=>rows[i+n].date;
const packet=(ticker,mode,events)=>({format:'INVESTLAB_EVENT_ANCHORS_V1',ticker,mode,source,calendar,data_as_of:asOf,first_observation:rows[0].date,last_observation:asOf,observation_count:rows.length,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events});
const decline=(ticker,offsets)=>packet(ticker,'decline',offsets.map(n=>({id:'DD-'+dt(n),observation_date:dt(n),context_cutoff_date:dt(n),kind:'decline'})));
const week=packet('NDX','weekly',[{id:'MA-'+dt(2),observation_date:dt(2),context_cutoff_date:dt(5),kind:'weekly_below'},{id:'MA-'+dt(19),observation_date:dt(19),context_cutoff_date:dt(21),kind:'weekly_above'}]);
const refs=async(through,offsets)=>createCandidateReferences([{ticker:'NDX',through:dt(through),rows:rows.filter(r=>r.date<=dt(through)),profile:'synthetic verification only',candidates:offsets.map(n=>({id:'EVT-NDX-up-'+dt(n),ticker:'NDX',date:dt(n),kind:'move',direction:'up'}))}]);
const key=(n,p='DD-')=>'NDX|'+p+dt(n),expandedKey=n=>key(n,'EVT-NDX-up-');
const keys=loc=>loc.evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.dataset.historyEventKeys)).sort());
const sort=a=>a.slice().sort();
test('820 revealed and frozen observed paths share scoped event markers without revealing future research or changing curves',async()=>{
 const futureRefs=await refs(20,[-1,1,20]),earlierRefs=await refs(5,[1,4,5]),b=await chromium.launch();try{for(const width of [1280,320]){
 const ctx=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET')return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'not found'});}});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/pattern-research.html');
 await p.locator('#file').setInputFiles(json('synthetic.json',data));await p.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));
 if(!await p.locator('#advancedControls').evaluate(e=>e.open))await p.locator('#advancedControls > summary').click();
 await p.locator('#method').selectOption('price');await p.locator('#horizon').selectOption('20');const setRange=async(n)=>{await p.locator('#windowStart').fill(dt(n-36));await p.locator('#windowEnd').fill(dt(n));await p.locator('#applyWindow').click();await p.locator('#researchAllView').click();};
 await setRange(0);
 const open=async id=>{const q=p.locator('#'+id);if(!await q.evaluate(e=>e.open))await q.locator(':scope > summary').click();};
 await open('patternTracking');await p.locator('#freezePattern').click();assert.match(await p.locator('#trackingStatus').textContent(),/최초 기록/);
 await open('frozenPathReview');await p.locator('#reviewFrozenPath').click();assert.equal(await p.locator('#frozenPathChart svg').count(),0);
 const legacy=p.locator('#patternEventOverlay'),ex=p.locator('#patternExpandedInput');
 await legacy.locator('summary').first().click();await legacy.locator('[data-event-consent]').check();
 await legacy.locator('[data-event-file]').setInputFiles([json('ndx.json',decline('NDX',[-1,0,1,4,20,21])),json('spx.json',decline('SPX',[1,4,20])),json('weekly.json',week)]);
 await p.waitForFunction(()=>document.querySelector('#patternEventOverlay [data-event-status]').textContent.includes('3개 연결'));
 await open('patternExpandedRefs');await ex.locator('#patternExpandedConsent').check();await ex.locator('#patternExpandedFile').setInputFiles(json('future-ref.json',futureRefs));await p.waitForFunction(()=>document.getElementById('patternExpandedStatus').textContent.includes('후보 참조 연결'));
 const mainKeys=()=>legacy.locator('[data-history-event-key]').evaluateAll(ns=>ns.map(n=>n.dataset.historyEventKey).sort());
 assert.deepEqual(await mainKeys(),sort([key(-1),key(0)]));assert.equal(await p.locator('#actualOutcomeChart svg').count(),0);
 await open('researchHistoricOutcome');await p.locator('#revealOutcome').click();
 const past=p.locator('#actualOutcomeChart'),old=past.locator('[data-tracker-historical-layer] [data-history-event-marker]'),alt=past.locator('[data-tracker-expanded-event-layer] [data-history-event-marker]');
 await alt.first().waitFor({state:'attached'});assert.deepEqual(await keys(old),sort([key(1),key(2,'MA-'),key(4),key(20)]));assert.deepEqual(await keys(alt),sort([expandedKey(1),expandedKey(20)]));assert.deepEqual(await mainKeys(),sort([key(-1),key(0)]));
 const pathData=await past.locator('path[data-series]').evaluateAll(ns=>ns.map(n=>[n.dataset.series,n.getAttribute('d')]));assert.ok(pathData.length===2&&pathData[0][1]);
 await old.first().press('Enter');const pop=p.locator('#linkedEventPopup');assert.ok((await pop.locator('[data-popup-event-key]').evaluateAll(ns=>ns.map(n=>n.dataset.popupEventKey))).includes(key(1)));await pop.getByRole('button',{name:'닫기',exact:true}).click();
 await alt.first().press('Enter');const ap=p.locator('#expandedCandidatePopup');assert.ok((await ap.locator('[data-expanded-popup-ref]').evaluateAll(ns=>ns.map(n=>n.dataset.expandedPopupRef))).includes(expandedKey(1)));await ap.getByRole('button',{name:'닫기',exact:true}).click();
 await legacy.locator('[data-event-show-markers]').uncheck();assert.equal(await old.count(),0);assert.deepEqual(await keys(alt),sort([expandedKey(1),expandedKey(20)]));await legacy.locator('[data-event-show-markers]').check();assert.deepEqual(await keys(old),sort([key(1),key(2,'MA-'),key(4),key(20)]));
 await ex.locator('#patternExpandedShow').uncheck();await p.waitForFunction(()=>!document.querySelector('#actualOutcomeChart [data-tracker-expanded-event-layer] [data-history-event-marker]'));await ex.locator('#patternExpandedShow').check();await alt.first().waitFor({state:'attached'});assert.deepEqual(await past.locator('path[data-series]').evaluateAll(ns=>ns.map(n=>[n.dataset.series,n.getAttribute('d')])),pathData);
 await setRange(4);assert.equal(await past.locator('svg').count(),0);await open('patternTracking');await open('frozenPathReview');await p.locator('#reviewFrozenPath').click();
 const frozen=p.locator('#frozenPathChart'),fo=frozen.locator('[data-tracker-historical-layer] [data-history-event-marker]'),fa=frozen.locator('[data-tracker-expanded-event-layer] [data-history-event-marker]');
 assert.deepEqual(await keys(fo),sort([key(1),key(4)]));assert.equal(await fa.count(),0);
 await setRange(6);await open('patternTracking');await open('frozenPathReview');await p.locator('#reviewFrozenPath').click();assert.deepEqual(await keys(fo),sort([key(1),key(2,'MA-'),key(4)]));
 await ex.locator('#patternExpandedFile').setInputFiles(json('earlier-ref.json',earlierRefs));await fa.first().waitFor({state:'attached'});assert.deepEqual(await keys(fa),sort([expandedKey(1),expandedKey(4),expandedKey(5)]));
 const frozenData=await frozen.locator('path[data-series]').evaluateAll(ns=>ns.map(n=>[n.dataset.series,n.getAttribute('d')]));
 await legacy.locator('[data-event-consent]').uncheck();assert.equal(await fo.count(),0);assert.deepEqual(await keys(fa),sort([expandedKey(1),expandedKey(4),expandedKey(5)]));
 await ex.locator('#patternExpandedConsent').uncheck();assert.equal(await fa.count(),0);assert.deepEqual(await frozen.locator('path[data-series]').evaluateAll(ns=>ns.map(n=>[n.dataset.series,n.getAttribute('d')])),frozenData);
 await p.locator('#clearPattern').click();assert.equal(await frozen.locator('svg').count(),0);assert.deepEqual(errors,[]);
 }finally{await ctx.close();}}}finally{await b.close();}
});
