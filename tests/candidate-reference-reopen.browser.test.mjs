import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('reference reopens only exact current candidate; mismatch and condition change clear links',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('ma-pair');await p.locator('#edStructureProfile').selectOption('all');
 await p.locator('#edCandidateRefs summary').click();const d=p.waitForEvent('download');await p.locator('#edCandidateRefsSave').click();const content=await readFile(await (await d).path());const packet=JSON.parse(content);
 const select=async buffer=>{await p.locator('#edCandidateRefsFile').setInputFiles({name:'ref.json',mimeType:'application/json',buffer});};
 await select(content);await p.waitForFunction(()=>document.querySelector('#edCandidateRefsImportStatus').textContent.includes('현재 로컬 후보 일치'));
 const id=packet.records[0].events.find(e=>e.id.includes('/')).id;await p.locator('#edCandidateRefsQuery').fill(id);
 const btn=p.locator('#edCandidateRefsMatches button');assert.equal(await btn.count(),1);assert.equal(await btn.first().getAttribute('data-candidate-ref-id'),id);await btn.click();assert.equal(await p.locator('#evtTab2').getAttribute('aria-selected'),'true');assert.match(await p.locator('#edDetailTitle').innerText(),new RegExp(id));
 await p.locator('#evtTab1').click();await p.locator('#edKind').selectOption('move');assert.equal(await p.locator('#edCandidateRefsMatches button').count(),0);await select(content);await p.waitForFunction(()=>document.querySelector('#edCandidateRefsImportStatus').textContent.includes('탐색 조건 불일치'));assert.equal(await p.locator('#edCandidateRefsMatches button').count(),0);
 const bad=structuredClone(packet);bad.records[0].recordDigest='0'.repeat(64);await select(Buffer.from(JSON.stringify(bad)));await p.waitForFunction(()=>document.querySelector('#edCandidateRefsImportStatus').textContent.includes('내용 지문 불일치'));assert.equal(await p.locator('#edCandidateRefsMatches button').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
