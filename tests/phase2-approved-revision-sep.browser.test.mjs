import test from 'node:test';import assert from 'node:assert/strict';import path from 'node:path';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
test('approved official SEP comparison and collection, cutoff and private archive default closed',async()=>{
 const browser=await chromium.launch();try{for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});try{
   const errors=[],outside=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const file=path.resolve(root,u.pathname.slice(1));if(!file.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
   const sep=p.locator('#institutionOfficialSep');await sep.waitFor();await sep.locator('input').fill('2026-12-09T18:59:59Z');assert.equal(await sep.locator('[data-official-sep-release]').count(),1);
   await sep.locator('input').fill('2026-12-09T19:00:00Z');assert.equal(await sep.locator('[data-official-sep-release]').count(),2);assert.equal(await sep.locator('[data-sep-metric]').count(),50);assert.match(await sep.innerText(),/위원회 확정 계획·주가지수 전망·실제 성과가 아닙니다/);
   await p.locator('#institutionTab').selectOption('collection');assert.match(await sep.innerText(),/확보 2개 SEP 공식 발표/);
   await p.locator('#institutionTab').selectOption('performance');assert.match(await sep.innerText(),/실제 결과·동일 기준 평가표/);
   await p.locator('#institutionTab').selectOption('flows');assert.equal(await sep.isHidden(),true);
   await p.goto(origin+'/market-inflection-research.html');const archive=p.locator('#nbServerArchive');assert.equal(await archive.count(),1);assert.equal(await archive.locator('button').first().isDisabled(),true);assert.equal(await archive.locator('input[type=checkbox]').isChecked(),false);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});
