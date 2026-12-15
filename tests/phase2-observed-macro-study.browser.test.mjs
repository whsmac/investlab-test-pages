import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
test('dated observed macro study matches preserved aggregates, independent of scenario',async()=>{
 const root=path.resolve('.'),origin='https://research.invalid',r=JSON.parse(await readFile('docs/phase2/macro-monthly-descriptive-20261215.json','utf8')),browser=await chromium.launch();
 try{for(const width of [320,390,1280]){const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const outside=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/long-risk-research.html');
 const s=p.locator('#observedMacroStudy');await s.locator('summary').first().click();
 for(const mode of ['mean','last','mean']){await s.locator('#omsMethod').selectOption(mode);for(const [stat,values] of Object.entries(r.correlations[mode]))for(const [k,v] of Object.entries(values))assert.equal(await s.locator('#oms-'+k+'-'+stat).innerText(),v.toFixed(3));}
 await s.locator('summary').last().click();assert.match(await s.innerText(),/231일/);assert.match(await s.innerText(),/최초 발표값 검증 0개월/);assert.match(await s.innerText(),/자동 반영 없음/);
 assert.equal(await s.locator('input,button,a').count(),0);assert.equal(await s.evaluate(el=>el.getBoundingClientRect().right>innerWidth+1),false);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await browser.close();}
});
