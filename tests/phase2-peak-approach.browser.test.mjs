import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const prices=[...Array(100).fill(100),93,94,95,96,97,98,98.2,98.4,98.6,98.8,99,90,89,95,91,89,88,100];
const rows=prices.map((close,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('pre-correction approaches remain distinct from rebound cases on narrow and desktop screens',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width===320});try{
 const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await p.locator('#results').waitFor({state:'visible'});
 await p.locator('#edKind').selectOption('peak-rebound',{timeout:7000});
 const study=p.locator('[data-approaches="NDX"]');
 await study.waitFor({state:'attached',timeout:7000});
 await study.evaluate(el=>{for(let x=el;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true;});
 await study.locator('details > summary').click({timeout:7000});
 assert.match(await study.innerText(),/1관측일 · 둔화 1[/]/);
 assert.match(await study.innerText(),/20관측일 · 둔화 비교 보류/);
 assert.match(await study.innerText(),/고점 .*직전 .*최근/);
 const retest=p.locator('[data-peak-retest="NDX"]');
 await retest.locator('summary').click({timeout:7000});
 assert.match(await retest.innerText(),/재접근 1건 · 초과 0건 · 동률 0건 · 저점 재이탈 1건/);
 assert.ok((await retest.innerText()).includes(rows[113].date));
 const lead=p.locator('[data-failure-timing="NDX"]');
 await lead.locator('summary').click({timeout:7000});
 assert.match(await lead.innerText(),/저점 재이탈 1건 중 사전 후보 없음 0건/);
 assert.match(await lead.innerText(),/1관측일 이내 · 재이탈 0 · 회복 0 · 둘 다 없음 1/);
 assert.match(await lead.innerText(),/3관측일 이내 · 재이탈 1/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
