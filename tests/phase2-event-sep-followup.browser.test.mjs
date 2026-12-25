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
