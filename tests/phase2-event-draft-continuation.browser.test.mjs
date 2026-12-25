import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:120}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('23-126 two independent browser contexts: exact unfinished draft, stale version, no registration or overwrite',async()=>{
 const browser=await chromium.launch(),shared=[],outside=[],errors=[];
 const setup=async width=>{
  const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});
  await c.exposeBinding('__draftRead',async(_s,table,filters,n)=>{
   if(table==='investlab_phase2_pilot_owner'){assert.equal(n,2);assert.deepEqual(filters,{user_id:'owner'});return [{user_id:'owner'}];}
   assert.equal(table,'investlab_phase2_event_revision_archive');assert.deepEqual(filters,{user_id:'owner',archive_id:'event-notebook-draft-v1'});assert.equal(n,501);
   return structuredClone(shared);
  });
  await c.exposeBinding('__draftInsert',async(_s,table,items)=>{
   assert.equal(table,'investlab_phase2_event_revision_archive');assert.equal(items.length,1);
   const x=items[0];assert.equal(x.user_id,'owner');assert.equal(x.archive_id,'event-notebook-draft-v1');
   if(shared.some(r=>r.ordinal===x.ordinal))return {error:'duplicate'};
   shared.push(structuredClone(x));return {error:null};
  });
  await c.route('**/*',async q=>{
   const u=new URL(q.request().url());
   if(u.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0'&&q.request().method()==='GET')return q.fulfill({body:'window.supabase=window.__draftSdk;',contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
   if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}
   const file=path.resolve(root,u.pathname.slice(1));if(!file.startsWith(root+path.sep))return q.abort();
   try{return q.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}
  });
  await c.addInitScript(()=>{
   localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture_only'}));
   localStorage.setItem('investlab_shared_data_auth_v1','fixture-only');
   window.__draftSdk={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'owner',is_anonymous:false}}}),onAuthStateChange(cb){window.__draftAuth=cb;return {data:{subscription:{unsubscribe(){if(window.__draftAuth===cb)window.__draftAuth=null;}}}};}},from(table){
    const filters={};return {select(){return this;},eq(k,v){filters[k]=v;return this;},order(){return this;},async limit(n){return {data:await window.__draftRead(table,filters,n)};},insert(items){return window.__draftInsert(table,items);}};
   }})};
  });
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/market-inflection-research.html');
  await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});
  await p.locator('#edManualEvent summary').click();await p.locator('#edManualEventTicker').selectOption('NDX');await p.locator('#edManualEventFrom').fill(rows[10].date);await p.locator('#edManualEventDate').fill(rows[20].date);await p.locator('#edManualEventTo').fill(rows[25].date);await p.locator('#edManualEventOpen').click();
  await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
  const panel=p.locator('#nbDraftContinuation');await panel.locator('summary').click();
  assert.equal(await panel.getByRole('button',{name:'초안 조회'}).isDisabled(),true);
  await panel.locator('input[type=checkbox]').check();
  return {c,p,panel,btn:name=>panel.getByRole('button',{name,exact:true})};
 };
 try{
  const a=await setup(1280);
  const original='첫 기기 미등록 질문';
  await a.p.locator('#nbId').fill('draft-fixture');await a.p.locator('#nbTitle').fill('이어쓰기');await a.p.locator('#nbReason').fill(original);
  await a.btn('초안 조회').click();await a.panel.getByText(/빈 초안 보관함/).waitFor();
  await a.btn('임시 판본 저장').click();await a.panel.getByText(/신규 1개 저장/).waitFor();assert.equal(shared.length,1);
  await a.p.locator('#nbFile').setInputFiles({name:'other.json',mimeType:'application/json',buffer:Buffer.from('{}')});await a.p.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('작성 중 초안을 먼저 처리'));
  assert.equal(await a.p.locator('#nbReason').inputValue(),original);
  const b=await setup(390);
  await b.btn('초안 조회').click();await b.panel.getByText(/보존 초안 판본 1개/).waitFor();
  assert.equal(await b.p.locator('#nbReason').inputValue(),'');
  await b.btn('빈 작성란 복원').click();await b.panel.getByText(/작성란 복원 완료/).waitFor();
  assert.equal(await b.p.locator('#nbId').inputValue(),'draft-fixture');assert.equal(await b.p.locator('#nbTitle').inputValue(),'이어쓰기');assert.equal(await b.p.locator('#nbReason').inputValue(),original);assert.equal(await b.p.locator('#nbExport').isDisabled(),true);
  await b.p.locator('#nbReason').fill('둘째 기기에서 이어 쓴 초안');await b.btn('임시 판본 저장').click();await b.panel.getByText(/보존 초안 판본 2개.*신규 1개 저장/s).waitFor();assert.equal(shared.length,2);
  await a.p.locator('#nbReason').fill('오래된 판본으로 덮어쓰기 금지');await a.btn('임시 판본 저장').click();await a.panel.getByText(/처리 보류/).waitFor();assert.equal(shared.length,2);assert.equal(await a.p.locator('#nbReason').inputValue(),'오래된 판본으로 덮어쓰기 금지');
  await a.p.locator('#nbDraftClear').click();await a.btn('초안 조회').click();await a.panel.getByText(/보존 초안 판본 2개/).waitFor();await a.btn('빈 작성란 복원').click();await a.panel.getByText(/작성란 복원 완료/).waitFor();assert.equal(await a.p.locator('#nbReason').inputValue(),'둘째 기기에서 이어 쓴 초안');
  await b.p.evaluate(()=>window.__draftAuth('SIGNED_OUT',null));assert.equal(await b.panel.locator('input[type=checkbox]').isChecked(),false);assert.equal(await b.btn('초안 조회').isDisabled(),true);
  await a.btn('초안 사용 종료').click();await a.panel.getByText(/사용 종료 표시/).waitFor();assert.equal(shared.length,3);assert.equal(await a.p.locator('#nbExport').isDisabled(),true);
  assert.equal(JSON.parse(shared[0].body_text).entry.draft.fields.nbReason,original);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  await a.c.close();await b.c.close();
 }finally{await browser.close();}
});
