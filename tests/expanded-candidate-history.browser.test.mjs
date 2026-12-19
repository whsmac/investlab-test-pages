import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';
import {chromium} from 'playwright';
import {discoverMAStructure} from '../src/analysis/phase2-ma-structure-events.mjs';
import {createCandidateReferences} from '../src/analysis/phase2-event-candidate-references.mjs';
const rows=[...Array(20).fill(100),110,120,125,130,135,130,90,85,80,75,70].map((close,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),close}));
const ticker='NDX',through=rows.at(-1).date;
const candidates=discoverMAStructure(rows,{ticker,from:rows[0].date,to:through,periods:[5,10],pairs:[[5,10]],gapThresholds:{5:[3]},slopeSessions:2,slopeFlatPct:0,sequenceSessions:5,failureSessions:5}).events;
const csv=rows=>({name:'history.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n'+rows.map(x=>x.date+','+x.close).join('\n'))});
const root='https://research.invalid/',site=path.resolve('.');
test('expanded references appear only on exact local long history prefix; cutoff and marker switch independent',async()=>{
 const packet=await createCandidateReferences([{ticker,through,profile:'synthetic MA discovery',rows,candidates}]);const json={name:'refs.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))};
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'long-risk-research.html');await p.locator('#lsTicker').selectOption('NDX');await p.locator('#lsDate').fill(through);
 await p.locator('#lhConsent').locator('xpath=ancestor::details[1]').locator('summary').click();await p.locator('#lhConsent').check();await p.locator('#lhSource').fill('synthetic local source');await p.locator('#lhFile').setInputFiles(csv(rows));await p.waitForFunction(()=>document.querySelector('#lhStatus').textContent.includes('출처: synthetic'));
 await p.locator('#lhExpandedRefs summary').first().click();await p.locator('#lhExpandedConsent').check();await p.locator('#lhExpandedFile').setInputFiles(json);await p.waitForFunction(()=>document.querySelector('#lhExpandedStatus').textContent.includes('입력 관측 접두부 일치'));
 const markers=p.locator('#lhChart [data-expanded-event-layer] [data-history-event-marker]'),list=p.locator('#lhExpandedList details[data-expanded-candidate]');
 assert.equal(await list.count(),candidates.length);assert.ok(await markers.count()>0);const keys=await markers.evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.dataset.historyEventKeys)));assert.ok(keys.every(k=>candidates.some(e=>'NDX|'+e.id===k)));
 await markers.first().click();assert.ok(await p.locator('#lhExpandedList details[data-expanded-candidate][open]').count()>0);await p.locator('#lhExpandedList details[data-expanded-candidate][open] [data-expanded-observation]').first().waitFor();assert.match(await p.locator('#lhExpandedList details[data-expanded-candidate][open] [data-expanded-observation]').first().textContent(),/입력 관측 종가/);
 const first=candidates.find(e=>e.date<through);assert.ok(first);const item=p.locator('#lhExpandedList details[data-expanded-candidate="'+first.id+'"]');await item.evaluate(n=>{n.open=true;});const follow=item.locator('[data-expanded-followup="1"]');await follow.waitFor({state:'attached'});assert.notEqual(await follow.getAttribute('data-follow-path'),'unclassified');assert.equal(await follow.getAttribute('data-status'),'observed');
 await p.locator('#lhExpandedShow').uncheck();assert.equal(await markers.count(),0);assert.equal(await list.count(),candidates.length);await p.locator('#lhExpandedShow').check();assert.ok(await markers.count()>0);
 await p.locator('#lsDate').fill(rows[10].date);await p.waitForFunction(()=>document.querySelector('#lhExpandedStatus').textContent.includes('참조 종료일이 현재 기준일 이후'));assert.equal(await markers.count(),0);assert.equal(await list.count(),0);
 await p.locator('#lsDate').fill(through);await p.waitForFunction(()=>document.querySelector('#lhExpandedStatus').textContent.includes('입력 관측 접두부 일치'));assert.ok(await markers.count()>0);
 await p.locator('#lhFile').setInputFiles(csv(rows.map((r,i)=>i?r:{...r,close:99})));await p.waitForFunction(()=>document.querySelector('#lhExpandedStatus').textContent.includes('관측 입력 지문 불일치'));assert.equal(await markers.count(),0);assert.equal(await list.count(),0);
 await p.locator('#lhExpandedConsent').uncheck();assert.equal(await markers.count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
