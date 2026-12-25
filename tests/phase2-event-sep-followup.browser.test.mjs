import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {buildSepEventStudy} from '../scripts/build-sep-event-followup-editions.mjs';
const root=path.resolve('.'),origin='https://research.invalid';
test('23-178 actual archived SEP linked-event automatic reanalysis and explicit note append, original retained',async()=>{
 const {packet}=await buildSepEventStudy('2026-12-25T00:00:00Z');
 const b=await chromium.launch();try{
  const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const outside=[],errors=[];
  await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/market-inflection-research.html');await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
  await p.locator('#nbFile').setInputFiles({name:'official-source-reconstruction.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...packet,entries:packet.entries.slice(0,2)}))});
  await p.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('변경 2개'));await p.locator('#nbRecord').selectOption(packet.entries[0].researchId);
  const panel=p.locator('[data-sep-event-followup]');await panel.getByText(/중앙값 상승 14 · 하락 1 · 동일 9 · 미제공 1/).waitFor();
  assert.equal(await panel.getByRole('link',{name:'2026-09-16 연준 표 1 원문'}).getAttribute('href'),'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm');
  await panel.locator('details summary').click();assert.match(await panel.locator('[data-sep-review-key="federal_funds-2027"]').innerText(),/4.1% → 4.6%/);
  await panel.getByRole('button',{name:'자동 갱신 분석을 새 노트 판본으로 추가'}).click();await p.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('변경 3개'));
  assert.equal(await panel.getByRole('button',{name:'동일 분석 판본 보존됨'}).isDisabled(),true);assert.match(await p.locator('#nbOutput').innerText(),/최초 작성/);
  await p.locator('#nbConsent').uncheck();assert.equal(await panel.count(),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);await c.close();
 }finally{await b.close();}
});

test('same protected SEP event reference from institution to event research, explicit bounded owner reads only',async()=>{
 const cutoff='2026-12-25T02:02:18.753Z',pinned=await buildSepEventStudy(cutoff);
 const browser=await chromium.launch();
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),outside=[],errors=[];
  await c.route('**/*',async q=>{
   const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}
   const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();
   try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}
  });
  await c.addInitScript(rows=>{
   localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture_only'}));
   localStorage.setItem('investlab_shared_data_auth_v1','fixture-only');window.__privateSepReads=[];
   window.supabase={createClient:()=>({auth:{
    getUser:async()=>({data:{user:{id:'fixture-owner'}},error:null}),
    onAuthStateChange:fn=>{window.__privateSepAuth=fn;return {data:{subscription:{unsubscribe(){}}}};}
   },from(table){
    const filters={};const q={select:()=>q,eq:(k,v)=>{filters[k]=v;return q;},order:()=>q,limit:async n=>{
     window.__privateSepReads.push({table,filters,n});if(filters.user_id!=='fixture-owner')throw Error('owner');
     if(table==='investlab_phase2_pilot_owner'&&n===2)return {data:[{user_id:'fixture-owner'}],error:null};
     if(table==='investlab_phase2_event_revision_archive'&&filters.archive_id==='official-sep-event-followup-20260916'&&n===501)return {data:rows,error:null};
     throw Error('scope');
    }};return q;
   }})};
  },pinned.rows.map(r=>({...r,user_id:'fixture-owner'})));
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/institution-outlook.html');
  const box=p.locator('#privateSepEventReference'),consent=box.locator('input[type=checkbox]'),button=box.locator('button');
  await box.locator('summary').click();
  await p.locator('#institutionOfficialSep input[type=text]').fill('2026-12-09T19:00:00Z');
  assert.equal(await button.isDisabled(),true);assert.deepEqual(await p.evaluate(()=>window.__privateSepReads),[]);
  await consent.check();await button.click();await box.getByText(/선택 기준시각 이전에 작성된 보존 연구 없음/).waitFor();
  assert.equal(await box.locator('[data-private-sep-research-number]').count(),0);
  await p.locator('#institutionOfficialSep input[type=text]').fill(cutoff);await button.click();
  const number=box.locator('[data-private-sep-research-number]');await number.waitFor();
  assert.equal(await number.getAttribute('data-private-sep-research-number'),'EVR/NDX/2026-09-16/SEP-NDX-2026-09-16');
  assert.equal(await box.locator('[data-private-sep-version]').count(),3);
  const queries=await p.evaluate(()=>window.__privateSepReads);
  assert.equal(queries.filter(q=>q.table==='investlab_phase2_event_revision_archive').length,2);
  assert.ok(queries.every(q=>q.filters.user_id==='fixture-owner'));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+4),true);
  await box.getByRole('link',{name:'11번 사건 연구에서 같은 보존 연구번호 확인'}).click();
  await p.waitForURL('**/market-inflection-research.html#privateSepResearch=*');
  assert.equal(await p.locator('#evtTab2').getAttribute('aria-selected'),'true');
  assert.equal(await p.locator('#privateSepResearchSection input[type=text]').inputValue(),cutoff);
  assert.deepEqual(await p.evaluate(()=>window.__privateSepReads),[]);
  await consent.check();await button.click();await number.waitFor();
  assert.equal(await number.getAttribute('data-private-sep-research-number'),'EVR/NDX/2026-09-16/SEP-NDX-2026-09-16');
  assert.equal(await box.locator('[data-private-sep-version]').count(),3);
  await p.evaluate(()=>window.__privateSepAuth('SIGNED_OUT',null));assert.equal(await number.count(),0);assert.equal(await consent.isChecked(),false);
  await consent.check();await button.click();await number.waitFor();
  await p.locator('#evtTab1').click();assert.equal(await number.count(),0);assert.equal(await consent.isChecked(),false);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);await c.close();
 }finally{await browser.close();}
});
