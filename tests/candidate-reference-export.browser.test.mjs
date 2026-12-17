import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
import {readCandidateReferences} from '../src/analysis/phase2-event-candidate-references.mjs';
test('expanded reference export is local and distinct from checkpoint, desktop and mobile',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 assert.equal(await p.locator('#edCandidateRefsSave').isDisabled(),true);
 await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('ma-pair');await p.locator('#edStructureProfile').selectOption('all');
 await p.locator('#edCandidateRefs summary').click();const pending=p.waitForEvent('download');await p.locator('#edCandidateRefsSave').click();const dl=await pending;assert.equal(dl.suggestedFilename(),'investlab-event-candidate-references.json');
 const packet=JSON.parse(await readFile(await dl.path())),parsed=await readCandidateReferences(packet);
 assert.ok(parsed.records.some(r=>r.events.some(e=>e.kind==='ma-pair'&&e.id.includes('/'))));
 assert.match(await p.locator('#edCandidateRefsStatus').innerText(),/서버 전송 없음/);
 await p.locator('#edScopeMonths').selectOption('12');assert.equal(await p.locator('#edCandidateRefsSave').isDisabled(),true);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
