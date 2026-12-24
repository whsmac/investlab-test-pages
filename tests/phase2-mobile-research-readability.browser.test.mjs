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
 if(width===390){
  const key='investlab_phase2_reading_size_v1';
  const zoom=()=>p.locator('.phase2-reading-actions [aria-pressed]');
  const before=await p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)]));
  await zoom().tap();
  assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),'large');
  await p.goto(origin+'/market-research-overview.html');
  await zoom().waitFor();assert.equal(await zoom().getAttribute('aria-pressed'),'true');
  await p.locator('.phase2-nav a[href="long-risk-research.html"]').tap();
  await p.waitForURL(origin+'/long-risk-research.html');
  await zoom().waitFor();assert.equal(await zoom().getAttribute('aria-pressed'),'true');
  await p.reload();await zoom().waitFor();assert.equal(await zoom().getAttribute('aria-pressed'),'true');
  await measure(p.locator('.phase2-content :is(p,details>summary,li,dt,dd):not(table *,svg *,dialog *,nav *):visible'),20,0,'large mode on reloaded screen');
  await zoom().tap();assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),null);
  await p.goBack();await zoom().waitFor();assert.equal(await zoom().getAttribute('aria-pressed'),'false');
  await p.goto(origin+'/knowledge-center.html');await zoom().waitFor();assert.equal(await zoom().getAttribute('aria-pressed'),'false');
  assert.equal(await p.evaluate(()=>JSON.stringify([Object.entries(localStorage),Object.entries(sessionStorage)])),before);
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
 const value='합성 메모 <svg onload="alert(1)">\n'+page+'\nhttps://example.org/report\nhttps://youtu.be/abcdefghijk\nhttps://localhost/private';
 const source=dialog.locator('#inlineQuickSource'),route=dialog.locator('#inlineQuickRoute');
 assert.equal(await route.locator('option').count(),10);await measure(route,17,48,page);
 assert.equal(await source.isHidden(),true);
 const table=dialog.locator('#quickTableImport');
 assert.equal(await table.count(),1);
 const photos=dialog.locator('#quickPhotos');assert.equal(await photos.count(),1);assert.equal(await photos.locator('input[capture]').getAttribute('capture'),'environment');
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
  await body.fill(value);await source.selectOption('https://example.org/report');await route.selectOption('기관 보고서');await allow.check();
  const [dl]=await Promise.all([p.waitForEvent('download'),panel.locator('button').tap()]);
  const own={name:'draft.json',mimeType:'application/json',buffer:await readFile(await dl.path())};
  assert.equal(JSON.parse(own.buffer.toString()).sourceUrl,'https://example.org/report');assert.equal(JSON.parse(own.buffer.toString()).route,'기관 보고서');
  await allow.check();await file.setInputFiles(own);
  assert.match(await panel.innerText(),/빈 입력란에서 다시/);
  assert.equal(await body.inputValue(),value);
  await body.fill('');await route.selectOption('');await file.setInputFiles({...own,buffer:Buffer.from('{')});
  await panel.getByText(/열 수 없습니다/).waitFor();
  await file.setInputFiles(own);
  await panel.getByText(/본문 복원 완료/).waitFor();
  assert.equal(await body.inputValue(),value);assert.equal(await source.inputValue(),'https://example.org/report');assert.equal(await route.inputValue(),'기관 보고서');
  const k=await p.context().newPage();try{
   await k.goto('https://research.invalid/knowledge-center.html');await k.locator('details:has(#quickRecoveryFile) > summary').tap();await k.locator('#quickRecoveryConsent').check();await k.locator('#quickRecoveryFile').setInputFiles(own);
   await k.getByText(/작성내용 복원 · 아직 등록하지 않음/).waitFor();assert.equal(await k.locator('#quickDraftBody').inputValue(),value);assert.equal(await k.locator('#quickSource').inputValue(),'https://example.org/report');assert.equal(await k.locator('#quickRoute').inputValue(),'기관 보고서');assert.equal(await k.locator('#results article').count(),0);
  }finally{await k.close();}
  await source.selectOption('');await route.selectOption('');
  assert.equal(await allow.isChecked(),false);
  assert.equal(await dialog.locator('section details').count(),0);
  await panel.locator('summary').tap();
 }
 await body.fill(value);assert.equal(await source.locator('option').count(),3);await measure(source,17,48,page);
 await source.selectOption('https://example.org/report');await body.fill('선택 출처 삭제');assert.equal(await source.isHidden(),true);
 await body.fill(value);assert.equal(await source.inputValue(),'');
 if(width===390&&page==='market-research-overview.html'){
  const session=dialog.locator('[data-session-draft]'),allow=session.locator('input');
  await session.locator('summary').tap();await allow.check();assert.equal(await allow.isChecked(),true);
  await source.selectOption('https://example.org/report');assert.equal(await allow.isChecked(),false);assert.equal(await allow.isDisabled(),true);
  assert.equal(await body.inputValue(),value);
  await source.selectOption('');assert.equal(await allow.isDisabled(),false);await allow.check();
  await route.selectOption('유튜브');assert.equal(await allow.isChecked(),false);assert.equal(await allow.isDisabled(),true);
  await session.locator('summary').tap();
 }
 await source.selectOption('https://www.youtube.com/watch?v=abcdefghijk');await route.selectOption('유튜브');
 await body.dispatchEvent('compositionstart');await add.tap();
 assert.equal(await body.inputValue(),value);
 await body.dispatchEvent('compositionend');await add.tap();
 assert.equal(await body.inputValue(),'');
 assert.equal(await dialog.locator('[data-records-section] details p').textContent(),value);
 assert.equal(await source.isHidden(),true);assert.equal(await route.inputValue(),'');
 assert.match(await dialog.locator('[data-inline-source-metadata]').textContent(),/출처: https:\/\/www\.youtube\.com\/watch\?v=abcdefghijk.*수집 경로.*유튜브/);
 assert.equal(await dialog.locator('svg').count(),0);
 assert.equal(await save.isDisabled(),true);
 assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
 const guard=()=>p.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;});
 assert.equal(await guard(),true);
 await dialog.locator('[data-records-consent]').check();
 if(width===390&&page==='market-research-overview.html'){
  const [download]=await Promise.all([p.waitForEvent('download'),save.tap()]);
  const raw=await readFile(await download.path());
  const record=JSON.parse(raw.toString()).records[0];assert.equal(record.body,value);assert.equal(record.sourceUrl,'https://www.youtube.com/watch?v=abcdefghijk');assert.equal(record.evidence,'수집 경로(직접 선택) · 유튜브');assert.equal(record.visibility,'private_tab');assert.equal(record.modelEligible,false);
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

test('inline research attaches local photos after consent and never places pixels or filenames in a backup',async()=>{
 const browser=await chromium.launch();
 try{
  const c=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const origin='https://research.invalid',root=path.resolve('.'),outside=[],errors=[];
  await c.route('**/*',async q=>{
   const u=new URL(q.request().url());
   if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}
   const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();
   try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}
  });
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/market-research-overview.html');
  const trigger=p.getByRole('button',{name:'간편 입력',exact:true});await trigger.tap();
  const dialog=p.locator('dialog.phase2-inline-research'),body=dialog.locator('#inlineResearchBody'),photo=dialog.locator('#quickPhotos'),picker=photo.locator('input[multiple]'),pc=photo.locator('#quickPhotoConsent');
  const guard=()=>p.evaluate(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;});
  await body.fill('새 합성 연구글');
  const session=dialog.locator('[data-session-draft]');await session.locator('summary').tap();await session.locator('input').check();
  assert.equal(await p.evaluate(()=>sessionStorage.length),1);
  await photo.locator('summary').tap();assert.equal(await picker.isDisabled(),true);await pc.check();
  const png=await p.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=4;canvas.height=3;canvas.getContext('2d').fillRect(0,0,4,3);return canvas.toDataURL().split(',')[1];});
  const img={name:'local-only.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')};
  await picker.setInputFiles([img,img]);await p.waitForFunction(()=>document.querySelectorAll('#quickPhotos canvas').length===2);
  assert.equal(await p.evaluate(()=>sessionStorage.length),0);assert.equal(await body.inputValue(),'새 합성 연구글');assert.equal(await guard(),true);
  await picker.setInputFiles([img,{...img,buffer:Buffer.from('bad')}]);await p.waitForFunction(()=>document.querySelector('#photoStatus').textContent.includes('추가하지 못했습니다'));
  assert.equal(await photo.locator('canvas').count(),2);
  // A file whose read outlives closing the dialog cannot join the draft afterward.
  await p.evaluate(()=>{const original=File.prototype.arrayBuffer;window.photoReadStarted=false;File.prototype.arrayBuffer=async function(){if(this.name==='delayed.png'){window.photoReadStarted=true;await new Promise(resolve=>window.releasePhoto=resolve);}return original.call(this);};});
  await picker.setInputFiles({...img,name:'delayed.png'});await p.waitForFunction(()=>window.photoReadStarted);
  await dialog.locator('[data-close]').tap();await dialog.waitFor({state:'detached'});await p.evaluate(()=>window.releasePhoto());
  await trigger.tap();assert.equal(await photo.locator('canvas').count(),2);
  assert.ok(await dialog.evaluate(n=>n.scrollWidth<=n.clientWidth+4));
  await dialog.locator('[data-add]').tap();
  const entry=dialog.locator('[data-list] details').first();await entry.locator('summary').tap();
  assert.equal(await entry.locator('canvas').count(),2);assert.equal(await photo.locator('canvas').count(),0);
  assert.equal(await picker.isDisabled(),true);
  await body.fill('사진 없는 다른 글');await dialog.locator('[data-add]').tap();
  assert.equal(await dialog.locator('[data-list] details').count(),2);
  assert.equal(await dialog.locator('[data-list] details').first().locator('canvas').count(),0);
  await dialog.locator('[data-records-consent]').check();
  const [dl]=await Promise.all([p.waitForEvent('download'),dialog.locator('[data-download]').tap()]);
  const raw=(await readFile(await dl.path())).toString();
  assert.doesNotMatch(raw,/local-only\.png|delayed\.png|data:image|base64|사진 2장/);
  assert.match(raw,/새 합성 연구글/);
  const saved=dialog.locator('[data-list] details').filter({hasText:'새 합성 연구글'});
  assert.equal(await saved.locator('canvas').count(),2);
  p.once('dialog',d=>d.accept());await saved.getByRole('button',{name:'이 버전의 사진만 지우기'}).tap();
  assert.equal(await saved.locator('canvas').count(),0);assert.match(await saved.innerText(),/새 합성 연구글/);
  p.once('dialog',d=>d.accept());await dialog.locator('[data-clear]').tap();
  assert.equal(await dialog.locator('canvas').count(),0);assert.equal(await guard(),false);
  assert.equal(await p.evaluate(()=>sessionStorage.length+localStorage.length),0);
  assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
