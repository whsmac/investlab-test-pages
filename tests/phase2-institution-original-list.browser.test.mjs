import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const files=new Set(['/src/ui/phase2-institution-collection-panel.mjs','/src/analysis/phase2-institution-registry.mjs','/src/analysis/phase2-institution-collection.mjs','/src/analysis/phase2-common-contracts.mjs']);
const html='<!doctype html><meta charset="utf-8"><select id="institutionTab"><option value="collection">collection</option><option value="comparison">comparison</option></select><section id="institutionCollectionReview"><p id="icStatus"></p><div id="icResults"></div><input id="icConsent" type="checkbox"><input id="icFile" type="file"><button id="icClear">clear</button></section><script type="module" src="/src/ui/phase2-institution-collection-panel.mjs"></script>';
const list={format:'INVESTLAB_ORIGINAL_REPORT_LIST_LOCAL_V1',listRef:'fixture existing list',reports:[{number:1,providerId:'blackrock',providerName:'Fixture',title:'Fixture original',sourceUrl:'https://example.invalid/a'},{number:3,providerId:null,providerName:'Unmapped',title:'Fixture second',sourceUrl:null}]};
test('original list import stays separate, exact missing positions and consent clear',async()=>{
 const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}if(!files.has(req.url)){res.statusCode=404;return res.end();}res.setHeader('Content-Type','text/javascript');res.end(await readFile(new URL('..'+req.url,import.meta.url)));}catch{res.statusCode=500;res.end();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;try{
  browser=await chromium.launch();const p=await browser.newPage({viewport:{width:390,height:844}});const origin='http://127.0.0.1:'+server.address().port,errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(origin))outside.push(r.url());});
  await p.goto(origin);const panel=p.locator('#icOriginalReportList');await panel.waitFor();assert.equal(await p.locator('#icFile').isDisabled(),true);await p.locator('#icConsent').check();
  const upload=async raw=>p.locator('#icFile').setInputFiles({name:'list.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
  await upload(list);await panel.locator('[data-original-report="1"]').waitFor();assert.match(await panel.textContent(),/입력 2\/26건/);assert.match(await panel.textContent(),/누락 번호: 2, 4/);assert.match(await panel.textContent(),/원문 검증 0건/);assert.equal(await p.locator('[data-original-report] a').count(),0);
  const baseline=await p.locator('#icStatus').textContent();assert.match(baseline,/자동수집 및 알림 미가동/);
  await upload({format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[],jobs:[],events:[]});await panel.locator('p').filter({hasText:'원본 목록 입력 없음'}).waitFor({state:'attached'});assert.equal(await p.locator('[data-original-report]').count(),0);
  await upload(list);await panel.locator('[data-original-report="1"]').waitFor();await p.locator('#icConsent').uncheck();assert.equal(await p.locator('[data-original-report]').count(),0);assert.equal(await p.locator('#icFile').isDisabled(),true);
  assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
