import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
test('mobile research navigation and quick entry have measurable readable text and touch targets',async()=>{
 const b=await chromium.launch();try{for(const width of [320,390]){const c=await b.newContext({viewport:{width,height:850},isMobile:true,hasTouch:true,serviceWorkers:'block'});try{
 const origin='https://research.invalid',root=path.resolve('.'),outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 for(const page of ['market-research-overview.html','pattern-research.html','long-risk-research.html','market-inflection-research.html','model-review.html','institution-outlook.html','knowledge-center.html']){
  await p.goto(origin+'/'+page);const nav=p.locator('.phase2-nav a');assert.ok(await nav.count()>0,page);
  const sizes=await nav.evaluateAll(xs=>xs.map(x=>({font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height})));
  assert.ok(sizes.every(x=>x.font>=17&&x.height>=48),page+JSON.stringify(sizes));
 }
 const s=p.locator('#quickResearchEntry');await s.locator('summary').click();
 for(const [selector,font,height] of [['#quickDraftBody',18,132],['#quickInputGuide',17,0],['button[type=submit]',17,48],['summary',17,48],['label.check',17,48],['#quickRecoverySave',17,48],['#quickRecoveryFile',17,48]]){
  const a=await s.locator(selector).evaluate(x=>({font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height}));assert.ok(a.font>=font&&a.height>=height,selector+JSON.stringify(a));
 }
 await p.locator('#quickDraftBody').fill('합성 모바일 입력 확인');await s.locator('button[type=submit]').click();assert.match(await p.locator('#quickDraftStatus').innerText(),/서버 전송 없음/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
