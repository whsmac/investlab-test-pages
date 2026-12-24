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
  const body=p.locator('.phase2-content :is(p,details>summary,li,dt,dd):not(table *,svg *,dialog *,nav *):visible');
  const fonts=()=>body.evaluateAll(ns=>ns.map(n=>getComputedStyle(n).fontSize));
  const defaults=await fonts();
  const overflow=()=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  const base=await overflow();
  assert.equal(await zoom.getAttribute('aria-pressed'),'false');
  await zoom.tap();
  assert.equal(await zoom.getAttribute('aria-pressed'),'true');
  await measure(body,20,0,label);
  await measure(p.locator('.phase2-content :is(h2,h3,h4,h5,h6):not(table *,svg *,dialog *):visible'),22,0,label);
  assert.ok(await overflow()<=Math.max(4,base),label+' enlarged overflow');
  await zoom.tap();
  assert.deepEqual(await fonts(),defaults,label);
  assert.equal(await state(),prior,label);
  if(page!=="knowledge-center.html"){
   await inlineEntry(p,width,page);
   assert.equal(await state(),prior,label);
  }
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

async function inlineEntry(p,width,page){
 const trigger=p.getByRole('button',{name:'간편 입력',exact:true});
 await trigger.tap();
 const dialog=p.locator('dialog.phase2-inline-research');
 const body=dialog.locator('#inlineResearchBody'),add=dialog.locator('[data-add]'),save=dialog.locator('[data-download]');
 assert.equal(await body.evaluate(n=>document.activeElement===n),true);
 await measure(body,18,48,page);
 await measure(dialog.locator('button:visible'),17,48,page);
 const value='합성 메모 <svg onload="alert(1)">\n'+page;
 const table=dialog.locator('#quickTableImport');
 assert.equal(await table.count(),1);
 if(width===390&&page==='market-research-overview.html'){
  await table.locator('summary').tap();await table.locator('#quickTableConsent').check();
  await table.locator('#quickTableFile').setInputFiles({name:'own.csv',mimeType:'text/csv',buffer:Buffer.from('지표,값\n합성,012')});
  await table.locator('#quickTablePreview').waitFor();
  assert.equal(await body.inputValue(),'');
  await table.locator('#quickTableMove').tap();
  assert.match(await body.inputValue(),/2행: \["합성","012"\]/);
  assert.equal(await dialog.locator('section details').count(),0);
  await body.fill('');await table.locator('summary').tap();
 }

 await body.fill(' '.repeat(4));await add.tap();
 assert.equal(await dialog.locator('section details').count(),0);
 if(width===390&&page==='market-research-overview.html'){
  const panel=dialog.locator('[data-recovery]'),file=panel.locator('input[type=file]'),allow=panel.locator('input[type=checkbox]');
  await panel.locator('summary').tap();
  assert.equal(await file.isDisabled(),true);
  await body.fill(value);await allow.check();
  const [dl]=await Promise.all([p.waitForEvent('download'),panel.locator('button').tap()]);
  const own={name:'draft.json',mimeType:'application/json',buffer:await readFile(await dl.path())};
  await allow.check();await file.setInputFiles(own);
  assert.match(await panel.innerText(),/빈 입력란에서 다시/);
  assert.equal(await body.inputValue(),value);
  await body.fill('');await file.setInputFiles({...own,buffer:Buffer.from('{')});
  await panel.getByText(/열 수 없습니다/).waitFor();
  await file.setInputFiles(own);
  await panel.getByText(/본문 복원 완료/).waitFor();
  assert.equal(await body.inputValue(),value);
  assert.equal(await allow.isChecked(),false);
  assert.equal(await dialog.locator('section details').count(),0);
  await panel.locator('summary').tap();
 }
 await body.fill(value);await body.dispatchEvent('compositionstart');await add.tap();
 assert.equal(await body.inputValue(),value);
 await body.dispatchEvent('compositionend');await add.tap();
 assert.equal(await body.inputValue(),'');
 assert.equal(await dialog.locator('section details p').textContent(),value);
 assert.equal(await dialog.locator('svg').count(),0);
 assert.equal(await save.isDisabled(),true);
 assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 const guard=()=>p.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;});
 assert.equal(await guard(),true);
 await dialog.locator('section input').check();
 if(width===390&&page==='market-research-overview.html'){
  const [download]=await Promise.all([p.waitForEvent('download'),save.tap()]);
  const raw=await readFile(await download.path());
  assert.equal(await save.isDisabled(),true);
  const k=await p.context().newPage();
  try{
   await k.goto('https://research.invalid/knowledge-center.html');
   await k.locator('#restoreConsent').check();
   await k.locator('#backupFile').setInputFiles({name:'own.json',mimeType:'application/json',buffer:raw});
   await k.locator('#results article').first().waitFor();
   assert.equal(await k.locator('#results article').count(),1);
   assert.ok((await k.locator('#results').textContent()).includes('합성 메모'));
   assert.equal(await k.locator('#results svg').count(),0);
  }finally{await k.close();}
 }
 await dialog.locator('[data-close]').tap();
 await dialog.waitFor({state:'detached'});
 await trigger.tap();
 assert.equal(await save.isDisabled(),true);
 assert.equal(await dialog.locator('section details').count(),1);
 const clear=dialog.locator('[data-clear]');
 p.once('dialog',d=>d.dismiss());await clear.tap();
 assert.equal(await dialog.locator('section details').count(),1);
 p.once('dialog',d=>d.accept());await clear.tap();
 assert.equal(await dialog.locator('section details').count(),0);
 assert.equal(await guard(),false);
 await dialog.locator('[data-close]').tap();
 await dialog.waitFor({state:'detached'});
}

