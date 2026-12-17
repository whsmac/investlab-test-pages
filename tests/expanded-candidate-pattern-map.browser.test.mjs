import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=[];let p=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<2400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:p,open:p*.99,high:p*1.01,low:p*.98});d.setUTCDate(d.getUTCDate()+1);}
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},BITU:{status:'unavailable'}}};
import {createCandidateReferences} from '../src/analysis/phase2-event-candidate-references.mjs';
import {discoverMAStructure} from '../src/analysis/phase2-ma-structure-events.mjs';
const localRows=rows.filter(r=>r.date<='2025-06-30'),through=localRows.at(-1).date,local={...data,asOf:through,series:{NDX:{...data.series.NDX,rows:localRows,count:localRows.length,last:through},BITU:{status:'unavailable'}}};
const candidates=discoverMAStructure(localRows,{ticker:'NDX',from:localRows.at(-80).date,to:through,periods:[5,10],pairs:[[5,10]],kinds:['ma-pair']}).events;
const json=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
test('pattern absolute-date maps show expanded candidates without changing similarity, legacy markers or historical cutoff',async()=>{
 const packet=await createCandidateReferences([{ticker:'NDX',through,profile:'synthetic MA pair',rows:localRows,candidates}]);assert.ok(candidates.length>0);
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const ctx=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'pattern-research.html');await p.locator('#file').setInputFiles(json('local.json',local));await p.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));await p.locator('#analyze').click();await p.waitForFunction(()=>document.getElementById('researchTab-compare').getAttribute('aria-selected')==='true');
 if(!await p.locator('#partialResearch').evaluate(e=>e.open))await p.locator('#partialResearch > summary').click();await p.locator('#partialLongMap svg').waitFor({state:'attached'});const matches=await p.locator('#matches').textContent();
 await p.locator('#researchTab-explore').click();if(!await p.locator('#researchMoreMaps').evaluate(e=>e.open))await p.locator('#researchMoreMaps > summary').click();
 await p.locator('#patternExpandedRefs > summary').click();await p.locator('#patternExpandedConsent').check();await p.locator('#patternExpandedFile').setInputFiles(json('refs.json',packet));
 const wait=s=>p.waitForFunction(s=>document.querySelector('#patternExpandedContext [data-expanded-context-status]')?.dataset.expandedContextStatus===s,s);
 await wait('observed-prefix-match');
 const markers=id=>p.locator('#'+id+' [data-pattern-expanded-event-layer] [data-history-event-marker]'),keys=id=>markers(id).evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.dataset.historyEventKeys))),list=p.locator('#patternExpandedContext [data-expanded-candidate]');
 const sorted=es=>es.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).map(e=>'NDX|'+e.id);
 assert.deepEqual(await keys('longChart'),sorted(candidates));assert.deepEqual(await keys('partialLongMap'),sorted(candidates));assert.deepEqual(await keys('partialRecentMap'),sorted(candidates.filter(e=>e.date>=localRows.at(-20).date)));assert.equal(await list.count(),candidates.length);assert.equal(await p.locator('#matches').textContent(),matches);
 const priorCases=await p.locator('#partialLongMap [data-case]').evaluateAll(ns=>ns.map(n=>[n.dataset.case,n.dataset.caseStart,n.getAttribute('aria-pressed')]));
 const date=localRows.at(-10).date,anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:data.source,calendar:data.calendar,data_as_of:through,first_observation:localRows[0].date,last_observation:through,observation_count:localRows.length,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'}]};
 await p.locator('#patternEventOverlay summary').first().click();await p.locator('#patternEventOverlay [data-event-consent]').check();await p.locator('#patternEventOverlay [data-event-file]').setInputFiles(json('anchor.json',anchor));await p.waitForFunction(()=>document.querySelector('#patternEventOverlay [data-event-status]').textContent.includes('1개 연결'));
 const legacy=p.locator('#longChart [data-pattern-legacy-event-layer] [data-history-event-marker]');assert.equal(await legacy.count(),1);
 await p.locator('#patternExpandedShow').uncheck();await wait('observed-prefix-match');assert.equal(await markers('longChart').count(),0);assert.equal(await legacy.count(),1);assert.equal(await list.count(),candidates.length);assert.deepEqual(await p.locator('#partialLongMap [data-case]').evaluateAll(ns=>ns.map(n=>[n.dataset.case,n.dataset.caseStart,n.getAttribute('aria-pressed')])),priorCases);
 await p.locator('#patternExpandedShow').check();await wait('observed-prefix-match');await markers('longChart').first().press('Enter');assert.ok(await p.locator('#patternExpandedContext details[data-expanded-candidate][open]').count()>0);
 await p.locator('#prevWindow').click();await wait('record-after-cutoff');assert.equal(await markers('longChart').count(),0);assert.equal(await list.count(),0);
 await p.locator('#researchTab-explore').click();await p.locator('#latestWindow').click();await wait('observed-prefix-match');assert.deepEqual(await keys('longChart'),sorted(candidates));
 await p.locator('#researchTab-explore').click();await p.locator('#patternExpandedConsent').uncheck();await p.waitForFunction(()=>document.getElementById('patternExpandedContext').hidden);assert.equal(await markers('longChart').count(),0);assert.equal(await p.locator('#historyChart [data-history-event-marker],#pathOverview [data-history-event-marker]').count(),0);assert.deepEqual(errors,[]);
 }finally{await ctx.close();}}}finally{await b.close();}
});
