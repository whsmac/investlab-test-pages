import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';import {createHash} from 'node:crypto';
const t=d=>d+'T12:00:00Z';
const s={id:'CPI-YOY-NSA',provider:'synthetic fixture',metric:'CPI year-on-year',frequency:'monthly',unit:'percent',basis:'year-on-year',seasonalAdjustment:'NSA'};
const f={id:'f1',institution:'Fixture A',seriesId:s.id,period:'2024-01',scenario:'base',value:3,publishedAt:t('2024-02-01'),availableAt:t('2024-02-01'),sourceUrl:'https://example.org/f',sourceVersion:'1'};
const r={id:'r1',seriesId:s.id,period:f.period,edition:1,value:3.2,publishedAt:t('2024-02-13'),availableAt:t('2024-02-13'),sourceUrl:'https://example.org/r',sourceVersion:'1'};
const w={id:'w1',institution:f.institution,seriesId:s.id,period:f.period,scenario:f.scenario,cutoffAt:t('2024-02-12')};
const fixture={format:'INVESTLAB_INSTITUTION_MACRO_LOCAL_V1',classification:'synthetic',series:[s],windows:[w,{...w,id:'w2',period:'2024-02'}],forecasts:[f],releases:[r,{...r,id:'r2',edition:2,value:2.9,publishedAt:t('2024-03-13'),availableAt:t('2024-03-13'),sourceVersion:'2'}]};
test('private macro crosscheck on actual institution page, explicit time, classification and reset',async()=>{const b=await chromium.launch();try{for(const width of [1280,390,320]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const origin='https://research.invalid',root=path.resolve('.'),requests=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const p=path.resolve(root,u.pathname.slice(1));if(!p.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(p),contentType:p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');await p.locator('#institutionMacroReview summary').click();assert.equal(await p.locator('#imFile').isDisabled(),true);
 await p.locator('#imConsent').check();await p.locator('#imAsOf').fill('2099-01-01T00:00:00Z');assert.equal(await p.locator('#imFile').isDisabled(),true);await p.locator('#imAsOf').fill('2024-04-01T00:00:00Z');
 const load=raw=>p.locator('#imFile').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
 await load(fixture);await p.waitForFunction(()=>document.querySelector('#imStatus').textContent.includes('합성자료'));
 assert.match(await p.locator('#imResult').innerText(),/계획 2건 · 최초 비교 1건 · 최초·최신 비교 1건 · 제외 1건/);
 assert.ok((await p.locator('#imResult').innerText()).includes(createHash('sha256').update(JSON.stringify(fixture)).digest('hex')));
 assert.match(await p.locator('#imResult').innerText(),/최초본만 0 · 수정 발표 비교 1 · 최신 비교 불가 0/);
 assert.match(await p.locator('#imResult').innerText(),/최초 평균절대오차 0.2 · 동일 표본 최초 오차 0.2 · 최신 오차 0.1/);
 await p.locator('#imResult details summary').click();assert.match(await p.locator('#imResult').innerText(),/최초 발표 1판/);assert.match(await p.locator('#imResult').innerText(),/최신 발표 2판/);assert.match(await p.locator('#imResult').innerText(),/전망 출처 선언 1 · https:\/\/example\.org\/f/);assert.match(await p.locator('#imResult').innerText(),/최신 출처 선언 2 · https:\/\/example\.org\/r/);assert.match(await p.locator('#imResult').innerText(),/발표본 없음/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.equal(await p.locator('#imBlsMetadata').count(),0);
 const edited=structuredClone(fixture);edited.forecasts.push({...f,id:"old",publishedAt:t("2024-01-20"),availableAt:t("2024-01-20"),value:3.3});await load(edited);await p.getByText(/전망 재발표 1개 창/).waitFor();assert.match(await p.locator("#imResult").innerText(),/첫 공표 -0.1 → 개정본 0.3/);
 const shared=structuredClone(fixture);shared.windows.push({...w,id:'own-window',institution:'Own supplied',cutoffAt:'2024-02-12T21:00:00+09:00'});shared.forecasts.push({...f,id:'own-f',institution:'Own supplied',value:3.3});
 await load(shared);await p.locator('#imCommonA').waitFor();await p.locator('#imCommonA').selectOption('Fixture A');await p.locator('#imCommonB').selectOption('Own supplied');
 const common=p.locator('#imCommonOutput');assert.match(await common.innerText(),/계획 합집합 2건 · 공통 최초 1건 · 공통 최초·최신 1건/);assert.match(await common.innerText(),/Fixture A · 공통 최초 평균절대오차 0.2/);assert.match(await common.innerText(),/Own supplied · 공통 최초 평균절대오차 0.1/);assert.equal(await common.locator('[data-period-weighted]').count(),2);
 assert.match(await common.innerText(),/기간별 동일 가중 · 최초 1개 기간/);
 assert.match(await common.innerText(),/Fixture A · 기간별 최초 평균절대오차 0.2/);
 await common.locator('summary').click();assert.match(await common.innerText(),/계획 비교창 누락/);
 await p.locator('#imCommonB').selectOption('Fixture A');assert.match(await common.innerText(),/서로 다른 두 참여자/);assert.doesNotMatch(await common.innerText(),/평균절대오차/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);

 const bs={id:'LNS14000000',provider:'BLS',metric:'unemployment rate',frequency:'monthly',unit:'percent',basis:'civilian U-3',seasonalAdjustment:'SA'};
 const bf={...f,seriesId:bs.id,period:'2020-02',publishedAt:'2020-03-05T00:00:00Z',availableAt:'2020-03-05T00:00:00Z'};
 const br={...r,seriesId:bs.id,period:bf.period,publishedAt:'2020-03-06T13:30:00Z',availableAt:'2020-03-06T13:30:00Z',sourceUrl:'https://www.bls.gov/news.release/archives/empsit_03062020.htm'};
 const bp={...fixture,series:[bs],forecasts:[bf],releases:[br,{...br,id:'r2',edition:2,publishedAt:'2020-09-23T13:30:00Z',availableAt:'2020-09-23T13:30:00Z'}],windows:[{...w,seriesId:bs.id,period:bf.period,cutoffAt:'2020-03-05T12:00:00Z'}]};
 await load(bp);await p.locator('#imBlsMetadata').waitFor({state:'visible'});assert.match(await p.locator('#imBlsMetadata').innerText(),/발표 메타데이터 일치 1건/);assert.match(await p.locator('#imBlsMetadata').innerText(),/수정 발표 계보 미확인 1건/);assert.match(await p.locator('#imBlsMetadata').innerText(),/독립 실증 0건/);
 await p.locator('#imBlsMetadata summary').click();assert.match(await p.locator('#imBlsMetadata').innerText(),/2020-09-23/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#imAsOf').fill('2020-03-07T00:00:00Z');await load(bp);await p.locator('#imBlsMetadata').waitFor({state:'visible'});await p.locator('#imBlsMetadata summary').click();assert.doesNotMatch(await p.locator('#imBlsMetadata').innerText(),/2020-09-23|2024-01-10/);
 await p.locator('#imAsOf').fill('2024-02-20T00:00:00Z');assert.equal(await p.locator('#imResult').innerText(),'');
 await load({...fixture,classification:'user-supplied-unverified'});await p.waitForFunction(()=>document.querySelector('#imStatus').textContent.includes('사용자 제공 미검증'));
 await load({});await p.waitForFunction(()=>document.querySelector('#imStatus').textContent.includes('자료 읽기 실패'));assert.equal(await p.locator('#imResult').innerText(),'');
 await load(fixture);await p.waitForFunction(()=>document.querySelector('#imStatus').textContent.includes('합성자료'));await p.locator('#imConsent').uncheck();assert.equal(await p.locator('#imResult').innerText(),'');assert.equal(await p.locator('#imFile').isDisabled(),true);
 // Same-task close/reopen clears the output and consent, including pending file reads.
 await p.locator('#imConsent').check();await p.locator('#imAsOf').fill('2024-04-01T00:00:00Z');await load(fixture);await p.waitForFunction(()=>document.querySelector('#imStatus').textContent.includes('합성자료'));
 await p.evaluate(()=>{const d=document.querySelector('#institutionMacroReview > details');d.open=false;d.open=true;});assert.equal(await p.locator('#imResult').innerText(),'');assert.equal(await p.locator('#imConsent').isChecked(),false);assert.equal(await p.locator('#imFile').isDisabled(),true);
 await p.locator('#imConsent').check();await p.locator('#imAsOf').fill('2024-04-01T00:00:00Z');await p.evaluate(()=>{const original=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){const f=this;return new Promise((resolve,reject)=>{window.releaseMacroFixture=()=>original.call(f).then(resolve,reject);});};});await load(fixture);await p.waitForFunction(()=>typeof window.releaseMacroFixture==='function');
 await p.evaluate(()=>{const d=document.querySelector('#institutionMacroReview > details');d.open=false;d.open=true;});await p.evaluate(async()=>{await window.releaseMacroFixture();await new Promise(r=>setTimeout(r,0));});assert.equal(await p.locator('#imResult').innerText(),'');assert.equal(await p.locator('#imConsent').isChecked(),false);assert.equal(await p.locator('#imFile').isDisabled(),true);
 await p.locator('#institutionMacroReview > details > summary').click();await p.waitForFunction(()=>!document.querySelector('#institutionMacroReview > details').open);assert.equal(await p.locator('#imFile').isDisabled(),true);
 await p.locator('#institutionTab').selectOption('collection');assert.equal(await p.locator('#institutionMacroReview').isHidden(),true);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.ok(requests.every(x=>x.startsWith(origin+'/')));assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}});

