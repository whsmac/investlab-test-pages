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
const all=discoverMAStructure(localRows,{ticker:'NDX',from:localRows[0].date,to:through,periods:[5,10],pairs:[[5,10]],kinds:['ma-pair']}).events;
const json=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
test('expanded candidate detail on actual-date technical, selected case and follow-up charts; relative overlays unchanged',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const ctx=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await ctx.newPage(),errors=[];p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'pattern-research.html');await p.locator('#file').setInputFiles(json('local.json',local));await p.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));await p.locator('#analyze').click();await p.waitForFunction(()=>document.getElementById('researchTab-compare').getAttribute('aria-selected')==='true');
 const paired=await p.locator('#pairedDays tr').evaluateAll(ns=>ns.map(n=>[n.cells[0].textContent,n.cells[2].textContent]));assert.ok(paired.length>=20);
 const curr=new Set(paired.map(x=>x[0])),past=new Set(paired.map(x=>x[1])),pastEnd=paired.at(-1)[1];
 const followText=await p.locator('#caseFutureNote').textContent(),end=followText.match(/이후 (\d{4}-\d{2}-\d{2})까지/)[1];
 const follow=new Set(localRows.filter(r=>r.date>=pastEnd&&r.date<=end).map(r=>r.date));
 const candidates=all.filter(e=>curr.has(e.date)||past.has(e.date)||follow.has(e.date));assert.ok(candidates.some(e=>curr.has(e.date)));assert.ok(candidates.some(e=>past.has(e.date)));assert.ok(candidates.some(e=>follow.has(e.date)));
 const packet=await createCandidateReferences([{ticker:'NDX',through,profile:'synthetic MA pair selected date scopes',rows:localRows,candidates}]);const caseTitle=await p.locator('#caseTitle').textContent(),matches=await p.locator('#matches').textContent();
 await p.locator('#researchTab-explore').click();await p.locator('#patternExpandedRefs > summary').click();await p.locator('#patternExpandedConsent').check();await p.locator('#patternExpandedFile').setInputFiles(json('refs.json',packet));
 const wait=s=>p.waitForFunction(s=>document.querySelector('#patternExpandedContext [data-expanded-context-status]')?.dataset.expandedContextStatus===s,s);
 await wait('observed-prefix-match');
 const m=id=>p.locator('#'+id+' [data-price-expanded-event-layer] [data-history-event-marker],#'+id+' [data-tracker-expanded-event-layer] [data-history-event-marker]');
 const keys=id=>m(id).evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.dataset.historyEventKeys)));
 const sorted=set=>candidates.filter(e=>set.has(e.date)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id)).map(e=>'NDX|'+e.id);
 assert.deepEqual(await keys('technicalChart'),sorted(curr));
 for(const id of ['caseCurrent','caseActualCurrent'])assert.deepEqual(await keys(id),sorted(curr),id);
 for(const id of ['casePast','caseActualPast'])assert.deepEqual(await keys(id),sorted(past),id);
 assert.deepEqual(await keys('caseFuture'),sorted(follow));
 assert.equal(await p.locator('#historyChart [data-history-event-marker],#pathOverview [data-history-event-marker],#caseVolume [data-history-event-marker]').count(),0);
 await m('technicalChart').first().press('Enter');const pop=p.locator('#expandedCandidatePopup');assert.equal(await pop.isVisible(),true);assert.ok(await pop.locator('[data-expanded-popup-ref]').count()>0);assert.match(await pop.textContent(),/탐색조건·출처·당시 가용성은 미검증/);await pop.getByRole('button',{name:'닫기',exact:true}).click();
 await p.locator('#researchTab-compare').click();await p.locator('#openCasePopup').click();
 for(const [id,days] of [['caseCurrent',curr],['casePast',past],['caseActualCurrent',curr],['caseActualPast',past]]){
  if(width<=650)await p.locator('[data-case-chart-choice="'+(id.startsWith('caseActual')?'actual':'relative')+'"]').click();
  const view=p.locator('#'+id+' .event-range');
  const dates=[...days].sort();
  const selected=dates.find(d=>!candidates.some(c=>c.date===d))??dates.at(-1);
  await view.locator('input[type=date]').first().fill(selected);
  await view.locator('input[type=date]').last().fill(selected);
  await view.getByRole('button',{name:'기간 적용'}).click();
  assert.deepEqual(await keys(id),sorted(new Set([selected])),id);
  assert.equal(await p.locator('#matches').textContent(),matches);
  await view.getByRole('button',{name:'구간 되돌리기'}).click();
  assert.deepEqual(await keys(id),sorted(days),id);
 }
 if(width<=650)await p.locator('[data-case-chart-choice=relative]').click();
 await m('caseCurrent').first().press('Enter');assert.equal(await pop.isVisible(),true);await pop.getByRole('button',{name:'닫기',exact:true}).click();assert.equal(await p.locator('#casePopup').evaluate(d=>d.open),true);await p.locator('#closeCasePopup').click();assert.equal(await p.locator('#caseTitle').textContent(),caseTitle);assert.equal(await p.locator('#matches').textContent(),matches);
 await p.locator('#researchTab-explore').click();await p.locator('#patternExpandedShow').uncheck();await wait('observed-prefix-match');for(const id of ['technicalChart','caseCurrent','casePast','caseActualCurrent','caseActualPast','caseFuture'])assert.equal(await m(id).count(),0,id);assert.equal(await p.locator('#matches').textContent(),matches);
 await p.locator('#patternExpandedShow').check();await wait('observed-prefix-match');assert.deepEqual(await keys('caseFuture'),sorted(follow));await p.locator('#patternExpandedConsent').uncheck();await p.waitForFunction(()=>document.getElementById('patternExpandedContext').hidden);assert.equal(await m('caseFuture').count(),0);assert.deepEqual(errors,[]);
 }finally{await ctx.close();}}}finally{await b.close();}
});
