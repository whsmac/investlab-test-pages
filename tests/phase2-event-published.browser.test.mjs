import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=[];let p=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<2400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:p,open:p*.99,high:p*1.01,low:p*.98});d.setUTCDate(d.getUTCDate()+1);}
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},BITU:{status:'unavailable'}}};

data.asOf=new Date(Date.parse(rows.at(-1).date)+2*86400000).toISOString().slice(0,10);
data.series.SPX={...data.series.NDX,ticker:'SPX',source_symbol:'^GSPC',rows:rows.slice(0,-3),last:rows.at(-4).date,count:rows.length-3};
import {eventPeriodStart} from '../src/analysis/phase2-event-discovery.mjs';
const input=process.env.INVESTLAB_LOCAL_PATTERN_HISTORY?JSON.parse(await readFile(process.env.INVESTLAB_LOCAL_PATTERN_HISTORY,'utf8')):data;
async function visit(width,serve,check,hash=''){
 const b=await chromium.launch();
 try{
  const p=await b.newPage({viewport:{width,height:850}}),errors=[],external=[];
  p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
  let count=0;
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==new URL(root).origin){external.push(u.origin);return r.abort();}
   if(u.pathname==='/research/public-price-history.json')return serve(r,++count);
   const file=path.resolve(site,u.pathname.slice(1));
   if(!file.startsWith(site+path.sep))return r.abort();
   try{return await r.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':'text/javascript; charset=utf-8'});}
   catch{return r.fulfill({status:404});}
  });
  await p.goto(root+'market-inflection-research.html'+hash,{waitUntil:'domcontentloaded'});
  await check(p,()=>count);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await b.close();}
}
for(const w of [320,390,1280])test(w+' auto focus follows both last closes, not the publication date',()=>visit(w,r=>r.fulfill({json:input}),async(p,count)=>{
 await p.locator('#eventPublished').filter({hasText:'자동 연결'}).waitFor({state:'attached'});
 assert.equal(count(),1);
 assert.equal(await p.locator('#edScopeMonths').inputValue(),'36');
 for(const k of ['NDX','SPX']){
  const s=input.series[k],el=p.locator('[data-focus-index="'+k+'"]');
  assert.equal(await el.getAttribute('data-focus-to'),s.last);
  assert.equal(await el.getAttribute('data-focus-from'),eventPeriodStart(s.last,36));
  assert.ok(Number(await el.getAttribute('data-focus-count'))>650);
  const sessions=p.locator('[data-session-moves="'+k+'"]');
  await sessions.locator(':scope > summary').click();
  assert.match(await sessions.innerText(),/거래일 종가 누락/);
  assert.deepEqual(await sessions.locator('[data-session-window]').evaluateAll(nodes=>nodes.map(n=>n.dataset.sessionWindow)),['1','3','5','10','20']);
 }
 assert.ok(await p.locator('#edRows button').count()>0);
 const cross=p.locator('#edIndexReversals');
 await cross.locator('summary').click();
 await cross.locator('select').selectOption('follow');
 assert.match(await cross.innerText(),/나스닥100 · 완결.*S&P500 · 완결.*충족 방향 일치.*공통 종가/s);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await cross.locator('summary').click();
 const coverage=p.locator('[data-move-coverage="NDX"]');
 await coverage.locator('summary').click();
 assert.match(await coverage.innerText(),/계산 가능.*첫 계산일.*조건 충족.*초기 이력 부족.*공백 후 이력 부족/s);
 await coverage.locator('summary').click();
 const study=p.locator('[data-prior-declines="NDX"]');
 await study.locator('summary').first().click();
 await study.locator('select').selectOption('11');
 assert.equal(await study.locator('option').count(),12);
 assert.match(await study.innerText(),/대조군 중 오경보.*선행 하락 중 오경보.*급락 중 미탐/);
 await study.locator('summary').first().click();
 for(const ticker of ['NDX','SPX']){
  const history=p.locator('[data-recent-history="'+ticker+'"]');
  assert.equal(await history.locator('select').count(),0);
  await history.locator(':scope > summary').click();
  await history.locator('select').waitFor({state:'visible',timeout:6000});
  assert.ok((await history.innerText()).includes(input.series[ticker].last));
  const initial=await history.locator('[data-history-case]').count();
  assert.ok(initial>0);
  await history.locator('select').selectOption('same');
  assert.equal(await history.locator('[data-history-case]:not([data-equal="3"])').count(),0);
  await history.locator('select').selectOption('all');
  assert.equal(await history.locator('[data-history-case]').count(),initial);
  assert.equal(await history.evaluate(el=>el.scrollWidth>el.clientWidth+4),false);
  await history.locator(':scope > summary').click();
 }
 assert.equal(count(),1);
 const panel=p.locator('[data-move-reversals="NDX"]');
 await panel.locator(':scope > summary').click();
 assert.match(await panel.innerText(),/일시 반등 후 저점 이탈/);
 const overlap=panel.locator('[data-reversal-overlap]');
 await overlap.locator('summary').first().click();
 await overlap.locator('select').selectOption('follow');
 assert.match(await overlap.innerText(),/중복 제외.*단독 관측 부족.*남은 사례/);
 await overlap.locator('details summary').first().click();
 assert.match(await overlap.innerText(),/상승 · 전체 .*첫 충족 우선/);
 await overlap.locator('select').selectOption('full');
 assert.match(await overlap.innerText(),/첫 충족 우선 · 후순위 제외/);
 for(const side of ["down","up"]){
  const timing=panel.locator("[data-turn-timing="+side+"]");
  assert.match(await timing.innerText(),/첫 반전 후 경과.*반전 후 3관측일.*반전 후 10관측일.*추적 기한 종료/s);
  const periods=panel.locator("[data-move-periods="+side+"] p");
  assert.equal(await periods.count(),3);
  assert.match(await periods.last().innerText(),/20관측일.*기준일 현재 자료 부족.*자료 공백/);
  assert.equal(await panel.locator("[data-move-side="+side+"] tbody tr").first().locator("td").count(),10);
 }
 assert.ok(await panel.locator('[data-move-side="down"] tbody tr').count()>0);
 assert.ok(await panel.locator('[data-move-side="up"] tbody tr').count()>0);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
}));
if(input===data){
 test('event links wait for an explicit source',()=>visit(390,r=>r.abort(),async(p,n)=>{
  assert.equal(n(),0);assert.match(await p.locator('#linkedEventStatus').textContent(),/직접/);
 },'#ticker=NDX&mode=decline&event=DD-2020-01-01'));
 test('unpublished file keeps manual fallback and allows explicit retry',()=>visit(390,(r,n)=>n===1?r.fulfill({status:404}):r.fulfill({json:data}),async(p,n)=>{
  await p.locator('#eventPublished').filter({hasText:'로컬 JSON'}).waitFor({state:'attached'});
  assert.equal(await p.locator('#file').isEnabled(),true);
  await p.locator('#load').evaluate(b=>b.click());
  await p.locator('#eventPublished').filter({hasText:'직접 연결'}).waitFor({state:'attached'});
  assert.equal(n(),2);
 }));
 test('a delayed response cannot overwrite manual input',async()=>{
  let release,seen;
  const gate=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
  await visit(390,async r=>{seen();await gate;await r.fulfill({json:data});},async p=>{
   await requested;
   const manual=structuredClone(data);manual.series.SPX={status:'unavailable'};
   await p.locator('#file').setInputFiles({name:'manual.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(manual))});
   await p.locator('[data-focus-index="NDX"]').waitFor({state:'attached'});
   const done=p.waitForResponse(r=>r.url().endsWith('public-price-history.json'));release();await (await done).finished();
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
   assert.equal(await p.locator('[data-focus-index="SPX"]').count(),0);
   assert.equal(await p.locator('#eventPublished').textContent(),'');
  });
 });
}
