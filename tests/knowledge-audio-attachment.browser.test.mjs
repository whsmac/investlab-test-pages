import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
function payload(changed=false){const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);if(changed)b[44]=1;return {name:'private-test.wav',mimeType:'audio/wav',buffer:b};}
test('voice-file fingerprint, optional tab-only original and common inline entry',async()=>{
 const b=await chromium.launch();try{for(const width of [320,390,1280]){
 const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block',acceptDownloads:true});
 try{const outside=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==new URL(root).origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'knowledge-center.html');
 const body=p.locator('#quickDraftBody'),panel=p.locator('#quickAudio'),file=panel.locator('#quickAudioFile'),detail=p.locator('#privateAudioDetail'),add=p.locator('#quickDraftForm button[type=submit]');
 assert.match(await p.locator('#quickInputGuide').innerText(),/음성파일은 아래 음성파일 추가/);await panel.locator('summary').click();assert.equal(await file.isDisabled(),true);
 await panel.locator('#quickAudioConsent').check();await file.setInputFiles(payload());await p.waitForFunction(()=>document.querySelector('#quickAudioStatus').textContent.includes('지문 연결 완료'));assert.match(await body.inputValue(),/^음성 연구자료\n음성 원본 지문: [a-f0-9]{64} \/ 46 bytes \/ wav/);
 assert.equal(await panel.locator('#quickAudioKeep').isChecked(),false);
 await add.click();assert.match(await detail.innerText(),/원본 미연결/);assert.equal(await p.locator('#results article').count(),1);
 assert.equal(await detail.getByRole('button',{name:'음성 원본 기기에 저장'}).count(),0);
 const relink=detail.getByLabel('동일 음성파일 다시 선택');assert.equal(await relink.isDisabled(),true);await detail.locator('input[type=checkbox]').check();
 await relink.setInputFiles(payload(true));await p.waitForFunction(()=>document.querySelector('#privateAudioDetail').textContent.includes('지문·크기 또는 형식이 다릅니다'));await relink.setInputFiles(payload());await detail.getByRole('button',{name:'음성 원본 기기에 저장'}).waitFor();
 const d=p.waitForEvent('download');await detail.getByRole('button',{name:'음성 원본 기기에 저장'}).click();assert.deepEqual(await readFile(await (await d).path()),payload().buffer);
 await p.locator('#backupConsent').check();const bd=p.waitForEvent('download');await p.locator('#backupSave').click();const backup=await readFile(await (await bd).path(),'utf8');assert.match(backup,/음성 원본 지문/);assert.doesNotMatch(backup,/private-test\.wav|RIFF/);
 await detail.getByRole('button',{name:'이 버전의 음성 원본 해제'}).click();assert.match(await detail.innerText(),/원본 미연결/);
 await body.fill('두 번째 연구 메모');await panel.locator('summary').click();await panel.locator('#quickAudioConsent').check();await file.setInputFiles(payload());await p.waitForFunction(()=>document.querySelector('#quickAudioStatus').textContent.includes('지문 연결 완료'));const original=await body.inputValue();
 await body.fill('변경된 메모');await add.click();assert.match(await p.locator('#quickDraftStatus').innerText(),/음성 지문과 선택 원본이 다릅니다/);
 await body.fill(original);await panel.locator('#quickAudioKeep').check();await add.click();assert.match(await detail.innerText(),/이 탭에 연결한 원본/);
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 p.on('dialog',x=>x.accept());await p.locator('#clearAll').click();assert.equal(await detail.innerText(),'');assert.equal(await file.isDisabled(),true);
 await p.goto(root+'market-research-overview.html');
 // Open the existing content-navigation panel; same shared entry on the research screens.
 const trigger=p.getByRole('button',{name:'간편 입력',exact:true});
 await trigger.click();const dialog=p.locator('dialog.phase2-inline-research'),ip=dialog.locator('#quickAudio');await dialog.locator('#inlineResearchBody').fill('로컬 음성 메모');await ip.locator('summary').click();await ip.locator('#quickAudioConsent').check();await ip.locator('#quickAudioFile').setInputFiles(payload());await p.waitForFunction(()=>document.querySelector('#quickAudioStatus').textContent.includes('지문 연결 완료'));await ip.locator('#quickAudioKeep').check();await dialog.locator('[data-add]').click();const audioRecord=dialog.locator('[data-research-audio]').locator('..');await audioRecord.locator(':scope > summary').click();await audioRecord.getByRole('button',{name:'음성 원본 기기에 저장'}).waitFor();assert.match(await audioRecord.locator('[data-research-audio]').innerText(),/이 탭에 연결한 원본/);
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}
 } }finally{await b.close();}
});
