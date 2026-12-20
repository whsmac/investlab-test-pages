import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const modules=new Set(['/src/ui/private-research-review-panel.mjs','/src/analysis/private-research-review.mjs','/src/analysis/knowledge-drafts.mjs']);
const source=path=>new URL('..'+path,import.meta.url);
const html='<!doctype html><meta charset="utf-8"><main id="root"></main><script type="module">import {mountPrivateResearchReview} from "/src/ui/private-research-review-panel.mjs"; import {saveDraft} from "/src/analysis/knowledge-drafts.mjs";const d={kind:"research_note",topic:"market",tickers:["NDX"],title:"Original fixture",body:"Claim",sourceUrl:"",author:"",publishedDate:"",observedDate:"",expiresDate:"",evidence:"",counterargument:""};let records=saveDraft([],d,{id:"a",now:"2024-01-01T00:00:00.000Z"});records=saveDraft(records,{...d,kind:"ai_response",title:"Reply fixture",counterargument:"Explicit challenge"},{id:"b",now:"2024-01-02T00:00:00.000Z",related:{id:"a",version:1,requestId:"r"}});const panel=mountPrivateResearchReview(document.querySelector("main"),{getRecords:()=>records,setRecords:r=>{records=r;panel.refresh()},isBusy:()=>false,openSource:()=>{}});panel.refresh();window.clearLocal=()=>{records=[];panel.reset()};</script>';
test('local explicit counterargument candidate opens exact pair, clears with records',async()=>{
 const s=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}if(!modules.has(req.url)){res.statusCode=404;return res.end();}res.setHeader('Content-Type','text/javascript');res.end(await readFile(source(req.url)));}catch{res.statusCode=500;res.end();}});
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 let browser;try{
  browser=await chromium.launch(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{});const p=await browser.newPage({viewport:{width:390,height:844}});const origin='http://127.0.0.1:'+s.address().port;const outside=[],errors=[];p.on('request',r=>{if(!r.url().startsWith(origin))outside.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin);await p.locator('#root>details>summary').click();const c=p.locator('[data-prr-candidates]');await c.locator('summary').click();
  assert.match(await c.textContent(),/실제 상충·독립 출처 확인 아님/);await c.locator('[data-prr-candidate-pair]').click();
  assert.equal(await p.locator('[data-prr-source]').inputValue(),'a:1');assert.equal(await p.locator('[data-prr-other]').inputValue(),'b:1');assert.match(await p.locator('[data-prr-status]').textContent(),/직접 검토/);
  await p.evaluate(()=>window.clearLocal());assert.equal(await c.locator('button').count(),0);assert.match(await c.textContent(),/0건/);assert.equal(await p.locator('[data-prr-source]').inputValue(),'');
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 }finally{if(browser)await browser.close();await new Promise(resolve=>s.close(resolve));}
});
