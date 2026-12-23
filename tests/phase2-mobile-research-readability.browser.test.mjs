import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
test('mobile research navigation and quick entry have measurable readable text and touch targets',async()=>{
 const b=await chromium.launch();try{for(const width of [320,390,768,844]){const c=await b.newContext({viewport:{width,height:width===844?390:850},isMobile:true,hasTouch:true,serviceWorkers:'block'});try{
 const origin='https://research.invalid',root=path.resolve('.'),outside=[],errors=[];
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8' :f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 for(const page of ['market-research-overview.html','pattern-research.html','long-risk-research.html','market-inflection-research.html','model-review.html','institution-outlook.html','knowledge-center.html']){
  await p.goto(origin+'/'+page);const nav=p.locator('.phase2-nav a');assert.ok(await nav.count()>0,page);
  const label=page+' '+width;
  if(await nav.first().isHidden())await p.locator('#eventMarketMenuToggle').tap();
  const state=()=>p.evaluate(()=>JSON.stringify([location.href,Object.entries(localStorage),Object.entries(sessionStorage),
   [...document.querySelectorAll('.phase2-content details')].map(d=>d.open),
   [...document.querySelectorAll('input[type=checkbox]')].map(n=>n.checked)]));
  const prior=await state();
  await measure(nav,17,48,label);
  const zoom=p.locator('.phase2-reading-actions [aria-pressed]');
  await measure(p.locator('.phase2-reading-actions button'),17,48,label);
  const body=p.locator('.phase2-content :is(p,details>summary):not(table *,svg *,dialog *):visible');
  const fonts=()=>body.evaluateAll(ns=>ns.map(n=>getComputedStyle(n).fontSize));
  const defaults=await fonts();
  const overflow=()=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  const base=await overflow();
  assert.equal(await zoom.getAttribute('aria-pressed'),'false');
  await zoom.tap();
  assert.equal(await zoom.getAttribute('aria-pressed'),'true');
  await measure(body,20,0,label);
  await measure(p.locator('.phase2-content :is(h2,h3):not(table *,svg *,dialog *):visible'),22,0,label);
  assert.ok(await overflow()<=Math.max(4,base),label+' enlarged overflow');
  await zoom.tap();
  assert.deepEqual(await fonts(),defaults,label);
  assert.equal(await state(),prior,label);
 }
 const s=p.locator('#quickResearchEntry');
 const storage=()=>p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
 const before=await storage();
 await p.getByRole('button',{name:'간편 입력으로',exact:true}).tap();
 assert.equal(await p.locator('#quickDraftBody').evaluate(n=>n===document.activeElement),true);
 await s.locator('details:has(#quickRecoveryFile) > summary').tap();
 await p.locator('#quickPhotos > summary').tap();
 for(const [selector,font,height] of [['#quickDraftBody',18,132],['#quickInputGuide',17,0],['button[type=submit]',17,48],['summary:visible',17,48],['label.check:visible',17,48],['#quickRecoverySave',17,48],['#quickRecoveryFile',17,48],['#quickRoute',17,48],['#quickPhotos input[type=file]',17,48]]){
  await measure(s.locator(selector),font,height,selector+' '+width);
 }
 assert.equal(await s.locator('input:checked').count(),0);
 await p.locator('#quickDraftBody').fill('합성 모바일 입력 확인');
 await s.locator('button[type=submit]').tap();
 assert.match(await p.locator('#quickDraftStatus').innerText(),/서버 전송 없음/);
 const reply=p.locator('#privateThread').getByRole('button',{name:'선택한 버전에 이어 쓰기'});
 await measure(reply,17,48,'답글');
 await reply.tap();
 await measure(p.locator('#quickReplyKind'),17,48,'답글 종류');
 await p.locator('#quickReplyKind').selectOption('idea');
 await p.locator('#quickDraftBody').fill('합성 후속 의견');
 await s.locator('button[type=submit]').tap();
 assert.match(await p.locator('#privateThread').textContent(),/합성 후속 의견/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.equal(await storage(),before);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
async function measure(nodes,font,height,label){
 const sizes=await nodes.evaluateAll(xs=>xs.map(x=>({id:x.id||x.tagName,font:parseFloat(getComputedStyle(x).fontSize),height:x.getBoundingClientRect().height})));
 assert.ok(sizes.length,label+' missing');
 for(const x of sizes)assert.ok(x.font>=font&&x.height>=height,label+' '+JSON.stringify(x));
}
