import test from 'node:test';import assert from 'node:assert/strict';import path from 'node:path';import {readFile} from 'node:fs/promises';import {chromium} from 'playwright';
import {approvedSepArchiveRows,SEP_ARCHIVE_ID} from '../src/analysis/phase2-sep-revision-archive.mjs';
import {revisionInsertRows} from '../src/sync/event-revision-archive-store.mjs';
const origin='https://research.invalid',root=path.resolve('.');
test('approved official SEP comparison and collection, cutoff and private archive default closed',async()=>{
 const browser=await chromium.launch();try{for(const width of [390,1280]){
  const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'});try{
   const errors=[],outside=[];let sdkLoads=0;await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0'&&q.request().method()==='GET'){sdkLoads++;return q.fulfill({body:'window.supabase=window.__sepMockSdk;',contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});}if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}const file=path.resolve(root,u.pathname.slice(1));if(!file.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const mockRows=revisionInsertRows(await approvedSepArchiveRows(),'owner',SEP_ARCHIVE_ID);
   await c.addInitScript(({rows})=>{
    localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture_only'}));
    localStorage.setItem('investlab_shared_data_auth_v1','fixture-only');
    window.__sepReads=0;window.__sepBad=false;
    window.__sepMockSdk={createClient:()=>({auth:{
     getUser:async()=>({data:{user:{id:'owner',is_anonymous:false}}}),
     onAuthStateChange(cb){window.__sepAuth=cb;return {data:{subscription:{unsubscribe(){window.__sepAuth=null;}}}};}
    },from(table){
     if(table!=='investlab_phase2_event_revision_archive')throw Error('unexpected table');
     const f={};return {select(){return this;},eq(k,v){f[k]=v;return this;},order(){return this;},
      async limit(n){if(n!==3||f.user_id!=='owner'||f.archive_id!=='official-sep-table1')throw Error('query');window.__sepReads++;
       return {data:window.__sepBad?rows.slice(0,1):rows};}}
    }})};
   },{rows:mockRows});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/institution-outlook.html');
   const sep=p.locator('#institutionOfficialSep');await sep.waitFor();await sep.locator('input[type=text]').fill('2026-12-09T18:59:59Z');assert.equal(await sep.locator('[data-official-sep-release]').count(),1);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');assert.equal(await sep.locator('[data-official-sep-release]').count(),2);assert.equal(await sep.locator('[data-sep-metric]').count(),50);assert.match(await sep.innerText(),/위원회 확정 계획·주가지수 전망·실제 성과가 아닙니다/);
   const stored=sep.locator('#officialSepRevisionArchive');assert.equal(await p.evaluate(()=>window.__sepReads),0);assert.equal(sdkLoads,0);
   await stored.locator('summary').click();const accept=stored.locator('input[type=checkbox]'),load=stored.locator('button');
   assert.equal(await load.isDisabled(),true);await accept.check();await load.click();
   await stored.locator('[data-sep-verified=true]').waitFor();assert.equal(sdkLoads,1);
   assert.deepEqual(await stored.locator('[data-sep-stored-release]').allTextContents(),['2026-09-16 · 중앙값 4.1% · 직전 발표 대비 +0.5%p','2026-12-09 · 중앙값 4.6% · 직전 발표 대비 +0.5%p']);
   await sep.locator('input[type=text]').fill('2026-12-09T18:59:59Z');assert.equal(await stored.locator('[data-sep-verified]').count(),0);
   await load.click();await stored.locator('[data-sep-verified=true]').waitFor();assert.equal(await stored.locator('[data-sep-stored-release]').count(),1);
   await p.evaluate(()=>window.__sepAuth('SIGNED_OUT',null));assert.equal(await stored.locator('[data-sep-verified]').count(),0);assert.equal(await accept.isChecked(),false);
   await accept.check();await p.evaluate(()=>window.__sepBad=true);await load.click();
   await stored.getByText(/보존 판본 확인 실패/).waitFor();assert.equal(await stored.locator('[data-sep-verified]').count(),0);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');
   await p.locator('#institutionTab').selectOption('monetary');
   assert.equal(await sep.locator('[data-sep-dot-release]').count(),2);
   const latestDots=sep.locator('[data-sep-dot-release="2026-12-09"]');
   const year=latestDots.locator('[data-sep-dot-target="2027"]');
   assert.match(await year.innerText(),/2027년 말 · 18명.*표시 중앙값 462.5bp.*중앙값 아래 1명 \/ 동일 9명 \/ 위 8명.*2026-09-16 대비 중앙값 \+50bp/s);
   assert.match(await latestDots.innerText(),/시장 내재금리 비교 불가/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await sep.locator('input[type=text]').fill('2026-12-09T18:59:59Z');
   assert.equal(await latestDots.count(),0);assert.equal(await sep.locator('[data-sep-dot-release]').count(),1);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');
   await p.locator('#institutionTab').selectOption('collection');assert.equal(await sep.locator('[data-sep-dot-release]').count(),0);assert.match(await sep.innerText(),/확보 2개 SEP 공식 발표/);assert.match(await sep.innerText(),/IMF WEO 과거 연간 실업률 표 B1 선택 셀 4개 발표/);
   await p.locator('#institutionTab').selectOption('performance');assert.match(await sep.innerText(),/실제 결과·동일 기준 평가표/);
   const history=sep.locator('#sepHistoricalUnemployment');
   const y24=history.locator('[data-sep-historical-year="2024"]'),y25=history.locator('[data-sep-historical-year="2025"]');
   assert.equal(await y24.locator('[data-sep-historical-forecast]').count(),4);
   assert.match(await y24.innerText(),/평균 약 4.133% · 전망 표기 정밀도로 4.1%/);
   assert.match(await y24.locator('[data-sep-historical-forecast="2024-09-18"]').innerText(),/\+0.3%p · 중앙경향 벗어남 · 범위 벗어남/);
   assert.match(await y25.innerText(),/공식 미발표 월 포함 · 분기 평균·오차 평가 보류/);
   const weo=sep.locator('#weoHistoricalUnemployment'),w24=weo.locator('[data-weo-historical-year="2024"]'),w25=weo.locator('[data-weo-historical-year="2025"]');
   assert.match(await weo.innerText(),/연간 기준이며 위 SEP 4분기 평균과 동일 표본으로 비교하지 않습니다/);
   assert.equal(await w24.locator('[data-weo-forecast]').count(),3);
   assert.match(await w24.locator('[data-weo-forecast="2023-10-10"]').innerText(),/-0.2%p/);
   assert.match(await w25.innerText(),/후속 과거 값 확인 전 · 오차 평가 보류/);
   const gdp=sep.locator('#institutionHistoricalGdp'),g24=gdp.locator('[data-institution-gdp-year="2024"]'),g25=gdp.locator('[data-institution-gdp-year="2025"]');
   assert.match(await gdp.innerText(),/공통 결과 대조 가능 2개 목표연도 · 선택 발표쌍 7개/);
   assert.equal(await g24.locator('[data-institution-gdp-pair]').count(),3);assert.equal(await g25.locator('[data-institution-gdp-pair]').count(),4);
   assert.match(await g24.locator('[data-institution-gdp-pair="2024-10-23"]').innerText(),/차이 34일.*SEP.*2024-09-18.*2.0%.*-0.4%p.*WEO.*2024-10-22.*2.5%.*\+0.1%p/s);
   assert.match(await g25.innerText(),/연준 후속 발표 실제값 2.0%/);
   assert.match(await g24.innerText(),/IMF 후속 과거 값 2.4%.*표시 정밀도 일치/);
   const vintage=sep.locator('#institutionBlsVintageCrosscheck');
   const b24=vintage.locator('[data-bls-crosscheck="SEP-2024"]'),b25=vintage.locator('[data-bls-crosscheck="SEP-2025"]'),bw=vintage.locator('[data-bls-crosscheck="WEO-2024"]');
   for(const d of [b24,b25,bw])await d.locator('summary').click();
   assert.equal(await b24.locator('[data-bls-vintage-month]').count(),3);
   assert.match(await b24.innerText(),/4\.133% → 해당 발표판 월별 평균 4\.133%.*값 변경 월 0개/);
   assert.equal(await bw.locator('[data-bls-vintage-month]').count(),12);
   for(const [month,re] of [['2024-03',/3\.8%.*3\.9%/],['2024-07',/4\.3%.*4\.2%/]]){
    const r=bw.locator('[data-bls-vintage-month="'+month+'"]');assert.match(await r.innerText(),re);assert.equal(await r.locator('a').count(),2);
   }
   assert.match(await bw.locator('[data-bls-vintage-forecast="2023-10-10"]').innerText(),/-0\.2%p.*-0\.2%p/);
   assert.match(await b25.innerText(),/기간 평균 및 전망 오차 평가 보류/);
   assert.match(await b25.locator('[data-bls-vintage-month="2025-10"]').innerText(),/미발표\/미확보.*미확보/);
   assert.match(await b25.locator('[data-bls-vintage-month="2025-11"]').innerText(),/4\.6%.*4\.5%/);
   assert.equal(await b25.locator('[data-bls-vintage-forecast]').count(),4);
   assert.match(await b25.locator('[data-bls-vintage-forecast]').first().innerText(),/평가 보류.*평가 보류/);
   await sep.locator('input[type=text]').fill('2025-01-11T05:59:59Z');
   assert.equal(await vintage.locator('[data-bls-vintage-month]').count(),0);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');
   const inflation=sep.locator('#sepInflationPolicyHistory'),p24=inflation.locator('[data-sep-inflation-policy-year="2024"]'),p25=inflation.locator('[data-sep-inflation-policy-year="2025"]');
   assert.match(await inflation.innerText(),/2개 목표연도 · 10개 선택 발표/);
   assert.match(await p24.innerText(),/실제 PCE 2.6% · 실제 연말 정책금리 4.4%/);
   assert.match(await p24.locator('[data-sep-inflation-policy-release="2024-09-18"]').innerText(),/PCE 2.3% \(오차 -0.3%p\).*적정 정책금리 4.4% \(실제와 차이 0.0%p\)/);
   assert.match(await p25.innerText(),/실제 PCE 2.8% · 실제 연말 정책금리 3.6%/);
   assert.match(await p25.locator('[data-sep-inflation-policy-revision]').innerText(),/GDP 절대오차 변화 \+0.2%p · PCE 절대오차 변화 -0.5%p/);
   assert.match(await inflation.innerText(),/금리 차이는 예측오차 점수에 합산하지 않습니다/);
   const uncertainty=sep.locator('#sepHistoricalErrorRanges');
   await sep.locator('input[type=text]').fill('2026-12-10T06:00:00Z');
   assert.match(await uncertainty.innerText(),/참가자 SEP 자체 적중률/);
   assert.equal(await uncertainty.locator('[data-sep-error-metric]').count(),4);
   let rmse=uncertainty.locator('[data-sep-error-metric="real_gdp"]');await rmse.locator('summary').click();
   assert.match(await rmse.locator('[data-sep-error-year="2026"]').innerText(),/2026-09-16 가을 ±1.4%p.*2026-12-09 겨울 ±0.9%p.*-0.5%p/);
   assert.equal(await rmse.locator('[data-sep-error-year="2026"] a[href$="#page=16"]').count(),2);
   let risk=uncertainty.locator('#sepPublishedRiskAssessments');await risk.locator('summary').click();
   assert.equal(await risk.locator('[data-sep-risk-edition]').count(),2);
   assert.match(await risk.locator('[data-sep-risk-edition="2026-12-09"] [data-sep-risk-metric="pce"]').innerText(),/1\/1\/16명.*1\/0\/17명/);
   assert.match(await risk.innerText(),/6개 분포 모두 일치/);
   await sep.locator('input[type=text]').fill('2026-12-10T05:59:59Z');
   assert.equal(await uncertainty.locator('[data-sep-risk-edition]').count(),1);
   assert.doesNotMatch(await uncertainty.textContent(),/2026-12-09|6개 분포 모두 일치/);
   await sep.locator('input[type=text]').fill('2026-09-17T05:59:59Z');
   assert.match(await uncertainty.innerText(),/표시 가능한 보관 판본 없음/);
   assert.equal(await uncertainty.locator('[data-sep-error-metric]').count(),0);
   await sep.locator('input[type=text]').fill('2026-09-17T05:59:59Z');assert.match(await p25.innerText(),/후속 PCE·정책금리 결과 미확인/);assert.doesNotMatch(await p25.innerText(),/실제 연말 정책금리/);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');
   const investment=sep.locator('#institutionInvestmentVintage'),i22=investment.locator('[data-investment-vintage-year="2022"]'),i23=investment.locator('[data-investment-vintage-year="2023"]'),i24=investment.locator('[data-investment-vintage-year="2024"]');
   assert.match(await investment.innerText(),/3개 사례/);
   assert.match(await i22.innerText(),/고정자본형성 증가\/감소 방향 수정/);
   assert.match(await i23.innerText(),/초기값 대비 성장률 변화 \+0.3%p · 동일 후속 판본의 성장률 변화 -0.1%p/);
   assert.match(await i24.innerText(),/지출 증가에도 성장 둔화/);
   assert.equal(await i24.locator('a[href^="https://www.imf.org/"]').count(),6);
   await sep.locator('input[type=text]').fill('2026-10-14T05:59:59Z');assert.match(await i24.innerText(),/후속 판본 대기/);assert.doesNotMatch(await i24.innerText(),/2025년 연간|성장 둔화/);
   await sep.locator('input[type=text]').fill('2026-10-14T06:00:00Z');assert.match(await i24.innerText(),/2025년 연간.*실질 GDP 2.3%/);
   await sep.locator('input[type=text]').fill('2025-04-23T06:00:00Z');assert.match(await g24.innerText(),/IMF 후속 과거 값 2.5%/);assert.match(await g24.innerText(),/공통 기준 후속 연준 실제값 미확인/);
   await sep.locator('input[type=text]').fill('2025-12-11T05:59:59Z');assert.match(await g24.innerText(),/공통 기준 후속 연준 실제값 미확인/);
   await sep.locator('input[type=text]').fill('2025-12-11T06:00:00Z');assert.match(await g24.innerText(),/공통 기준: 연준 후속 발표 실제값 2.4%/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await sep.locator('input[type=text]').fill('2025-10-15T05:59:59Z');assert.match(await w24.innerText(),/후속 과거 값 확인 전/);assert.doesNotMatch(await w24.innerText(),/IMF 후속값 대비 오차/);
   await sep.locator('input[type=text]').fill('2025-10-15T06:00:00Z');assert.match(await w24.innerText(),/IMF 후속 발표의 과거 값 4.0%/);
   await sep.locator('input[type=text]').fill('2025-01-11T05:59:59Z');assert.match(await y24.innerText(),/월별 발표 대기/);assert.doesNotMatch(await y24.innerText(),/4\.133/);
   await sep.locator('input[type=text]').fill('2025-01-11T06:00:00Z');assert.match(await y24.innerText(),/4\.133/);
   assert.doesNotMatch(await y25.innerText(),/공식 미발표 월 포함/);
   await sep.locator('input[type=text]').fill('2026-12-09T19:00:00Z');
   await p.locator('#institutionTab').selectOption('flows');assert.equal(await sep.isHidden(),true);
   await p.goto(origin+'/market-inflection-research.html');const archive=p.locator('#nbServerArchive');assert.equal(await archive.count(),1);assert.equal(await archive.locator('button').first().isDisabled(),true);assert.equal(await archive.locator('input[type=checkbox]').isChecked(),false);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  }finally{await c.close();}
 }}finally{await browser.close();}
});

import {createAnalysisEdits} from '../scripts/build-policy-archive-analysis-editions.mjs';
import {ANALYSIS_EDITIONS_RECORDED_AT} from '../src/analysis/phase2-event-archive-preservation.mjs';
test('23-47 and 23-36 default archive on a fresh page retains actual original and analysis editions, rejects an old valid prefix and clears on logout',async()=>{
 const approved=await createAnalysisEdits(ANALYSIS_EDITIONS_RECORDED_AT);
 const rows=approved.rows.map(r=>({...r,user_id:'owner'}));
 const browser=await chromium.launch();
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});try{
   const outside=[],errors=[],violations=[];let sdkLoads=0;
   await c.route('**/*',async q=>{
    const u=new URL(q.request().url());
    if(u.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0'&&q.request().method()==='GET'){sdkLoads++;return q.fulfill({body:'window.supabase=window.__archiveMockSdk;',contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});}
    if(u.origin!==origin||q.request().method()!=='GET'){outside.push(u.href);return q.abort();}
    const file=path.resolve(root,u.pathname.slice(1));if(!file.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}
   });
   await c.addInitScript(({rows})=>{
    localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture_only'}));
    localStorage.setItem('investlab_shared_data_auth_v1','fixture-only');window.__archiveReads=0;window.__archiveTruncated=true;window.__archiveWrites=0;
    window.__archiveMockSdk={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'owner',is_anonymous:false}}}),
     onAuthStateChange(cb){window.__archiveAuth=cb;return {data:{subscription:{unsubscribe(){if(window.__archiveAuth===cb)window.__archiveAuth=null;}}}};}},
     from(table){const filters={};return {select(){return this;},eq(k,v){filters[k]=v;return this;},order(){return this;},async limit(n){
      if(table==='investlab_phase2_pilot_owner'&&filters.user_id==='owner'&&n===2)return {data:[{user_id:'owner'}]};
      if(table!=='investlab_phase2_event_revision_archive'||filters.user_id!=='owner'||filters.archive_id!=='policy-alternatives-20261223'||n!==501)throw Error('unexpected query');
      window.__archiveReads++;return {data:window.__archiveTruncated?rows.slice(0,12):rows};
     },insert(){window.__archiveWrites++;throw Error('unexpected write');}};}})};
   },{rows});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',msg=>{if(msg.text().includes('Content Security Policy'))violations.push(msg.text());});await p.goto(origin+'/market-inflection-research.html');
   await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
   const panel=p.locator('#nbServerArchive');await panel.locator('summary').click();const allow=panel.locator('input[type=checkbox]'),read=panel.getByRole('button',{name:'보관함 조회'});
   assert.equal(await p.evaluate(()=>window.__archiveReads),0);assert.equal(sdkLoads,0);await allow.check();await read.click();await panel.getByText(/처리 보류/).waitFor();assert.equal(sdkLoads,1,'approved SDK must load under the actual page CSP');assert.equal(await p.evaluate(()=>window.__archiveReads),1,'must reject after an actual truncated archive read, not a blocked SDK');assert.equal(await panel.locator('#nbStoredResearchCoverage').isHidden(),true);assert.equal(await panel.getByRole('button',{name:'빈 연구노트로 복원'}).isDisabled(),true);
   await p.evaluate(()=>window.__archiveTruncated=false);await read.click();await panel.getByText(/보존 판본 18개/).waitFor({timeout:10000});assert.equal(await p.evaluate(()=>window.__archiveReads),2);
   assert.match(await panel.locator('#nbStoredResearchCoverage').innerText(),/보존 연구 6건 · 전체 판본 18개 복원 대상.*기존 18판본 독립 기준점 확인/s);
   assert.match(await panel.locator('#nbStoredResearchContent').innerText(),/출처 판본 4개 · 자료\/사실 선언 6건 · 분석 기록 6건 · 가설 선언 24건 · 검증결과 선언 24건/);
   const restore=panel.getByRole('button',{name:'빈 연구노트로 복원'});assert.equal(await restore.isDisabled(),false);await restore.click();await panel.getByText(/복원 완료/).waitFor({timeout:10000});assert.equal(await p.evaluate(()=>window.__archiveReads),3);assert.match(await p.locator('#nbSummary').innerText(),/연구 6건.*변경 18개/);
   await p.evaluate(()=>window.__archiveAuth('SIGNED_OUT',null));assert.equal(await allow.isChecked(),false);assert.equal(await panel.locator('#nbStoredResearchCoverage').isHidden(),true);assert.equal(await panel.locator('#nbStoredResearchContent').isHidden(),true);assert.equal(await read.isDisabled(),true);assert.equal(await p.evaluate(()=>window.__archiveWrites),0);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(violations,[]);
  }finally{await c.close();}
 }finally{await browser.close();}
});
