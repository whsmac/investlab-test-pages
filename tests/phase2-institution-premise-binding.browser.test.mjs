import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const a={id:'a',groupId:'blackrock',institution:'Fixture',ticker:'SPX',publishedAt:'2024-01-01T12:00:00Z',target:'2024-06-28',precision:'day',scenario:'base',unit:'index_points',value:100,baseDate:null,baseValue:null,sourceUrl:'https://example.org/a',sourceTitle:'fixture'};
const b={...a,id:'b',publishedAt:'2024-02-01T12:00:00Z',value:110,sourceUrl:'https://example.org/b'};
const note=(record,topic,premise,over={})=>({statementId:record.id,topic,premise,revisionReason:null,sourceUrl:record.sourceUrl,availableAt:record.publishedAt,...over});
const payload={format:'INVESTLAB_INSTITUTION_PREMISES_LOCAL_V1',notes:[note(a,'rates','synthetic first'),note(b,'rates','synthetic revised',{riskMentioned:true}),note(a,'credit','hidden wrong source',{sourceUrl:b.sourceUrl}),note(b,'credit','valid credit'),note(b,'growth','hidden late content',{availableAt:'2024-02-01T12:00:01Z'})]};
const file=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
test('premise original binding, missing evidence audit and clearing on PC/mobile',async()=>{
 const browser=await chromium.launch();try{for(const width of [1280,390,320]){
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
   const origin='https://research.invalid',root=path.resolve('.'),outside=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
   await p.locator('#institutionConsent').check();await p.locator('#institutionFile').setInputFiles(file('institution.json',{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[a,b]}));
   await p.locator('#institutionActualDetails summary').click();
   await p.locator('#institutionActualConsent').check();
   await p.locator('#institutionActualSource').fill('synthetic test fixture');
   await p.locator('#institutionActualFile').setInputFiles({name:'paired.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n2024-06-27,101\n2024-06-28,108\n')});
   await p.waitForFunction(()=>document.querySelector('#institutionActualStatus').textContent.includes('로컬 종가 2건'));
   await p.locator('#institutionPremises summary').click();await p.locator('#ipConsent').check();
   await p.locator('#ipFile').setInputFiles(file('premises.json',payload));await p.waitForFunction(()=>document.querySelector('#ipStatus').textContent.includes('입력 전망 전제 비교'));
   const row=p.locator('#ipOutput details');await row.locator('summary').click();
   const result=await row.innerText();assert.match(result,/양쪽 비교 1개 · 문구 변경 1개 · 비교 불가 7개/);assert.match(result,/신용 · 직전 원문 주소 불일치 \/ 변경 연결 선언/);assert.match(result,/경기 · 직전 근거 미입력 \/ 변경 발표 이후 가용/);assert.match(result,/synthetic revised/);assert.doesNotMatch(result,/hidden wrong source|hidden late content/);assert.equal(await row.locator('a').count(),3);
   assert.match(await row.locator('[data-premise-outcome="paired"]').innerText(),/목표일 종가 108 · 절대오차 8 → 2포인트 · 감소 6포인트/);
   const review=row.locator('[data-error-review="b"]');
   assert.match(await review.innerText(),/과소 8포인트 → 과대 2포인트.*수정본에만 근거가 입력된 주제 · 없음/s);
   await review.locator('select').selectOption('rates');
   assert.match(await review.innerText(),/직전 근거 · synthetic first .*수정 근거 · synthetic revised/);
   const memo=review.locator('textarea').first();await memo.fill('합성 메모');
   await review.locator('select').selectOption('credit');assert.equal(await memo.inputValue(),'');
   await review.locator('select').selectOption('rates');assert.equal(await memo.inputValue(),'합성 메모');
   const timing=await row.locator('[data-premise-timing="b"]').innerText();
   assert.match(timing,/문구 변경 1개 중 수정 이유 기재 0개/);
   assert.match(timing,/금리 · 직전 발표 후 수정 발표까지 가용/);
   assert.match(timing,/경기 · 수정 발표 뒤 가용 · 비교 제외/);
   const common=p.locator('[data-common-premise-window="2024-02"]');assert.match(await common.innerText(),/수치 수정 비교 1 \/ 1개 그룹 · 하향 0개/);assert.match(await common.locator('[data-common-premise-topic="rates"]').innerText(),/문구 변경 1 \/ 비교 1 · 미확인 0/);assert.match(await common.locator('[data-common-premise-topic="credit"]').innerText(),/문구 변경 0 \/ 비교 0 · 미확인 1/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   assert.match(await common.locator('[data-risk-mention="rates"]').innerText(),/금리 위험 언급 1[/]1개 그룹.*언급 발표 b/);
   assert.match(await common.locator('[data-reason-group="blackrock"]').innerText(),/상향 · 100 → 110포인트.*변경 사유 미확인/s);
   const alert={format:'INVESTLAB_INSTITUTION_DROP_LOCAL_V1',ticker:'SPX',threshold:5,
    statements:[{id:b.id,sourceUrl:b.sourceUrl,publishedAt:b.publishedAt,availableAt:b.publishedAt,warning:true,basis:'synthetic warning'}]};
   await p.locator('#ipFile').setInputFiles(file('warning.json',alert));
   const warning=p.locator('[data-warning-record="b"]');
   assert.match(await warning.innerText(),/수정 · b · 후속 관측 부족.*경고 명시 · synthetic warning/s);
   assert.match(await p.locator('[data-warning-group]').innerText(),/확보 최초 · 발표 1건 · 사전 경고 비교 보류/);
   const third={...b,id:'c',publishedAt:'2024-03-01T12:00:00Z',sourceUrl:'https://example.org/c',value:104};
   await p.locator('#institutionFile').setInputFiles(file('three.json',{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[third,b,a]}));
   await p.locator('#ipConsent').check();
   await p.locator('#ipFile').setInputFiles(file('three-notes.json',{...payload,notes:[...payload.notes,note(third,'rates','synthetic first')]}));
   const trail=p.locator('[data-premise-trail="observed"]');
   await trail.locator('summary').click();
   assert.match(await trail.innerText(),/발표 순서 a → b → c.*절대오차 8 → 4포인트.*금리 · 변경 후 최초 문구로 복귀 · 변경 발표 b, c/s);
   await p.locator('#institutionActualConsent').uncheck();
   assert.equal(await p.locator('#ipOutput').textContent(),'');
   await p.locator('#ipFile').setInputFiles(file('without-close.json',payload));
   await p.locator('[data-premise-outcome="unlinked"]').first().waitFor({state:'attached'});
   assert.doesNotMatch(await p.locator('#ipOutput').textContent(),/목표일 종가 108/);
   await p.locator('#institutionPremises > details > summary').click();assert.equal(await p.locator('#ipOutput').textContent(),'');assert.equal(await p.locator('#ipConsent').isChecked(),false);
   assert.equal(await p.locator('#ipFile').isDisabled(),true);assert.equal(await p.locator('#institutionConsent').isChecked(),true);
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});
