import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';import {saveDraft} from '../src/analysis/knowledge-drafts.mjs';import {exportBackup} from '../src/analysis/knowledge-backup.mjs';
const origin='https://research.invalid',site=path.resolve('.');
const d={kind:'news',topic:'credit',tickers:['NDX'],title:'은행 신용 연구',body:'개인 연구 원문',sourceUrl:'',author:'',publishedDate:'',observedDate:'',expiresDate:'',evidence:'',counterargument:''};
const now='2026-12-10T01:00:00.000Z';let records=saveDraft([],d,{id:'local-private-id',now});records=saveDraft(records,{...d,topic:'rates',title:'금리 연구'},{id:'rate-id',now});records=saveDraft(records,{...d,tickers:['SPX'],title:'SPX 신용'},{id:'spx-id',now});
const raw=Buffer.from(exportBackup(records,{consent:true}));
test('research links select public context only; explicit restore and scoped search in isolated tab',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript'});}catch{return r.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();await p.goto(origin+'/market-inflection-research.html');await p.locator('#ticker').selectOption('SPX');await p.locator('#evtTab4').click();await p.locator('.phase2-related summary').click();const a=p.locator('[data-kc-topic=credit]');await a.focus();assert.match(await a.getAttribute('href'),/#module=inflection&topic=credit&ticker=SPX$/);await p.locator('#evtTab1').click();await p.locator('#ticker').selectOption('NDX');await p.locator('#evtTab4').click();assert.match(await a.getAttribute('href'),/ticker=NDX$/);
 const popup=p.waitForEvent('popup');await a.click();const k=await popup;await k.locator('#contextStatus').waitFor();assert.match(await k.locator('#contextStatus').innerText(),/시장 주요 이벤트 연구 · 신용 · 나스닥100 \(NDX\)/);assert.equal(await k.locator('#filterTopic').inputValue(),'credit');assert.equal(await k.locator('#filterTicker').inputValue(),'NDX');assert.equal(await k.evaluate(()=>window.opener===null),true);assert.match(await k.locator('#count').innerText(),/현재 탭 0개 일치/);
 await k.locator('#restoreConsent').check();await k.locator('#backupFile').setInputFiles({name:'own.json',mimeType:'application/json',buffer:raw});await k.waitForFunction(()=>document.querySelector('#backupStatus').textContent.includes('3개 버전 복원'));assert.equal(await k.locator('#results article').count(),1);assert.match(await k.locator('#results article').innerText(),/은행 신용 연구/);await k.locator('#clearContext').click();assert.equal(await k.locator('#results article').count(),3);assert.equal(await k.locator('#contextPanel').isHidden(),true);
 assert.equal(await k.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.ok(requests.every(u=>u.startsWith(origin+'/')&&!u.includes('local-private-id')&&!u.includes(encodeURIComponent(d.body))&&!u.includes('#module')));assert.equal(await k.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await k.close();assert.match(p.url(),/market-inflection-research.html$/);
 await p.goto(origin+'/knowledge-center.html#module=long&topic=credit&body=secret');assert.equal(await p.locator('#contextPanel').isHidden(),true);assert.equal(await p.locator('#filterTopic').inputValue(),'');
 }finally{await c.close();}}}finally{await b.close();}
});
test('all seven pages expose expected fixed topic links without private fields',async()=>{const b=await chromium.launch();try{const p=await b.newPage();await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript'});}catch{return r.fulfill({status:404,body:'missing'});}});
 for(const [page,mod,n] of [['market-research-overview.html','overview',5],['pattern-research.html','pattern',2],['long-risk-research.html','long',5],['market-inflection-research.html','inflection',5],['model-review.html','evaluation',2],['research-dashboard.html','dashboard',2],['macro-research.html','macro',4]]){await p.goto(origin+'/'+page);const links=await p.locator('.phase2-related a[data-kc-module]').evaluateAll(a=>a.map(x=>({module:x.dataset.kcModule,href:x.getAttribute('href'),target:x.target,rel:x.rel})));assert.equal(links.length,n,page);for(const a of links){assert.equal(a.module,mod);assert.match(a.href,/^knowledge-center\.html#module=[a-z]+&topic=[a-z]+(?:&ticker=[A-Z]+)?$/);assert.equal(a.target,'_blank');assert.match(a.rel,/noopener noreferrer/);}}
 }finally{await b.close();}});

test('context popup finds records created after KST midnight but before UTC midnight',async()=>{
 const b=await chromium.launch();try{const p=await b.newPage();
 await p.clock.install({time:new Date('2026-12-10T16:00:00Z')});
 await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript'});}catch{return r.fulfill({status:404,body:'missing'});}});
 await p.goto(origin+'/knowledge-center.html');
 await p.evaluate(async()=>{const {saveQuickDraft}=await import('/src/analysis/knowledge-drafts.mjs');const {encryptKnowledge,VAULT_KEY}=await import('/src/analysis/knowledge-vault.mjs');const records=saveQuickDraft([],'KST midnight fixture',{id:'midnight-fixture',now:'2026-12-10T15:30:00.000Z',topic:'market'});localStorage.setItem(VAULT_KEY,await encryptKnowledge(records,'example-passphrase-2026'));});
 await p.goto(origin+'/market-research-overview.html');await p.locator('.phase2-related summary').click();
 await p.locator('a[data-kc-topic="market"] + button.kc-popup-trigger').first().click();
 await p.locator('dialog input[type=password]').fill('example-passphrase-2026');await p.locator('dialog button').filter({hasText:'보관함 검색'}).click();
 await p.waitForFunction(()=>document.querySelector('dialog')?.textContent.includes('KST midnight fixture'));
 }finally{await b.close();}
});

import {eventCandidateComposeLink,eventContextReference,parseSharedCompose,eventReopenLink} from '../src/analysis/shared-compose-context.mjs';
test('private research explicitly declares and filters exact local public event number; same-day other candidate stays separate',async()=>{
 const b=await chromium.launch();try{
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  const requests=[],errors=[];
  await c.route('**/*',async r=>{
   const u=new URL(r.request().url());requests.push(u.href);
   if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
   const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();
   try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}
  });
  const day='2024-02-29',href=eventCandidateComposeLink('NDX',{id:'DD-'+day,date:day,kind:'decline'}),up=eventCandidateComposeLink('NDX',{id:'UP-'+day,date:day,kind:'surge'});
  const ctx=parseSharedCompose(href.slice(href.indexOf('#'))).event,other=parseSharedCompose(up.slice(up.indexOf('#'))).event;
  let entries=saveDraft([],{...d,title:'급락 연구',body:'합성 의견\n'+eventContextReference(ctx),topic:'market'},{id:'down1',now});
  entries=saveDraft(entries,{...d,title:'급등 연구',body:'합성 의견\n'+eventContextReference(other),topic:'market'},{id:'up1',now});
  entries=saveDraft(entries,{...d,title:'일반 연구',body:'합성 의견',topic:'market'},{id:'none1',now});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/'+href);
  const add=p.locator('#quickAddEventReference'),body=p.locator('#quickDraftBody'),only=p.locator('#numberedEventOnly');
  await p.locator('#restoreConsent').check();await p.locator('#backupFile').setInputFiles({name:'own.json',mimeType:'application/json',buffer:Buffer.from(exportBackup(entries,{consent:true}))});
  await p.waitForFunction(()=>document.querySelectorAll('#results article').length===3);
  await only.check();assert.equal(await p.locator('#results article').count(),1);assert.match(await p.locator('#results').innerText(),/급락 연구/);assert.doesNotMatch(await p.locator('#results').innerText(),/급등 연구/);
  await add.click();assert.equal(await body.inputValue(),'');
  const existing='기존 의견\n'+eventContextReference(other);await body.fill(existing);await add.click();assert.equal(await body.inputValue(),existing);
  await body.fill('새 로컬 연구');await add.click();assert.equal(await body.inputValue(),'새 로컬 연구\n'+eventContextReference(ctx));
  await add.click();assert.equal(await body.inputValue(),'새 로컬 연구\n'+eventContextReference(ctx));
  assert.equal(await p.locator('#results article').count(),1);
  await p.locator('#quickDraftForm button[type=submit]').click();assert.equal(await p.locator('#results article').count(),2);
  const a=p.locator('#privateEventReturn');assert.equal(await a.getAttribute('href'),eventReopenLink(eventContextReference(ctx),'NDX'));
  assert.match(await p.locator('#results').innerText(),/새 로컬 연구/);
  const popup=c.waitForEvent('page');await a.click();const eventPage=await popup;
  await eventPage.locator('#linkedEventStatus').waitFor();assert.match(await eventPage.locator('#linkedEventStatus').textContent(),/DD-2024-02-29.*직접 불러오세요/);
  assert.equal(await eventPage.locator('#detail').isHidden(),true);
  assert.equal(await eventPage.evaluate(()=>window.opener===null),true);await eventPage.close();
  await only.uncheck();assert.equal(await p.locator('#results article').count(),4);
  assert.equal(await p.evaluate(()=>sessionStorage.length+localStorage.length),0);
  assert.ok(requests.every(u=>u.startsWith(origin+'/')&&!u.includes('down1')&&!u.includes('up1')));assert.deepEqual(errors,[]);
 }finally{await b.close();}
});

import {forecastComposeLink,forecastContextReference} from '../src/analysis/shared-compose-context.mjs';
test('private forecast research explicitly connects coordinates and exact local filtering without automatic entry',async()=>{
 const b=await chromium.launch();try{
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
  const errors=[],requests=[];
  await c.route('**/*',async r=>{
   const u=new URL(r.request().url());requests.push(u.href);
   if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
   const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();
   try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}
  });
  const x={ticker:'NDX',mode:'declared-issued',base:'2024-01-02',target:'2024-01-12',from:'2024-01-02',to:'2024-01-12',version:'first',models:['A']},other={...x,models:['B']};
  const href=forecastComposeLink(x);
  let entries=saveDraft([],{...d,title:'모델 A 연구',body:'합성 의견\n'+forecastContextReference(x),topic:'market'},{id:'forecasta',now});
  entries=saveDraft(entries,{...d,title:'모델 B 연구',body:'합성 의견\n'+forecastContextReference(other),topic:'market'},{id:'forecastb',now});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/'+href);
  const add=p.locator('#quickAddQueryReference'),body=p.locator('#quickDraftBody'),only=p.locator('#privateQueryOnly');
  await p.locator('#restoreConsent').check();await p.locator('#backupFile').setInputFiles({name:'own.json',mimeType:'application/json',buffer:Buffer.from(exportBackup(entries,{consent:true}))});
  await p.waitForFunction(()=>document.querySelectorAll('#results article').length===2);
  await only.check();assert.equal(await p.locator('#results article').count(),1);assert.match(await p.locator('#results').innerText(),/모델 A 연구/);
  await add.click();assert.equal(await body.inputValue(),'');
  await body.fill('새 예측 연구');await add.click();assert.equal(await body.inputValue(),'새 예측 연구\n'+forecastContextReference(x));
  await add.click();assert.equal(await body.inputValue(),'새 예측 연구\n'+forecastContextReference(x));
  await p.locator('#quickDraftForm button[type=submit]').click();assert.equal(await p.locator('#results article').count(),2);
  const a=p.locator('#privateQueryReturn a');assert.equal(await a.getAttribute('href'),'model-review.html'+href.slice(href.indexOf('#')));assert.match(await p.locator('#privateQueryReturn').innerText(),/독립 검증 전/);
  await only.uncheck();assert.equal(await p.locator('#results article').count(),3);
  await p.evaluate(()=>location.hash='#compose=12&ticker=NDX');await p.locator('#quickPrivateQueryContext').waitFor({state:'hidden'});assert.equal(await only.isChecked(),false);
  assert.equal(await p.evaluate(()=>sessionStorage.length+localStorage.length),0);assert.ok(requests.every(u=>u.startsWith(origin+'/')&&!u.includes('forecasta')&&!u.includes('forecastb')));assert.deepEqual(errors,[]);
 }finally{await b.close();}
});

test('private PDF original and declared identity stay local, reattachment rejects mismatched bytes',async()=>{
 const b=await chromium.launch();try{
  const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block',acceptDownloads:true});
  const errors=[],outside=[];const origin='https://research.invalid',root=path.resolve('.');
  await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/knowledge-center.html');
  const pdf=p.locator('#privatePdfPicker'),body=p.locator('#quickDraftBody'),bytes=Buffer.from('%PDF-1.7\nprivate synthetic bytes'),file=(name,buffer=bytes)=>({name,mimeType:'application/pdf',buffer});
  await pdf.locator('summary').click();const input=pdf.locator('input[type=file]');assert.equal(await input.isDisabled(),true);await pdf.locator('input[type=checkbox]').check();
  await body.fill('합성 연구');await input.setInputFiles(file('private-original.pdf'));await p.waitForFunction(()=>document.querySelector('#privatePdfStatus').textContent.includes('원본 지문을 연결했습니다'));
  const text=await body.inputValue();assert.match(text,/합성 연구\nPDF 원본 지문: [0-9a-f]{64} \/ \d+ bytes/);assert.doesNotMatch(text,/private-original|private synthetic bytes/);
  await p.locator('#quickDraftForm button[type=submit]').click();assert.equal(await p.locator('#results article').count(),1);
  const detail=p.locator('#privatePdfDetail');assert.match(await detail.innerText(),/원본 연결됨: private-original.pdf/);
  const down=p.waitForEvent('download');await detail.getByRole('button',{name:'연결한 원본 PDF 저장'}).click();const original=await down;assert.equal(original.suggestedFilename(),'private-original.pdf');assert.deepEqual(await readFile(await original.path()),bytes);
  await p.locator('#backupConsent').check();const saved=p.waitForEvent('download');await p.locator('#backupSave').click();const backup=await saved;const raw=await readFile(await backup.path(),'utf8');assert.match(raw,/PDF 원본 지문/);assert.doesNotMatch(raw,/private-original|private synthetic bytes/);
  p.once('dialog',d=>d.accept());await p.locator('#clearAll').click();await p.locator('#restoreConsent').check();await p.locator('#backupFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(raw)});await p.waitForFunction(()=>document.querySelectorAll('#results article').length===1);
  await p.locator('#results article button').click();assert.match(await detail.innerText(),/원본 미연결/);
  await detail.locator('input[type=checkbox]').check();await detail.locator('input[type=file]').setInputFiles(file('wrong.pdf',Buffer.from('%PDF-1.7\nwrong')));await detail.getByText(/지문 또는 크기가 다릅니다/).waitFor();
  await detail.locator('input[type=file]').setInputFiles(file('renamed.pdf'));await detail.getByText('원본 연결됨: renamed.pdf').waitFor();p.once('dialog',d=>d.accept());await detail.getByRole('button',{name:'원본 연결 해제 · 지문 유지'}).click();assert.match(await detail.innerText(),/원본 미연결/);assert.match(await p.locator('#selectedBody').innerText(),/PDF 원본 지문/);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
  p.once('dialog',d=>d.accept());await p.locator('#clearAll').click();
  await p.goto(origin+'/market-research-overview.html');await p.getByRole('button',{name:'간편 입력',exact:true}).click();
  const pop=p.locator('dialog.phase2-inline-research'),picker=pop.locator('#privatePdfPicker');await picker.locator('summary').click();await picker.locator('input[type=checkbox]').check();await picker.locator('input[type=file]').setInputFiles(file('inline.pdf'));
  await picker.getByText(/원본 지문을 연결했습니다/).waitFor();await pop.getByRole('button',{name:'비공개 초안 등록'}).click();await pop.locator('[data-list] details').first().locator('summary').click();assert.match(await pop.locator('[data-list]').innerText(),/원본 연결됨: inline.pdf/);
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 }finally{await b.close();}
});

import {researchContextReference} from '../src/analysis/shared-compose-context.mjs';
import {appendPrivateReply} from '../src/analysis/knowledge-drafts.mjs';
test('390px exact encrypted personal recall from completed public selection and numbered event, no alternate condition or storage mutation',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const external=[],errors=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin||r.request().method()!=='GET'){external.push(u.href);return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript'});}catch{return r.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/long-risk-research.html');
 const x={ticker:'NDX',base:'2024-01-31',target:'2024-04-30',months:3};
 const dd={id:'DD-2024-02-29',key:'NDX|DD-2024-02-29',date:'2024-02-29',confirmationDate:'2024-02-29',kind:'decline',observed:100,sourceAsOf:'2024-03-01',source:'synthetic'};
 const up={...dd,id:'UP-2024-02-29',kind:'surge'};
 const eventRef=e=>eventContextReference(parseSharedCompose(eventCandidateComposeLink('NDX',e).split('html')[1]).event);
 const at='2024-03-02T00:00:00.000Z',pass='synthetic-passphrase-2026';
 let rows=saveDraft([],{...d,title:'정확한 이전 연구',body:'연구\n'+researchContextReference('10',x)},{id:'r1',now:at});
 rows=appendPrivateReply(rows,'합성 AI 답변',{parent:{id:'r1',version:1},kind:'ai_response',requestId:'req1',id:'reply1',now:at});
 rows=saveDraft(rows,{...d,title:'다른 개월 연구',body:researchContextReference('10',{...x,target:'2024-07-31',months:6})},{id:'r1',revisionOf:'r1',now:at});
 rows=saveDraft(rows,{...d,title:'급락 개인 의견',body:eventRef(dd)},{id:'dd',now:at});
 rows=saveDraft(rows,{...d,title:'급등 개인 의견',body:eventRef(up)},{id:'up',now:at});
 const cipher=await p.evaluate(async({rows,pass})=>{const {encryptKnowledge,VAULT_KEY}=await import('/src/analysis/knowledge-vault.mjs');const cipher=await encryptKnowledge(rows,pass);localStorage.setItem(VAULT_KEY,cipher);return cipher;},{rows,pass});
 const trigger=p.locator('#commonResearchEntry + button[data-exact-knowledge-lookup]');
 await trigger.waitFor({state:'hidden'});
 await p.locator('#lsDate').fill('2024-01-31');await p.locator('#lsHorizon').selectOption('3');await p.locator('#lsLevel').fill('100');
 for(const [s,v] of [['optimistic','20'],['base','5'],['pessimistic','-15']])await p.locator('#ls-'+s+'-index').fill(v);
 await p.locator('#lsTotal').fill('12345678');await p.locator('#lsCash').fill('7654321');await p.locator('#lsTarget').fill('37');await p.locator('#lsRun').click();
 await p.locator('#commonResearchEntry').evaluate(e=>{for(let d=e.closest('details');d;d=d.parentElement.closest('details'))d.open=true;});
 await trigger.waitFor({state:'visible'});await trigger.click();
 const dialog=p.locator('#exactKnowledgePopup'),results=dialog.locator('#exactKnowledgeResults'),input=dialog.getByLabel('개인 보관함 암호');
 const search=async key=>{await input.fill(key);await dialog.getByRole('button',{name:'암호화 보관함 검색'}).click();};
 await search('incorrect-passphrase-2026');await dialog.getByText('보관함을 열 수 없습니다. 암호 또는 저장 여부 확인',{exact:true}).waitFor();assert.equal(await results.textContent(),'');
 await search(pass);await dialog.getByText('정확히 선언한 1개 판본 · 현재 보관 기록 / 미검증',{exact:true}).waitFor();assert.match(await results.textContent(),/정확한 이전 연구.*이전 판본/s);assert.match(await results.textContent(),/합성 AI 답변/);assert.doesNotMatch(await results.textContent(),/다른 개월 연구|급락 개인 의견/);assert.equal(await input.inputValue(),'');
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await dialog.waitFor({state:'detached'});
 // The compact entry reuses the same visible canonical query, but only by explicit action.
 await p.getByRole('button',{name:'간편 입력',exact:true}).click();
 const inline=p.locator('dialog.phase2-inline-research'),draft=inline.locator('#inlineResearchBody'),attach=inline.locator('[data-inline-context-add]');
 await attach.waitFor({state:'visible'});assert.equal(await draft.inputValue(),'');assert.ok(await inline.evaluate(n=>n.scrollWidth<=n.clientWidth+4));
 await draft.fill('합성 간편 연구');await attach.click();
 const declared='합성 간편 연구\n'+researchContextReference('10',x);
 assert.equal(await draft.inputValue(),declared);await attach.click();assert.equal(await draft.inputValue(),declared);
 // A source update while the dialog is open invalidates a new attachment, never overwrites the earlier declaration.
 await p.locator('#lsHorizon').evaluate(e=>{e.value='6';e.dispatchEvent(new Event('change',{bubbles:true}));});
 await attach.click();assert.equal(await draft.inputValue(),declared);assert.equal(await inline.locator('[data-inline-context]').isHidden(),true);
 await inline.locator('[data-add]').click();await inline.locator('[data-records-consent]').check();
 const [download]=await Promise.all([p.waitForEvent('download'),inline.locator('[data-download]').click()]);
 const packet=JSON.parse(await readFile(await download.path(),'utf8'));
 assert.equal(packet.records.length,1);assert.deepEqual(packet.records[0].tickers,['NDX']);assert.equal(packet.records[0].body,declared);
 assert.equal(packet.records[0].visibility,'private_tab');assert.equal(packet.records[0].modelEligible,false);
 assert.doesNotMatch(JSON.stringify(packet),/12345678|7654321|synthetic-passphrase-2026/);
 await inline.locator('[data-close]').click();await inline.waitFor({state:'detached'});
 await p.locator('#lsHorizon').selectOption('6');await trigger.waitFor({state:'hidden'});
 await p.evaluate(async dd=>{const {showEventReferencePopup}=await import('/src/ui/phase2-event-reference-popup.mjs');showEventReferencePopup('NDX',[dd],[]);},dd);
 const eventPopup=p.locator('#linkedEventPopup');await eventPopup.locator('[data-exact-knowledge-lookup]').click();await search(pass);await dialog.getByText('정확히 선언한 1개 판본 · 현재 보관 기록 / 미검증',{exact:true}).waitFor();assert.match(await results.textContent(),/급락 개인 의견/);assert.doesNotMatch(await results.textContent(),/급등 개인 의견|정확한 이전 연구/);
 await dialog.getByRole('button',{name:'닫기',exact:true}).click();await dialog.waitFor({state:'detached'});assert.equal(await eventPopup.getAttribute('open'),'');await eventPopup.getByRole('button',{name:'닫기',exact:true}).click();
 assert.deepEqual(await p.evaluate(async()=>{const {VAULT_KEY}=await import('/src/analysis/knowledge-vault.mjs');return [localStorage.getItem(VAULT_KEY),localStorage.length,sessionStorage.length];}),[cipher,1,0]);
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await b.close();}
});
