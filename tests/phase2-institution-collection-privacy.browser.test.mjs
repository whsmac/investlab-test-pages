import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const source={id:'fixture',groupId:'fixture-group',name:'PRIVATE_SYNTHETIC_COLLECTION',sourceUrl:'https://example.org/',cadence:'weekly',rights:'authorized',route:'official-feed',permissionRef:'synthetic permission',paid:false,paidApproved:false};
const job={id:'job',sourceId:'fixture',documentKey:'report-v1',title:'PRIVATE_SYNTHETIC_REPORT',publishedAt:null,sourceUrl:'https://example.org/report',needed:'PDF',purpose:'market research',priority:'high'};
const event=n=>({id:'e'+n,jobId:'job',at:'2024-01-0'+n+'T00:00:00Z',kind:'transient-failure',reason:'synthetic failure',versionRef:null});
const packet={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs:[job],events:[event(1),event(2)]};
const origin='https://research.invalid',root=path.resolve('.');
test('collection view clears local input but preserves public registry, blocks delayed reads and malformed UTF-8',async()=>{const b=await chromium.launch();try{for(const width of [320,390,1280]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const outside=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const p=path.resolve(root,u.pathname.slice(1));if(!p.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(p),contentType:p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');await p.locator('#institutionTab').selectOption('collection');await p.locator('#institutionCollectionReview > details > summary').click();const load=()=>p.locator('#icFile').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 const clean=async()=>{assert.equal(await p.locator('#icConsent').isChecked(),false);assert.equal(await p.locator('#icFile').isDisabled(),true);assert.doesNotMatch(await p.locator('#icResults').textContent(),/PRIVATE_SYNTHETIC/);assert.match(await p.locator('#icStatus').textContent(),/등록된 출처 4개/);assert.match(await p.locator('#icResults').textContent(),/독립 검증 0건/);};
 await clean();await p.locator('#icConsent').check();await load();await p.waitForFunction(()=>document.getElementById('icResults').textContent.includes('PRIVATE_SYNTHETIC_REPORT'));assert.match(await p.locator('#icStatus').textContent(),/자동수집 및 알림 미가동/);assert.match(await p.locator('[data-collection-coverage]').innerText(),/요청 정의 1건 · 상태 입력 1건 · 현재 보존 버전 0건 · 미점검 0건/);await p.locator('#icAcquisitionSummary details summary').filter({hasText:'현재 요청 상태 및 누적 입력 이력'}).click();assert.match(await p.locator('[data-collection-state="repeated-failure"]').innerText(),/반복 실패 1건/);assert.match(await p.locator('[data-collection-events]').innerText(),/과거 상태 입력 2건.*일시 실패 2/);
 const retry=structuredClone(packet);
 retry.events=['manual-submitted','rejected','auto-acquired'].map((kind,i)=>({
  ...event(i+1),kind,versionRef:'repeat',at:new Date(Date.now()-[9,8,1][i]*86400000).toISOString()
 }));
 await p.locator('#icFile').setInputFiles({name:'retry.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(retry))});
 await p.getByText(/최근 7일 등록 1건 중 기존 버전 재제출 1건/).waitFor();
 assert.match(await p.locator('#icAcquisitionSummary').innerText(),/최근 7일 신규 0건/);
 await p.locator('#institutionCollectionReview > details > summary').click();assert.match(await p.locator('#icResults').textContent(),/PRIVATE_SYNTHETIC_REPORT/);await p.locator('#institutionCollectionReview > details > summary').click();
 await p.locator('#institutionTab').selectOption('comparison');await p.locator('#institutionTab').selectOption('collection');await clean();
 await p.locator('#icConsent').check();await p.locator('#icFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from([0x7b,0x22,0xff,0x22,0x3a,0x31,0x7d])});await p.waitForFunction(()=>document.getElementById('icStatus').textContent.includes('등록 보류'));
 await p.evaluate(()=>{const original=File.prototype.arrayBuffer;window.restoreCollectionFixture=()=>{File.prototype.arrayBuffer=original;};File.prototype.arrayBuffer=function(){const f=this;return new Promise((resolve,reject)=>{window.releaseCollectionFixture=()=>original.call(f).then(resolve,reject);});};});await load();await p.waitForFunction(()=>typeof window.releaseCollectionFixture==='function');
 await p.evaluate(()=>{const s=document.getElementById('institutionCollectionReview');s.hidden=true;s.hidden=false;});await p.evaluate(async()=>{await window.releaseCollectionFixture();window.restoreCollectionFixture();await new Promise(r=>setTimeout(r,0));});await clean();
 await p.locator('#icConsent').check();await load();await p.waitForFunction(()=>document.getElementById('icResults').textContent.includes('PRIVATE_SYNTHETIC_REPORT'));await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await clean();assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}});

test('21-7 local summary in 08 and 13, collection deep link to 14 without transferring input',async()=>{
 const b=await chromium.launch();
 try{for(const width of [320,1280]){
  const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  const errors=[],sent=[];
  await c.route('**/*',async q=>{
   const u=new URL(q.request().url()),f=path.resolve(root,u.pathname.slice(1));
   if(u.origin!==origin||q.request().method()!=='GET'||!f.startsWith(root+path.sep)||u.href.includes('PRIVATE_SYNTHETIC')){
    sent.push(u.href);return q.abort();
   }
   try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}
   catch{return q.fulfill({status:404,body:'missing'});}
  });
  const p=await c.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(6000);
  for(const page of ['market-research-overview.html','knowledge-center.html']){
   await p.goto(origin+'/'+page);
   const box=p.locator('#importantMissingReports');
   await box.locator(':scope > summary').click();
   const consent=box.locator('input[type=checkbox]'),file=box.locator('input[type=file]');
   assert.ok(await file.isDisabled());
   await consent.check();
   const load=async(events=packet.events)=>file.setInputFiles({name:'collection.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...packet,events}))});
   await load();
   await box.locator('[data-missing-reports="1"] summary').click();
   const text=await box.innerText();
   for(const t of ['중요','PRIVATE_SYNTHETIC_REPORT','발표일 미확인','synthetic failure',job.purpose,'REQ-job'])assert.ok(text.includes(t),t);
   assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
   await load([...packet.events,{...event(3),kind:'manual-submitted',versionRef:'submitted'}]);
   await box.locator('[data-missing-reports="0"]').waitFor();
   assert.doesNotMatch(await box.textContent(),/PRIVATE_SYNTHETIC/);
   await load();
   await box.locator('[data-missing-reports="1"]').waitFor();
   await box.locator(':scope > summary').click();
   await p.waitForFunction(()=>!document.querySelector('#importantMissingReports input').checked);
   assert.doesNotMatch(await box.textContent(),/PRIVATE_SYNTHETIC/);
   await box.locator(':scope > summary').click();
   await box.locator('a').click();
   await p.waitForFunction(()=>document.getElementById('institutionTab')?.value==='collection');
   assert.ok(await p.locator('#icFile').isDisabled());
   assert.doesNotMatch(await p.locator('#icResults').textContent(),/PRIVATE_SYNTHETIC/);
   await p.locator('#icConsent').check();
   await p.locator('#icFile').setInputFiles({name:'collection.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
   await p.locator('#icResults [data-missing-reports="1"]').waitFor();
   assert.equal(await p.evaluate(()=>[localStorage,sessionStorage].some(store=>JSON.stringify(store).includes('PRIVATE_SYNTHETIC'))),false);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(sent,[]);
  await c.close();
 }}finally{await b.close();}
});
