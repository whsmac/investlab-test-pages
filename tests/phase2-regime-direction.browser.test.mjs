import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const row=(id,day,score,ticker='NDX',methodVersion='fixture-v1')=>({id,ticker,asOf:'2024-01-'+String(day).padStart(2,'0')+'T12:00:00Z',methodVersion,candidate:'growth',riskScore:score,evidence:[]});
test('22-45 same score with opposite directions, missing not neutral, isolated local regime input',async()=>{
 const browser=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const external=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin||r.request().method()!=='GET'){external.push(u.href);return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'long-risk-research.html');
 await page.locator('#regimeReview summary').first().click();assert.equal(await page.locator('#rgFile').isDisabled(),true);
 await page.locator('#rgConsent').check();
 const records=[row('a',1,25),row('b',11,65),row('c',1,95,'SPX'),row('d',11,65,'SPX'),row('e',1,null,'NDX','fixture-missing'),row('f',11,65,'NDX','fixture-missing')];
 await page.locator('#rgFile').setInputFiles({name:'synthetic-regime.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_REGIME_LOCAL_V1',records}))});
 await page.waitForFunction(()=>Array.from(document.querySelector('#rgMethod').options).some(x=>x.value==='fixture-v1'));
 await page.locator('#rgMethod').selectOption('fixture-v1');let line=page.locator('[data-regime-risk-direction]');assert.equal(await line.getAttribute('data-regime-risk-direction'),'worsening');assert.match(await line.innerText(),/25 → 65점 · \+40점 · 악화/);assert.match(await page.locator('#rgStatus').innerText(),/실제 시장 국면 미확정/);
 await page.locator('#rgTicker').selectOption('SPX');assert.equal(await line.getAttribute('data-regime-risk-direction'),'improving');assert.match(await line.innerText(),/95 → 65점 · -30점 · 개선/);
 await page.locator('#rgTicker').selectOption('NDX');await page.locator('#rgMethod').selectOption('fixture-missing');assert.equal(await line.getAttribute('data-regime-risk-direction'),'missing');assert.match(await line.innerText(),/비교 불가/);assert.doesNotMatch(await line.innerText(),/보합/);
 const speeds=[row('s1',1,20),row('s2',6,30),{...row('s3',16,60),candidate:'slowing'}];
 await page.locator('#rgFile').setInputFiles({name:'synthetic-speed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_REGIME_LOCAL_V1',records:speeds}))});
 const speed=page.locator('[data-regime-speed]'),span=page.locator('[data-regime-direction-span]'),candidateSpan=page.locator('[data-regime-candidate-span]');
 await speed.waitFor({state:'visible'});assert.equal(await speed.innerText(),'현재 변화 속도 +3점/일 · 직전 변화 속도 +2점/일 · 속도 차이 +1점/일');
 assert.match(await span.innerText(),/2024-01-01T12:00:00Z ~ 2024-01-16T12:00:00Z · 15일/);assert.match(await candidateSpan.innerText(),/2024-01-16T12:00:00Z ~ 2024-01-16T12:00:00Z · 0일/);
 const gap=[speeds[0],{...speeds[1],riskScore:null},speeds[2]];
 await page.locator('#rgFile').setInputFiles({name:'synthetic-gap.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_REGIME_LOCAL_V1',records:gap}))});
 await page.waitForFunction(()=>document.querySelector('[data-regime-speed]')?.textContent.includes('현재 변화 속도 미확인'));
 assert.equal(await speed.innerText(),'현재 변화 속도 미확인 · 직전 변화 속도 미확인 · 속도 차이 미확인');assert.match(await span.innerText(),/미확인/);
 const ev=(ground,direction,day,source='synthetic fixture')=>({ground,direction,publishedAt:'2024-01-01T12:00:00Z',availableAt:'2024-01-'+String(day).padStart(2,'0')+'T12:00:00Z',source,note:'synthetic opinion'});
 const evidenceRows=[{...row('e1',6,25),evidence:[ev('earnings','improving',2),ev('credit','worsening',3),ev('flows','mixed',4)]},{...row('e2',11,65),candidate:'slowing',evidence:[ev('earnings','worsening',2,'other synthetic fixture'),ev('credit','worsening',9),ev('technical','improving',10)]}];
 await page.locator('#rgFile').setInputFiles({name:'synthetic-evidence.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_REGIME_LOCAL_V1',records:evidenceRows}))});
 const es=page.locator('[data-regime-evidence-summary]');await page.waitForFunction(()=>document.querySelector('[data-regime-evidence-summary]')?.textContent.includes('판단 근거 3/8'));
 assert.match(await es.innerText(),/개선 1 · 악화 2 · 보합 0 · 상충 0 · 미확보 5 · 서로 상충하는 입력 근거 있음/);
 const comparison=page.locator('[data-regime-evidence-comparison]');await comparison.locator('summary').click();assert.match(await comparison.innerText(),/비교 가능 2\/8 · 방향 변경 1 · 신규 입력 1 · 이번 미입력 1/);
 assert.match(await comparison.locator('[data-regime-ground-change="earnings"]').innerText(),/방향 변경 · 개선 → 악화.*입력 출처 변경.*가용시점 갱신 미확인/);
 assert.match(await comparison.locator('[data-regime-ground-change="credit"]').innerText(),/동일 방향 · 악화 → 악화/);
 assert.match(await comparison.locator('[data-regime-ground-change="technical"]').innerText(),/신규 입력 · 미확보 → 개선/);
 assert.match(await comparison.locator('[data-regime-ground-change="flows"]').innerText(),/이번 미입력 · 상충 → 미확보/);
 assert.match(await comparison.locator('[data-regime-ground-change="economy"]').innerText(),/양쪽 미확보/);
 assert.match(await candidateSpan.innerText(),/후보 변경 관측.*미검증/);
 await page.locator('#rgClear').click();assert.equal(await line.count(),0);assert.equal(await page.locator('#rgFile').isDisabled(),true);assert.match(await page.locator('#rgStatus').innerText(),/판단 보류/);
 await page.locator('#lsDate').fill('2024-01-24');await page.locator('#ls-base-index').fill('3');await page.locator('#lsRun').click();
 const before=await page.locator('#lsOutput').innerText();assert.match(await page.locator('#lsStatus').innerText(),/사용자 입력 가정 계산/);
 await page.locator('#lsCompoundReview summary').click();assert.equal(await page.locator('#lsCompoundFile').isDisabled(),true);await page.locator('#lsCompoundConsent').check();
 const day=n=>'2024-01-'+String(n).padStart(2,'0'),at=n=>day(n)+'T22:00:00Z';
 const bindings=[{seriesId:'I10',sourceId:'demo-vix',unit:'points',maxAgeDays:5},{seriesId:'I13',sourceId:'demo-credit',unit:'%',maxAgeDays:5}];
 const packet={format:'INVESTLAB_RISK_REVIEW_LOCAL_V1',ticker:'NDX',checkpoints:[21,22,23,24].map(n=>({label:day(n),asOf:at(n)})),bindings,records:bindings.flatMap(b=>[...Array.from({length:22},(_,i)=>i+1),24].map(n=>({seriesId:b.seriesId,sourceId:b.sourceId,versionId:'v1',value:n,observationDate:day(n),publishedAt:at(n),availableAt:at(n),evidenceRef:'shared-synthetic',firstAvailableVerified:true}))),assessments:[],directionReview:{format:'INVESTLAB_INDICATOR_DIRECTION_REVIEW_V1',ticker:'NDX',recordedAt:at(20),rules:bindings.map(b=>({indicatorId:b.seriesId,sourceId:b.sourceId,unit:b.unit,orientation:'high',baseline:'pooled',enterPercentile:90,exitPercentile:70,minObservations:2,maxGapDays:5,rationale:'synthetic hypothesis'}))}};
 const upload=v=>page.locator('#lsCompoundFile').setInputFiles({name:'synthetic-compound.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});
 await upload(packet);const pair=page.locator('[data-compound-pair="R03-R04"]');await pair.waitFor({state:'visible'});assert.match(await pair.innerText(),/비교 가능 4\/4 · 미확인 0 · 동시 활성 3 · 양쪽 새 관측 2 · 비중첩 원본 그룹 0/);assert.equal(await page.locator('#lsOutput').innerText(),before);
 await upload({...packet,ticker:'SPX'});await page.waitForFunction(()=>document.querySelector('#lsCompoundStatus').textContent.includes('연결 보류'));assert.equal(await pair.count(),0);
 await upload(packet);await pair.waitFor({state:'visible'});await page.locator('#ls-base-index').fill('4');assert.equal(await pair.count(),0);assert.equal(await page.locator('#lsCompoundFile').isDisabled(),true);
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await c.close();}}
 }finally{await browser.close();}
});
