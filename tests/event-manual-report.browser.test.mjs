import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
const packet={format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[{id:'synthetic',groupId:'synthetic',name:'fixture',sourceUrl:'https://example.org/',cadence:'weekly',rights:'authorized',route:'official-feed',permissionRef:'synthetic only',paid:false,paidApproved:false}],jobs:[{id:'failed',sourceId:'synthetic',documentKey:'report-1',title:'fixture report',publishedAt:null,sourceUrl:'https://example.org/report',needed:'PDF',purpose:'event research',priority:'high'}],events:[{id:'f1',jobId:'failed',at:'2024-01-01T00:00:00Z',kind:'transient-failure',reason:'synthetic HTTP failure',versionRef:null}]};
test('821 selected event failure gives source link and explicit local manual attachment without changing unrelated drafts',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width===320});try{
 const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await p.locator('#results').waitFor({state:'visible'});await p.locator('#edRows button').first().click();
 await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbManualCollection > summary').click();
 assert.equal(await p.locator('#nbManualCollectionFile').isDisabled(),true);await p.locator('#nbConsent').check();assert.equal(await p.locator('#nbManualCollectionFile').isEnabled(),true);
 const load=async(o)=>{await p.locator('#nbManualCollectionFile').setInputFiles({name:'synthetic-status.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(o))});};
 await load(packet);const card=p.locator('[data-manual-report="failed"]');await card.waitFor();const link=card.locator('a');assert.equal(await link.getAttribute('href'),'https://example.org/report');assert.equal(await link.getAttribute('referrerpolicy'),'no-referrer');assert.match(await card.innerText(),/REQ-failed.*synthetic HTTP failure/s);
 const prepare=card.locator('button');await prepare.click();assert.match(await p.locator('#nbManualCollectionStatus').innerText(),/연구 중 기록/);
 await p.locator('#nbId').fill('fixture-note');await p.locator('#nbTitle').fill('synthetic case');await p.locator('#nbReason').fill('fixture');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);
 await p.locator('#nbReason').fill('keep this draft');await prepare.click();assert.match(await p.locator('#nbManualCollectionStatus').innerText(),/기존 초안/);assert.equal(await p.locator('#nbReason').inputValue(),'keep this draft');await p.locator('#nbDraftClear').click();
 await prepare.click();assert.equal(await p.locator('#nbAction').inputValue(),'annotate');assert.equal(await p.locator('#nbNoteKind').inputValue(),'attachment');assert.match(await p.locator('#nbNoteText').inputValue(),/REQ-failed.*report-1/);
 await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/보류/);
 await p.locator('#nbAttachmentFile').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 synthetic fixture')});
 await p.waitForFunction(()=>document.querySelector('#nbAttachmentStatus').textContent.includes('로컬 파일 형식 확인:'));
 await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);await p.locator('#nbOutput summary').filter({hasText:/^v2 · 작성자 의견 추가/}).click();assert.match(await p.locator('#nbOutput').innerText(),/REQ-failed/);assert.ok(await p.locator('#nbOutput [data-notebook-attachment="synthetic.pdf"]').count());
 assert.match(await card.innerText(),/같은 요청 초안 문구의 첨부 1건 · fixture-note v2/);
 await prepare.click();
 const choose=async(name,body)=>p.locator('#nbAttachmentFile').setInputFiles({name,mimeType:'application/pdf',buffer:Buffer.from(body)});
 await choose('renamed.pdf','%PDF-1.4 synthetic fixture');
 await p.waitForFunction(()=>document.querySelector('#nbAttachmentStatus').textContent.includes('이름은 다르나 동일한 내용'),null,{timeout:5000});
 await choose('synthetic.pdf','%PDF-1.4 different fixture');
 await p.waitForFunction(()=>document.querySelector('#nbAttachmentStatus').textContent.includes('이름은 같으나 다른 내용'),null,{timeout:5000});
 await p.locator('#nbDraftClear').click();assert.doesNotMatch(await p.locator('#nbAttachmentStatus').textContent(),/fixture-note/);
 await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();await p.locator('#evtTab2').click();assert.equal(await card.count(),0);
 await load(packet);await card.waitFor();await prepare.click();assert.match(await p.locator('#nbManualCollectionStatus').innerText(),/연구 중 기록/);
 await p.locator('#nbConsent').uncheck();assert.equal(await card.count(),0);assert.equal(await p.locator('#nbManualCollectionFile').isDisabled(),true);
 await p.locator('#nbConsent').check();await load({...packet,jobs:[{...packet.jobs[0],sourceUrl:'javascript:alert(1)'}]});await p.waitForFunction(()=>document.querySelector('#nbManualCollectionStatus').textContent.includes('입력 보류'));assert.equal(await card.count(),0);
 assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}}finally{await b.close();}
});

test('821 institution repeated failure preserves retry policy and provides event manual-upload route',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850}});try{
 const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'institution-outlook.html');await p.locator('#institutionTab').selectOption('collection');
 await p.locator('#institutionCollectionReview > details > summary').click();await p.locator('#icConsent').check();
 const repeat={...packet,events:[...packet.events,{...packet.events[0],id:'f2',at:'2024-01-02T00:00:00Z'}]};
 await p.locator('#icFile').setInputFiles({name:'status.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(repeat))});
 const card=p.locator('#icResults article.claim').filter({hasText:'REQ-failed'});await card.waitFor();
 assert.match(await card.innerText(),/시장 이벤트 연구.*중요자료 수집실패.*참고파일/);
 assert.equal(await card.locator('a').getAttribute('href'),'https://example.org/report');assert.equal(await card.locator('a').getAttribute('referrerpolicy'),'no-referrer');
 assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));
 }finally{await c.close();}}finally{await b.close();}
});
