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
const all=discoverMAStructure(localRows,{ticker:'NDX',from:localRows[0].date,to:through,periods:[5,10],pairs:[[5,10]],kinds:['ma-pair']}).events.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
const recent=all.slice(-100),recentIds=new Set(recent.map(x=>x.id));
const json=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
test('more than 100 candidates: latest long list and independently scoped older selected case',async()=>{
 assert.ok(all.length>100);const packet=await createCandidateReferences([{ticker:'NDX',through,profile:'synthetic MA pair all candidates',rows:localRows,candidates:all}]);
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const ctx=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'pattern-research.html');await p.locator('#file').setInputFiles(json('local.json',local));await p.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));
 await p.locator('#caseCount').selectOption('20');await p.locator('#analyze').click();await p.waitForFunction(()=>document.getElementById('researchTab-compare').getAttribute('aria-selected')==='true');
 const cases=await p.locator('#matches tr').evaluateAll(ns=>ns.map(n=>[n.cells[1].textContent,n.cells[2].textContent]));
 const i=cases.findIndex(([a,b])=>all.some(e=>!recentIds.has(e.id)&&e.date>=a&&e.date<=b));assert.ok(i>=0,'fixture must have a selected candidate prior to overview cap');
 await p.locator('#topCases button').nth(i).click();const paired=await p.locator('#pairedDays tr').evaluateAll(ns=>ns.map(n=>[n.cells[0].textContent,n.cells[2].textContent]));const curr=new Set(paired.map(x=>x[0])),past=new Set(paired.map(x=>x[1]));assert.ok(all.some(e=>past.has(e.date)&&!recentIds.has(e.id)));const title=await p.locator('#caseTitle').textContent(),matches=await p.locator('#matches').textContent();
 await p.locator('#researchTab-explore').click();await p.locator('#patternExpandedRefs > summary').click();await p.locator('#patternExpandedConsent').check();await p.locator('#patternExpandedFile').setInputFiles(json('refs.json',packet));
 const wait=()=>p.waitForFunction(()=>document.querySelector('#patternExpandedContext [data-expanded-context-status]')?.dataset.expandedContextStatus==='observed-prefix-match');await wait();
 const list=p.locator('#patternExpandedContext [data-expanded-candidate]');assert.deepEqual(await list.evaluateAll(ns=>ns.map(n=>n.dataset.expandedCandidate)),recent.map(x=>x.id));
 const marker=id=>p.locator('#'+id+' [data-price-expanded-event-layer] [data-history-event-marker],#'+id+' [data-pattern-expanded-event-layer] [data-history-event-marker]');
 const keys=id=>marker(id).evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.dataset.historyEventKeys)));
 const scoped=set=>all.filter(e=>set.has(e.date)).map(e=>'NDX|'+e.id);assert.deepEqual(await keys('longChart'),recent.map(e=>'NDX|'+e.id));assert.deepEqual(await keys('technicalChart'),scoped(curr));assert.deepEqual(await keys('casePast'),scoped(past));assert.ok((await keys('casePast')).some(k=>!recentIds.has(k.slice(4))));
 await p.locator('#researchTab-compare').click();await p.locator('#openCasePopup').click();const old=marker('casePast');await old.first().press('Enter');const pop=p.locator('#expandedCandidatePopup');assert.equal(await pop.isVisible(),true);assert.ok(await pop.locator('[data-expanded-popup-ref]').count()>0);await pop.getByRole('button',{name:'닫기',exact:true}).click();await p.locator('#closeCasePopup').click();assert.equal(await p.locator('#caseTitle').textContent(),title);assert.equal(await p.locator('#matches').textContent(),matches);
 await p.locator('#researchTab-explore').click();await p.locator('#patternExpandedConsent').uncheck();await p.waitForFunction(()=>document.getElementById('patternExpandedContext').hidden);assert.equal(await marker('casePast').count(),0);assert.deepEqual(errors,[]);
 }finally{await ctx.close();}}}finally{await b.close();}
});
