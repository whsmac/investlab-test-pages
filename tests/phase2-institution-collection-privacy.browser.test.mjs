import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {HANSUK_REPORT_COMPLETE} from '../src/analysis/phase2-hansuk-report-complete-20261225.mjs';
const source={id:'fixture',groupId:'fixture-group',name:'PRIVATE_SYNTHETIC_COLLECTION',sourceUrl:'https://example.org/',cadence:'weekly',rights:'authorized',route:'official-feed',permissionRef:'synthetic permission',paid:false,paidApproved:false};
const job={id:'job',sourceId:'fixture',documentKey:'report-v1',title:'PRIVATE_SYNTHETIC_REPORT',publishedAt:null,sourceUrl:'https://example.org/report',needed:'PDF',purpose:'market research',priority:'high'};
const event=n=>({id:'e'+n,jobId:'job',at:'2024-01-0'+n+'T00:00:00Z',kind:'transient-failure',reason:'synthetic failure',versionRef:null});
const packet={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs:[job],events:[event(1),event(2)]};
const origin='https://research.invalid',root=path.resolve('.');
test('collection view clears local input but preserves public registry, blocks delayed reads and malformed UTF-8',async()=>{const b=await chromium.launch();try{for(const width of [320,390,1280]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const outside=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const p=path.resolve(root,u.pathname.slice(1));if(!p.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(p),contentType:p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');await p.locator('#institutionTab').selectOption('collection');await p.locator('#institutionCollectionReview > details > summary').click();const load=()=>p.locator('#icFile').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 const clean=async()=>{assert.equal(await p.locator('#icConsent').isChecked(),false);assert.equal(await p.locator('#icFile').isDisabled(),true);assert.doesNotMatch(await p.locator('#icResults').textContent(),/PRIVATE_SYNTHETIC/);assert.match(await p.locator('#icStatus').textContent(),/등록된 출처 4개/);assert.match(await p.locator('#icResults').textContent(),/독립 검증 0건/);assert.equal(await p.locator('[data-retained-report-identity]').count(),0);assert.doesNotMatch(await p.locator('#icResults').textContent(),/PRIVATE_DUPLICATE_REQUEST/);};
 await clean();await p.locator('#icConsent').check();await load();await p.waitForFunction(()=>document.getElementById('icResults').textContent.includes('PRIVATE_SYNTHETIC_REPORT'));assert.match(await p.locator('#icStatus').textContent(),/자동수집 및 알림 미가동/);assert.match(await p.locator('[data-collection-coverage]').innerText(),/요청 정의 1건 · 상태 입력 1건 · 현재 보존 버전 0건 · 미점검 0건/);await p.locator('#icAcquisitionSummary details summary').filter({hasText:'현재 요청 상태 및 누적 입력 이력'}).click();assert.match(await p.locator('[data-collection-state="repeated-failure"]').innerText(),/반복 실패 1건/);assert.match(await p.locator('[data-collection-events]').innerText(),/과거 상태 입력 2건.*일시 실패 2/);
 assert.match(await p.locator('[data-retained-report-identity]').innerText(),/수신 기록 48건 · 서로 다른 지문 29개 · 동일 지문 수신 19건 · 원래 목록 26개/);
 const intake=p.locator('#icIntake');
 await intake.locator('summary').click();
 const localFile=intake.locator('input[type=file]');
 assert.equal(await localFile.isDisabled(),true);
 await intake.locator('input[type=checkbox]').check();
 await localFile.setInputFiles({name:'private-scan.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.6 fixture')});
 await intake.locator('button').click();
 const download=p.waitForEvent('download');
 await p.locator('#icIntakeSave').click({timeout:6000});
 const saved=JSON.parse(await readFile(await (await download).path(),'utf8'));
 assert.equal(saved.events.at(-1).jobId,job.id);
 assert.equal(saved.events.at(-1).kind,'manual-submitted');
 assert.match(saved.events.at(-1).versionRef,/^sha256:[a-f0-9]{64}$/);
 assert.doesNotMatch(JSON.stringify(saved),/private-scan|%PDF/);
 assert.equal(await intake.count(),0);
 assert.equal(await p.locator('#icResults [data-missing-reports]').count(),0);
 const retry=structuredClone(packet);
 retry.events=['manual-submitted','rejected','auto-acquired'].map((kind,i)=>({
  ...event(i+1),kind,versionRef:'repeat',at:new Date(Date.now()-[9,8,1][i]*86400000).toISOString()
 }));
 await p.locator('#icFile').setInputFiles({name:'retry.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(retry))});
 await p.getByText(/최근 7일 등록 1건 중 기존 버전 재제출 1건/).waitFor();
 assert.match(await p.locator('#icAcquisitionSummary').innerText(),/최근 7일 신규 0건/);
 await p.locator('#institutionCollectionReview > details > summary').click();assert.match(await p.locator('#icResults').textContent(),/PRIVATE_SYNTHETIC_REPORT/);await p.locator('#institutionCollectionReview > details > summary').click();
 const hash=HANSUK_REPORT_COMPLETE.files[0].sha256,other={...job,id:'other',documentKey:'other',title:'PRIVATE_DUPLICATE_REQUEST'};
 const duplicate={...packet,jobs:[job,other],events:[{...event(1),kind:'manual-submitted',versionRef:'sha256:'+hash},{...event(2),kind:'verified',versionRef:'sha256:'+hash},{...event(3),jobId:'other',kind:'manual-submitted',versionRef:hash},{...event(4),jobId:'other',kind:'verified',versionRef:hash}]};
 await p.locator('#icFile').setInputFiles({name:'duplicate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(duplicate))});
 const identity=p.locator('[data-collection-file-identity]');await identity.waitFor();
 assert.match(await identity.textContent(),/선언 지문 1개 · 동일 지문 추가 요청 1건 · 지문 미확인 0건 · 검토 완료 선언 지문 1개/);
 const duplicateDetails=p.locator('[data-collection-duplicate-references]');await duplicateDetails.locator('summary').click();
 assert.match(await duplicateDetails.innerText(),/PRIVATE_DUPLICATE_REQUEST.*REQ-other.*REQ-job/);
 assert.match(await p.locator('#icResults').textContent(),/입력 자료 검토 완료 2건 \(요청 기준\) · 독립 검증 0건/);
 assert.equal(await duplicateDetails.evaluate(el=>el.scrollWidth<=el.clientWidth+2),true);
 await p.locator('#icConsent').uncheck();await clean();assert.equal(await duplicateDetails.count(),0);
 await p.locator('#icConsent').check();
 const hypothesis={format:'INVESTLAB_PRIVATE_INSTITUTION_HYPOTHESIS_V1',purpose:'personal-research-only',reviewedDate:'2026-12-25',records:[{number:1,sha256:HANSUK_REPORT_COMPLETE.files.find(f=>f.number===1&&f.part==='main').sha256,pages:[2,3],methodBasis:'explicit-process',methodNote:'PRIVATE_SYNTHETIC_METHOD',sourceThesis:'PRIVATE_SYNTHETIC_THESIS',proposedTest:'PRIVATE_SYNTHETIC_TEST',counterEvidence:'PRIVATE_SYNTHETIC_COUNTER'}]};
 await p.locator('#icFile').setInputFiles({name:'hypothesis.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(hypothesis))});
 const hb=p.locator('#icPrivateInstitutionHypotheses');await hb.waitFor({state:'attached'});assert.match(await hb.textContent(),/PRIVATE_SYNTHETIC_THESIS/);assert.match(await hb.textContent(),/반증 시험 미실행/);
 await p.locator('#institutionTab').selectOption('comparison');await p.locator('#institutionTab').selectOption('collection');await clean();assert.equal(await hb.count(),0);
 await p.locator('#icConsent').check();await p.locator('#icFile').setInputFiles({name:'hypothesis.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(hypothesis))});await hb.waitFor({state:'attached'});await p.locator('#icConsent').uncheck();assert.equal(await hb.count(),0);await clean();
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

test('21-2/27-28/30 personal sources persist only by explicit file, filter, disable and recover at two widths',async()=>{
 const b=await chromium.launch();
 try{for(const width of [320,1280]){
  const c=await b.newContext({viewport:{width,height:880},serviceWorkers:'block'});
  const outside=[],errors=[];
  await c.route('**/*',async q=>{
   const u=new URL(q.request().url()),f=path.resolve(root,u.pathname.slice(1));
   if(u.origin!==origin||q.request().method()!=='GET'||!f.startsWith(root+path.sep)){
    outside.push(u.href);return q.abort();
   }
   try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript; charset=utf-8'});}
   catch{return q.fulfill({status:404});}
  });
  const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/institution-outlook.html#institutionCollectionReview');
  await p.locator('#icConsent').check();
  await p.locator('#icFile').setInputFiles({name:'status.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
  const panel=p.locator('#icWatchlist'),row=panel.locator('[data-watch-id]'),summary=panel.locator(':scope > summary');
  const click=name=>panel.getByRole('button',{name,exact:true}).click();
  await summary.click();
  const useReports=panel.getByLabel('Hansuk 보존 목록을 개인 출처 선택에 사용'),report=panel.getByLabel('보존 보고서에서 선택');
  assert.equal(await report.isDisabled(),true);await useReports.check();
  assert.equal(await report.locator('option').count(),27);
  assert.match(await panel.innerText(),/보존 대상 26개 · 기관 그룹 23개/);
  await report.selectOption('captured-report-2027-13');assert.match(await panel.innerText(),/전체판 정확 URL 미확인; 기존 요약 공식 출처만 입력/);
  await report.selectOption('captured-report-2027-20');assert.equal(await panel.getByLabel('공개 HTTPS 주소').inputValue(),'https://www.nb.com/solving');
  await report.selectOption('captured-report-2027-17');
  assert.equal(await panel.getByLabel('그룹 ID',{exact:true}).inputValue(),'columbia-threadneedle');
  const official17=HANSUK_REPORT_COMPLETE.files.find(f=>f.number===17&&f.part==='main').url;
  assert.equal(await panel.getByLabel('공개 HTTPS 주소').inputValue(),official17);
  await useReports.uncheck();assert.equal(await report.isDisabled(),true);assert.equal(await panel.getByLabel('공개 HTTPS 주소').inputValue(),'');
  await useReports.check();await report.selectOption('captured-report-2027-17');await panel.getByLabel('글로벌 투자전망',{exact:true}).check();await click('개인 목록에 추가');
  assert.equal(await row.count(),1);assert.match(await row.innerText(),/columbia-threadneedle/);assert.match(await row.innerText(),/이용권 및 자동수집 미확인/);
  const approvedDownload=p.waitForEvent('download');await click('개인 목록 파일 저장');
  const savedReport=JSON.parse(await readFile(await (await approvedDownload).path(),'utf8'));
  assert.equal(savedReport.items[0].sourceUrl,official17);assert.equal(savedReport.items[0].id,'captured-report-2027-17');
  await click('현재 목록 비우기');await click('비우기 확인');await summary.click();assert.equal(await report.isDisabled(),true);
  await panel.getByLabel('기존 기관에서 선택').selectOption('goldman-sachs');
  assert.equal(await panel.getByLabel('그룹 ID',{exact:true}).inputValue(),'goldman-sachs');
  assert.equal(await panel.getByLabel('공개 HTTPS 주소').inputValue(),'https://www.goldmansachs.com/insights/outlooks');
  await panel.locator('select').first().selectOption('fixture');
  await panel.getByLabel('경제전망',{exact:true}).check();
  await click('개인 목록에 추가');
  assert.match(await row.innerText(),/수동 확보 검토/);
  await p.locator('#icClear').click();
  assert.equal(await row.count(),1);
  assert.doesNotMatch(await row.innerText(),/수동 확보 검토/);
  await panel.getByLabel('기관 또는 부문명').fill('유료 사례');
  await panel.getByLabel('공개 HTTPS 주소').fill('https://example.org/paid');
  await panel.getByLabel('유료 자료').check();await panel.getByLabel('산업전망',{exact:true}).check();
  await click('개인 목록에 추가');
  assert.equal(await row.count(),2);
  assert.match(await row.last().innerText(),/유료 보류/);
  await panel.getByLabel('분야 필터').selectOption('경제전망');
  await click('목록에서 제외');assert.equal(await row.count(),0);
  const download=p.waitForEvent('download');await click('개인 목록 파일 저장');
  const bytes=await readFile(await (await download).path());
  assert.equal(JSON.parse(bytes).items.length,2);
  assert.doesNotMatch(bytes.toString(),/PRIVATE_SYNTHETIC_REPORT|permissionRef|synthetic failure/);
  await p.locator('#institutionTab').selectOption('comparison');
  await p.locator('#institutionTab').selectOption('collection');
  await summary.click();assert.equal(await row.count(),0);
  await panel.locator('input[type=file]').setInputFiles({name:'personal.json',mimeType:'application/json',buffer:bytes});
  await row.first().waitFor();assert.equal(await row.count(),1);
  await panel.getByLabel('제외한 출처도 보기').check();
  await click('다시 포함');assert.equal(await row.count(),2);
  assert.doesNotMatch(await panel.innerText(),/수동 확보 검토/);
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
  await click('현재 목록 비우기');await click('비우기 확인');
  assert.doesNotMatch(await panel.textContent(),/PRIVATE_SYNTHETIC_COLLECTION/);
  assert.equal(await p.evaluate(()=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('PRIVATE_SYNTHETIC'))),false);
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);await c.close();
 }}finally{await b.close();}
});