test('opt-in unfinished text survives same-tab reload only in its own page; registration and routing remain explicit',async()=>{
 const b=await chromium.launch();try{
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  const origin='https://research.invalid',root=path.resolve('.'),outside=[],errors=[];
  await c.route('**/*',async q=>{
   const u=new URL(q.request().url());
   if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}
   const f=path.resolve(root,u.pathname.slice(1));
   if(!f.startsWith(root+path.sep))return q.abort();
   try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}
  });
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  const readStorage=()=>p.evaluate(()=>({session:sessionStorage.length,local:localStorage.length}));
  const inline=async()=>{if(await p.locator('.phase2-nav a').first().isHidden())await p.locator('#eventMarketMenuToggle').click();await p.getByRole('button',{name:'간편 입력',exact:true}).click();const d=p.locator('dialog.phase2-inline-research');await d.waitFor();return d;};
  const open=async root=>{const panel=root.locator('[data-session-draft]');if(!await panel.evaluate(x=>x.open))await panel.locator('summary').click();return panel;};
  const url=origin+'/market-research-overview.html';
  await p.goto(url);
  let d=await inline(),panel=await open(d),body=d.locator('#inlineResearchBody');
  await body.fill('동의하지 않은 합성 본문');
  assert.deepEqual(await readStorage(),{session:0,local:0});
  await panel.locator('input').check();await body.fill('합성 본문\n  복원 확인');
  assert.deepEqual(await readStorage(),{session:1,local:0});
  await p.reload();d=await inline();panel=await open(d);body=d.locator('#inlineResearchBody');
  assert.equal(await body.inputValue(),'');assert.equal(await panel.locator('input').isDisabled(),true);
  await panel.locator('[data-restore-session]').click();
  assert.equal(await body.inputValue(),'합성 본문\n  복원 확인');
  assert.equal(await d.locator('section details').count(),0);
  assert.deepEqual(await readStorage(),{session:0,local:0});
  await panel.locator('input').check();await panel.locator('input').uncheck();
  assert.equal(await body.inputValue(),'합성 본문\n  복원 확인');
  assert.deepEqual(await readStorage(),{session:0,local:0});
  await panel.locator('input').check();await p.goto(origin+'/model-review.html');
  d=await inline();panel=await open(d);assert.equal(await panel.locator('[data-restore-session]').isDisabled(),true);
  await p.goto(url);d=await inline();panel=await open(d);
  await panel.locator('[data-erase-session]').click();assert.deepEqual(await readStorage(),{session:0,local:0});
  await p.goto(origin+'/knowledge-center.html');
  const quick=p.locator('#quickResearchEntry');panel=await open(quick);body=quick.locator('#quickDraftBody');
  await panel.locator('input').check();await body.fill('독립 연구 초안');
  await p.reload();panel=await open(quick);
  assert.equal(await body.inputValue(),'');await panel.locator('[data-restore-session]').click();
  assert.equal(await body.inputValue(),'독립 연구 초안');assert.equal(await p.locator('#results article').count(),0);
  await panel.locator('input').check();await quick.locator('#quickRoute').selectOption({index:1});
  assert.equal(await panel.locator('input').isDisabled(),true);assert.equal(await body.inputValue(),'독립 연구 초안');
  assert.deepEqual(await readStorage(),{session:0,local:0});
  await quick.locator('#quickRoute').selectOption('');await panel.locator('input').check();
  await quick.locator('button[type=submit]').click();
  assert.equal(await p.locator('#results article').count(),1);assert.deepEqual(await readStorage(),{session:0,local:0});
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
