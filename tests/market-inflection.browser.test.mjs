import {patternLink} from './fixtures/policy-pattern.mjs';
import "./phase2-event-risk-domain.browser.test.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';

async function notebookIdentity(page){
 const {ticker,date,id,caption}=await page.locator('#nbEvent').evaluate(el=>({
  ticker:el.dataset.ticker,date:el.dataset.eventDate,id:el.dataset.eventId,caption:el.textContent
 }));
 assert.ok(ticker==='NDX'||ticker==='SPX');
 assert.match(date,/^\d{4}-\d{2}-\d{2}$/);
 assert.ok(id);
 const label=ticker==='NDX'?'나스닥100 (NDX)':'S&P500 (SPX)';
 assert.equal(caption,label+' · '+date+' · '+id);
 return [ticker,date,id];
}

import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {eventContributionFixture} from './fixtures/event-contribution-local.mjs';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('decline timeline loads local fixture and distinguishes recovery and incomplete outcome',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#results').waitFor({state:'visible'});
 assert.equal(await page.locator('#edScopeMonths').inputValue(),'36');assert.equal(await page.locator('#edChartMonths').inputValue(),'3');assert.equal(await page.locator('#edListMonths').inputValue(),'1');
 assert.match(await page.locator('header').first().innerText(),/과거 사건을 출발점으로.*예측·경보 아님/);
 const initialGraph=page.locator('#edChart .event-range').first();assert.equal(await initialGraph.locator('input[type=date]').first().inputValue(),'2020-01-29');assert.equal(await initialGraph.locator('input[type=date]').last().inputValue(),'2020-04-29');assert.match(await initialGraph.getByRole('status').innerText(),/92 입력 관측점/);
 // 23-34 role separation, exact labels (23-85 later name), accessible active state and navigation.
 const tabNames=['시장 변곡점 탐색','개별 사건 심층연구','복수 사례 비교연구','연구성과 및 지식 활용'];
 assert.deepEqual(await page.locator('#eventTabs [role=tab]').allTextContents(),tabNames);
 const assertTab=async(active,focused=false)=>{for(let i=1;i<=4;i++){const tab=page.locator('#evtTab'+i),panel=page.locator('#evtPanel'+i);assert.equal(await tab.getAttribute('aria-selected'),String(i===active));assert.equal(await tab.getAttribute('tabindex'),i===active?'0':'-1');assert.equal(await tab.getAttribute('aria-controls'),'evtPanel'+i);assert.equal(await panel.getAttribute('aria-labelledby'),'evtTab'+i);assert.equal(await panel.isVisible(),i===active);}if(focused)assert.equal(await page.evaluate(()=>document.activeElement.id),'evtTab'+active);};
 await assertTab(1);assert.equal(await page.locator('#evtPanel1 #edChart').isVisible(),true);
 await page.locator('#evtTab1').focus();await page.locator('#evtTab1').press('ArrowRight');await assertTab(2,true);assert.equal(await page.locator('#evtPanel2 #evtDetailEmpty').isVisible(),true);
 await page.locator('#evtTab2').press('ArrowRight');await assertTab(3,true);assert.equal(await page.locator('#evtPanel3 #mcStudy').isVisible(),true);
 await page.locator('#evtTab3').press('End');await assertTab(4,true);
 for(const href of ['long-risk-research.html#policyScenarioLink','model-review.html','knowledge-center.html#compose=11'])assert.equal(await page.locator('#evtPanel4 a[href="'+href+'"]').first().isVisible(),true);
 await page.locator('#evtTab4').press('ArrowRight');await assertTab(1,true);await page.locator('#evtTab1').press('ArrowLeft');await assertTab(4,true);await page.locator('#evtTab4').press('Home');await assertTab(1,true);
 assert.equal(await page.locator('#edChart .event-range').first().locator('input[type=date]').last().inputValue(),rows.at(-1).date);
 assert.deepEqual(await page.locator('#edChartMonths option').evaluateAll(os=>os.map(o=>o.value)),['1','3','6','12','36','60','120','all']);const initialScope=await page.locator('#edScopeMonths').inputValue(),initialList=await page.locator('#edListMonths').inputValue();for(const period of ['1','3','6','12','36','60','120','all']){await page.locator('#edChartMonths').selectOption(period);const actual=page.locator('#edChart .event-range').first();assert.equal(await actual.locator('input[type=date]').last().inputValue(),rows.at(-1).date);assert.equal(await page.locator('#edScopeMonths').inputValue(),initialScope);assert.equal(await page.locator('#edListMonths').inputValue(),initialList);if(period==='all')assert.equal(await actual.locator('input[type=date]').first().inputValue(),rows[0].date);}await page.locator('#edChartMonths').selectOption('3');const graph=page.locator('#edChart .event-range').first();await graph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await graph.locator('input[type=date]').first().inputValue(),rows[0].date);await graph.getByRole('button',{name:'확대 +',exact:true}).click();const span=await graph.locator('input[type=range]').getAttribute('max');assert.ok(Number(span)>0);await graph.locator('input[type=range]').fill(span);assert.equal(await graph.locator('input[type=date]').last().inputValue(),rows.at(-1).date);await graph.locator('input[type=date]').first().fill(rows[20].date);await graph.locator('input[type=date]').last().fill(rows[40].date);await graph.getByRole('button',{name:'기간 적용'}).click();assert.match(await graph.getByRole('status').innerText(),/21 입력 관측점/);const ticks=await graph.locator('[data-axis-label="x"]').allTextContents();assert.equal(ticks[0],rows[20].date);assert.equal(ticks.at(-1),rows[40].date);const axis=await graph.locator('[data-axis-label="y"]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.axisValue)));assert.equal(axis.length,5);assert.equal(axis[0],80);assert.equal(axis.at(-1),120);await graph.getByRole('button',{name:'그래프 조작 켜기'}).click();await graph.locator('.event-range-surface').hover();await page.mouse.wheel(0,-100);assert.ok(Number((await graph.getByRole('status').innerText()).match(/(\d+) 입력 관측점/)[1])<21);const oldStart=await graph.locator('input[type=date]').first().inputValue();const gbox=await graph.locator('.event-range-surface svg').boundingBox();await page.mouse.move(gbox.x+gbox.width*.7,gbox.y+gbox.height*.5);await page.mouse.down();await page.mouse.move(gbox.x+gbox.width*.3,gbox.y+gbox.height*.5,{steps:5});await page.mouse.up();assert.ok((await graph.locator('input[type=date]').first().inputValue())>oldStart);const beforeWheelOut=Number((await graph.getByRole('status').innerText()).match(/(\d+) 입력 관측점/)[1]);await graph.locator('.event-range-surface').hover();await page.mouse.wheel(0,100);assert.ok(Number((await graph.getByRole('status').innerText()).match(/(\d+) 입력 관측점/)[1])>beforeWheelOut);await graph.getByRole('button',{name:'그래프 조작 끄기'}).click();
 // Same ending observation and full-history warmup: displayed MA values must not depend on chart crop.
 await page.locator('#edMA').selectOption('core');const chooseRange=async(a,z)=>{await graph.locator('input[type=date]').first().fill(rows[a].date);await graph.locator('input[type=date]').last().fill(rows[z].date);await graph.getByRole('button',{name:'기간 적용'}).click();};await chooseRange(0,80);
 const announcement=graph.locator('[data-policy-observed="2020-03-03"]');
 assert.equal(await announcement.count(),1);
 const readMA=async()=>{const detail=await graph.locator('.event-range-surface p[aria-live="polite"]').innerText();assert.ok(detail.startsWith(rows[80].date));return [20,60].map(n=>{const match=detail.match(new RegExp(n+'일선 ([0-9,.]+)'));assert.ok(match,detail);return Number(match[1].replaceAll(',',''));});};const expected=[20,60].map(n=>Number((rows.slice(81-n,81).reduce((sum,r)=>sum+r.close,0)/n).toFixed(1)));assert.deepEqual(await readMA(),expected);await chooseRange(75,80);assert.equal(await announcement.count(),0);assert.deepEqual(await readMA(),expected);await graph.locator('input[type=date]').first().fill(rows[82].date);await graph.getByRole('button',{name:'기간 적용'}).click();assert.match(await graph.getByRole('status').innerText(),/조회 보류/);assert.deepEqual(await readMA(),expected);await graph.getByRole('button',{name:'초기 기간'}).click();assert.equal(await page.locator('#edChartMonths').inputValue(),'3');
 assert.equal(await page.locator('#edCountRows tr').count(),36);assert.match(await page.locator('#edStatus').innerText(),/S&P500 자료 미확보/);assert.match(await page.locator('#edStatus').innerText(),/관측 기준일 .*실제\/가상 및 원자료 독립 검증 전/);
 await page.locator('#edKind').selectOption('move');await page.locator('#edWindow').selectOption('1');assert.ok(await page.locator('#edRows button').count()>0);
 assert.equal(await page.locator('#edMarkerLegend [data-marker-family]').count(),12);assert.ok(await graph.locator('[data-marker-symbol]').count()>0);assert.ok(await graph.locator('[data-marker-family="move-up"],[data-marker-family="move-down"],[data-marker-family="mixed"]').count()>0);const dense=graph.locator('[data-marker-group-size]');assert.ok(await dense.count()>0);if(width===320){const grouped=graph.locator('[data-event-marker-button][data-marker-group-size]:not([data-marker-group-size="1"])').first();assert.ok(await grouped.count()>0);const hit=grouped.locator('circle').first(),rect=await hit.boundingBox();assert.ok(rect.width>=43&&rect.height>=43,'dense marker touch target should be approximately 44 CSS pixels');const groupSize=Number(await grouped.getAttribute('data-marker-group-size'));await hit.tap();const popup=page.locator('#edMarkerPicker');assert.equal(await popup.isVisible(),true);assert.ok(await popup.locator('button[data-marker-event]').count()>=groupSize);const picked=popup.locator('button[data-marker-event]').last(),pickedId=await picked.getAttribute('data-marker-event'),pickedImportance=await picked.getAttribute('data-event-importance');assert.ok(pickedImportance);await picked.tap();assert.equal(await popup.count(),0);assert.equal(await page.locator('#edDetailImportance').getAttribute('data-event-importance'),pickedImportance);assert.ok((await page.locator('#edDetailTitle').innerText()).startsWith(pickedId+' · '));await page.locator('#evtTab1').click();}const originalStart=await graph.locator('input[type=date]').first().inputValue(),originalEnd=await graph.locator('input[type=date]').last().inputValue();const scopeSummary=page.locator('[data-event-display-scope="NDX"]'),scopeBefore=await scopeSummary.innerText(),summaryBefore=await page.locator('#edSummary').innerText(),countBefore=await page.locator('#edCountRows').innerText(),listBefore=await page.locator('#edRows').innerText();assert.match(scopeBefore,/집중연구 후보 \d+건 · 목록 기간 후보 \d+건/);await graph.locator('input[type=date]').first().fill(rows[20].date);await graph.locator('input[type=date]').last().fill(rows[21].date);await graph.getByRole('button',{name:'기간 적용'}).click();assert.ok(await graph.locator('[data-marker-group-size="1"]').count()>0);assert.ok((await scopeSummary.innerText()).includes(rows[20].date+' ~ '+rows[21].date));assert.notEqual(await scopeSummary.innerText(),scopeBefore);assert.equal(await page.locator('#edSummary').innerText(),summaryBefore);assert.equal(await page.locator('#edCountRows').innerText(),countBefore);assert.equal(await page.locator('#edRows').innerText(),listBefore);await graph.locator('input[type=date]').first().fill(originalStart);await graph.locator('input[type=date]').last().fill(originalEnd);await graph.getByRole('button',{name:'기간 적용'}).click();const marker=page.locator('#edChart [data-event-marker-button]').first();assert.ok(await marker.count());const eventListBefore=await page.locator('#edRows').innerText();const graphRangeBefore=await graph.locator('input[type=date]').first().inputValue();await graph.getByRole('button',{name:'모두 숨기기',exact:true}).click();assert.equal(await graph.locator('[data-event-marker-button]').count(),0);assert.equal(await page.locator('#edRows').innerText(),eventListBefore);assert.equal(await graph.locator('input[type=date]').first().inputValue(),graphRangeBefore);assert.ok(await graph.locator('[data-series="close"]').isVisible());await graph.getByRole('button',{name:'모두 표시',exact:true}).click();assert.ok(await marker.count());await page.locator('#edShowMarkers').uncheck();assert.equal(await marker.isVisible(),false);assert.equal(await page.locator('#edChart [data-event-marker]:visible').count(),0);assert.equal(await page.locator('#edRows').innerText(),eventListBefore);assert.equal(await graph.locator('input[type=date]').first().inputValue(),graphRangeBefore);assert.ok(await graph.locator('[data-series="close"]').isVisible());await graph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await page.locator('#edChart [data-event-marker-button]:visible').count(),0);await graph.getByRole('button',{name:'초기 기간'}).click();await page.locator('#edShowMarkers').check();assert.equal(await marker.isVisible(),true);const markerDate=await marker.getAttribute('data-event-marker-button');await marker.focus();await marker.press('Enter');assert.equal(await page.locator('#edMarkerPicker').isVisible(),true);assert.match(await page.locator('#edMarkerTitle').innerText(),new RegExp(markerDate));await page.locator('#edMarkerPicker button').first().click();assert.equal(await page.locator('#edMarkerPicker').count(),0);assert.equal(await page.locator('#edDetail').isVisible(),true);assert.match(await page.locator('#edDetailTitle').innerText(),new RegExp(markerDate));const opinion=page.locator('#edOpinionLink');assert.equal(await opinion.getAttribute('href'),'knowledge-center.html#compose=11&ticker=NDX&date='+markerDate);const kp=await c.newPage();await kp.goto(root+await opinion.getAttribute('href'));assert.match(await kp.locator('#skOrigin').innerText(),new RegExp(markerDate));await kp.locator('#skStart').click();assert.equal(await kp.locator('#skModule').inputValue(),'11');assert.equal(await kp.locator('#skTicker').inputValue(),'NDX');assert.equal(await kp.locator('#skBody').inputValue(),'');await kp.locator('#skForecastContext summary').click();await kp.locator('#skForecastApply').click();assert.match(await kp.locator('#skBody').inputValue(),new RegExp(markerDate));const contextText=await kp.locator('#skBody').inputValue();await kp.locator('#skForecastApply').click();assert.equal(await kp.locator('#skBody').inputValue(),contextText);await kp.locator('#skBody').fill('합성 사건 연구의견\n'+contextText);await kp.locator('#skPreview').click();assert.equal(await kp.locator('#skPublish').isDisabled(),true);await kp.locator('#skConsent').check();await kp.locator('#skPublish').click();await kp.waitForFunction(()=>document.getElementById('skStatus').textContent.includes('체험 자료 등록 완료'));assert.match(await kp.locator('#skDetailBody').innerText(),/합성 사건 연구의견/);assert.match(await kp.locator('#skDetailBody').innerText(),new RegExp(markerDate));assert.match(await kp.locator('#skDetailMeta').innerText(),/NDX/);assert.match(await kp.locator('#skStatus').innerText(),/서버 전송 없음/);await kp.close();
 assert.equal(await page.locator('#evtTab2').getAttribute('aria-selected'),'true');await page.locator('#evtTab1').click();await marker.focus();await marker.press('Space');assert.equal(await page.locator('#edMarkerPicker').isVisible(),true);await page.locator('#edMarkerPicker button').last().click();assert.equal(await page.locator('#edMarkerPicker').count(),0);if(width<=390){await marker.tap();const picker=page.locator('#edMarkerPicker');assert.equal(await picker.isVisible(),true);const bounds=await picker.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);assert.ok(bounds.y>=0&&bounds.y+bounds.height<=850);assert.ok(Math.abs(bounds.y+bounds.height-850)<=1);assert.ok(Math.abs(bounds.width-width)<=1);assert.ok(await picker.locator('button').evaluateAll(ns=>ns.every(n=>n.getBoundingClientRect().height>=44)));const footer=picker.locator('.event-marker-picker-footer');assert.equal(await footer.evaluate(n=>getComputedStyle(n).position),'sticky');await footer.getByRole('button',{name:'닫기'}).tap();assert.equal(await picker.count(),0);if(width===320){await page.setViewportSize({width,height:568});await marker.tap();assert.equal(await picker.isVisible(),true);const small=await picker.boundingBox();assert.ok(small.x>=0&&small.x+small.width<=width+1);assert.ok(small.y>=0&&small.y+small.height<=568);assert.ok(Math.abs(small.y+small.height-568)<=1);assert.ok(Math.abs(small.width-width)<=1);assert.ok(small.height<=568*0.8+1);await picker.evaluate(n=>{n.scrollTop=n.scrollHeight;});await footer.getByRole('button',{name:'닫기'}).tap();assert.equal(await picker.count(),0);await marker.tap();const choice=picker.locator('button[data-marker-event]').first();const eventId=await choice.getAttribute('data-marker-event');assert.ok(eventId);await choice.tap();assert.equal(await picker.count(),0);assert.ok((await page.locator('#edDetailTitle').innerText()).startsWith(eventId+' · '));await page.locator('#evtTab1').click();await page.setViewportSize({width,height:850});}}
 const firstImportance=await page.locator('#edRows tr').first().getAttribute('data-event-importance');assert.ok(firstImportance);await page.locator('#edRows button').first().click();assert.equal(await page.locator('#edDetail').isVisible(),true);assert.equal(await page.locator('#edDetailImportance').getAttribute('data-event-importance'),firstImportance);assert.match(await page.locator('#edDetailImportance').innerText(),/위험 수준·경보 아님/);const detailTitleBefore=await page.locator('#edDetailTitle').innerText();const selectedDate=detailTitleBefore.split(' · ').at(-1),selectedRow=rows.findIndex(r=>r.date===selectedDate),detailRange=page.locator('#edDetailChart .event-range');assert.ok(selectedRow>=0);assert.equal(await detailRange.locator('input[type=date]').first().inputValue(),rows[Math.max(0,selectedRow-60)].date);assert.equal(await detailRange.locator('input[type=date]').last().inputValue(),rows[Math.min(rows.length-1,selectedRow+60)].date);assert.match(await detailRange.locator('.event-range-surface p[aria-live="polite"]').innerText(),new RegExp('^'+selectedDate));const beforeFollow=await page.locator('#edFollow').textContent();await detailRange.locator('input[type=date]').first().fill(rows[Math.max(0,selectedRow-2)].date);await detailRange.locator('input[type=date]').last().fill(rows[Math.min(rows.length-1,selectedRow+2)].date);await detailRange.getByRole('button',{name:'기간 적용'}).click();assert.equal(await detailRange.locator('input[type=date]').first().inputValue(),rows[Math.max(0,selectedRow-2)].date);assert.equal(await detailRange.locator('input[type=date]').last().inputValue(),rows[Math.min(rows.length-1,selectedRow+2)].date);assert.equal(await page.locator('#edFollow').textContent(),beforeFollow);assert.equal(await page.locator('#edDetailTitle').innerText(),detailTitleBefore);await detailRange.getByRole('button',{name:'초기 기간'}).click();assert.equal(await detailRange.locator('input[type=date]').first().inputValue(),rows[Math.max(0,selectedRow-60)].date);assert.ok(await page.locator('#edDetailChart [data-marker-symbol]').count()>0);assert.ok(await page.locator('#edDetailChart [data-event-marker="최초 관측"]').count()>0);await page.locator('#edDetailShowMarkers').uncheck();assert.equal(await page.locator('#edDetailChart [data-marker-symbol]:visible').count(),0);assert.equal(await page.locator('#edDetailTitle').innerText(),detailTitleBefore);assert.ok(await page.locator('#edDetailChart [data-series="close"]').count());await page.locator('#edDetailShowMarkers').check();assert.ok(await page.locator('#edDetailChart [data-marker-symbol]:visible').count()>0);assert.equal(await page.locator('#edRiskRows tr').count(),16);assert.equal(await page.locator('#edRiskIndicators tr').count(),40);assert.equal(await page.locator('#edFollow tr').count(),6);const classified=await page.locator('#edFollow tr[data-follow-path]').evaluateAll(rs=>rs.map(r=>({path:r.dataset.followPath,direction:r.dataset.followDirection,cells:[...r.cells].map(c=>c.textContent)})));assert.equal(classified.length,6);for(const row of classified){assert.equal(row.cells.length,7);if(row.cells[4]==='미확보'){assert.equal(row.path,'unclassified');assert.equal(row.direction,'unclassified');assert.equal(row.cells[6],'미확보');}else{assert.notEqual(row.path,'unclassified');assert.notEqual(row.direction,'unclassified');}}assert.ok(classified.some(r=>r.path!=='unclassified'));assert.ok(classified.some(r=>r.path==='unclassified'));assert.match(await page.locator('#edRiskStatus').innerText(),/독립 검증 0개/);
 await page.locator('#epStudy > summary').click();await page.locator('#epConsent').check();const eventId=(await page.locator('#edDetailTitle').innerText()).split(' · ')[0],eventDate=(await page.locator('#edDetailTitle').innerText()).split(' · ').at(-1);const epEvidence={id:'prior',domainId:'R04',indicatorId:'I13',observedDate:'2019-12-01',publishedAt:'2019-12-01T12:00:00Z',availableAt:'2019-12-02T00:00:00Z',sourceUrl:'https://example.org/synthetic',sourceVersion:'v1',claim:'synthetic prior candidate',stance:'supports'};const ep={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId,ticker:'NDX',eventDate,caseType:'sudden-hypothesis',evidence:[epEvidence],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};ep.stages.early={status:'hypothesis',note:'synthetic early hypothesis',evidenceIds:['prior']};ep.stages.structure={status:'not-applicable',note:'external shock hypothesis',evidenceIds:[]};await page.locator('#epFile').setInputFiles({name:'synthetic-process.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(ep))});await page.waitForFunction(()=>document.querySelectorAll('#epOutput details').length===6);assert.match(await page.locator('#epOutput').innerText(),/2019-12-02T00:00:00Z/);assert.match(await page.locator('#epOutput').innerText(),/미적용 가설/);assert.match(await page.locator('#epOutput').innerText(),/지지 1건 · 반대 0건 · 맥락 0건/);assert.match(await page.locator('#epOutput').innerText(),/독립 출처 수 또는 인과 검증 아님/);assert.equal(await page.locator('#epOutput [data-process-timing-stage]').count(),4);assert.match(await page.locator('#epOutput [data-process-timing-domain="R04"]').innerText(),/첫 지지 가용 prior.*2019-12-02T00:00:00Z[\s\S]*가용일까지 1일/);assert.match(await page.locator('#epOutput [data-process-timing-stage="early"]').innerText(),/가장 이른 지지 관측 prior · 관측 2019-12-01.*가용 2019-12-02T00:00:00Z/);assert.match(await page.locator('#epOutput [data-process-timing-stage="structure"]').innerText(),/가장 이른 지지 가용 미확인/);assert.equal(await page.locator('#epOutput [data-process-factor-role]').count(),4);assert.match(await page.locator('#epOutput [data-process-factor-role="antecedent"]').innerText(),/지지 1건 · 반대 0건/);assert.match(await page.locator('#epOutput [data-process-factor-role="trigger"]').innerText(),/촉발 사건 미확인/);assert.match(await page.locator('#epOutput [data-process-factor-roles]').innerText(),/고유 선언 1건 · 복수 역할 연결 0건/);assert.match(await page.locator('#epStatus').innerText(),/독립 검증 전/);await page.locator('#epRevisionPanel > summary').click();assert.equal(await page.locator('#epFile').isDisabled(),true);assert.equal(await page.locator('#epHistory button').count(),1);const revised=structuredClone(ep);revised.evidence.push({...epEvidence,id:'counter',sourceVersion:'v2',stance:'contradicts',claim:'synthetic contrary evidence'});revised.stages.early.evidenceIds.push('counter');revised.stages.spread={status:'hypothesis',note:'synthetic spread comparison',evidenceIds:['prior']};await page.locator('#epRevisionFile').setInputFiles({name:'revision.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(revised))});await page.waitForFunction(()=>!document.getElementById('epRevisionKeep').disabled);assert.match(await page.locator('#epRevisionOutput').innerText(),/신규 근거 1건 · 변경 단계 2개/);assert.match(await page.locator('#epRevisionOutput').innerText(),/반대 0 → 1건/);assert.match(await page.locator('#epRevisionOutput [data-process-evidence-quality]').innerText(),/개정 후보 2건/);assert.match(await page.locator('#epRevisionOutput [data-evidence-quality-id="counter"]').innerText(),/개정 후보/);assert.match(await page.locator('#epRevisionOutput [data-process-review-candidate="research-review-candidate"]').innerText(),/신규 연결 반론/);assert.match(await page.locator('#epRevisionOutput').innerText(),/반론 연결 · 초기 이상징후 · counter/);
 assert.equal(await page.locator('#epHistory button').count(),1);await page.locator('#epRevisionKeep').click();assert.equal(await page.locator('#epHistory button').count(),2);assert.match(await page.locator('#epOutput').innerText(),/지지 1건 · 반대 1건/);assert.match(await page.locator('#epOutput [data-process-factor-reuse="prior"]').innerText(),/위험 확산 요인.*독립 근거 아님/);await page.locator('#epHistory button').first().click();assert.equal(await page.locator('#epOutput [data-process-factor-reuse]').count(),0);assert.match(await page.locator('#epOutput').innerText(),/지지 1건 · 반대 0건/);await page.locator('#epRevisionFile').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(ep))});await page.waitForFunction(()=>document.getElementById('epRevisionStatus').textContent.includes('기존 기록 유지'));assert.equal(await page.locator('#epRevisionKeep').isDisabled(),true);assert.equal(await page.locator('#epHistory button').count(),2);assert.equal(await page.locator('#epHistoryImport').isDisabled(),true);assert.equal(await page.locator('#epHistoryExport').isDisabled(),false);await page.locator('#epStageEditor summary').click();assert.match(await page.locator('#epStageBase').innerText(),/최신 기록 v2/);await page.locator('#epStageChoice').selectOption('recovery');await page.locator('#epStageState').selectOption('hypothesis');await page.locator('#epStageNote').fill('synthetic recovery question');await page.locator('#epStagePreview').click();assert.equal(await page.locator('#epRevisionKeep').isDisabled(),true);assert.match(await page.locator('#epRevisionStatus').innerText(),/비교 보류/);await page.locator('#epStageEvidence [data-process-stage-evidence="prior"]').check();await page.locator('#epStageEvidence [data-process-stage-evidence="counter"]').check();await page.locator('#epStagePreview').click();assert.match(await page.locator('#epRevisionOutput').innerText(),/신규 근거 0건 · 변경 단계 1개/);assert.equal(await page.locator('#epHistory button').count(),2);await page.locator('#epStageNote').fill('synthetic revised recovery question');assert.equal(await page.locator('#epRevisionKeep').isDisabled(),true);await page.locator('#epStagePreview').click();await page.locator('#epRevisionKeep').click();assert.equal(await page.locator('#epHistory button').count(),3);assert.match(await page.locator('#epOutput').innerText(),/synthetic revised recovery question/);await page.locator('#epHistory button').last().click();assert.match(await page.locator('#epStageBase').innerText(),/최신 기록 v3/);await page.locator('#epHistory button').first().click();assert.doesNotMatch(await page.locator('#epOutput').innerText(),/synthetic revised recovery question/);
 const backup={format:'INVESTLAB_EVENT_PROCESS_HISTORY_LOCAL_V1',event:{id:eventId,ticker:'NDX',date:eventDate},versions:[{version:1,asOf:'2025-01-01T00:00:00Z',packet:ep},{version:2,asOf:'2025-01-02T00:00:00Z',packet:revised}]};
 await page.locator('#epConsent').uncheck();await page.locator('#epConsent').check();assert.equal(await page.locator('#epHistoryImport').isDisabled(),false);
 await page.locator('#epHistoryImport').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});await page.waitForFunction(()=>document.querySelector('#epHistoryStatus').textContent.includes('백업 2개 기록 복원'));assert.equal(await page.locator('#epHistory button').count(),2);assert.match(await page.locator('#epStatus').innerText(),/백업 선언 기록/);assert.equal(await page.locator('#epHistoryImport').isDisabled(),true);
 const range=page.locator('#epHistory [data-process-range]');
 await range.locator(':scope > summary').click();
 await range.getByText(/초기 이상징후 · 내용 변경 1회/).waitFor({timeout:5000});
 await range.locator('details > summary').click();
 assert.match(await range.innerText(),/v1 → v2.*연결 counter.*synthetic spread comparison/s);
 assert.equal(await page.locator('#epRevisionKeep').isDisabled(),true);

 await page.locator('#epConsent').uncheck();assert.equal(await range.count(),0);assert.equal(await page.locator('#epOutput').innerText(),'');assert.equal(await page.locator('#epHistory button').count(),0);assert.equal(await page.locator('#epRevisionFile').isDisabled(),true);assert.equal(await page.locator('#epStagePreview').isDisabled(),true);assert.equal(await page.locator('#epStageEvidence input').count(),0);await page.locator('#epStudy > summary').click();
await page.locator('#evtTab4').click();await page.locator('#riStudy > details > summary').click();assert.match(await page.locator('#riSummary').innerText(),/핵심지표 40개 · 과거 검사 이력 14개 · 검사 이력 미확인 26개 · 기존 목록 검증 0개/);assert.equal(await page.locator('#riRows > details').count(),40);assert.match(await page.locator('#riPlanStatus').innerText(),/확보 계획 40개.*정기 확인 작업 2개\(2026-12-21 기준\)/);await page.locator('#riRecovery > summary').click();assert.match(await page.locator('#riRecoveryStatus').innerText(),/기존 원본 후보 12개 · 작업 세션 재검사 2개 · 이번 검색 미발견 10개 · 독립 검증 0개/);assert.equal(await page.locator('#riRecoveryRows > details').filter({hasText:/세션 원본 재검사|이번 검색 미발견/}).count(),12);
assert.match(await page.locator('#riReusePolicy').innerText(),/수집 완료·진행 중·게시 대기.*기간과 필드.*다시 검증하지 않습니다.*부족한 구간과 필드/s);
assert.doesNotMatch(await page.locator('#riRecoveryRows').textContent(),/재수집 검토/);
assert.match(await page.locator('#riRecoveryRows').textContent(),/미국 지표 5개.*연준 통계/s);assert.match(await page.locator('#riRecoveryRows').textContent(),/VIX_History.csv/);await page.locator('#riRecovery > summary').click();await page.locator('#riExtract > summary').click();assert.match(await page.locator('#riExtractSummary').innerText(),/4개 지표 · 127행 · 수치 126건 · 결측 1건/);assert.equal(await page.locator('#riXFile').isDisabled(),true);await page.locator('#riXConsent').check();await page.locator('#riXFile').setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.waitForFunction(()=>document.querySelector('#riXStatus').textContent.includes('열기 보류'));assert.equal(await page.locator('#riXSeries').isDisabled(),true);await page.locator('#riXConsent').uncheck();await page.locator('#riExtract > summary').click();assert.match(await page.locator('#riRows > details').first().textContent(),/수동 대안/);await page.locator('#riFilter').selectOption('no-prior-audit');assert.equal(await page.locator('#riRows > details').count(),26);await page.locator('#riFilter').selectOption('prior-audit');assert.equal(await page.locator('#riRows > details').count(),14);await page.locator('#riDomain').selectOption('R01');assert.equal(await page.locator('#riRows > details').count(),4);await page.locator('#riRecent').click();assert.equal(await page.locator('#riFrom').inputValue(),'2023-12-15');assert.equal(await page.locator('#riLong').count(),0);assert.equal(await page.locator('#riFrom').getAttribute('min'),'2000-01-01');assert.equal(await page.locator('#riTo').getAttribute('min'),'2000-01-01');await page.locator('#riFrom').fill('1999-12-31');await page.locator('#riFrom').dispatchEvent('change');assert.match(await page.locator('#riStatus').innerText(),/2000년 이후/);assert.equal(await page.locator('#riRows > details').count(),0);await page.locator('#riDefault').click();assert.equal(await page.locator('#riFrom').inputValue(),'2000-01-01');assert.equal(await page.locator('#riIndex > details').count(),2);await page.locator('#riStudy > details > summary').click();await page.locator('#srStudy > details > summary').click();assert.equal(await page.locator('#srFields').evaluate(el=>el.disabled),true);assert.equal(await page.locator('#srAdd').isDisabled(),true);await page.locator('#srConsent').check();assert.match(await page.locator('#srSummary').innerText(),/검토 대상 54개/);await page.locator('#srTarget').selectOption('indicator:I18');assert.match(await page.locator('#srRows').innerText(),/공식 원출처 공개자료 우선 검토 · BLS/);assert.match(await page.locator('#srRows').innerText(),/BLS-API-TERMS/);await page.locator('#srTarget').selectOption('file:VIX_History.csv');assert.match(await page.locator('#srRows').innerText(),/공식 이용조건 확인/);assert.match(await page.locator('#srRows').innerText(),/자동수집\/공동 서비스\/실증 이용 승인 미확보/);await page.locator('#srCheck').selectOption('local-research-rights');await page.locator('#srDecision').selectOption('declared-supported');await page.locator('#srAdd').click();assert.match(await page.locator('#srStatus').innerText(),/추가 보류/);await page.locator('#srEvidence').fill('fixture-terms');await page.locator('#srClassification').selectOption('synthetic');await page.locator('#srAdd').click();assert.match(await page.locator('#srRows').innerText(),/로컬 연구 이용권한 · 합성 시험/);assert.match(await page.locator('#srSummary').innerText(),/독립 인증 0개/);await page.locator('#srConsent').uncheck();assert.equal(await page.locator('#srRows').innerText(),'');await page.locator('#srStudy > details > summary').click();await page.locator('#nbGoDetail').click();assert.equal(await page.locator('#evtPanel2').isVisible(),true);assert.equal(await page.locator('#evtPanel2 #nbStudy').count(),1);assert.equal(await page.locator('#evtPanel4 #nbStudy').count(),0);await page.locator('#nbStudy > details > summary').click();await page.locator('#nbConsent').check();for(const [id,v] of Object.entries({nbId:'fixture-notebook',nbTitle:'synthetic event study',nbReason:'initial hypothesis',nbEvidenceId:'initial',nbUrl:'https://example.org/initial',nbSourceVersion:'v1',nbPublished:'2019-12-01T00:00:00Z',nbClaim:'initial claim'}))await page.locator('#'+id).fill(v);await page.locator('#nbApply').click();assert.match(await page.locator('#nbOutput').innerText(),/v1/);await page.locator('#nbAction').selectOption('complete');await page.locator('#nbReason').fill('reviewed local hypothesis');await page.locator('#nbApply').click();assert.match(await page.locator('#nbOutput').innerText(),/완료 선언 · v2/);await page.locator('#nbAction').selectOption('reopen');await page.locator('#nbReason').fill('new counterevidence');await page.locator('#nbApply').click();assert.match(await page.locator('#nbStatus').innerText(),/변경 보류/);for(const [id,v] of Object.entries({nbEvidenceId:'counter',nbUrl:'https://example.org/counter',nbSourceVersion:'v2',nbPublished:'2020-01-01T00:00:00Z',nbClaim:'counter claim'}))await page.locator('#'+id).fill(v);await page.locator('#nbStance').selectOption('contradicts');await page.locator('#nbApply').click();assert.match(await page.locator('#nbOutput').innerText(),/연구 중 · v3/);await page.locator('#nbFrom').selectOption('2');await page.locator('#nbCompare').click();assert.match(await page.locator('#nbDiff').innerText(),/완료 선언 → 연구 중 · 추가 근거 1건/);assert.match(await page.locator('#nbDiff').innerText(),/반대 · counter/);const notebookDownload=page.waitForEvent('download');await page.locator('#nbExport').click();const downloaded=await notebookDownload;const saved=JSON.parse(await readFile(await downloaded.path(),'utf8'));assert.equal(saved.entries.length,3);assert.equal(saved.entries[0].evidence[0].id,'initial');await page.locator('#nbConsent').uncheck();assert.equal(await page.locator('#nbOutput').innerText(),'');assert.equal(await page.locator('#nbExport').isDisabled(),true);await page.locator('#nbConsent').check();await page.locator('#nbFile').setInputFiles({name:'notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});await page.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('변경 3개'));await page.locator('#nbRecord').selectOption('fixture-notebook');assert.match(await page.locator('#nbOutput').innerText(),/연구 중 · v3/);await page.locator('#nbClear').click();await page.locator('#nbConsent').check();const related={researchId:'fixture-related',version:1,action:'create',recordedAt:saved.entries.at(-1).recordedAt,event:{id:'fixture-older',ticker:'NDX',date:'2010-01-04'},title:'older study',reason:'synthetic history',evidence:[],relatedId:null};const withRelated={...saved,entries:[...saved.entries,related]};await page.locator('#nbFile').setInputFiles({name:'related.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(withRelated))});await page.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('연구 2건'));await page.locator('#nbRecord').selectOption('fixture-notebook');await page.locator('#nbAction').selectOption('append');await page.locator('#nbRelated').selectOption('fixture-related');await page.locator('#nbReason').fill('related historical research');await page.locator('#nbApply').click();await page.getByRole('button',{name:'관련 연구 열기: fixture-related',exact:true}).click();assert.match(await page.locator('#nbOutput').innerText(),/older study/);await page.getByRole('button',{name:'관련 연구 열기: fixture-notebook',exact:true}).click();assert.match(await page.locator('#nbOutput').innerText(),/연구 중 · v4/);await page.locator('#evtTab2').click();await page.locator('#epStudy > summary').click();await page.locator('#epConsent').check();await page.locator('#epFile').setInputFiles({name:'process.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(ep))});await page.waitForFunction(()=>!document.getElementById('epNotebookLink').disabled);await page.locator('#epNotebookLink').click();assert.match(await page.locator('#epNotebookStatus').innerText(),/연결 · 서버 저장 없음/);await page.locator('#epNotebookLink').click();assert.match(await page.locator('#epNotebookStatus').innerText(),/연결 보류/);assert.equal(await page.locator('#evtPanel2').isVisible(),true);assert.match(await page.locator('#nbOutput').innerText(),/연구 중 · v5/);assert.match(await page.locator('#nbOutput details').last().textContent(),/심층연구 기록 v1/);assert.equal(await page.locator('#nbFollowOutput tbody tr').count(),6);assert.match(await page.locator('#nbFollowOutput').innerText(),/예측 적중률 아님/);assert.match(await page.locator('#nbFollowOutput').innerText(),/±3% 임시 연구 기준/);assert.equal(await page.locator('#nbFollowOutput th').count(),6);assert.equal(await page.locator('[data-followup-extension="new"]').count(),1);assert.match(await page.locator('#nbFollowOutput [data-follow-progress="new"]').innerText(),/새로 완료한 구간 · 1회.*3회.*5회/s);await page.locator('#nbFollowKeep').click();assert.match(await page.locator('#nbStatus').innerText(),/심층연구 원본 연결/);assert.match(await page.locator('#nbOutput').innerText(),/연구 중 · v6/);assert.match(await page.locator('#nbFollowStatus').innerText(),/후속 관측 기록 추가/);assert.match(await page.locator('#nbOutput [data-notebook-lineage]').innerText(),/연결 심층연구 1건 · 후속 관측 기록 1건/);assert.match(await page.locator('#nbOutput [data-lineage-process="5"]').innerText(),/후속 관측 노트 v6/);
const firstReport=page.locator('#nbOutput [data-lineage-process="5"] details');
await firstReport.locator('summary').click();
await firstReport.getByText(/1회 · .*최초 노트 v6/).first().waitFor({timeout:5000});
assert.match(await firstReport.innerText(),/독립 검증 전 · 모델 반영 불가/);
assert.match(await page.locator('#nbOutput [data-notebook-lineage]').innerText(),/실제 평가 0건/);assert.match(await page.locator('#nbOutput [data-notebook-lineage]').innerText(),/예측 적중률이 아닙니다/);assert.match(await page.locator('#nbFollowOutput [data-follow-progress="unchanged"]').innerText(),/새로 완료한 구간 없음/);assert.equal(await page.locator('#nbFollowKeep').isDisabled(),true);assert.match(await page.locator('[data-followup-extension="unchanged"]').innerText(),/신규 관측 없음/);assert.match(await page.locator('#nbOutput').innerText(),/연구 중 · v6/);await page.locator('#nbClear').click();assert.equal(await page.locator('#nbFollowOutput').innerText(),'');assert.equal(await page.locator('#nbOutput [data-notebook-lineage]').count(),0);{assert.equal(await page.locator('#nbContributionFile').isDisabled(),true);await page.locator('#nbConsent').check();const [cn,cb]=eventContributionFixture();await page.locator('#nbFile').setInputFiles({name:'contribution-notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(cn))});await page.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('변경 3개'));await page.locator('#nbContributionFile').locator('xpath=ancestor::details[1]/summary').click();const loadContribution=async x=>{await page.locator('#nbContributionFile').setInputFiles({name:'contribution.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});};await loadContribution(cb);await page.waitForFunction(()=>document.querySelector('#nbContributionStatus').textContent.includes('연결 1건'));assert.match(await page.locator('#nbContributionOutput').innerText(),/V2 · 선언 원본 대조/);assert.match(await page.locator('#nbContributionOutput').innerText(),/MAE 5.00 → 2.00%p/);assert.match(await page.locator('#nbContributionOutput').innerText(),/실제 평가 0건/);const originalWindow=cb.ablation.windows[0],originalManifest={format:'INVESTLAB_EVENT_ORIGINAL_INTAKE_V1',items:[{baseDate:originalWindow.baseDate,targetDate:originalWindow.targetDate,role:'indicator',sourceRef:cb.provenance[0].sourceRef,filename:'evidence.txt',sha256:originalWindow.evidence.evidenceHash,classification:'synthetic',rights:'unknown'}]};await page.locator('#nbOriginalManifest').setInputFiles({name:'manifest.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(originalManifest))});await page.locator('#nbOriginalRun').click();await page.waitForFunction(()=>document.querySelector('#nbOriginalStatus').textContent.includes('원본 필요 2건'));assert.match(await page.locator('#nbOriginalOutput').innerText(),/파일 미확보/);assert.match(await page.locator('#nbOriginalOutput').innerText(),/목록 미확보/);assert.match(await page.locator('#nbOriginalOutput').innerText(),/원본 확보·검토 우선순위/);assert.match(await page.locator('#nbOriginalOutput').innerText(),/필요 역할 2건 · 검토 작업 2건/);assert.match(await page.locator('#nbOriginalOutput').innerText(),/합성 시험자료 · 실제 확보 제외/);await page.locator('#nbOriginalFiles').setInputFiles({name:'evidence.txt',mimeType:'text/plain',buffer:Buffer.from('synthetic different bytes')});await page.locator('#nbOriginalRun').click();await page.waitForFunction(()=>document.querySelector('#nbOriginalOutput').textContent.includes('해시 불일치'));assert.match(await page.locator('#nbOriginalStatus').innerText(),/실제 검증 0건/);const wrong=structuredClone(cb);wrong.provenance[0].evidence.claim='wrong';await loadContribution(wrong);await page.waitForFunction(()=>document.querySelector('#nbContributionStatus').textContent.includes('연결 0건'));assert.match(await page.locator('#nbContributionOutput').innerText(),/원본 내용\/식별 불일치/);assert.doesNotMatch(await page.locator('#nbContributionOutput').innerText(),/MAE 5.00/);await loadContribution({format:'bad'});await page.waitForFunction(()=>document.querySelector('#nbContributionStatus').textContent.includes('연결 보류'));assert.equal(await page.locator('#nbContributionOutput').innerText(),'');await loadContribution(cb);await page.waitForFunction(()=>document.querySelector('#nbContributionStatus').textContent.includes('연결 1건'));await page.locator('#nbConsent').uncheck();assert.equal(await page.locator('#nbContributionOutput').innerText(),'');assert.equal(await page.locator('#nbContributionFile').isDisabled(),true);}await page.locator('#nbStudy > details > summary').click();await page.locator('#evtTab2').click();
 await page.locator('#erStudy summary').click();assert.equal(await page.locator('#erFile').isDisabled(),true);await page.locator('#erConsent').check();const riskRow=(date,value,release=date)=>({seriesId:'I10',sourceId:'fixture',versionId:'v1',value,observationDate:date,publishedAt:release+'T12:00:00Z',availableAt:release+'T12:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true});const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'fixture',unit:'points',maxAgeDays:365}],records:[riskRow('2019-12-01',10),riskRow('2019-12-15',20),riskRow('2020-12-01',999)]};await page.locator('#erFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(risk))});await page.waitForFunction(()=>document.querySelectorAll('#erMatrix tr').length===16);assert.equal(await page.locator('#erMatrix td').count(),96);assert.equal(await page.locator('#erIndicators tr').count(),40);assert.match(await page.locator('#erIndicators tr').filter({hasText:'VIX'}).first().innerText(),/20/);assert.doesNotMatch(await page.locator('#erIndicators').innerText(),/999/);assert.match(await page.locator('#erStatus').innerText(),/독립 검증 0건/);await page.locator('#erCheckpoint').selectOption('D-90');assert.equal(await page.locator('#erIndicators tr').count(),40);await page.locator('#erConsent').uncheck();assert.equal(await page.locator('#erMatrix tr').count(),0);

 await page.locator('#evtTab3').click();await page.locator('#relCheckStudy summary').click();await page.locator('#relCheckConsent').check();const relIdentity={seriesId:'synthetic-cpi',period:'2020-01',unit:'percent'},relUrl='https://example.org/synthetic',relPacket={format:'INVESTLAB_RELEASE_COMPARE_LOCAL_V1',plan:{id:'synthetic-plan',metric:'CPI',...relIdentity,registeredAt:'2020-01-01T00:00:00Z',scheduledAt:'2020-02-01T13:30:00Z',expected:3,operator:'gte',threshold:3.2,hypothesis:'synthetic',sourceUrl:relUrl},consensus:{...relIdentity,value:3.1,availableAt:'2020-02-01T13:00:00Z',sourceUrl:relUrl},releases:[{...relIdentity,version:1,kind:'initial',value:3.4,publishedAt:'2020-02-01T13:30:00Z',availableAt:'2020-02-01T13:31:00Z',sourceUrl:relUrl},{...relIdentity,version:2,kind:'revision',value:3,publishedAt:'2020-03-01T13:30:00Z',availableAt:'2020-03-01T13:31:00Z',sourceUrl:relUrl}],reactions:[],forecastChanges:[]};await page.locator('#relCheckFile').setInputFiles({name:'synthetic-release.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(relPacket))});await page.waitForFunction(()=>document.querySelector('#relCheckStatus').textContent.includes('자동 모델 반영 없음'));assert.match(await page.locator('#relCheckOutput tbody').first().innerText(),/최초 발표 v1.*3.4.*0.4.*0.3.*충족/s);assert.match(await page.locator('#relCheckOutput tbody').first().innerText(),/사후 개정 v2.*미충족/s);await page.locator('#relCheckConsent').uncheck();assert.equal(await page.locator('#relCheckOutput').innerText(),'');await page.locator('#relCheckStudy summary').click();await page.locator('#riskPathStudy summary').click();await page.locator('#riskPathConsent').check();const rpCondition={indicatorId:'I13',direction:'increasing',role:'leading'},rpBase={hypothesis:'synthetic',transmission:'synthetic',mitigation:'synthetic',positive:'synthetic',conditions:[rpCondition,{...rpCondition,direction:'decreasing',role:'counter'}]},rpPacket={format:'INVESTLAB_RISK_PATH_LOCAL_V1',cutoff:'2020-01-04T00:00:00Z',risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId:'fixture',unit:'percent',maxAgeDays:30}],records:[1,2].map(i=>({seriesId:'I13',sourceId:'fixture',versionId:'v'+i,value:i,observationDate:'2020-01-0'+i,publishedAt:'2020-01-0'+i+'T10:00:00Z',availableAt:'2020-01-0'+i+'T11:00:00Z',evidenceRef:'e'+i,firstAvailableVerified:true}))},paths:[{...rpBase,id:'ai-capex'},{...rpBase,id:'fed'}]};await page.locator('#riskPathFile').setInputFiles({name:'synthetic-path.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rpPacket))});await page.waitForFunction(()=>document.querySelector('#riskPathStatus').textContent.includes('자동 모델 반영 없음'));assert.equal(await page.locator('#riskPathOutput details').count(),8);assert.match(await page.locator('#riskPathOutput').innerText(),/중복 제거한 선언 근거 1건/);assert.match(await page.locator('#riskPathOutput').innerText(),/조건 2개 · 경로 고유 관측 근거 1개/);assert.match(await page.locator('#riskPathOutput').innerText(),/역할 중복 지표 I13 · 선행 \/ 반대 · 중복 계산 없음/);assert.match(await page.locator('#riskPathOutput').innerText(),/중복 경로: ai-capex \/ fed/);await page.locator('#riskPathConsent').uncheck();assert.equal(await page.locator('#riskPathOutput').innerText(),'');await page.locator('#riskPathStudy summary').click();await page.locator('#macroCredit > details > summary').click();await page.locator('#maCreditConsent').check();await checkMacroCredit(page);await page.locator('#svStudy summary').click();await page.locator('#svConsent').check();const svRisk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:['I10','I13'].map(seriesId=>({seriesId,sourceId:'synthetic',unit:'points',maxAgeDays:3})),records:rows.flatMap((r,i)=>['I10','I13'].map(seriesId=>({seriesId,sourceId:'synthetic',versionId:'v'+i,value:i,observationDate:r.date,publishedAt:r.date+'T10:00:00Z',availableAt:r.date+'T11:00:00Z',evidenceRef:'fixture-'+i,firstAvailableVerified:true})))};const sv={format:'INVESTLAB_SEQUENTIAL_VALIDATION_LOCAL_V1',ticker:'NDX',start:rows[18].date,split:rows[60].date,end:rows[119].date,horizon:5,thresholdPct:10,outcome:'decline',baseline:{indicatorId:'I10',direction:'increasing'},additional:[{indicatorId:'I13',direction:'increasing'}],risk:svRisk,hikes:null,hikeLookbackDays:null};await page.locator('#svFile').setInputFiles({name:'synthetic-validation.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sv))});await page.waitForFunction(()=>document.querySelector('#svStatus').textContent.includes('모델 및 경보 반영 금지'));assert.equal(await page.locator('#svOutput > div table tbody tr').count(),4);assert.match(await page.locator('#svOutput').innerText(),/후행 검증 구간/);await page.locator('#svOutput details summary').click();assert.equal(await page.locator('#svOutput details tbody tr').count(),17);await page.locator('#svConsent').uncheck();assert.equal(await page.locator('#svOutput').innerText(),'');await page.locator('#svStudy summary').click();await page.locator('#mcStudy summary').click();await page.locator('#mcConsent').check();const mc={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:rows.at(-1).date,horizon:5,thresholdPct:10,anchors:[{id:'fixture-drop',date:rows[19].date},{id:'fixture-control',date:rows[49].date},{id:'fixture-partial',date:rows[115].date}],rules:[{indicatorId:'I10',direction:'increasing'},{indicatorId:'I13',direction:'decreasing'}],risk};await page.locator('#mcFile').setInputFiles({name:'synthetic-case-control.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(mc))});await page.waitForFunction(()=>document.querySelector('#mcStatus').textContent.includes('표본 독립성 미검증'));assert.match(await page.locator('#mcOutput').innerText(),/하락 기준 충족 1건 · 하락 기준 미충족 \(대조\) 1건 · 미확인 1건/);assert.match(await page.locator('#mcOutput').innerText(),/분류 보류/);if(width<=390){const cards=page.locator('#mcMobileSummary article');assert.equal(await cards.count(),3);assert.match(await cards.nth(0).innerText(),/fixture-drop.*하락 기준 충족/s);assert.match(await cards.nth(1).innerText(),/fixture-control.*대조/s);assert.match(await cards.nth(2).innerText(),/fixture-partial.*미확인/s);const target=page.locator('[data-mc-case-detail="fixture-control"]'),btn=cards.nth(1).getByRole('button',{name:'세부 연구 펼쳐보기'});assert.ok((await btn.boundingBox()).height>=48);assert.equal(await target.getAttribute('open'),null);await btn.tap();assert.notEqual(await target.getAttribute('open'),null);assert.equal(await target.locator('table').count(),3);assert.equal(await target.locator('tbody').last().locator('tr').count(),12);assert.match(await target.innerText(),/가용시각/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);await target.locator('summary').click();}else assert.equal(await page.locator('#mcMobileSummary').isHidden(),true);assert.match(await page.locator('#mcDirectionCohort').innerText(),/고정 방향 가설 및 검증 계획 미제공/);await page.locator('#mcCompoundCohort > summary').click();assert.match(await page.locator('#mcCompoundCohort').innerText(),/사전 선언된 복합 가설 미제공/);await page.locator('#mcCompoundCohort > summary').click();await page.locator('#mcEvidencePaths > summary').click();assert.equal(await page.locator('#mcEvidencePaths > div tbody tr').count(),3);assert.match(await page.locator('#mcEvidencePaths').innerText(),/자료 부족/);await page.locator('#mcEvidencePaths > details').first().locator('summary').click();assert.equal(await page.locator('#mcEvidencePaths > details').first().locator('[data-distinct-rates]').count(),2);assert.match(await page.locator('#mcEvidencePaths > details').first().innerText(),/비중복 집계/);assert.equal(await page.locator('#mcEvidencePaths > details').first().locator('tbody tr').count(),12);assert.match(await page.locator('#mcEvidencePaths > details').first().innerText(),/D-90/);assert.match(await page.locator('#mcEvidencePaths > details').first().innerText(),/D-1/);await page.locator('#mcEvidencePaths > summary').click();await page.locator('#mcOutput details').last().locator('summary').click();assert.match(await page.locator('#mcOutput details').last().innerText(),/D-90/);assert.doesNotMatch(await page.locator('#mcOutput').innerText(),/2020-12-01/);const cohortPacket=structuredClone(mc),cb=[{seriesId:'I10',sourceId:'synthetic-vix',unit:'points',maxAgeDays:5},{seriesId:'I13',sourceId:'synthetic-credit',unit:'points',maxAgeDays:5}];cohortPacket.risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:cb,records:cb.flatMap(b=>Array.from({length:304},(_,i)=>{const date=new Date(Date.UTC(2019,6,1+i)).toISOString().slice(0,10);return {seriesId:b.seriesId,sourceId:b.sourceId,versionId:'v1',value:b.seriesId==='I13'&&date===rows[48].date?0:i+1,observationDate:date,publishedAt:date+'T12:00:00Z',availableAt:date+'T13:00:00Z',evidenceRef:b.sourceId+'-'+i,firstAvailableVerified:true};}))};cohortPacket.directionCohort={format:'INVESTLAB_DIRECTION_COHORT_LOCAL_V1',ticker:'NDX',horizon:5,thresholdPct:10,developmentThrough:'2019-08-31',evaluationFrom:rows[0].date,evaluationTo:rows[118].date,anchors:structuredClone(mc.anchors),directionPlan:{format:'INVESTLAB_INDICATOR_DIRECTION_REVIEW_V1',ticker:'NDX',recordedAt:'2019-09-01T00:00:00Z',rules:cb.map(b=>({indicatorId:b.seriesId,sourceId:b.sourceId,unit:b.unit,orientation:'high',baseline:'pooled',enterPercentile:90,exitPercentile:70,minObservations:2,maxGapDays:40,rationale:'synthetic only'}))},compound:{baselineId:'I10',indicatorIds:['I10','I13'],mode:'all-active',recordedAt:'2019-09-01T00:00:00Z'}};await page.locator('#mcFile').setInputFiles({name:'synthetic-cohort.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(cohortPacket))});await page.waitForFunction(()=>document.querySelector('#mcCompoundCohort')?.textContent.includes('동일 비교 표본 2/2건'));await page.locator('#mcCompoundCohort > summary').click();assert.match(await page.locator('#mcCompoundCohort').innerText(),/오경보율 차이 -100%p/);await page.locator('#mcFailureDiagnostics > summary').click();assert.match(await page.locator('#mcFailureDiagnostics').innerText(),/오경보 제거 1/);assert.match(await page.locator('#mcFailureDiagnostics').innerText(),/해제 조건 충족/);assert.equal(await page.locator('#mcFailureDiagnostics > div').first().locator('tbody tr').count(),6);await page.locator('#mcFailureDiagnostics > summary').click();await page.locator('#mcCompoundCohort > summary').click();await page.locator('#mcConsent').uncheck();assert.equal(await page.locator('#mcOutput').innerText(),'');await page.locator('#mcStudy summary').click();await page.locator('#rhStudy > details > summary').click();await page.locator('#rhConsent').check();const hike=(id,i)=>({id,publishedAt:rows[i].date+'T19:00:00Z',previousUpperPct:1,newUpperPct:1.25,sourceUrl:'https://example.org/fixture',preCloseDate:rows[i-1].date,firstAffectedDate:rows[i].date});const hikes={format:'INVESTLAB_POLICY_HIKE_LOCAL_V1',events:[hike('fixture-drop',20),hike('fixture-control',50),hike('fixture-incomplete',115)]};await page.locator('#rhFile').setInputFiles({name:'hikes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(hikes))});await page.waitForFunction(()=>document.querySelectorAll('#rhRows tr').length===3);assert.match(await page.locator('#rhStatus').innerText(),/추가 하락 기준 충족 1건/);assert.match(await page.locator('#rhStatus').innerText(),/기준 미충족 \(대조\) 1건/);assert.match(await page.locator('#rhStatus').innerText(),/후속기간 미확보 1건/);await page.locator('#rhRows button').first().click();assert.match(await page.locator('#rhDetail').innerText(),/fixture-drop/);assert.equal(await page.locator('#rhDetail tbody tr').count(),4);assert.equal(await page.locator('#rhCompare').isVisible(),true);assert.equal(await page.locator('#rhPathChart [data-hike-path]').count(),3);
 const hikeGraph=page.locator('#rhPathChart .event-range');
 const hikeSummary=await page.locator('#rhPathRows').textContent();
 const hikeLegend=await page.locator('#rhPathLegend').textContent();
 await hikeGraph.locator('select').first().selectOption('0');
 await hikeGraph.locator('select').last().selectOption('0');
 await hikeGraph.getByRole('button',{name:'기간 적용'}).click();
 assert.equal(await hikeGraph.locator('circle[data-hike-path]').count(),3);
 assert.equal(await hikeGraph.locator('[data-hike-anchor]').count(),1);
 await hikeGraph.getByRole('button',{name:'다음 한 칸'}).click();
 assert.equal(await hikeGraph.locator('[data-hike-anchor]').count(),0);
 await hikeGraph.getByRole('button',{name:'구간 되돌리기'}).click();
 assert.equal(await hikeGraph.locator('[data-hike-anchor]').count(),1);
 assert.equal(await page.locator('#rhPathRows').textContent(),hikeSummary);
 assert.equal(await page.locator('#rhPathLegend').textContent(),hikeLegend);
 await page.locator('#rhElapsed').selectOption('3');assert.match(await page.locator('#rhPathStatus').innerText(),/동일 경과 3/);await page.locator('[data-hike-id="fixture-incomplete"]').uncheck();assert.equal(await page.locator('#rhPathChart [data-hike-path]').count(),2);await page.locator('#rhCurrentAnchor').fill(rows[115].date);await page.locator('#rhCurrentAnchor').dispatchEvent('change');assert.match(await page.locator('#rhCurrentStatus').innerText(),/비교 4간격/);assert.equal(await page.locator('#rhPathChart [data-hike-current]').count(),1);assert.equal(await page.locator('#rhElapsed').isDisabled(),true);assert.equal(await page.locator('#rhPathChart [data-hike-path]').count(),2);await page.locator('#rhCurrentClear').click();assert.equal(await page.locator('#rhPathChart [data-hike-current]').count(),0);assert.equal(await page.locator('#rhElapsed').isDisabled(),false);await page.locator('#rhCompare > details > summary').click();await page.locator('#rhRiskConsent').check();const compoundRisk={...risk,bindings:[...risk.bindings,{seriesId:'I11',sourceId:'fixture',unit:'points',maxAgeDays:365}],records:[...risk.records,...risk.records.map(r=>({...r,seriesId:'I11'}))]};await page.locator('#rhRiskFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(compoundRisk))});await page.waitForFunction(()=>document.querySelectorAll('#rhRiskRows tr').length===18);assert.equal(await page.locator('#rhRiskCases tr').count(),2);assert.doesNotMatch(await page.locator('#rhRiskCases').innerText(),/999/);await page.locator('#rhCompoundRules').locator('..').locator('summary').click();await page.locator('#rhCompoundRules select').first().selectOption('I11');assert.equal(await page.locator('#rhCompoundRows tr').count(),18);await page.locator('#rhRiskDirection').selectOption('decreasing');assert.equal(await page.locator('#rhRiskRows tr').count(),18);await page.locator('#rhRiskConsent').uncheck();assert.equal(await page.locator('#rhRiskRows tr').count(),0);assert.equal(await page.locator('#rhCompoundRows tr').count(),0);await page.locator('#rhConsent').uncheck();assert.equal(await page.locator('#rhRows tr').count(),0);assert.equal(await page.locator('#rhCompare').isHidden(),true);assert.equal(await page.locator('#rhPathChart [data-hike-path]').count(),0);
 await checkPolicyContrast(page,risk);
 await page.locator('#evtTab1').click();await page.locator('#edKind').selectOption('daily-ma');assert.equal(await page.locator('#edDetail').isHidden(),true);await page.locator('#edKind').selectOption('monthly-ma');assert.match(await page.locator('#edMonthlyStatus').innerText(),/월말 미확인/);
 assert.equal(await page.locator('#events button').count(),2);assert.equal(await page.locator('#exportAnchors').isEnabled(),true);const downloadPromise=page.waitForEvent('download');await page.locator('#exportAnchors').click();const dl=await downloadPromise;assert.equal(dl.suggestedFilename(),'INVESTLAB-event-anchors-NDX-decline.json');const packet=JSON.parse(await readFile(await dl.path(),'utf8'));assert.equal(packet.events.length,2);assert.equal(packet.backtest_eligible,false);assert.ok(packet.events.every(e=>e.context_cutoff_date===e.observation_date));
 assert.match(await page.locator('#summary').innerText(),/후보 사례 2개 · 미회복 1개/);
 assert.match(await page.locator('#dates').innerText(),/관측 종료까지 미회복/);
 await page.locator('#events button').nth(1).click();
 assert.match(await page.locator('#dates').innerText(),/회복 2020-01-24/);
 assert.match(await page.locator('#stages').innerText(),/-30% 최초 관측/);
 assert.equal(await page.locator('#chart svg').count(),1);assert.equal(await page.locator('#chart [data-event-marker]').count(),4);assert.equal(await page.locator('#chart [data-event-marker="T=0"]').count(),1);assert.equal(await page.locator('#chart [data-marker-symbol]').getAttribute('data-marker-symbol'),'↓');assert.match(await page.locator('#chart [data-marker-symbol] title').textContent(),/^T=0 /);await page.locator('#chart [data-marker-type="move-down"]').uncheck();assert.equal(await page.locator('#chart [data-marker-symbol]').count(),0);assert.equal(await page.locator('#chart [data-event-marker][data-marker-family=""]').count(),3);await page.locator('#chart [data-marker-type="move-down"]').check();await page.locator('#specialistShowMarkers').uncheck();assert.equal(await page.locator('#chart [data-marker-symbol]:visible').count(),0);assert.equal(await page.locator('#chart [data-event-marker][data-marker-family=""]').count(),3);assert.ok(await page.locator('#chart [data-series="value"]').count());await page.locator('#specialistShowMarkers').check();assert.equal(await page.locator('#chart [data-marker-symbol]:visible').count(),1);assert.match(await page.locator('#chart .event-range-surface p[aria-live="polite"]').innerText(),/%p/);
 assert.ok((await page.locator('#chart [data-axis-label=x]').allTextContents()).every(t=>/^\d{4}-\d{2}-\d{2}$/.test(t)));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await page.locator('#mode').selectOption('surge');assert.match(await page.locator('#summary').innerText(),/상승 후보/);assert.match(await page.locator('#method').innerText(),/20 관측일/);
 await page.locator('#mode').selectOption('weekly');assert.match(await page.locator('#summary').innerText(),/연속 200주 자료 부족/);assert.equal(await page.locator('#detail').isHidden(),true);
 await page.locator('#ticker').selectOption('SPX');assert.equal(await page.locator('#results').isHidden(),true);
 assert.match(await page.locator('#status').innerText(),/미확보/);assert.equal(await page.locator('#exportAnchors').isDisabled(),true);
 await page.locator('#edManual summary').click();await page.locator('#edCsvSource').fill('가상 시험 자료');await page.locator('#edCsvConsent').check();
 const csv='Date,Close\n'+rows.map(r=>r.date+','+r.close).join('\n');await page.locator('#edCsvFile').setInputFiles({name:'index.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await page.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('서버 전송 없음'));assert.equal(await page.locator('#exportAnchors').isDisabled(),true);assert.match(await page.locator('#edStatus').innerText(),/가상 시험 자료/);
 if(width===390){
  await page.locator('#commonAlertOpen').click();
  await page.locator('#caEventReview > summary').click();
  await page.locator('#ceConsent').check();
  assert.equal(await page.locator('#ceCurrent').isHidden(),true);
  await page.keyboard.press('Escape');
  await page.locator('#commonAlertDialog').waitFor({state:'detached'});
 }
 await page.locator('#edCsvTicker').selectOption('SPX');await page.locator('#edCsvFile').setInputFiles({name:'spx.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await page.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.startsWith('S&P500 (SPX) · '));assert.equal(await page.locator('#edCountRows tr').count(),72);
 await page.locator('#edCsvTicker').selectOption('NDX');const oldRows='Date,Close\n2000-01-03,100\n2000-01-04,90\n2000-01-05,100\n2000-01-06,\n2016-01-04,100\n2016-01-05,90\n2016-01-06,100\n2016-01-07,\n2020-03-26,100\n2020-03-27,90\n2020-03-30,100\n2020-04-27,100\n2020-04-28,96\n2020-04-29,100\n2020-04-30,100';await page.locator('#edCsvFile').setInputFiles({name:'historical.csv',mimeType:'text/csv',buffer:Buffer.from(oldRows)});await page.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('2000-01-03'));await page.locator('#edIndex').selectOption('NDX');await page.locator('#edKind').selectOption('move');await page.locator('#edWindow').selectOption('1');
 // 23-137: actual inclusive one-calendar-month list against the latest supplied observation; graph and research remain independent.
 await page.locator('#edDirection').selectOption('both');await page.locator('#edThreshold').selectOption('both');await page.locator('#edScopeMonths').selectOption('36');await page.locator('#edChartMonths').selectOption('3');await page.locator('#edListMonths').selectOption('1');
 const listDates=()=>page.locator('#edRows tr td:first-child button').allTextContents();const listRange=page.locator('[data-event-display-scope="NDX"]');
 assert.deepEqual(await listDates(),['2020-04-29','2020-04-28','2020-03-30']);
 // 23-147: newest-first display is not sorted by price-based research importance.
 const importanceRows=sel=>page.locator(sel+' tr').evaluateAll(rs=>rs.map(r=>[r.cells[0].textContent,r.dataset.eventImportance]));const recentImportance=[['2020-04-29','주요 연구'],['2020-04-28','주요 연구'],['2020-03-30','특별 연구']];assert.deepEqual(await importanceRows('#edRows'),recentImportance);assert.match(await page.locator('#evtPanel1').innerText(),/연결된 로컬 연구 중인 후보를 우선 표시하고, 나머지는 최초 관측일 최신순입니다\. 연구 중요도와는 별도입니다\./);assert.equal(await listRange.getAttribute('data-event-list-from'),'2020-03-30');assert.equal(await listRange.getAttribute('data-event-list-to'),'2020-04-30');assert.match(await listRange.innerText(),/목록 기간 후보 3건 \(2020-03-30 ~ 2020-04-30/);assert.equal(await page.locator('#edHistoricalRows tr').count(),0);
 await page.locator('#edListMonths').selectOption('3');assert.deepEqual(await listDates(),['2020-04-29','2020-04-28','2020-03-30','2020-03-27']);assert.deepEqual(await importanceRows('#edRows'),[...recentImportance,['2020-03-27','특별 연구']]);assert.equal(await page.locator('#edScopeMonths').inputValue(),'36');assert.equal(await page.locator('#edChartMonths').inputValue(),'3');
 await page.locator('#edListMonths').selectOption('day');assert.deepEqual(await listDates(),[]);assert.equal(await listRange.getAttribute('data-event-list-from'),'2020-04-30');assert.equal(await listRange.getAttribute('data-event-list-to'),'2020-04-30');assert.match(await listRange.innerText(),/거래일 달력 미검증/);
 await page.locator('#edListMonths').selectOption('week');assert.deepEqual(await listDates(),['2020-04-29','2020-04-28']);assert.equal(await listRange.getAttribute('data-event-list-from'),'2020-04-24');assert.equal(await listRange.getAttribute('data-event-list-to'),'2020-04-30');assert.equal(await page.locator('#edScopeMonths').inputValue(),'36');assert.equal(await page.locator('#edChartMonths').inputValue(),'3');
 await page.locator('#edListMonths').selectOption('1');assert.deepEqual(await listDates(),['2020-04-29','2020-04-28','2020-03-30']);
 // 23-38 independent historical lookup preserves the current recent filter, graph and results.
 const focusSnapshot={scope:await page.locator('#edScope').innerText(),summary:await page.locator('#edSummary').innerText(),rows:await listDates(),chart:await page.locator('#edChart .event-range input[type=date]').first().inputValue(),counts:await page.locator('#edCountRows').innerText()};
 await page.locator('#edHistorical summary').click();await page.locator('#edHistoricalFullRun').click();
 assert.match(await page.locator('#edHistoricalCoverage').innerText(),/독립 역사 조회.*2000-01-01~2017-04-29.*2000-01-03.*시작 구간 미확보/s);
 const independentRows=await importanceRows('#edHistoricalRows');assert.deepEqual(independentRows,[['2016-01-06','특별 연구'],['2016-01-05','특별 연구'],['2000-01-05','특별 연구'],['2000-01-04','특별 연구']]);
 assert.deepEqual(await listDates(),focusSnapshot.rows);assert.equal(await page.locator('#edScope').innerText(),focusSnapshot.scope);assert.equal(await page.locator('#edSummary').innerText(),focusSnapshot.summary);assert.equal(await page.locator('#edChart .event-range input[type=date]').first().inputValue(),focusSnapshot.chart);assert.equal(await page.locator('#edCountRows').innerText(),focusSnapshot.counts);
 assert.ok(await page.locator('#edHistoricalFullRun').isDisabled());
 const past=page.locator('#edHistoricalRows tr').last(),pastId=await past.getAttribute('data-event-id');await past.locator('button').click();
 assert.ok((await page.locator('#edDetailTitle').innerText()).startsWith(pastId+' · '));const report=page.locator('#edInitialReport');if((await report.getAttribute('open'))===null)await report.locator('summary').click();assert.match(await page.locator('#edInitialReportStatus').innerText(),/로컬 초기 연구보고서 생성/);assert.ok(await page.locator('#edInitialReportExport').isEnabled());assert.ok((await page.locator('#edInitialReportText').innerText()).includes('2000-01-04'));
 await page.locator('#evtTab1').click();assert.deepEqual(await listDates(),focusSnapshot.rows);
 await page.locator('#edScopeMonths').selectOption('120');await page.locator('#edListMonths').selectOption('120');assert.equal(await page.locator('#edHistorical').getAttribute('open'),null);assert.ok(await page.locator('#edRows button').count()>0);assert.ok(await page.locator('#edHistoricalRows button').count()>0);assert.deepEqual(await importanceRows('#edRows'),[...recentImportance,['2020-03-27','특별 연구']]);assert.deepEqual(await importanceRows('#edHistoricalRows'),[['2016-01-06','특별 연구'],['2016-01-05','특별 연구']]);await page.locator('#edHistorical summary').click();assert.match(await page.locator('#edHistoricalRows').innerText(),/2016-01-05.*특별 연구/s);assert.doesNotMatch(await page.locator('#edRows').innerText(),/2016-/);await page.locator('#edHistoricalRows button').first().click();assert.equal(await page.locator('#evtTab2').getAttribute('aria-selected'),'true');assert.match(await page.locator('#edDetailTitle').innerText(),/2016-/);await page.locator('#evtTab1').click();

 // 817 long display vs research scope, exact 2000 boundary and historical marker identity.
 await page.locator('#edScopeMonths').selectOption('36');await page.locator('#edChartMonths').selectOption('all');const longGraph=page.locator('#edChart .event-range').first(),scopeLabel=page.locator('[data-event-display-scope="NDX"]');
 assert.equal(await longGraph.locator('input[type=date]').first().inputValue(),'2000-01-03');assert.equal(await longGraph.locator('[data-event-marker-button^="2000-"]').count(),0);assert.ok(Number(await scopeLabel.getAttribute('data-chart-outside-research-count'))>0);assert.match(await scopeLabel.innerText(),/탐색범위 밖 제공 관측.*사건 없음 의미 아님/);
 await page.locator('#edScopeMonths').selectOption('600');assert.equal(await scopeLabel.getAttribute('data-chart-research-from'),'2000-01-01');assert.equal(await scopeLabel.getAttribute('data-chart-outside-research-count'),'0');assert.ok(await longGraph.locator('[data-event-marker-button^="2000-"]').count()>0);assert.equal(await page.locator('#edListMonths').inputValue(),'120');
 const countSnapshot=await page.locator('#edCountRows').innerText();await longGraph.locator('input[type=date]').first().fill('2000-01-03');await longGraph.locator('input[type=date]').last().fill('2000-01-05');await longGraph.getByRole('button',{name:'기간 적용'}).click();
 const historicalMarker=longGraph.locator('[data-event-marker-button^="2000-"]').first();assert.ok(await historicalMarker.count());await historicalMarker.focus();await historicalMarker.press('Space');const historicalPick=page.locator('#edMarkerPicker button[data-marker-event]').first(),historicalId=await historicalPick.getAttribute('data-marker-event');assert.match(await historicalPick.innerText(),/2000-01-0[45]/);await historicalPick.click();assert.ok((await page.locator('#edDetailTitle').innerText()).startsWith(historicalId+' · '));assert.equal(await page.locator('#evtTab2').getAttribute('aria-selected'),'true');await page.locator('#evtTab1').click();assert.equal(await page.locator('#edCountRows').innerText(),countSnapshot);assert.equal(await page.locator('#edScopeMonths').inputValue(),'600');
 await page.locator('#edCsvConsent').uncheck();assert.equal(await page.locator('#edRun').isDisabled(),true);assert.equal(await page.locator('#edRows tr').count(),0);assert.equal(await page.locator('#results').isHidden(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});

test('329: exact linked event opens only after explicit local input; no substitute for absent ID',async()=>{const browser=await chromium.launch();try{for(const width of [1280,390,320]){const c=await browser.newContext({viewport:{width,height:850}});try{const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));const upload=()=>p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.goto(root+'market-inflection-research.html#ticker=NDX&mode=decline&event=DD-2020-01-21');assert.match(await p.locator('#linkedEventStatus').textContent(),/DD-2020-01-21.*직접 불러오세요/);assert.equal(await p.locator('#results').isHidden(),true);await upload();await p.locator('#results').waitFor({state:'visible'});assert.match(await p.locator('#linkedEventStatus').textContent(),/동일 식별자 후보 표시/);assert.match(await p.locator('#title').textContent(),/2020-01-21/);await p.goto(root+'market-inflection-research.html#ticker=NDX&mode=decline&event=DD-2020-01-10');await p.reload();await upload();await p.locator('#results').waitFor({state:'visible'});assert.match(await p.locator('#linkedEventStatus').textContent(),/다른 사건으로 대체하지 않습니다/);assert.equal(await p.locator('#detail').isHidden(),true);await p.locator('#linkedEventClear').click();assert.equal(await p.locator('#detail').isHidden(),false);for(const hash of ['ticker=NDX&mode=decline&event=DD-2020-02-30','ticker=NDX&mode=decline&event=DD-2020-01-21&event=DD-2020-01-10','ticker=NDX&mode=decline&event=DD-2020-01-21&extra=1','ticker=NDX&mode=decline&event=DD-2020-01-21&number=EVR%2FSPX%2F2020-01-21%2FDD-2020-01-21','ticker=NDX&mode=decline&event=DD-2020-01-21&number=EVR%2FNDX%2F2020-01-20%2FDD-2020-01-21']){await p.goto(root+'market-inflection-research.html#'+hash);await p.reload();assert.match(await p.locator('#linkedEventStatus').textContent(),/식별자 오류/);await upload();await p.locator('#results').waitFor({state:'visible'});assert.equal(await p.locator('#detail').isHidden(),true,hash);assert.match(await p.locator('#linkedEventStatus').textContent(),/자동 선택하지 않습니다/);await p.locator('#linkedEventClear').click();assert.equal(await p.locator('#detail').isHidden(),false);}assert.ok(requests.every(x=>x.startsWith(root)));assert.deepEqual(errors,[]);}finally{await c.close();}}}finally{await browser.close();}});


test('23-113 new notebook draft cannot be silently attached to another selected event',async()=>{const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850}});try{await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const p=await c.newPage();await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');assert.ok(await p.locator('#edRows button').count()>1);const targetId=await p.locator('#edRows tr').first().getAttribute('data-event-id'),stateRow=()=>p.locator('#edRows tr[data-event-id="'+targetId+'"] [data-local-research-state]');assert.match(await p.locator('#edResearchStatus').textContent(),/미연결/);assert.equal(await stateRow().textContent(),'미연결');await p.locator('#edRows button').first().click();const original=await p.locator('#edDetailTitle').innerText();await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('scope-fixture');await p.locator('#nbTitle').fill('synthetic draft');await p.locator('#nbReason').fill('synthetic reason');await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();assert.notEqual(await p.locator('#edDetailTitle').innerText(),original);await p.locator('#evtTab2').click();assert.match(await p.locator('#nbDraftScope').innerText(),/저장 보류/);await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/사건 불일치/);assert.match(await p.locator('#nbSummary').innerText(),/연구 0건/);assert.equal(await p.locator('#nbTitle').inputValue(),'synthetic draft');await p.locator('#evtTab1').click();await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();assert.doesNotMatch(await p.locator('#nbDraftScope').innerText(),/저장 보류/);await p.locator('#nbApply').click();assert.match(await p.locator('#nbSummary').innerText(),/연구 1건/);assert.match(await p.locator('#nbOutput').innerText(),/scope-fixture/);const existing=p.locator('[data-existing-research="scope-fixture"]');assert.match(await existing.innerText(),/동일 사건/);await existing.click();assert.equal(await p.locator('#nbRecord').inputValue(),'scope-fixture');assert.equal(await p.locator('#nbAction').inputValue(),'append');assert.match(await p.locator('#nbSummary').innerText(),/연구 1건/);await p.locator('#nbAction').selectOption('create');await p.locator('#nbTitle').fill('discard fixture draft');await p.locator('#nbDraftClear').click();assert.equal(await p.locator('#nbTitle').inputValue(),'');assert.match(await p.locator('#nbSummary').innerText(),/연구 1건/);const savedEvent=original.split(' · ')[0],savedDate=original.split(' · ').at(-1);await p.locator('#evtTab1').click();assert.equal(await stateRow().textContent(),'연구 중 1 · 완료 선언 0');assert.match(await p.locator('#edResearchStatus').textContent(),/일치 로컬 연구 중 1건 · 완료 선언 0건/);assert.ok(await p.locator('#edRows [data-local-research-state]').filter({hasText:'일치 노트 없음'}).count()>0);const chart=p.locator('#edChart .event-range').first();await chart.locator('input[type=date]').first().fill(savedDate);await chart.locator('input[type=date]').last().fill(savedDate);await chart.getByRole('button',{name:'기간 적용'}).click();const marker=chart.locator('[data-event-marker-button]').first();await marker.focus();await marker.press('Enter');const dialog=p.locator('#edMarkerPicker');assert.equal(await dialog.locator('[data-notebook-preview="scope-fixture"]').count(),1);assert.match(await dialog.locator('[data-notebook-preview="scope-fixture"]').innerText(),/synthetic draft · 연구 중 · v1 · 근거 0건/);const chosen=dialog.locator('[data-marker-event]').filter({hasText:savedDate});assert.ok(await chosen.count()>0);await dialog.locator('button').last().click();await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();assert.equal(await p.locator('#nbExistingEvent button').count(),0);await p.locator('#evtTab1').click();await marker.focus();await marker.press('Enter');assert.equal(await dialog.locator('[data-notebook-preview]').count(),0);assert.match(await dialog.innerText(),/연결된 로컬 연구노트 미확인/);await dialog.locator('button').last().click();assert.equal(await stateRow().textContent(),'미연결');assert.match(await p.locator('#edResearchStatus').textContent(),/연구 진행상태 미확인/);
 // 23-131 local-only status: exact ID/ticker/date match, completed declaration distinct from unrelated same-date note.
 await p.locator('#evtTab2').click();await p.locator('#nbConsent').check();const e=(id,eventId)=>({researchId:id,version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:eventId,ticker:'NDX',date:savedDate},title:'synthetic '+id,reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/'+id,sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic',stance:'supports'}],relatedId:null});const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[e('local-exact',targetId),e('wrong-event','unrelated-same-date'),{researchId:'local-exact',version:2,action:'complete',recordedAt:'2024-04-02T00:00:00Z',event:null,title:null,reason:'synthetic completion',evidence:[],relatedId:null}]};await p.locator('#nbFile').setInputFiles({name:'synthetic-notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.waitForFunction(()=>document.querySelector('#nbStatus').textContent.includes('로컬 기록 열기'));await p.locator('#evtTab1').click();assert.equal(await stateRow().textContent(),'연구 중 0 · 완료 선언 1');assert.match(await p.locator('#edResearchStatus').textContent(),/일치 로컬 연구 중 0건 · 완료 선언 1건/);assert.doesNotMatch(await p.locator('#edRows').textContent(),/synthetic local-exact|wrong-event/);await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();assert.equal(await stateRow().textContent(),'미연결');}finally{await c.close();}}finally{await b.close();}});

// Synthetic price path deliberately exercises several event families; no market claims.
test('23-112 event-family detail ranges share exact selected date and bounded initial window',async()=>{
 const fixtureRows=Array.from({length:720},(_,i)=>{const p=i%100;return {date:new Date(Date.UTC(2019,0,i+1)).toISOString().slice(0,10),close:Math.round((100+(p<50?p:100-p)*1.2+(i%67===0?-18:0))*100)/100};});
 const fixture={...data,asOf:fixtureRows.at(-1).date,requestedFrom:fixtureRows[0].date,series:{NDX:{...data.series.NDX,first:fixtureRows[0].date,last:fixtureRows.at(-1).date,count:fixtureRows.length,rows:fixtureRows},SPX:{status:'unavailable'}}};
 const browser=await chromium.launch();try{const context=await browser.newContext({viewport:{width:390,height:850}});try{
 await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'not found'});}});
 const page=await context.newPage();await page.goto(root+'market-inflection-research.html');await page.locator('#file').setInputFiles({name:'synthetic-event-families.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await page.locator('#results').waitFor({state:'visible'});await page.locator('#edListMonths').selectOption('36');await page.locator('#edIndex').selectOption('NDX');
 for(const kind of ['daily-ma','monthly-ma','structure','peak-rebound','compound']){
 await page.locator('#edKind').selectOption(kind);if(kind==='structure'){
  const panel=page.locator('[data-ma-outcomes]').first();
  await panel.locator(':scope > summary').click();
  await panel.locator('tbody[data-sessions="20"]').waitFor();
  for(const k of ['ma-order','ma-slope','ma-gap','price-cross'])assert.ok(await panel.locator('[data-ma-kind="'+k+'"]').count()>0,k);
  await panel.locator('select').selectOption('60');
  assert.equal(await panel.locator('tbody').getAttribute('data-sessions'),'60');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }else assert.equal(await page.locator('[data-ma-outcomes]').count(),0);
 if(kind==='peak-rebound'){assert.match(await page.locator('[data-recovery-cases]').first().textContent(),/전고점 회복/);assert.ok(await page.locator('[data-large-gain] tbody tr').count()>0);assert.equal(await page.locator('[data-large-gain] tbody tr').first().locator('td').count(),8);}else assert.equal(await page.locator('[data-recovery-cases]').count(),0);const candidates=page.locator('#edRows button');assert.ok(await candidates.count()>0,kind+' must have synthetic candidates');await candidates.first().click();assert.equal(await page.locator('#evtTab2').getAttribute('aria-selected'),'true',kind);const title=await page.locator('#edDetailTitle').innerText(),date=title.split(' · ').at(-1),i=fixtureRows.findIndex(r=>r.date===date);assert.ok(i>=0,kind);if(kind==='peak-rebound'){const panel=page.locator('#edPeakContext');assert.equal(await panel.getAttribute('hidden'),null);await panel.locator(':scope > summary').click();assert.match(await page.locator('#edPeakContextRows').innerText(),/회귀 기울기/);assert.match(await page.locator('#edPeakContextRows').innerText(),/RSI/);assert.match(await page.locator('#edPeakContextRows').innerText(),/저항 후보/);assert.match(await page.locator('#edPeakContextRows').innerText(),/지지 후보/);assert.match(await page.locator('#edPeakContextRows').innerText(),/이평선 복귀 관측/);assert.match(await page.locator('#edPeakContextRows').innerText(),/단계 이력/);assert.match(await page.locator('#edPeakContextRows').innerText(),/향후 1·3·5·10·20 관측일 위험 전망/);assert.match(await page.locator('#edPeakContextRows').innerText(),/미산정/);const before=n=>new Date(Date.parse(date)-n*86400000).toISOString().slice(0,10);const row=(d,a)=>({ticker:'NDX',date:d,source:'synthetic local',universe:'fixture',evidenceRef:'synthetic',publishedAt:d+'T20:00:00Z',availableAt:d+'T21:00:00Z',firstAvailableVerified:true,advancing:a,declining:100-a,unchanged:0});await page.locator('#edPeakBreadthConsent').check();await page.locator('#edPeakBreadthFile').setInputFiles({name:'breadth.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_PEAK_BREADTH_LOCAL_V1',records:[row(before(2),60),row(before(1),40),row(date,99)]}))});await page.locator('#edPeakBreadthRows tr').first().waitFor({state:'visible'});assert.match(await page.locator('#edPeakBreadthRows').innerText(),/synthetic local/);assert.match(await page.locator('#edPeakBreadthRows').innerText(),/40/);assert.doesNotMatch(await page.locator('#edPeakBreadthRows').innerText(),/99%/);await page.locator('#edPeakBreadthClear').click();assert.equal(await page.locator('#edPeakBreadthRows tr').count(),0);const lev=(d,close,basis)=>({close,basis,publishedAt:d+'T20:00:00Z',availableAt:d+'T21:00:00Z',firstAvailableVerified:true,evidenceRef:'synthetic'});const records=[before(2),before(1),date].map((d,j)=>({date:d,ndx:lev(d,[100,110,999][j],'index-close'),tqqq:lev(d,[100,95,999][j],'adjusted-close')}));await page.locator('#edLevConsent').check();await page.locator('#edLevFile').setInputFiles({name:'lev.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_NDX_TQQQ_LOCAL_V1',ndxSource:'fixture NDX',tqqqSource:'fixture TQQQ',records}))});await page.locator('#edLevRows tr').first().waitFor({state:'visible'});assert.match(await page.locator('#edLevRows tr').first().innerText(),/상이/);assert.match(await page.locator('#edLevRows tr').first().innerText(),/10.00/);assert.doesNotMatch(await page.locator('#edLevRows').innerText(),/999/);await page.locator('#edLevClear').click();assert.equal(await page.locator('#edLevRows tr').count(),0);assert.equal(await page.locator('#edLevFile').isDisabled(),true);}const graph=page.locator('#edDetailChart .event-range'),start=graph.locator('input[type=date]').first(),end=graph.locator('input[type=date]').last(),expectedStart=fixtureRows[Math.max(0,i-60)].date,expectedEnd=fixtureRows[Math.min(fixtureRows.length-1,i+60)].date;assert.equal(await start.inputValue(),expectedStart,kind);assert.equal(await end.inputValue(),expectedEnd,kind);assert.ok((await graph.locator('.event-range-surface p[aria-live="polite"]').innerText()).startsWith(date),kind);const follow=await page.locator('#edFollow').textContent();await graph.getByRole('button',{name:'확대 +',exact:true}).click();assert.equal(await page.locator('#edDetailTitle').innerText(),title,kind);assert.equal(await page.locator('#edFollow').textContent(),follow,kind);await graph.getByRole('button',{name:'초기 기간'}).click();assert.equal(await start.inputValue(),expectedStart,kind);assert.equal(await end.inputValue(),expectedEnd,kind);await page.locator('#evtTab1').click();}
 }finally{await context.close();}}finally{await browser.close();}
});

test('23-117 tablet portrait and landscape retain responsive event workspace and touch selection',async()=>{
 const browser=await chromium.launch();
 try{
  const context=await browser.newContext({viewport:{width:768,height:1024},hasTouch:true});
  try{
   await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const file=path.resolve(site,u.pathname.slice(1));if(!file.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'not found'});}});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(root+'market-inflection-research.html');
   await page.locator('#file').setInputFiles({name:'synthetic-tablet.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await page.locator('#results').waitFor({state:'visible'});
   await page.locator('#edIndex').selectOption('NDX');await page.locator('#edKind').selectOption('move');await page.locator('#edWindow').selectOption('1');await page.locator('#edListMonths').selectOption('36');
   const expected=await page.locator('#edRows button').count();assert.ok(expected>0);
   const checkWidth=async()=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);};
   const checkControls=async()=>{
    for(const id of ['#evtTab1','#evtTab2','#evtTab3','#evtTab4','#edIndex','#edChartMonths']){
     const box=await page.locator(id).boundingBox();assert.ok(box&&box.width>=44&&box.height>=43,id);
     assert.ok(box.x>=-1&&box.x+box.width<=await page.evaluate(()=>innerWidth)+1,id+' within viewport');
    }
   };
   for(const size of [{width:768,height:1024},{width:1024,height:768}]){
    await page.setViewportSize(size);
    await page.locator('#evtTab1').tap();await checkWidth();await checkControls();
    const graph=page.locator('#edChart .event-range').first();assert.ok(await graph.locator('svg').count()>0);
    assert.equal(await page.locator('#edRows button').count(),expected);
    const first=page.locator('#edRows button').first();await first.tap();
    assert.equal(await page.locator('#evtTab2').getAttribute('aria-selected'),'true');const title=await page.locator('#edDetailTitle').innerText();assert.ok(title.length>0);await checkWidth();
    await page.locator('#evtTab3').tap();assert.equal(await page.locator('#evtPanel3').isVisible(),true);await checkWidth();
    await page.locator('#evtTab4').tap();assert.equal(await page.locator('#evtPanel4').isVisible(),true);await checkWidth();
    await page.locator('#evtTab1').tap();assert.equal(await page.locator('#edRows button').count(),expected);
    await page.locator('#evtTab2').tap();assert.equal(await page.locator('#edDetailTitle').innerText(),title);
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }finally{await browser.close();}
});

test('608 custom event period and retrospective observation cutoff remain separate',async()=>{const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edIndex').selectOption('NDX');await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edScopeMonths').selectOption('custom');assert.equal(await p.locator('#edCustomRange').isVisible(),true);assert.match(await p.locator('#edStatus').innerText(),/시작일·종료일 오류/);await p.locator('#edCustomFrom').fill(rows[20].date);await p.locator('#edCustomTo').fill(rows[22].date);await p.locator('#edRun').click();assert.match(await p.locator('#edStatus').innerText(),new RegExp('탐색 '+rows[20].date+' ~ '+rows[22].date));assert.match(await p.locator('#edStatus').innerText(),new RegExp('관측 기준일 '+rows.at(-1).date));const dates=await p.locator('#edRows button').allTextContents();assert.ok(dates.length);assert.ok(dates.every(d=>d>=rows[20].date&&d<=rows[22].date));
 // 23-44: all four user settings change exact synthetic hit results, not just input labels.
 const hitCount=()=>p.locator('[data-event-threshold-profile="NDX"]').getAttribute('data-hit-count');const resultDates=()=>p.locator('#edRows button').allTextContents();
 await p.locator('#edThreshold').selectOption('15');assert.deepEqual(await resultDates(),[rows[20].date]);assert.equal(await hitCount(),'1');
 await p.locator('#edDirection').selectOption('up');assert.deepEqual(await resultDates(),[]);assert.equal(await hitCount(),'0');
 await p.locator('#edDirection').selectOption('down');assert.deepEqual(await resultDates(),[rows[20].date]);assert.equal(await hitCount(),'1');
 await p.locator('#edWindow').selectOption('3');assert.deepEqual(await resultDates(),[rows[21].date]);assert.equal(await hitCount(),'2');assert.equal(await p.locator('#edRows tr').first().getAttribute('data-event-importance'),'미확인');
 await p.locator('#edWindow').selectOption('1');await p.locator('#edThreshold').selectOption('3');assert.deepEqual(await resultDates(),[rows[22].date,rows[21].date,rows[20].date]);assert.equal(await hitCount(),'3');
 const board=p.locator('[data-followup-board="NDX"]');
 await board.evaluate(el=>{for(let x=el;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true;});
 await board.locator('[data-followup-period="60"]').waitFor();
 assert.equal(await board.locator('[data-followup-period]').count(),6);
 await board.locator('select').first().selectOption('60');
 await board.locator('select').last().selectOption('afterScope');
 assert.equal(await board.locator('article').count(),3);
 assert.match(await board.innerText(),/탐색 종료 후/);
 const sessionPanel=board.locator('[data-event-sessions="NDX"]');
 await sessionPanel.locator('summary').click();
 const sessionFile=sessionPanel.locator('input[type=file]'),accept=sessionPanel.locator('input[type=checkbox]');
 assert.ok(await sessionFile.isDisabled());await accept.check();
 const loadSessions=async(exchange,sessions)=>{
  const packet={format:'INVESTLAB_EXCHANGE_SESSIONS_LOCAL_V1',exchange,sourceRef:'synthetic',capturedAt:'2021-01-01T00:00:00Z',coverage:'complete-declared',from:rows[0].date,through:rows.at(-1).date,sessions};
  await sessionFile.setInputFiles({name:'sessions.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
  await sessionPanel.locator('[role=status]').filter({hasText:/공식 검증 전|대조 보류/}).waitFor();
 };
 const declared=rows.map(r=>r.date);
 await loadSessions('NASDAQ',declared);
 assert.match(await board.innerText(),/선택 기간 전체 거래일 일치 3건/);
 const agenda=board.locator('[data-followup-schedule="NDX"]');
 assert.match(await agenda.innerText(),/거래일 일치 18건/);
 const sincePanel=board.locator('[data-followup-since]');
 await sincePanel.locator('summary').click();
 const priorDate=sincePanel.locator('input[type=date]');
 await priorDate.fill(rows[21].date);
 assert.match(await sincePanel.innerText(),/기존 사건 2건 · 이후 발생 사건 1건/);
 await sincePanel.locator('[data-since-period="1"][data-since-group="recent"]').click();
 assert.equal(await board.locator('article').count(),1);
 assert.ok((await board.locator('article').innerText()).includes(rows[22].date));
 await priorDate.fill(rows[22].date);
 assert.equal(await board.locator('article').count(),0);
 await priorDate.fill('');
 assert.equal(await board.locator('select').last().inputValue(),'all');
 assert.equal(await sincePanel.locator('button').count(),0);
 const samples=board.locator('[data-aligned-samples]');
 await samples.locator('summary').click();
 assert.match(await samples.innerText(),/6개 기간 비교 · 공통 3건/);
 assert.equal(await samples.locator('[data-sample-period]').count(),6);
 const lastSample=samples.locator('[data-sample-period="60"]');
 assert.match(await lastSample.innerText(),/공통 3건 · 수익률 중앙값.*최대 낙폭 중앙값/);
 await lastSample.getByRole('button',{name:'종가 비중복 사건 보기'}).click();
 assert.equal(await board.locator('article').count(),1);
 assert.ok((await board.locator('article').innerText()).includes(rows[20].date));
 await lastSample.getByRole('button',{name:'공통 사건 보기'}).click();
 assert.equal(await board.locator('[data-interval-selection]').count(),3);
 assert.equal(await board.locator('[data-interval-selection]').filter({hasText:'수익률 구간 겹침'}).count(),2);
 assert.equal(await board.locator('select').last().inputValue(),'commonOnly');
 assert.equal(await board.locator('article').count(),3);
 const observationPath=board.locator('[data-followup-path]').first();
 await observationPath.locator('summary').click();
 await observationPath.locator('p').first().waitFor();
 assert.match(await observationPath.innerText(),/사건일 .*종가 .*목표일 .*종가 /);
 const horizons=board.locator('[data-event-horizons]').first();
 await horizons.locator('summary').click();
 await horizons.locator('[data-horizon="60"]').waitFor();
 assert.equal(await horizons.locator('[data-horizon]').count(),6);
 assert.match(await horizons.innerText(),/일치 6건 · 예정 0건 · 확인 필요 0건/);
 assert.match(await horizons.locator('[data-horizon="60"]').innerText(),/수익률.*최대 낙폭/);
 await agenda.locator('summary').click();
 const target=agenda.locator('[data-target-date]');
 const selected=await target.inputValue();
 await agenda.locator('details button').first().click();
 assert.equal(await board.locator('select').last().inputValue(),'target');
 assert.ok(await board.locator('article').count()>0);
 for(const a of await board.locator('article').all())assert.ok((await a.innerText()).includes('목록상 목표일 '+selected));
 await board.locator('select').last().selectOption('all');
 await board.locator('select:not([data-target-date])').first().selectOption('60');
 await loadSessions('NASDAQ',declared.filter(d=>d!==declared[25]));
 assert.match(await samples.textContent(),/공통 0건/);
 assert.equal(await board.locator('[data-followup-path]').count(),0);
 assert.doesNotMatch(await lastSample.textContent(),/중앙값/);
 assert.equal(await board.locator('article').filter({hasText:'목록상 휴장일에 종가 존재'}).count(),3);
 await horizons.locator('summary').click();
 await horizons.locator('[data-horizon="60"]').waitFor();
 assert.doesNotMatch(await horizons.locator('[data-horizon="60"]').innerText(),/수익률|최대 낙폭/);
 assert.match(await horizons.locator('[data-horizon="60"]').innerText(),/목록상 휴장일/);
 const byProblem=agenda.locator('[data-session-blockers]');
 await byProblem.locator('summary').click();
 assert.ok((await byProblem.innerText()).includes(declared[25]));
 assert.match(await byProblem.innerText(),/사건 3건 · 기간별 합계/);
 await byProblem.locator('button').last().click();
 assert.equal(await board.locator('select').last().inputValue(),'blocker');
 assert.equal(await board.locator('article').count(),3);
 assert.equal(await board.locator('article').filter({hasText:'최대 낙폭'}).count(),0);
 const heldReasons=agenda.locator('[data-held-reasons]');
 await heldReasons.locator('summary').click();
 await heldReasons.getByRole('button',{name:/목록상 휴장일에 종가 존재/}).last().click();
 assert.equal(await board.locator('select').last().inputValue(),'held-closed');
 assert.equal(await board.locator('article').count(),3);
 assert.equal(await board.locator('article').filter({hasText:'최대 낙폭'}).count(),0);
 await agenda.locator('button').filter({hasText:'확인 필요'}).last().click();
 assert.equal(await board.locator('select').last().inputValue(),'held');
 assert.equal(await board.locator('article').count(),3);
 await sincePanel.locator('summary').click();
 await priorDate.fill(declared[20]);
 assert.match(await sincePanel.locator('[data-due-events]').innerText(),/목표일 도래 사건 3건.*일치와 보류 모두 3건/);
 await sincePanel.locator('[data-since-group=dueHeld][data-since-period="60"]').click();
 assert.equal(await board.locator('select').last().inputValue(),'dueHeld');
 assert.equal(await board.locator('article').count(),3);
 assert.equal(await board.locator('[data-followup-path]').count(),0);
 await priorDate.fill(declared[81]);
 assert.equal(await board.locator('article').count(),2);
 await priorDate.fill(declared[83]);
 assert.equal(await board.locator('article').count(),0);
 const changes=board.locator('[data-calendar-changes]');
 await changes.locator('summary').click();
 const compareFile=async capturedAt=>{
  const packet={format:'INVESTLAB_EXCHANGE_SESSIONS_LOCAL_V1',exchange:'NASDAQ',sourceRef:'prior calendar',capturedAt,coverage:'complete-declared',from:declared[0],through:declared.at(-1),sessions:declared};
  await changes.locator('input').setInputFiles({name:'previous.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 };
 await compareFile('2020-12-31T00:00:00Z');
 await changes.locator('[data-changed-period="60"]').click({timeout:6000});
 assert.equal(await board.locator('[data-previous-calendar]').count(),3);
 const changedDates=changes.locator('[data-changed-dates]');
 await changedDates.locator('summary').click();
 assert.match(await changedDates.innerText(),/서로 다른 날짜 1일.*이전 목록에만 있음/s);
 assert.ok((await changedDates.innerText()).includes(declared[25]));
 assert.equal(await board.locator('article').filter({hasText:'사건일부터 확인한 첫 목록 차이'}).count(),3);
 assert.equal(await board.locator('[data-followup-path]').count(),0);
 assert.match(await board.locator('[data-previous-calendar]').first().innerText(),/이전 목록 · 입력 거래일 일치.*→/);
 const memberReview=changes.locator('[data-calendar-membership]');
 await memberReview.locator('summary').click();
 assert.match(await memberReview.innerText(),/6개 기간 공통 · 이전 3건 → 현재 0건.*제외 3건/s);
 await memberReview.getByRole('button',{name:'종가 비중복 변경 사건 보기'}).click();
 assert.equal(await board.locator('article').count(),1);
 assert.match(await board.locator('[data-membership-change=disjointPrices]').innerText(),/종가 비중복 제외 · 현재 제외 사유 6개 기간 일치 조건 미충족/);
 assert.equal(await board.locator('[data-followup-path]').count(),0);
 await compareFile('2021-01-01T00:00:00Z');
 await changes.getByText(/이전 목록 대조 보류/).waitFor({timeout:6000});
 assert.equal(await board.locator('[data-previous-calendar]').count(),0);
 assert.equal(await board.locator('select').last().inputValue(),'all');
 assert.match(await sessionPanel.innerText(),/공식 검증 전/);
 await compareFile('2020-12-31T00:00:00Z');
 await changes.locator('[data-changed-period="60"]').waitFor({timeout:6000});
 await changes.getByRole('button',{name:'이전 목록 지우기'}).click();
 assert.equal(await changes.locator('[data-changed-period]').count(),0);
 await loadSessions('NYSE',declared);
 assert.equal(await agenda.textContent(),'');
 assert.equal(await samples.count(),0);
 assert.equal(await sincePanel.count(),0);
 assert.equal(await board.locator('select').last().inputValue(),'all');
 assert.match(await sessionPanel.innerText(),/대조 보류/);
 assert.doesNotMatch(await board.innerText(),/선택 기간 전체 거래일/);
 await loadSessions('NASDAQ',declared);
 await accept.uncheck();assert.ok(await sessionFile.isDisabled());
 assert.equal(await horizons.count(),0);
 assert.doesNotMatch(await board.innerText(),/목록상 목표일|선택 기간 전체 거래일/);
 assert.equal(await board.locator('article').count(),3);
 await board.locator('select').last().selectOption('pending');
 assert.equal(await board.locator('article').count(),0);
 // The last supplied close is observation 119. The 20th and 60th targets
 // of event 100 have elapsed in the declaration, without a close at 120.
 await p.locator('#edCustomTo').fill(rows[100].date);
 await p.locator('#edCustomFrom').fill(rows[100].date);
 await p.locator('#edRun').click();
 await board.evaluate(el=>{for(let x=el;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true;});
 await sessionPanel.locator('summary').click();
 await accept.check();
 const extended=Array.from({length:161},(_,i)=>new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10));
 const laterPacket={format:'INVESTLAB_EXCHANGE_SESSIONS_LOCAL_V1',exchange:'NASDAQ',sourceRef:'synthetic extension',capturedAt:'2021-01-01T00:00:00Z',coverage:'complete-declared',from:extended[0],through:extended.at(-1),sessions:extended};
 await sessionFile.setInputFiles({name:'extended.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(laterPacket))});
 await agenda.locator('[data-elapsed-holds]').waitFor({timeout:8000});
 assert.match(await agenda.innerText(),/목표일이 지난 사건 1건 · 기간별 확인 필요 2건/);
 assert.match(await agenda.innerText(),/거래일 일치 4건 · 관측 예정 0건/);
 assert.doesNotMatch(await agenda.innerText(),/대조 기준일 이후 첫 목표일/);
 await accept.uncheck();
 assert.equal(await agenda.locator('[data-elapsed-holds]').count(),0);
 await p.locator('#edCustomFrom').fill(rows[20].date);
 await p.locator('#edCustomTo').fill(rows[21].date);await p.locator('#edRun').click();assert.deepEqual(await resultDates(),[rows[21].date,rows[20].date]);assert.equal(await hitCount(),'2');
 await p.locator('#edCustomTo').fill(rows[22].date);await p.locator('#edDirection').selectOption('both');await p.locator('#edThreshold').selectOption('both');assert.deepEqual(await resultDates(),[rows[22].date,rows[21].date,rows[20].date]);
 await p.locator('#edRows button').first().click();assert.ok(await p.locator('#edFollow tr[data-follow-path]:not([data-follow-path="unclassified"])').count()>0);await p.locator('#evtTab1').click();await p.locator('#edCustomFrom').fill('2021-01-01');await p.locator('#edCustomTo').fill('2021-02-01');await p.locator('#edRun').click();assert.match(await p.locator('#edStatus').innerText(),/지정기간 내 확보자료 없음/);assert.equal(await p.locator('#edRows button').count(),0);await p.locator('#edScopeMonths').selectOption('36');assert.equal(await p.locator('#edCustomRange').isVisible(),false);assert.ok(await p.locator('#edRows button').count()>0);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);}finally{await c.close();}}finally{await b.close();}});

test('609 separate index thresholds change only the intended index hit count and keep fixed matrix',async()=>{const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');const fixture=structuredClone(data);fixture.series.SPX={...fixture.series.NDX,ticker:'SPX',source_symbol:'^GSPC'};await p.locator('#file').setInputFiles({name:'synthetic-two-indices.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edIndex').selectOption('both');await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');const ndx=p.locator('[data-event-threshold-profile="NDX"]'),spx=p.locator('[data-event-threshold-profile="SPX"]');assert.equal(await ndx.getAttribute('data-hit-count'),await spx.getAttribute('data-hit-count'));const original=await ndx.getAttribute('data-hit-count'),matrix=await p.locator('#edCountRows').textContent();const counts=p.locator('[data-move-count-context="NDX"]');assert.equal(await counts.getAttribute('data-condition-hits'),original);assert.equal(await counts.getAttribute('data-independent-events'),'unknown');assert.match(await counts.innerText(),/실제 독립 사건 수 미확인/);const countValues=await counts.evaluate(el=>['conditionHits','uniqueIntervals','uniqueDates','temporalClusters'].map(k=>Number(el.dataset[k])));assert.ok(countValues[0]>=countValues[1]&&countValues[0]>=countValues[2]&&countValues[1]>=countValues[3]);const initialCountText=await counts.innerText();
 const box=p.locator('[data-move-review]');
 await box.evaluate(el=>{for(let n=el;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;});
 const remaining=box.locator('[data-review-pending]');
 await remaining.waitFor({state:'attached'});
 const cross=box.locator('[data-review-comparison]');
 assert.match(await cross.textContent(),/고유 신호/);
 const secondCondition=box.getByLabel('둘째 조건');
 await secondCondition.evaluate(el=>{el.selectedIndex=0;el.dispatchEvent(new Event('change'));});
 assert.match(await cross.textContent(),/서로 다른 두 조건/);
 await secondCondition.evaluate(el=>{el.selectedIndex=1;el.dispatchEvent(new Event('change'));});
 assert.match(await cross.textContent(),/중복된 신호/);
 const before=Number(await remaining.getAttribute('data-review-pending'));
 assert.ok(before>=2);
 const mix=box.locator('[data-condition-mix]');
 await mix.evaluate(el=>el.closest('details').open=true);
 await mix.getByText('모든 조건 선택',{exact:true}).click();
 assert.match(await mix.innerText(),/사건 수 보류/);
 assert.equal(await box.locator('[data-review-condition][aria-pressed=true]').count(),await box.locator('[data-review-condition]').count());
 await mix.getByText('선택 조건의 미분류 보기',{exact:true}).click();
 assert.equal(await box.locator('[data-review-scope]').inputValue(),'condition');
 await mix.getByText('조건 선택 해제',{exact:true}).click();
 assert.equal(await box.locator('[data-review-scope]').inputValue(),'all');
 await mix.evaluate(el=>el.closest('details').open=false);
 await box.locator('input').first().evaluate(el=>el.click());
 await box.locator('input').nth(1).evaluate(el=>el.click());
 const scope=box.locator('[data-review-scope]');
 await scope.selectOption('selected');
 assert.equal(await box.locator('input[type=checkbox]:checked').count(),2);
 await box.locator('textarea').evaluate(el=>el.value='공시 A');
 await box.locator('button').filter({hasText:'한 사건으로 등록'}).evaluate(el=>el.click());
 assert.equal(Number(await remaining.getAttribute('data-review-pending')),before-2);
 assert.equal(await box.locator('input[type=checkbox]:checked').count(),0);
 await scope.selectOption('assigned');
 assert.equal(await box.locator('input[type=checkbox]:disabled').count(),2);
 const eventKey=await box.locator('[data-review-event]').getAttribute('data-review-event');
 const entry=box.locator('details').filter({has: p.locator('[data-review-event]')}).last();
 await entry.locator(':scope > summary').click();
 await entry.locator(':scope > div > p').first().waitFor();
 assert.equal(await entry.locator(':scope > div > p').count(),2);
 await scope.selectOption('pending');
 const consent=box.locator('[data-review-consent]');
 await consent.evaluate(el=>{el.closest('details').open=true;el.click();});
 const pendingFile=p.waitForEvent('download');
 await box.locator('button').filter({hasText:'분류 파일 저장'}).evaluate(el=>el.click());
 const stored=await readFile(await (await pendingFile).path());
 await box.locator('button').filter({hasText:'분류 취소'}).evaluate(el=>el.click());
 assert.equal(Number(await remaining.getAttribute('data-review-pending')),before);
 await box.locator('input[type=file]').setInputFiles({name:'groups.json',mimeType:'application/json',buffer:stored});
 await box.locator('[data-review-event]').waitFor({state:'attached'});
 assert.equal(await box.locator('[data-review-event]').getAttribute('data-review-event'),eventKey);
 assert.equal(Number(await remaining.getAttribute('data-review-pending')),before-2);
 await box.evaluate(el=>el.open=false);
 // Simulate restoration without changing the real search or its review state.
 const dense=await p.evaluate(async()=>{
  const {mountMoveReview}=await import('./src/ui/phase2-move-review-groups.mjs');
  const {createMoveReview}=await import('./src/analysis/phase2-move-review-groups.mjs');
  const host=document.createElement('div');
  document.body.append(host);
  try{
   const date=i=>new Date(Date.UTC(2001,0,i+1)).toISOString().slice(0,10);
   const hits=Array.from({length:1200},(_,i)=>({ticker:'NDX',window:1,direction:'down',threshold:3,baseDate:date(i),date:date(i+1),returnPct:-4}));
   const input=[{ticker:'NDX',windows:[1],thresholds:[3],direction:'down',move:{hits,coverage:{completeWindowCounts:{1:1200}}}}];
   const ref=createMoveReview(input);
   ref.assign(ref.items.slice(0,1000).map(x=>x.id),'large');
   for(const x of ref.items.slice(1000))ref.assign([x.id],'small');
   mountMoveReview(host,input,()=> '');
   const outer=host.querySelector('details');
   outer.open=true;outer.ontoggle();
   const geometry=()=>host.querySelector('[data-review-condition]').parentElement.textContent.match(/기간 겹침 [^·]+/)?.[0].trim();
   const initialGeometry=geometry();
   host.querySelector('[data-review-consent]').click();
   const file=host.querySelector('input[type=file]'),transfer=new DataTransfer();
   transfer.items.add(new File([JSON.stringify(ref.snapshot())],'review.json'));
   file.files=transfer.files;
   await file.onchange();
   const total=host.querySelector('[data-review-pending]').textContent;
   const n=host.querySelectorAll('[data-review-event]').length;
   const first=host.querySelector('[data-review-event]').closest('details');
   const count=()=>first.querySelectorAll(':scope > div > p').length;
   const closed=count();
   first.open=true;first.ontoggle();
   const opened=count();
   const click=name=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent===name).click();
   click('모든 조건 선택');
   const samples=host.querySelector('[data-window-samples]');
   const counts=samples.textContent;
   const examples=['수익률 기준','종가 기준'].map(title=>{
    const detail=samples.querySelector('[data-sample-rule="'+title+'"]');
    detail.open=true;
    const go=name=>Array.from(detail.querySelectorAll('button')).find(b=>b.textContent===name).click();
    const count=detail.querySelectorAll('p').length;
    go('마지막');
    const last=detail.textContent.includes(title==='종가 기준'?'591~600 / 600건':'1191~1200 / 1200건');
    go('처음');
    const day=detail.querySelector('input'),scope=detail.querySelector('select');
    day.value=date(1200);day.onchange();
    const hit=detail.querySelectorAll('p').length;
    if(title==='종가 기준'){scope.value='excluded';scope.onchange();}
    const found=detail.textContent.includes('1~1 / 1건')&&detail.textContent.includes(date(1200));
    const endpoint=detail.textContent.includes('기준 종가만 공유');
    go('날짜 해제');
    return [count,last,hit,found,endpoint,detail.querySelectorAll('p').length];
   });
   click('조건 선택 해제');
   const cleared=samples.textContent;
   click('사건 내 다음 구간');
   const next=first.textContent.includes('16~30 / 1000개 구간');
   click('다음 사건 목록');
   const second=host.textContent.includes('등록 사건 16~30 / 201건');
   click('모든 조건 선택');
   const overlap=samples.querySelector('[data-overlap-review]');
   overlap.open=true;overlap.ontoggle();
   const filter=overlap.querySelector('select');
   filter.value='split';filter.onchange();
   const empty=overlap.textContent.includes('해당하는 묶음이 없습니다');
   filter.value='repeat';filter.onchange();
   click('다음 묶음');
   const repeated=overlap.textContent.includes('2 / 1000번째 묶음');
   click('사건 1 근거 보기 (다른 묶음에도 있음)');
   const linked=host.querySelector('[data-review-event]').closest('details').open;
   filter.value='all';filter.onchange();
   const day=overlap.querySelector('input[type=date]');
   day.value=date(1200);day.onchange();
   const endMatch=overlap.textContent.includes(date(1200)+' 종료 신호 1개')&&overlap.textContent.includes('사건 1 근거 보기');
   day.value=date(0);day.onchange();
   const startOnly=overlap.textContent.includes('해당하는 묶음이 없습니다');
   click('종료일 해제');
   click('사건 201 근거 보기');
   const last=host.querySelector('[data-review-event="'+ref.report().groups.at(-1).eventId+'"]').closest('details').open;
   return {initialGeometry,restoredGeometry:geometry(),counts,examples,cleared,total,n,closed,opened,next,second,empty,repeated,linked,last,endMatch,startOnly};
  }finally{host.remove();}
 });
 assert.equal(dense.initialGeometry,"기간 겹침 1200묶음 (최대 신호 1개)");
 assert.equal(dense.restoredGeometry,dense.initialGeometry);
 assert.deepEqual([dense.empty,dense.repeated,dense.linked,dense.last],[true,true,true,true]);
 assert.ok(dense.endMatch&&dense.startOnly);
 assert.match(dense.counts,/수익률 구간 비중복 최대 1200건 · 종가도 공유하지 않으면 최대 600건/);
 assert.deepEqual([dense.examples,dense.cleared],[[[10,true,1,true,false,10],[10,true,0,true,true,10]],'']);
 assert.match(dense.total,/등록 201건 · 미분류 0개/);
 assert.deepEqual([dense.n,dense.closed,dense.opened,dense.next,dense.second],[15,0,16,true,true]);
 const replay=p.locator('[data-rolling-replay="NDX"]');await p.locator('[data-rolling-replay-button="NDX"]').click();assert.match(await replay.innerText(),/신규 조건 \d+건/);assert.match(await replay.innerText(),/기존 기록 삭제·자동 등록 없음/);assert.equal(await counts.innerText(),initialCountText);assert.equal(await p.locator('#edCountRows').textContent(),matrix);await p.locator('#edThreshold').selectOption('individual');assert.equal(await p.locator('#edIndividualThresholds').isVisible(),true);await p.locator('#edThresholdSPX').selectOption('15');assert.equal(await ndx.getAttribute('data-hit-count'),original);assert.equal(await counts.innerText(),initialCountText);assert.ok(Number(await spx.getAttribute('data-hit-count'))<Number(original));assert.equal(await p.locator('[data-move-count-context="SPX"]').getAttribute('data-condition-hits'),await spx.getAttribute('data-hit-count'));assert.match(await spx.innerText(),/±15%/);assert.equal(await p.locator('#edCountRows').textContent(),matrix);await p.locator('#edIndex').selectOption('NDX');assert.equal(await p.locator('#edThresholdSPX').isDisabled(),true);assert.equal(await spx.count(),0);await p.locator('#edIndex').selectOption('both');await p.locator('#edThreshold').selectOption('both');assert.equal(await p.locator('#edIndividualThresholds').isVisible(),false);assert.equal(await ndx.getAttribute('data-hit-count'),original);assert.equal(await spx.getAttribute('data-hit-count'),original);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);}finally{await c.close();}}finally{await b.close();}});

test('617 existing notebook completion and reopening drafts cannot move to another record or action',async()=>{const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();const e=id=>({researchId:id,version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:'event-'+id,ticker:'NDX',date:'2020-01-01'},title:'synthetic '+id,reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/'+id,sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic',stance:'supports'}],relatedId:null});const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[e('a'),e('b')]};await p.locator('#nbFile').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.waitForFunction(()=>document.getElementById('nbSummary').textContent.includes('연구 2건'));await p.locator('#nbRecord').selectOption('a');
 const savedEvent=p.locator('#nbOutput [data-record-event-id]');
 assert.equal(await savedEvent.getAttribute('data-record-event-id'),'event-a');
 assert.match(await savedEvent.innerText(),/연결된 사건일 2020-01-01.*event-a/);
 await savedEvent.locator('summary').click();
 assert.match(await savedEvent.innerText(),/event-b · 연구 b · synthetic b · v1/);
 assert.equal(await p.locator('#nbRecord').inputValue(),'a');
 assert.match(await p.locator('[data-notebook-claim-summary]').innerText(),/기존·미분류 1건.*독립 검증 사실\/결과 0건/);await p.locator('#nbAction').selectOption('complete');await p.locator('#nbReason').fill('complete a');await p.locator('#nbRecord').selectOption('b');
 assert.equal(await savedEvent.getAttribute('data-record-event-id'),'event-b');
 assert.match(await p.locator('#nbDraftScope').innerText(),/저장 보류/);await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/불일치/);assert.match(await p.locator('#nbSummary').innerText(),/완료 선언 0건.*변경 2개/);await p.locator('#nbRecord').selectOption('a');await p.locator('#nbAction').selectOption('append');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/불일치/);await p.locator('#nbAction').selectOption('complete');await p.locator('#nbApply').click();assert.match(await p.locator('#nbSummary').innerText(),/완료 선언 1건.*변경 3개/);assert.match(await p.locator('#nbOutput').innerText(),/완료 선언 · v2/);
 assert.equal(await savedEvent.getAttribute('data-record-event-id'),'event-a');
 assert.match(await p.locator('#nbDraftScope').innerText(),/후보 ID event-a/);
 await p.locator('#nbAction').selectOption('reopen');await p.locator('#nbClaimType').selectOption('hypothesis');await p.locator('#nbReason').fill('new contrary evidence');await p.locator('#nbEvidenceId').fill('counter');await p.locator('#nbUrl').fill('https://example.org/new');await p.locator('#nbSourceVersion').fill('v1');await p.locator('#nbPublished').fill('2024-02-01T00:00:00Z');await p.locator('#nbClaim').fill('synthetic new contrary');await p.locator('#nbStance').selectOption('contradicts');await p.locator('#nbRecord').selectOption('b');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/불일치/);await p.locator('#nbRecord').selectOption('a');await p.locator('#nbApply').click();assert.match(await p.locator('#nbSummary').innerText(),/연구 중 2건.*완료 선언 0건.*변경 4개/);assert.match(await p.locator('#nbOutput').innerText(),/연구 중 · v3/);assert.match(await p.locator('#nbOutput').innerText(),/v2 · 연구 완료 선언/);assert.match(await p.locator('[data-notebook-claim-summary]').innerText(),/연구가설 1건.*기존·미분류 1건.*독립 검증 사실\/결과 0건/);assert.match(await p.locator('[data-notebook-claim-type="hypothesis"]').textContent(),/연구가설 \(선언·미검증\) · 반대/);assert.equal(await p.locator('#nbClaimType').inputValue(),'');await p.locator('#nbFrom').selectOption('2');await p.locator('#nbTo').selectOption('3');await p.locator('#nbCompare').click();assert.match(await p.locator('[data-notebook-diff-claim-summary]').innerText(),/연구가설 1건.*기존·미분류 0건.*독립 검증 0건/);assert.match(await p.locator('[data-notebook-diff-claim-type="hypothesis"]').textContent(),/반대 · counter · 연구가설 \(선언·미검증\)/);assert.deepEqual(errors,[]);}finally{await c.close();}}finally{await b.close();}});

test('682 optional locally declared volume uses the selected event date, never substitutes missing price-only input',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
  const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
  await p.locator('#edManual summary').click();await p.locator('#edCsvSource').fill('합성 시험 자료');await p.locator('#edCsvConsent').check();
  const csv='Date,Close,Volume\n'+rows.map((r,i)=>[r.date,r.close,i===20?300:100].join(',')).join('\n');
  const upload=async contents=>p.locator('#edCsvFile').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from(contents)});
  await upload(csv);await p.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('거래량 정의'));
  await p.locator('#edCsvVolumeDefinition').fill('합성 구성종목 집계');await p.locator('#edCsvVolumeUnit').fill('합성 단위');await upload(csv);
  await p.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('서버 전송 없음'));
  const open=async()=>{if(!(await p.locator('#edManualEvent').evaluate(e=>e.open)))await p.locator('#edManualEvent summary').click();await p.locator('#edManualEventTicker').selectOption('NDX');await p.locator('#edManualEventFrom').fill(rows[10].date);await p.locator('#edManualEventDate').fill(rows[20].date);await p.locator('#edManualEventTo').fill(rows[25].date);await p.locator('#edManualEventOpen').click();};
  await open();assert.match(await p.locator('#edVolumeStatus').innerText(),/합성 구성종목 집계.*합성 단위.*가용시점 미검증/);
  await p.locator('#edManualLevels > summary').click();
  const levels=p.locator('[data-manual-level]');
  assert.equal(await levels.count(),3);
  assert.match(await levels.nth(1).innerText(),/거래량 300 · 직전 평균 100.00 · 변화 200.00%/);
  assert.match(await levels.nth(2).innerText(),/거래량 100 · 직전 평균 110.00/);
  assert.deepEqual(await p.locator('#edVolumeRows tr td').allTextContents(),[rows[20].date,'300.00','100.00','200.00','입력 관측 비교 (20/20)']);
  assert.equal(await p.locator('#edRiskRows tr').count(),16);assert.match(await p.locator('#edRiskStatus').innerText(),/독립 검증 0개/);
  await p.locator('#evtTab1').click();await upload('Date,Close\n'+rows.map(r=>r.date+','+r.close).join('\n'));await p.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('서버 전송 없음')&&document.querySelector('#edDetail').hidden);
  await open();assert.match(await p.locator('#edVolumeStatus').innerText(),/거래량 자료 미연결/);assert.equal(await p.locator('#edVolumeRows tr').count(),0);
  await p.locator('#evtTab1').click();await p.locator('#edCsvConsent').uncheck();assert.equal(await p.locator('#edVolumeRows tr').count(),0);assert.equal(await p.locator('#edRun').isDisabled(),true);
  assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));
 }finally{await c.close();}}finally{await b.close();}
});

test('686 exact selected event automatically displays local hypotheses and counterevidence, switches and clears',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
  const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
  await p.locator('#edManual summary').click();await p.locator('#edCsvSource').fill('합성 시험');await p.locator('#edCsvConsent').check();await p.locator('#edCsvFile').setInputFiles({name:'synthetic.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n'+rows.map(r=>r.date+','+r.close).join('\n'))});await p.waitForFunction(()=>document.querySelector('#edCsvStatus').textContent.includes('서버 전송 없음'));
  const open=async (i,from=rows[i-10].date)=>{if(!(await p.locator('#edManualEvent').evaluate(e=>e.open)))await p.locator('#edManualEvent summary').click();await p.locator('#edManualEventTicker').selectOption('NDX');await p.locator('#edManualEventFrom').fill(from);await p.locator('#edManualEventDate').fill(rows[i].date);await p.locator('#edManualEventTo').fill(rows[i+5].date);await p.locator('#edManualEventOpen').click();};
  await open(20);assert.match(await p.locator('#nbEventReviewStatus').innerText(),/동의 및 기록 연결 필요/);
  const eventText=await p.locator('#nbEvent').textContent(),id=eventText.split(' · ').at(-1),date=rows[20].date;
  await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
  const ev=(id,stance,claimType)=>({id,domainId:'R04',sourceUrl:'https://example.org/'+id,sourceVersion:'v1',publishedAt:'2019-01-01T00:00:00Z',availableAt:null,claim:'synthetic '+id,stance,...(claimType?{claimType}:{})});
  const e=(researchId,eventId,ticker,evidence)=>({researchId,version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:eventId,ticker,date},title:'synthetic '+researchId,reason:'synthetic',evidence,relatedId:null});
  const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[e('exact',id,'NDX',[ev('hyp','supports','hypothesis'),ev('both','contradicts','hypothesis'),ev('counter','contradicts'),ev('not-review','context','opinion')]),e('near','different-id','NDX',[ev('near-counter','contradicts')]),e('other',id,'SPX',[ev('other-counter','contradicts')])]};
  packet.entries.push({...e('prior-opposed','earlier-manual','NDX',[{...ev('opposed','contradicts','verification-result'),claim:'synthetic hyp',declaredOrigin:'ai-analysis'}]),event:{id:'MANUAL-NDX-'+rows[10].date+'-'+rows[19].date+'-'+rows[24].date,ticker:'NDX',date:rows[19].date}});
  packet.entries.push({...e('prior-candidate','earlier-domain','NDX',[{...ev('different-claim','supports','opinion'),declaredOrigin:'user-opinion'}]),event:{id:'earlier-domain',ticker:'NDX',date:rows[18].date},periodRef:{from:rows[15].date,to:rows[19].date}});
  packet.entries.push({researchId:'prior-opposed',version:2,action:'complete',recordedAt:'2024-04-01T00:00:00Z',event:null,title:null,reason:'synthetic earlier completion',evidence:[],relatedId:null});
  const pe=id=>({...ev(id,'contradicts'),indicatorId:null,observedDate:'2019-01-01'});
  const stages=Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]));
  stages.structure={status:'hypothesis',note:'synthetic linked hypothesis',evidenceIds:['linked-counter']};stages.early={status:'hypothesis',note:'synthetic early',evidenceIds:['linked-counter']};
  const process={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:id,ticker:'NDX',eventDate:date,caseType:'gradual-hypothesis',evidence:[pe('linked-counter'),pe('unlinked-counter')],stages};
  packet.entries.push({researchId:'exact',version:2,action:'append',recordedAt:'2024-04-02T00:00:00Z',event:null,title:null,reason:'synthetic process attachment',evidence:[],relatedId:null,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet:process}});
  packet.entries.push({researchId:'exact',version:3,action:'append',recordedAt:'2024-04-03T00:00:00Z',event:null,title:null,reason:'synthetic direct prior link',evidence:[],relatedId:'prior-opposed'});
  const old=structuredClone(packet.entries[0]);old.event.date='1999-12-31';
  await p.locator('#nbFile').setInputFiles({name:'out-of-period.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:packet.format,entries:[old]}))});await p.waitForFunction(()=>document.querySelector('#nbStatus').textContent.includes('2000년 이후'));
  assert.equal(await p.locator('[data-event-review-evidence]').count(),0);assert.equal(await p.locator('[data-linked-counter-evidence]').count(),0);assert.equal(await p.locator('[data-opposed-evidence]').count(),0);assert.equal(await p.locator('[data-opposed-evidence]').count(),0);
  await p.locator('#nbFile').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.waitForFunction(()=>document.querySelector('#nbEventReviewStatus').textContent.includes('중복 없는 입력 3건'));
  assert.match(await p.locator('#nbEventReviewStatus').innerText(),/미검증 가설 2건 \/ 반대 근거 2건 \/ 양쪽 해당 1건/);
  assert.deepEqual(await p.locator('[data-event-review-evidence]').evaluateAll(ns=>ns.map(n=>n.dataset.eventReviewEvidence)),['hyp','both','counter']);
  assert.match(await p.locator('#nbLinkedReviewStatus').innerText(),/노트 v2 \/ 심층연구 v1.*단계별 가설 2건 \/ 반대 근거 2건/);
  assert.match(await p.locator('[data-opposed-evidence] [data-claim-chronology=excluded]').textContent(),/자료 가용 미확인 · 노트 기록 사건 당일 이후 · 사전 판단 근거에서 제외/);
  const alternatives=p.locator('#nbAlternatives');
  await alternatives.locator('summary').click();
  assert.match(await alternatives.innerText(),/노트 v3 .*지지 근거만.*반대 근거만.*중복 제외 출처 주소 2개/s);
  await p.locator('#nbRight').selectOption('0');
  assert.match(await alternatives.innerText(),/서로 다른 가설/);
  await p.locator('#nbThrough').selectOption('1');
  assert.match(await alternatives.innerText(),/노트 v1 .*검증 결과 기록 없음/s);
  await alternatives.locator('summary').click();
  const hypotheses=p.locator('[data-hypothesis-comparison=local]');
  assert.match(await hypotheses.textContent(),/원인 가설별 지지·반대 비교 2건/);
  assert.equal(await hypotheses.locator('section > details').count(),2);
  assert.match(await hypotheses.locator('section > details').first().textContent(),/전체 지지 1 · 반대 0 .*가설 최초 등록 v1까지 지지 1 · 반대 0 · 사후 연구 기록/);
  assert.equal(await p.locator('#nbEventReviewItems [data-claim-chronology=prior]').count(),0);
  assert.equal(await p.locator('[data-linked-stage-hypothesis]').count(),2);assert.match(await p.locator('#nbPriorEventStatus').innerText(),/이전 사건 1건/);assert.match(await p.locator('#nbPriorRecallStatus').innerText(),/과거 연구기록 2건 · 사용자 의견 선언 1건 · AI 분석 선언 1건/);assert.equal(await p.locator('[data-prior-recall-category="aiAnalysis"]').count(),1);assert.equal(await p.locator('[data-prior-recall-category="userOpinion"]').count(),1);await p.locator('[data-prior-research="prior-opposed"]').click();await p.locator('#nbPriorEventDialog').waitFor({state:'visible'});assert.match(await p.locator('#nbPriorEventDialog').innerText(),new RegExp('사용자 지정 연구구간 '+rows[10].date+' ~ '+rows[24].date));assert.match(await p.locator('#nbPriorEventDialog').innerText(),/exact v3.*사후 조회/);assert.match(await p.locator('[data-prior-comparison="prior-opposed"]').innerText(),/공통 선언 위험분야: R04.*반대 방향 1건/s);assert.equal(await p.locator('[data-compared-claim="oppositeDirection"]').count(),1);assert.match(await p.locator('#nbPriorEventDialog').innerText(),/연결 심층연구\/후속 관측 미등록/);await p.locator('#nbPriorEventDialog').getByRole('button',{name:'닫기',exact:true}).click();assert.equal(await p.locator('#nbPriorEventDialog').count(),0);assert.match(await p.locator('#nbOpposedStatus').innerText(),/과거 연구 1건 · 반대 방향 입력 1건/);assert.deepEqual(await p.locator('[data-opposed-evidence]').evaluateAll(ns=>ns.map(n=>n.dataset.opposedEvidence)),['prior-opposed|opposed']);await p.locator('[data-opposed-evidence] > summary').click();assert.match(await p.locator('[data-opposed-evidence]').innerText(),/v1 hyp \(지지\)/);
  assert.match(await p.locator('#nbPriorEventStatus').innerText(),/자동 조회 후보 1건/);assert.deepEqual(await p.locator('[data-prior-candidate]').evaluateAll(ns=>ns.map(n=>n.dataset.priorCandidate)),['prior-candidate']);const beforeRecord=await p.locator('#nbRecord').inputValue();await p.locator('[data-prior-candidate="prior-candidate"]').click();await p.locator('#nbPriorEventDialog').waitFor({state:'visible'});assert.match(await p.locator('#nbPriorEventDialog').innerText(),/공통 선언 위험분야 R04.*직접 연결 아님/);assert.match(await p.locator('[data-prior-comparison="prior-candidate"]').innerText(),/동일 방향 0건 · 반대 방향 0건/);assert.match(await p.locator('#nbPriorEventDialog').innerText(),new RegExp('사용자 선언 연구구간 '+rows[15].date+' ~ '+rows[19].date+' · v1'));await p.locator('#nbPriorEventDialog details summary').first().click();assert.match(await p.locator('#nbPriorEventDialog').innerText(),/synthetic different-claim/);await p.locator('#nbPriorEventDialog').getByRole('button',{name:'닫기',exact:true}).click();assert.equal(await p.locator('#nbRecord').inputValue(),beforeRecord);
  assert.deepEqual(await p.locator('[data-linked-counter-evidence]').evaluateAll(ns=>ns.map(n=>n.dataset.linkedCounterEvidence)),['linked-counter','unlinked-counter']);
  assert.match(await p.locator('[data-linked-counter-evidence="linked-counter"] > summary').innerText(),/구조적 위험 누적 \/ 초기 이상징후/);
  assert.match(await p.locator('[data-linked-counter-evidence="unlinked-counter"] > summary').innerText(),/단계 미연결/);
  await p.locator('[data-event-review-evidence="both"] > summary').click();assert.match(await p.locator('[data-event-review-evidence="both"]').innerText(),/가용시점 미확인.*실제 진위/s);
  // The earlier exact manual identity detours to the later linked record, but never treats it as prior evidence.
  await p.locator('#evtTab1').click();await open(19,rows[10].date);
  assert.equal(await p.locator('[data-prior-research]').count(),0);
  assert.deepEqual(await p.locator('[data-later-research]').evaluateAll(ns=>ns.map(n=>n.dataset.laterResearch)),['exact']);
  await p.locator('[data-later-research="exact"]').click();await p.locator('#nbPriorEventDialog').waitFor({state:'visible'});
  assert.match(await p.locator('#nbPriorEventDialog').innerText(),/이후 사건 역방향 조회 · 사전 근거 아님.*exact v3/s);assert.equal(await p.locator('[data-prior-comparison]').count(),0);
  await p.locator('#nbPriorEventDialog').getByRole('button',{name:'닫기',exact:true}).click();
  await p.locator('#evtTab1').click();await open(20);
  assert.equal(await p.locator('[data-later-research]').count(),0);assert.equal(await p.locator('[data-prior-recall-category]').count(),2);
  await p.locator('#nbRecord').selectOption('near');assert.equal(await p.locator('[data-event-review-evidence]').count(),3);
  await p.locator('[data-prior-research="prior-opposed"]').click();await p.evaluate(()=>document.querySelector('#nbPriorEventDialog').close());await p.locator('#evtTab1').click();await open(21);assert.equal(await p.locator('[data-prior-research]').count(),0);assert.equal(await p.locator('[data-prior-candidate]').count(),0);assert.match(await p.locator('#nbEventReviewStatus').innerText(),/동일 사건의 로컬 연구노트 없음/);assert.equal(await p.locator('[data-event-review-evidence]').count(),0);assert.equal(await p.locator('[data-linked-counter-evidence]').count(),0);assert.equal(await p.locator('[data-opposed-evidence]').count(),0);
  assert.equal(await hypotheses.count(),0);
  assert.match(await p.locator('#nbArchiveStatus').textContent(),/이전 로컬 연구기록 5건 중 검색 결과 5건 · 동일 지수 4건 · 다른 지수 1건/);
  await p.locator('#nbArchiveQuery').locator('xpath=ancestor::details[1]/summary').click();
  await p.locator('#nbArchiveQuery').fill('earlier-domain');
  assert.deepEqual(await p.locator('[data-archive-prior]').evaluateAll(ns=>ns.map(n=>n.dataset.archivePrior)),['prior-candidate']);
  const recordBeforeArchive=await p.locator('#nbRecord').inputValue();
  await p.locator('[data-archive-prior="prior-candidate"]').click();await p.locator('#nbPriorEventDialog').waitFor({state:'visible'});
  assert.match(await p.locator('#nbPriorEventDialog').innerText(),/관련성 미판정.*읽기 전용/);assert.equal(await p.locator('[data-prepare-reopen]').count(),0);
  await p.locator('#nbPriorEventDialog').getByRole('button',{name:'닫기',exact:true}).click();assert.equal(await p.locator('#nbRecord').inputValue(),recordBeforeArchive);
  await p.locator('#evtTab1').click();await open(20);assert.equal(await p.locator('[data-event-review-evidence]').count(),3);
  assert.equal(await p.locator('#nbArchiveQuery').inputValue(),'');assert.match(await p.locator('#nbArchiveStatus').textContent(),/이전 로컬 연구기록 2건 중 검색 결과 2건/);
  const archiveQuery=p.locator('#nbArchiveQuery');
  if(!await archiveQuery.isVisible())await archiveQuery.locator('xpath=ancestor::details[1]/summary').click();
  await archiveQuery.fill('synthetic hyp');
  const priorButton=p.locator('[data-archive-prior="prior-opposed"]');
  assert.match(await priorButton.innerText(),/검색 일치 1개 버전/);
  await priorButton.click();
  assert.match(await p.locator('#nbPriorEventDialog [data-prior-comparison]').innerText(),/현재 나스닥100 \(NDX\) v3.*과거 나스닥100 \(NDX\) v2.*반대 방향 1건/s);
  assert.match(await p.locator('#nbPriorEventDialog').innerText(),/검색 일치 · 노트 v1/);
  assert.equal(await p.locator('[data-prepare-reopen]').count(),0);
  await p.locator('#nbPriorEventDialog').getByRole('button',{name:'닫기',exact:true}).click();
  await archiveQuery.fill('');
  const summaryBeforeReopen=await p.locator('#nbSummary').innerText();
  await p.locator('#nbReason').fill('synthetic pending draft');
  await p.locator('[data-prior-research="prior-opposed"]').click();
  await p.locator('[data-prepare-reopen="prior-opposed"]').click();
  assert.match(await p.locator('#nbPriorEventDialog').innerText(),/작성 중인 초안을 먼저 처리/);
  await p.locator('#nbPriorEventDialog').getByRole('button',{name:'닫기',exact:true}).click();
  assert.equal(await p.locator('#nbReason').inputValue(),'synthetic pending draft');
  await p.locator('#nbDraftClear').click();
  await p.locator('[data-prior-research="prior-opposed"]').click();await p.locator('[data-prepare-reopen="prior-opposed"]').click();
  assert.equal(await p.locator('#nbRecord').inputValue(),'prior-opposed');assert.equal(await p.locator('#nbAction').inputValue(),'reopen');
  assert.equal(await p.locator('#nbSummary').innerText(),summaryBeforeReopen);
  assert.match(await p.locator('#nbStatus').innerText(),/새 근거와 변경 이유.*자동 변경 없음/);
  await p.locator('#nbReason').fill('synthetic renewed research');
  await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/변경 보류/);
  assert.equal(await p.locator('#nbSummary').innerText(),summaryBeforeReopen);
  await p.locator('#nbEvidenceId').fill('renewed-claim');await p.locator('#nbUrl').fill('https://example.org/renewed');await p.locator('#nbSourceVersion').fill('v1');
  await p.locator('#nbPublished').fill('2024-01-01T00:00:00Z');await p.locator('#nbClaim').fill('synthetic unique new observation');await p.locator('#nbClaimType').selectOption('opinion');await p.locator('#nbDeclaredOrigin').selectOption('user-opinion');
  await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);assert.equal(await p.locator('[data-prior-recall-category="userOpinion"]').count(),2);assert.equal(await p.locator('#nbDeclaredOrigin').inputValue(),'');
  await p.locator('[data-prior-research="prior-opposed"]').click();
  assert.equal(await p.locator('[data-prepare-reopen]').count(),0);
  assert.match(await p.locator('#nbPriorEventDialog').innerText(),/v3 · 연구 중/);
  await p.locator('#nbPriorEventDialog').getByRole('button',{name:'닫기',exact:true}).click();

  await p.locator('[data-prior-research="prior-opposed"]').click();await p.evaluate(()=>{const x=document.querySelector('#nbConsent');x.checked=false;x.dispatchEvent(new Event('change'));});assert.equal(await p.locator('#nbPriorEventDialog').count(),0);assert.equal(await p.locator('[data-prior-research]').count(),0);assert.equal(await p.locator('[data-prior-candidate]').count(),0);assert.equal(await p.locator('[data-prior-recall-category]').count(),0);assert.equal(await p.locator('[data-event-review-evidence]').count(),0);assert.equal(await p.locator('[data-linked-counter-evidence]').count(),0);assert.equal(await p.locator('[data-opposed-evidence]').count(),0);assert.match(await p.locator('#nbEventReviewStatus').innerText(),/이용 동의/);
  await p.locator('#nbConsent').check();
  // Restore a fresh notebook containing new evidence after the linked analysis.
  const reviewPacket=structuredClone(packet),newEvidence={...ev('new-auto-review','supports'),claim:'synthetic linked-counter'};
  reviewPacket.entries.push({researchId:'exact',version:4,action:'append',recordedAt:'2024-04-04T00:00:00Z',event:null,title:null,reason:'synthetic new evidence',evidence:[newEvidence],relatedId:null});
  await p.locator('#nbFile').setInputFiles({name:'review-candidate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(reviewPacket))});
  const queue=p.locator('#nbEvidenceReviewQueue');await p.waitForFunction(()=>document.querySelector('#nbEvidenceReviewQueue summary')?.textContent.includes('재검토 후보 1건'));
  await queue.locator('summary').click();assert.match(await queue.locator('[data-evidence-review-id="new-auto-review"]').innerText(),/동일 주장 반대 선언/);
  assert.equal(await queue.locator('[data-evidence-review-status="opposed-declaration"]').count(),1);
  assert.match(await p.locator('#nbSummary').innerText(),/변경 /);
  await p.locator('#nbConsent').uncheck();
  assert.equal(await queue.isHidden(),true);assert.equal(await queue.locator('[data-evidence-review-id]').count(),0);
  assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));
 }finally{await c.close();}}finally{await browser.close();}
});

test('690 monthly provisional down and recovered month remain distinct from confirmed monthly event list',async()=>{
 const fixtureRows=Array.from({length:214},(_,i)=>{const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);return {date,close:date==='2020-06-05'?90:date==='2020-06-20'?110:date.startsWith('2020-07')?80:100};});
 const fixture={...data,asOf:fixtureRows.at(-1).date,requestedFrom:fixtureRows[0].date,series:{NDX:{...data.series.NDX,first:fixtureRows[0].date,last:fixtureRows.at(-1).date,count:fixtureRows.length,rows:fixtureRows},SPX:{status:'unavailable'}}};
 const browser=await chromium.launch();try{for(const width of [320,1280]){const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
  await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript'});}catch{return route.fulfill({status:404,body:'not found'});}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');await page.locator('#file').setInputFiles({name:'synthetic-month-path.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await page.locator('#results').waitFor({state:'visible'});await page.locator('#edIndex').selectOption('NDX');await page.locator('#edListMonths').selectOption('36');await page.locator('#edKind').selectOption('monthly-ma');
  const review=page.locator('[data-monthly-intramonth="NDX"]');assert.match(await review.innerText(),/월중 잠정 하향 교차 관측 월 2 \/ 계산 가능 월 4.*회복 1개월.*월봉 하향 교차 후보 1건/);await review.locator('summary').click();const june=review.locator('[data-intramonth-month="2020-06"]'),july=review.locator('[data-intramonth-month="2020-07"]');assert.match(await june.innerText(),/하향 2020-06-05.*마지막 종가 회복/);assert.match(await july.innerText(),/하향 2020-07-01.*하회/);assert.deepEqual(await page.locator('#edRows button').allTextContents(),['2020-07-31']);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);
  const cross=page.locator("[data-reentry=NDX]");await cross.locator("summary").click();await cross.locator("select").selectOption("12");assert.match(await cross.innerText(),/2020-07-31 이탈 · 확인 2020-08-01.*관측 부족/);
  await page.locator('#edKind').selectOption('daily-ma');assert.equal(await review.count(),0);
 }finally{await context.close();}}}finally{await browser.close();}
});

test('695 exact local active event priority never adds unmatched candidates or changes chronological scope',async()=>{
 const browser=await chromium.launch();try{const context=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
  await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript'});}catch{return route.fulfill({status:404,body:'not found'});}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');await page.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await page.locator('#results').waitFor({state:'visible'});await page.locator('#edIndex').selectOption('NDX');await page.locator('#edListMonths').selectOption('36');await page.locator('#edKind').selectOption('move');await page.locator('#edWindow').selectOption('1');
  const ids=()=>page.locator('#edRows tr[data-event-id]').evaluateAll(rows=>rows.map(r=>r.dataset.eventId)),original=await ids();assert.ok(original.length>1);const id=original.at(-1),date=await page.locator('#edRows tr[data-event-id="'+id+'"] button').innerText();const countText=await page.locator('#edListStatus').textContent(),archive=await page.locator('#edHistorical').evaluate(e=>e.open);
  await page.locator('#edRows tr[data-event-id="'+id+'"] button').click();await page.locator('#evtTab2').click();await page.locator('#nbStudy > details > summary').click();await page.locator('#nbConsent').check();
  const entry=(researchId,eventId,ticker)=>({researchId,version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:eventId,ticker,date},title:'synthetic '+researchId,reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/'+researchId,sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic evidence',stance:'supports'}],relatedId:null});
  const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[entry('exact-old',id,'NDX'),entry('not-selected','different-same-date','NDX'),entry('other-index',id,'SPX')]};
  await page.locator('#nbFile').setInputFiles({name:'synthetic-scope.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await page.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('로컬 기록 열기'));await page.locator('#evtTab1').click();
  assert.deepEqual(await ids(),[id,...original.filter(x=>x!==id)]);assert.equal(await page.locator('#edListStatus').textContent(),countText);assert.equal(await page.locator('#edHistorical').evaluate(e=>e.open),archive);assert.match(await page.locator('#edResearchStatus').innerText(),/일치 로컬 연구 중 1건.*신규 사건 판정 아님.*연구 중 우선/);assert.match(await page.locator('#eventDiscovery').textContent(),/연결된 로컬 연구 중인 후보를 우선 표시/);
  assert.equal(await page.locator('#edRows tr[data-event-id="'+id+'"] [data-local-research-state]').textContent(),'연구 중 1 · 완료 선언 0');
  await page.locator('#evtTab2').click();await page.locator('#nbRecord').selectOption('exact-old');await page.locator('#nbAction').selectOption('complete');await page.locator('#nbReason').fill('synthetic completion');await page.locator('#nbApply').click();assert.match(await page.locator('#nbStatus').textContent(),/로컬 변경 추가/);await page.locator('#evtTab1').click();assert.deepEqual(await ids(),original);assert.match(await page.locator('#edResearchStatus').innerText(),/일치 로컬 연구 중 0건.*완료 선언 1건/);
  await page.locator('#evtTab2').click();await page.locator('#nbConsent').uncheck();await page.locator('#evtTab1').click();assert.deepEqual(await ids(),original);assert.match(await page.locator('#edResearchStatus').innerText(),/미연결.*최근 관측 순/);assert.equal(await page.locator('#edListStatus').textContent(),countText);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await context.close();}}finally{await browser.close();}
});

test('696 explicit rolling replay marks exact new move identities without expanding current list or inferring actual prior history',async()=>{
 const dates=Array.from({length:120},(_,i)=>new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10));
 const makeRows=(penultimate,last)=>dates.map((date,i)=>({date,close:i===10?90:i===11?100:i===118?penultimate:i===119?last:100}));
 const ndx=makeRows(100,94),spx=makeRows(96,92);
 const series=(ticker,rows)=>({...data.series.NDX,ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows});
 const fixture={...data,asOf:dates.at(-1),requestedFrom:dates[0],series:{NDX:series('NDX',ndx),SPX:series('SPX',spx)}};
 const browser=await chromium.launch();try{for(const width of [320,1280]){const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
  await context.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript'});}catch{return route.fulfill({status:404,body:'not found'});}});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');await page.locator('#file').setInputFiles({name:'synthetic-replay.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await page.waitForFunction(()=>!document.getElementById('results').hidden||document.getElementById('status').textContent.includes('실패'));assert.equal(await page.locator('#results').isVisible(),true,await page.locator('#status').textContent());
  await page.locator('#edIndex').selectOption('both');await page.locator('#edKind').selectOption('move');await page.locator('#edWindow').selectOption('all');await page.locator('#edThreshold').selectOption('both');await page.locator('#edListMonths').selectOption('36');
  const ids=()=>page.locator('#edRows tr[data-event-id]').evaluateAll(rs=>rs.map(r=>r.dataset.eventId)),orig=await ids(),count=await page.locator('#edListStatus').textContent(),newId='EVT-NDX-down-'+dates.at(-1),marks=()=>page.locator('#edRows tr:has([data-rolling-replay-new])').evaluateAll(rs=>rs.map(r=>r.dataset.eventId));
  assert.ok(orig.includes(newId));assert.ok(orig.includes('EVT-SPX-down-'+dates.at(-2)));assert.deepEqual(await marks(),[]);
  const replay=t=>page.locator('[data-rolling-replay-button="'+t+'"]'),status=t=>page.locator('[data-rolling-replay="'+t+'"]');
  await replay('NDX').click();assert.deepEqual(await marks(),[newId]);assert.equal(await status('NDX').getAttribute('data-list-matches'),'1');assert.match(await status('NDX').innerText(),/실제 이전 저장본 미검증/);assert.match(await page.locator('#edResearchStatus').innerText(),/동일 입력 재계산 신규 후보 1개/);assert.equal((await ids())[0],newId);assert.deepEqual((await ids()).sort(),orig.slice().sort());assert.equal(await page.locator('#edListStatus').textContent(),count);
  await replay('SPX').click();assert.equal(await status('SPX').getAttribute('data-list-matches'),'0');assert.ok(Number(await status('SPX').getAttribute('data-new-hits'))>0);assert.deepEqual(await marks(),[newId]);await replay('NDX').click();assert.deepEqual(await marks(),[newId]);
  const older=orig.find(id=>id.startsWith('EVT-NDX-')&&id!==newId),date=await page.locator('#edRows tr[data-event-id="'+older+'"] button').innerText();await page.locator('#edRows tr[data-event-id="'+older+'"] button').click();await page.locator('#evtTab2').click();await page.locator('#nbStudy > details > summary').click();await page.locator('#nbConsent').check();
  const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[{researchId:'synthetic-active',version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:older,ticker:'NDX',date},title:'synthetic active',reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/synthetic',sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic evidence',stance:'supports'}],relatedId:null}]};
  await page.locator('#nbFile').setInputFiles({name:'synthetic-notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await page.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('로컬 기록 열기'));await page.locator('#evtTab1').click();assert.deepEqual((await ids()).slice(0,2),[older,newId]);assert.deepEqual(await marks(),[newId]);
  await page.locator('#evtTab2').click();await page.locator('#nbConsent').uncheck();await page.locator('#evtTab1').click();assert.equal((await ids())[0],newId);assert.deepEqual(await marks(),[newId]);
  await page.locator('#edDirection').selectOption('up');assert.deepEqual(await marks(),[]);assert.equal(await status('NDX').getAttribute('data-list-matches'),null);await replay('NDX').click();assert.deepEqual(await marks(),[]);
  await page.locator('#edDirection').selectOption('both');await replay('NDX').click();assert.deepEqual(await marks(),[newId]);await page.locator('#edRun').click();assert.deepEqual(await marks(),[]);
  await replay('NDX').click();await page.locator('#edKind').selectOption('compound');assert.deepEqual(await marks(),[]);assert.equal(await replay('NDX').count(),1);await replay('NDX').click();assert.match(await status('NDX').innerText(),/복합 후보와 일대일 연결하지 않음/);assert.deepEqual(await marks(),[]);
  assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await context.close();}}}finally{await browser.close();}
});

test('702 knowledge event date return uses explicit local date only and never opens or replaces a candidate',async()=>{const b=await chromium.launch();try{for(const width of [390,320]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{const errors=[],outside=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin||r.request().method()!=='GET'){outside.push(u.href);return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'knowledge-center.html#compose=11&ticker=NDX&date=2020-01-21');await p.locator('#skStart').click();await p.locator('#skForecastContext summary').click();await p.locator('#skBody').fill('합성 이벤트 연구 의견');await p.locator('#skForecastApply').click();assert.match(await p.locator('#skBody').inputValue(),/이벤트 조회 조건 참조: #compose=11&ticker=NDX&date=2020-01-21/);await p.locator('#skPreview').click();await p.locator('#skConsent').check();await p.locator('#skPublish').click();const link=p.locator('#skLinks a').filter({hasText:'선언된 이벤트 관측일 다시 열기'});assert.equal(await link.count(),1);const href=await link.getAttribute('href');assert.equal(href,'market-inflection-research.html#compose=11&ticker=NDX&date=2020-01-21');await p.goto(root+href);assert.match(await p.locator('#edOpinionReturnStatus').innerText(),/미확보/);assert.equal(await p.locator('#edOpinionReturnApply').isDisabled(),true);await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#edOpinionReturnApply').waitFor();await p.waitForFunction(()=>!document.getElementById('edOpinionReturnApply').disabled);assert.equal(await p.locator('#edDetail').isHidden(),true);await p.locator('#edOpinionReturnApply').click();assert.equal(await p.locator('#edManualEventDate').inputValue(),'2020-01-21');assert.equal(await p.locator('#edManualEventFrom').inputValue(),'');assert.equal(await p.locator('#edManualEventTo').inputValue(),'');assert.equal(await p.locator('#edDetail').isHidden(),true);await p.locator('#edManualEventFrom').fill('2020-01-11');await p.locator('#edOpinionReturnApply').click();assert.equal(await p.locator('#edManualEventFrom').inputValue(),'2020-01-11');assert.match(await p.locator('#edOpinionReturnStatus').innerText(),/기존 지정 기간 입력 유지/);await p.locator('#edOpinionReturnClear').click();assert.equal(await p.locator('#edOpinionReturn').isHidden(),true);assert.equal(await p.locator('#edManualEventDate').inputValue(),'2020-01-21');assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);}finally{await c.close();}}}finally{await b.close();}});

test('708 manual event period registration preserves exact bounds and invalidates changed selection',async()=>{
 const b=await chromium.launch();try{for(const width of [390,320]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block',acceptDownloads:true});try{
  const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
  await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});
  await p.locator('#edManualEvent summary').click();await p.locator('#edManualEventTicker').selectOption('NDX');await p.locator('#edManualEventFrom').fill(rows[10].date);await p.locator('#edManualEventDate').fill(rows[20].date);await p.locator('#edManualEventTo').fill(rows[25].date);await p.locator('#edManualEventOpen').click();assert.ok(await p.locator('#edDetailChart [data-marker-symbol][data-marker-family="manual-event"]').count()>=1);assert.equal(await p.locator('#edDetailChart [data-marker-symbol][data-marker-family="manual-event"]').first().getAttribute('data-marker-symbol'),'●');
  const id='MANUAL-NDX-'+rows[10].date+'-'+rows[20].date+'-'+rows[25].date;
  const opinion=await p.locator('#edOpinionLink').getAttribute('href'),hash=opinion.slice(opinion.indexOf('#'));
  assert.equal(new URLSearchParams(hash.slice(1)).get('number'),'EVR/NDX/'+rows[20].date+'/'+id);
  assert.equal(await p.locator('#edOpinionLink + button[data-exact-knowledge-lookup]').isVisible(),true);
  assert.match(await p.locator('#edDetailTitle').innerText(),new RegExp(id));assert.match(await p.locator('#edDetailNote').innerText(),new RegExp('시작 '+rows[10].date+' · 사건일 '+rows[20].date+' · 종료 '+rows[25].date));
  assert.equal(await p.locator('#edFollow tr').nth(0).getAttribute('data-event-close-recovery'),'not-recovered');assert.match(await p.locator('#edFollow tr').nth(0).textContent(),/사건일 종가 미회복/);assert.equal(await p.locator('#edFollow tr').nth(1).getAttribute('data-event-close-recovery'),'recovered-at-end');assert.match(await p.locator('#edFollow tr').nth(1).textContent(),/최초 회복 3관측일 후 · 종료 시 회복/);
  await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('manual-fixture');await p.locator('#nbTitle').fill('synthetic custom event');await p.locator('#nbReason').fill('synthetic selection');await p.locator('#nbApply').click();
  assert.match(await p.locator('#nbSummary').innerText(),/연구 1건/);assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);assert.match(await p.locator('#nbOutput').innerText(),new RegExp('사용자 지정 연구기간: '+rows[10].date+' ~ '+rows[25].date));
  const downloading=p.waitForEvent('download');await p.locator('#nbExport').click();const download=await downloading;const raw=await readFile(await download.path());const packet=JSON.parse(raw.toString());assert.deepEqual(packet.entries[0].event,{id,ticker:'NDX',date:rows[20].date});
  await p.locator('#evtTab1').click();await p.locator('#edManualEventTo').fill(rows[26].date);
  assert.match(await p.locator('#edManualEventStatus').innerText(),/입력 변경/);assert.match(await p.locator('#nbEvent').textContent(),/사건을 먼저 선택/);assert.equal(await p.locator('#nbEvent[data-ticker],#nbEvent[data-event-date],#nbEvent[data-event-id]').count(),0);assert.equal(await p.locator('#edDetail').isHidden(),true);
  await p.locator('#edManualEventOpen').click();const nextId='MANUAL-NDX-'+rows[10].date+'-'+rows[20].date+'-'+rows[26].date;assert.match(await p.locator('#edDetailTitle').innerText(),new RegExp(nextId));assert.match(await p.locator('#nbEvent').textContent(),new RegExp(nextId));assert.notEqual(await p.locator('#edOpinionLink').getAttribute('href'),opinion);
  await p.locator('#evtTab2').click();assert.match(await p.locator('#nbSummary').innerText(),/연구 1건/);await p.locator('#nbConsent').uncheck();await p.locator('#nbConsent').check();await p.locator('#nbFile').setInputFiles({name:'manual-local.json',mimeType:'application/json',buffer:raw});await p.waitForFunction(()=>document.querySelector('#nbStatus').textContent.includes('로컬 기록 열기'));assert.match(await p.locator('#nbSummary').innerText(),/연구 1건/);
  await p.locator('#nbRecord').selectOption('manual-fixture');assert.match(await p.locator('#nbOutput').innerText(),new RegExp('사용자 지정 연구기간: '+rows[10].date+' ~ '+rows[25].date));
  const returned=await c.newPage();returned.on('pageerror',e=>errors.push(e.message));await returned.goto(root+'market-inflection-research.html'+hash);
  assert.equal(await returned.locator('#edOpinionReturnApply').isDisabled(),true);
  assert.equal(await returned.locator('#linkedEventStatus').textContent(),'');
  await returned.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await returned.waitForFunction(()=>!document.getElementById('edOpinionReturnApply').disabled);
  assert.equal(await returned.locator('#edManualEventFrom').inputValue(),'');
  assert.equal(await returned.locator('#edDetail').isHidden(),true);
  await returned.locator('#edOpinionReturnApply').click();
  for(const [field,expected] of [['From',rows[10].date],['Date',rows[20].date],['To',rows[25].date]])assert.equal(await returned.locator('#edManualEvent'+field).inputValue(),expected);
  assert.equal(await returned.locator('#edDetail').isHidden(),true);
  await returned.locator('#edManualEventOpen').click();assert.match(await returned.locator('#edDetailTitle').innerText(),new RegExp(id));
  assert.equal(await returned.locator('#edOpinionLink').getAttribute('href'),opinion);
  await returned.close();assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));
 }finally{await c.close();}}}finally{await b.close();}
});

test('709 four notebook claim types remain declared and separately visible through explicit local input and revision',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block',acceptDownloads:true});try{
  const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
  await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edRows button').first().click();
  await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('types-fixture');await p.locator('#nbTitle').fill('synthetic classification');await p.locator('#nbReason').fill('synthetic start');await p.locator('#nbApply').click();
  const types=['fact-claim','opinion','hypothesis','verification-result'];const labels=['객관적 사실 주장','사용자 의견','연구가설','검증결과 주장'];
  for(const [i,type] of types.entries()){
   await p.locator('#nbClaimType').selectOption(type);await p.locator('#nbReason').fill('synthetic revision '+i);await p.locator('#nbEvidenceId').fill('classified-'+i);await p.locator('#nbUrl').fill('https://example.org/synthetic/'+i);await p.locator('#nbSourceVersion').fill('v1');await p.locator('#nbPublished').fill('2019-12-01T00:00:00Z');await p.locator('#nbClaim').fill('synthetic declared '+type);await p.locator('#nbStance').selectOption(i===2?'contradicts':'supports');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);
  }
  const sum=await p.locator('[data-notebook-claim-summary]').innerText();for(const label of labels)assert.ok(sum.includes(label+' 1건'));assert.match(sum,/독립 검증 사실\/결과 0건/);
  for(const [i,type] of types.entries())assert.match(await p.locator('[data-notebook-claim-type="'+type+'"]').textContent(),new RegExp(labels[i]+' \\(선언·미검증\\)'));
  await p.locator('#nbFrom').selectOption('1');await p.locator('#nbTo').selectOption('5');await p.locator('#nbCompare').click();const diff=await p.locator('[data-notebook-diff-claim-summary]').innerText();for(const label of labels)assert.ok(diff.includes(label+' 1건'));assert.match(diff,/독립 검증 0건/);
  const downloading=p.waitForEvent('download');await p.locator('#nbExport').click();const raw=await readFile(await (await downloading).path());const packet=JSON.parse(raw.toString());assert.deepEqual(packet.entries.slice(1).map(x=>x.evidence[0].claimType),types);assert.deepEqual(packet.entries[0].evidence,[]);
  await p.locator('#nbConsent').uncheck();await p.locator('#nbConsent').check();await p.locator('#nbFile').setInputFiles({name:'classified.json',mimeType:'application/json',buffer:raw});await p.waitForFunction(()=>document.querySelector('#nbStatus').textContent.includes('로컬 기록 열기'));await p.locator('#nbRecord').selectOption('types-fixture');assert.equal(await p.locator('[data-notebook-claim-summary]').innerText(),sum);
  assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));
 }finally{await c.close();}}finally{await b.close();}
});

test('710 market event and economic turning plus official release are separate local declarations',async()=>{
 const b=await chromium.launch();try{for(const width of [390,320]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block',acceptDownloads:true});try{
  const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
  await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edRows button').first().click();
  const marketDate=(await p.locator('#edDetailTitle').innerText()).split(' · ').at(-1);
  await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('dates-fixture');await p.locator('#nbTitle').fill('synthetic dates');await p.locator('#nbReason').fill('synthetic start');await p.locator('#nbPeriodFrom').fill(marketDate);await p.locator('#nbPeriodTo').fill(marketDate);await p.locator('#nbApply').click();assert.match(await p.locator('[data-notebook-research-period]').innerText(),new RegExp(marketDate+' ~ '+marketDate+' .*v1'));
  assert.match(await p.locator('[data-notebook-event-dates]').innerText(),/공식 발표시각 선언 미연결/);
  await p.locator('#nbReason').fill('synthetic dates review');await p.locator('#nbEvidenceId').fill('synthetic-release');await p.locator('#nbUrl').fill('https://example.org/synthetic-release');await p.locator('#nbSourceVersion').fill('v1');await p.locator('#nbPublished').fill('2021-02-01T00:00:00Z');await p.locator('#nbAvailable').fill('2021-02-02T00:00:00Z');await p.locator('#nbClaim').fill('synthetic economic date claim');await p.locator('#nbEconomicTurningDate').fill('2021-03-01');await p.locator('#nbOfficialRelease').check();await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/변경 보류/);assert.match(await p.locator('#nbSummary').innerText(),/변경 1개/);
  await p.locator('#nbEconomicTurningDate').fill('2019-11-01');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);assert.equal(await p.locator('#nbEconomicTurningDate').inputValue(),'');assert.equal(await p.locator('#nbOfficialRelease').isChecked(),false);
  const block=p.locator('[data-notebook-event-dates]');assert.ok((await block.innerText()).includes('공식 발표→가용 +1일'));assert.ok((await block.innerText()).includes('시장 변곡일 (연구 사건 기준) '+marketDate));assert.match(await block.locator('[data-notebook-event-date-evidence="synthetic-release"]').innerText(),/경기 변곡일 2019-11-01 · 공식 발표시각 2021-02-01T00:00:00Z.*가용시각 2021-02-02T00:00:00Z.*작성자 선언/);
  await p.locator('#nbFrom').selectOption('1');await p.locator('#nbTo').selectOption('2');await p.locator('#nbCompare').click();assert.match(await p.locator('#nbDiff').innerText(),/경기 변곡일 2019-11-01 · 공식 발표시각 2021-02-01T00:00:00Z/);
  const downloading=p.waitForEvent('download');await p.locator('#nbExport').click();const raw=await readFile(await (await downloading).path());const packet=JSON.parse(raw.toString());assert.equal(packet.entries[0].event.date,marketDate);assert.deepEqual(packet.entries[0].periodRef,{from:marketDate,to:marketDate});assert.equal(packet.entries[1].evidence[0].economicTurningDate,'2019-11-01');assert.equal(packet.entries[1].evidence[0].officialRelease,true);
  await p.locator('#nbConsent').uncheck();assert.equal(await p.locator('[data-notebook-event-dates]').count(),0);await p.locator('#nbConsent').check();await p.locator('#nbFile').setInputFiles({name:'dates.json',mimeType:'application/json',buffer:raw});await p.waitForFunction(()=>document.querySelector('#nbStatus').textContent.includes('로컬 기록 열기'));await p.locator('#nbRecord').selectOption('dates-fixture');assert.match(await block.innerText(),/경기 변곡일 2019-11-01/);
  const overflow=await p.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth,items:[...document.querySelectorAll('body *')].filter(el=>{const b=el.getBoundingClientRect();return b.width>0&&b.right>innerWidth+4&&!el.closest('.wave-scroll,.research-table-scroll')}).slice(0,12).map(el=>[el.tagName,el.id,Math.round(el.getBoundingClientRect().right)])}));assert.ok(overflow.scroll<=overflow.viewport+4,JSON.stringify(overflow));assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));
 }finally{await c.close();}}}finally{await b.close();}
});

test('729 recent-event first screen is actionable and independent of expanded list period',async()=>{
 const browser=await chromium.launch();try{for(const width of [390,1280]){const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 assert.equal(await p.locator('#evtPanel1 > section').first().getAttribute('id'),'edOverview');assert.match(await p.locator('#edOverviewStatus').innerText(),/자료 미연결/);assert.equal(await p.locator('[data-overview-event]').count(),0);
 await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});
 assert.match(await p.locator('#edOverviewStatus').innerText(),/나스닥100 2020-03-29 ~ 2020-04-29.*실제 최신 여부 미확인/);const ids=await p.locator('[data-overview-event]').evaluateAll(ns=>ns.map(n=>n.dataset.overviewEvent));assert.ok(ids.length>0&&ids.length<=5);assert.equal(new Set(ids).size,ids.length);
 await p.locator('#edListMonths').selectOption('36');assert.deepEqual(await p.locator('[data-overview-event]').evaluateAll(ns=>ns.map(n=>n.dataset.overviewEvent)),ids);
 assert.ok(ids.length>1);const chosen=ids[1];await p.locator('[data-overview-event]').nth(1).click();assert.equal(await p.locator('#evtTab2').getAttribute('aria-selected'),'true');const selected=await notebookIdentity(p);assert.equal(selected.at(-1),chosen);
 await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
 const entry={researchId:'first-screen-active',version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:chosen,ticker:selected[0],date:selected[1]},title:'synthetic event',reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/synthetic',sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic evidence',stance:'supports'}],relatedId:null};
 await p.locator('#nbFile').setInputFiles({name:'synthetic-screen-notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[entry]}))});await p.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('로컬 기록 열기'));await p.locator('#evtTab1').click();assert.equal(await p.locator('[data-overview-event]').first().getAttribute('data-overview-event'),chosen);assert.match(await p.locator('[data-overview-event]').first().innerText(),/연구 중/);
 await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();await p.locator('#evtTab1').click();assert.deepEqual(await p.locator('[data-overview-event]').evaluateAll(ns=>ns.map(n=>n.dataset.overviewEvent)),ids);
 await p.locator('#edIndex').selectOption('SPX');assert.match(await p.locator('#edOverviewStatus').innerText(),/자료 미확보/);assert.equal(await p.locator('[data-overview-event]').count(),0);
 await p.locator('#edIndex').selectOption('NDX');assert.deepEqual(await p.locator('[data-overview-event]').evaluateAll(ns=>ns.map(n=>n.dataset.overviewEvent)),ids);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await browser.close();}
});

test('730 saved local checkpoint prioritizes strictly newer candidates only with exact prefix',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block',acceptDownloads:true});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 const prior=structuredClone(data);prior.series.NDX.rows=prior.series.NDX.rows.slice(0,100);prior.series.NDX.count=100;prior.series.NDX.last=prior.series.NDX.rows.at(-1).date;prior.asOf=prior.series.NDX.last;
 const loadData=async value=>{await p.locator('#file').setInputFiles({name:'synthetic-checkpoint-prices.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});await p.waitForFunction(last=>document.getElementById('edStatus').textContent.includes(last),value.series.NDX.last);};
 await loadData(prior);await p.locator('#edIndex').selectOption('NDX');await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edListMonths').selectOption('36');await p.locator('#edCheckpoint summary').click();
 const dl=p.waitForEvent('download');await p.locator('#edCheckpointSave').click();const saved=await dl,content=await readFile(await saved.path());const packet=JSON.parse(content);assert.equal(packet.records[0].through,prior.asOf);assert.ok(!content.toString().includes('"close"'));
 await loadData(data);if(!(await p.locator('#edCheckpoint').evaluate(e=>e.open)))await p.locator('#edCheckpoint summary').click();
 await p.locator('#edCheckpointFile').setInputFiles({name:'checkpoint.json',mimeType:'application/json',buffer:content});await p.waitForFunction(()=>document.getElementById('edCheckpointStatus').textContent.includes('저장본 대비 신규'));
 assert.match(await p.locator('#edCheckpointStatus').innerText(),/비교 가능.*저장본 대비 신규 [1-9]/s);assert.ok(await p.locator('[data-saved-checkpoint-new]').count()>0);
 const marked=await p.locator('[data-saved-checkpoint-new]').evaluateAll(nodes=>nodes.map(n=>n.closest('tr').cells[0].querySelector('button').textContent));assert.ok(marked.every(d=>d>prior.asOf));
 const ranking=await p.locator('#edRows tr').evaluateAll(rs=>rs.map(r=>!!r.querySelector('[data-saved-checkpoint-new]')));assert.equal(ranking[0],true);assert.ok(ranking.includes(false));assert.ok(ranking.lastIndexOf(true)<ranking.indexOf(false));
 const priorRow=p.locator('#edRows tr').filter({hasNot:p.locator('[data-saved-checkpoint-new]')}).first();await priorRow.locator('button').click();const sel=await notebookIdentity(p);await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
 const active={researchId:'checkpoint-active',version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:sel[2],ticker:sel[0],date:sel[1]},title:'synthetic active',reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/synthetic',sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic evidence',stance:'supports'}],relatedId:null};
 await p.locator('#nbFile').setInputFiles({name:'active.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[active]}))});await p.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('로컬 기록 열기'));await p.locator('#evtTab1').click();assert.equal(await p.locator('#edRows tr').first().getAttribute('data-event-id'),sel[2]);assert.ok(await p.locator('[data-saved-checkpoint-new]').count()>0);
 await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();await p.locator('#evtTab1').click();assert.equal(await p.locator('#edRows tr').first().locator('[data-saved-checkpoint-new]').count(),1);
 
 const currentIds=new Set(await p.locator('#edRows tr[data-event-id]').evaluateAll(rs=>rs.map(r=>r.dataset.eventId))),changed=structuredClone(packet),storedCandidate=changed.records[0].events.find(e=>currentIds.has(e.id));assert.ok(storedCandidate);const replacement=prior.series.NDX.rows.find(r=>r.date!==storedCandidate.date&&Number.isFinite(r.close)).date;storedCandidate.date=replacement;
 await p.locator('#edCheckpointFile').setInputFiles({name:'date-conflict.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(changed))});await p.waitForFunction(()=>document.getElementById('edCheckpointStatus').textContent.includes('동일 후보 ID의 사건일 불일치'));assert.equal(await p.locator('[data-saved-checkpoint-new]').count(),0);assert.match(await p.locator('#edCheckpointStatus').textContent(),/신규 판정 보류/);
 storedCandidate.date='2000-01-01';await p.locator('#edCheckpointFile').setInputFiles({name:'unobserved-date.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(changed))});await p.waitForFunction(()=>document.getElementById('edCheckpointStatus').textContent.includes('저장 후보 사건일 관측값 미확보'));assert.equal(await p.locator('[data-saved-checkpoint-new]').count(),0);
 await p.locator('#edCheckpointFile').setInputFiles({name:'checkpoint.json',mimeType:'application/json',buffer:content});await p.waitForFunction(()=>document.getElementById('edCheckpointStatus').textContent.includes('비교 가능'));assert.ok(await p.locator('[data-saved-checkpoint-new]').count()>0);
 await p.locator('#edThreshold').selectOption('3');assert.equal(await p.locator('[data-saved-checkpoint-new]').count(),0);await p.locator('#edCheckpointFile').setInputFiles({name:'checkpoint.json',mimeType:'application/json',buffer:content});await p.waitForFunction(()=>document.getElementById('edCheckpointStatus').textContent.includes('조건 불일치'));assert.equal(await p.locator('[data-saved-checkpoint-new]').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('731 recent three-year research bounds are independent of display and expose exact available counts',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#edManual summary').click();await p.locator('#edCsvSource').fill('합성 연구기간 시험');await p.locator('#edCsvConsent').check();const csv='Date,Close\n2020-04-27,100\n2020-04-28,96\n2021-04-29,100\n2021-04-30,96\n2021-05-03,100\n2021-05-04,\n2024-04-29,100\n2024-04-30,95';
 await p.locator('#edCsvFile').setInputFiles({name:'synthetic-focus.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});await p.waitForFunction(()=>document.getElementById('edCsvStatus').textContent.includes('서버 전송 없음'));await p.locator('#edIndex').selectOption('NDX');await p.locator('#edKind').selectOption('move');
 const cov=p.locator('[data-focus-index="NDX"]');const values=()=>cov.evaluate(e=>[e.dataset.focusFrom,e.dataset.focusTo,e.dataset.focusFirst,e.dataset.focusLast,e.dataset.focusCount]);assert.equal(await p.locator('#edScopeMonths').inputValue(),'36');assert.deepEqual(await values(),['2021-04-30','2024-04-30','2021-04-30','2024-04-30','4']);assert.match(await cov.innerText(),/실제 휴장·누락 거래일 수 아님.*달력 및 실제 최신 여부 미검증/);
 await p.locator('#edListMonths').selectOption('120');await p.locator('#edChartMonths').selectOption('all');assert.deepEqual(await values(),['2021-04-30','2024-04-30','2021-04-30','2024-04-30','4']);
 await p.locator('#edScopeMonths').selectOption('60');assert.deepEqual(await values(),['2019-04-30','2024-04-30','2020-04-27','2024-04-30','7']);assert.match(await cov.innerText(),/지정 시작일 이후 첫 관측/);
 await p.locator('#edScopeMonths').selectOption('36');assert.deepEqual(await values(),['2021-04-30','2024-04-30','2021-04-30','2024-04-30','4']);await p.locator('#edCsvConsent').uncheck();assert.equal(await cov.count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('732 collapsed historical notebook archive and exact linked backup restore independent of price list',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block',acceptDownloads:true});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');assert.equal(await p.locator('#nbHistoricalArchive').evaluate(e=>e.open),false);assert.equal(await p.locator('#nbHistoricalArchiveExport').isDisabled(),true);
 await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edRows button').first().click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
 const create=(researchId,date)=>({researchId,version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:'event-'+researchId,ticker:'NDX',date},title:'synthetic '+researchId,reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/'+researchId,sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic evidence',stance:'supports'}],relatedId:null});
 const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[create('old','2012-01-01'),create('recent','2019-01-01'),create('other',rows[20].date),{researchId:'recent',version:2,action:'append',recordedAt:'2024-04-02T00:00:00Z',event:null,title:null,reason:'synthetic link',evidence:[],relatedId:'old'}]};
 await p.locator('#nbFile').setInputFiles({name:'synthetic-notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('로컬 기록 열기'));const originalSummary=await p.locator('#nbSummary').textContent();
 const overview=p.locator('#nbFollowOverview');
 await overview.locator(':scope > summary').click();
 await overview.locator('details > summary').filter({hasText:'other'}).click();
 assert.match(await overview.innerText(),/other · 60회 관측 확보.*최초 작성 2024-04-01.*60회 · 2020-03-21.*미기록/s);
 await p.locator('#evtTab1').click();
 assert.equal(await p.locator('#nbHistoricalArchive').evaluate(e=>e.open),false);assert.equal(await p.locator('[data-historical-notebook-id]').count(),1);await p.locator('#nbHistoricalArchive summary').click();assert.match(await p.locator('#nbHistoricalArchiveStatus').innerText(),/2017-04-29 이전.*역사 연구 1건 · 연결 보존 기록 1건/);
 const dl=p.waitForEvent('download');await p.locator('#nbHistoricalArchiveExport').click();const saved=await dl,content=await readFile(await saved.path());const archive=JSON.parse(content);assert.deepEqual(archive.historicalIds,['old']);assert.deepEqual(archive.dependencyIds,['recent']);assert.deepEqual(archive.packet.entries,packet.entries.filter(e=>e.researchId!=='other'));assert.equal(await p.locator('#nbSummary').textContent(),originalSummary);
 await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();assert.equal(await overview.textContent(),'');assert.equal(await p.locator('[data-historical-notebook-id]').count(),0);await p.locator('#nbConsent').check();await p.locator('#nbFile').setInputFiles({name:'archive.json',mimeType:'application/json',buffer:content});await p.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('역사 백업 로컬 기록 열기'));assert.deepEqual(await p.locator('#nbRecord option').evaluateAll(os=>os.map(o=>o.value).filter(Boolean)),['old','recent']);await p.locator('#evtTab1').click();assert.equal(await p.locator('[data-historical-notebook-id]').count(),1);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('733 automatically identifies opposite completed follow-up horizons from exact earlier records',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edRows button').first().click();const sel=await notebookIdentity(p);await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
 const entries=[],datePlus=(d,i)=>new Date(Date.parse(d)+i*86400000).toISOString().slice(0,10);
 const add=(researchId,id,ticker,date,closes)=>{const event={id,ticker,date},base={researchId,recordedAt:'2024-04-01T00:00:00Z',reason:'synthetic',evidence:[],relatedId:null};entries.push({...base,version:1,action:'create',event,title:'synthetic '+researchId});const packet={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:id,ticker,eventDate:date,caseType:'unknown',evidence:[],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};entries.push({...base,version:2,action:'append',event:null,title:null,processRef:{version:1,asOf:'2024-04-01T00:00:00Z',packet}});entries.push({...base,version:3,action:'append',event:null,title:null,followRef:{processNotebookVersion:2,through:datePlus(date,closes.length-1),source:'synthetic declared source',rows:closes.map((close,i)=>({date:datePlus(date,i),close}))}});};
 add('prior','older','NDX','2018-01-02',[100,95,90,85]);add('other','other','SPX','2018-01-02',[100,95,90,85]);add('current',sel[2],sel[0],sel[1],[100,105,110,115]);
 await p.locator('#nbFile').setInputFiles({name:'synthetic-outcomes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries}))});await p.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('로컬 기록 열기'));
 assert.match(await p.locator('#nbOppositeOutcomeStatus').textContent(),/이전 동일 지수 연구 1건 · 비교 가능 1건 · 반대 종점 방향 2개 구간/);assert.deepEqual(await p.locator('[data-opposite-outcome]').evaluateAll(ns=>ns.map(n=>n.dataset.oppositeOutcome)),['prior|1','prior|3']);assert.match(await p.locator('[data-opposite-outcome="prior|3"]').textContent(),/과거 -15.00% \/ 현재 15.00%.*독립성.*미검증/s);
 await p.locator('#nbConsent').uncheck();assert.equal(await p.locator('[data-opposite-outcome]').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('734 mobile local price path windows and consent clearing',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},hasTouch:true});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#evtTab3').click();await p.locator('#mcStudy summary').click();await p.locator('#mcConsent').check();
 const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic',unit:'points',maxAgeDays:100}],records:[{seriesId:'I10',sourceId:'synthetic',versionId:'s1',value:10,observationDate:'2020-01-01',publishedAt:'2020-01-01T12:00:00Z',availableAt:'2020-01-01T13:00:00Z',evidenceRef:'synthetic-s1',firstAvailableVerified:true}]};
 const mc={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:rows.at(-1).date,horizon:5,thresholdPct:10,anchors:[{id:'early',date:rows[19].date},{id:'middle',date:rows[49].date},{id:'late',date:rows[80].date}],rules:[{indicatorId:'I10',direction:'increasing'}],risk};
 await p.locator('#mcFile').setInputFiles({name:'synthetic-comparison.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(mc))});
 await p.locator('#mcPricePaths summary').click();assert.equal(await p.locator('#mcPricePaths tbody tr').count(),6);
 assert.match(await p.locator('[data-price-case="early"] [data-price-window="20"]').innerText(),/19\/20.*관측 부족/s);
 assert.match(await p.locator('[data-price-case="middle"] [data-price-window="20"]').innerText(),/20\/20.*비교 가능/s);
 assert.match(await p.locator('[data-price-case="late"] [data-price-window="60"]').innerText(),/60\/60.*있음/s);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 const causes=p.locator('#mcCauses');
 await causes.locator('summary').click();
 await p.locator('#mcCauseName').fill('금리 인상');
 const enterNote=async(source,at)=>{
  await p.locator('#mcCauseSource').fill(source);
  await p.locator('#mcCauseAvailable').fill(at);
  await causes.getByRole('button',{name:'근거 추가'}).click();
 };
 await enterNote('출처1',rows[1].date);
 await p.locator('#mcCauseTarget').selectOption(rows[19].date);
 await enterNote('출처1',rows[2].date);
 const pair=p.locator('[data-cause-case="early"]');
 assert.match(await pair.innerText(),/양쪽 지지 · 동일 출처 포함/);
 assert.match(await pair.innerText(),/주가 변동성 비교 보류/);
 assert.match(await p.locator('[data-cause-case="late"]').innerText(),/주가 변동성 · 과거 .*수익률 59개/);
 await p.locator('#mcCauseStance').selectOption('counter');
 await enterNote('출처2',rows[19].date);
 assert.doesNotMatch(await pair.innerText(),/혼재/);
 await causes.getByRole('checkbox').uncheck();assert.match(await pair.innerText(),/지지·반대 혼재/);
 const [archive]=await Promise.all([p.waitForEvent('download'),causes.getByRole('button',{name:'비교 자료와 근거 파일 저장'}).click()]);
 const saved=JSON.parse(await readFile(await archive.path(),'utf8'));assert.equal(saved.causeNotes.length,3);
 await causes.getByRole('button',{name:'근거 3 삭제'}).click();assert.doesNotMatch(await pair.innerText(),/혼재/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await p.locator('#mcFile').setInputFiles(await archive.path());
 await causes.getByRole('button',{name:'근거 3 삭제',includeHidden:true}).waitFor({state:'attached',timeout:6000});
 assert.equal(await causes.locator('input[type=checkbox]').isChecked(),true);
 await p.locator('#mcConsent').uncheck();assert.equal(await p.locator('#mcPricePaths').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('735 actual emulated touchscreen pan pinch and fullscreen landscape',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#evtTab1').click();
 const g=p.locator('#edChart .event-range').first(),surface=g.locator('.event-range-surface'),start=g.locator('input[type=date]').first(),end=g.locator('input[type=date]').last(),size=async()=>Number((await g.getByRole('status').innerText()).match(/(\d+) 입력 관측점/)[1]);
 await start.fill(rows[20].date);await end.fill(rows[59].date);await g.getByRole('button',{name:'기간 적용'}).click();assert.equal(await size(),40);
 const scope=await p.locator('#edScopeMonths').inputValue(),list=await p.locator('#edListMonths').inputValue();
 const session=await c.newCDPSession(p);const touch=async(type,pts)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id])=>({x,y,id}))});const box=async()=>{await surface.scrollIntoViewIfNeeded();const z=await surface.boundingBox();return {x:z.x,y:Math.max(5,z.y)+Math.min(z.height,innerHeightSafe())*.4,w:z.width};};function innerHeightSafe(){return 350;}
 const pan=async cancelled=>{const z=await box();await touch('touchStart',[[z.x+z.w*.75,z.y,1]]);await touch('touchMove',[[z.x+z.w*.25,z.y,1]]);await touch(cancelled?'touchCancel':'touchEnd',[]);};
 const pinch=async(out)=>{const z=await box(),a=out?.12:.28,b=out?.28:.12,cx=z.x+z.w*.5;await touch('touchStart',[[cx-z.w*a,z.y,1],[cx+z.w*a,z.y,2]]);await touch('touchMove',[[cx-z.w*b,z.y,1],[cx+z.w*b,z.y,2]]);await touch('touchEnd',[]);};
 const earlier=g.getByRole('button',{name:'이전 한 칸'}),later=g.getByRole('button',{name:'다음 한 칸'});
 assert.ok((await earlier.boundingBox()).height>=48);
 await earlier.tap();
 assert.equal(await start.inputValue(),rows[19].date);
 assert.equal(await end.inputValue(),rows[58].date);
 assert.equal(await size(),40);
 assert.equal(await g.locator('input[type=range]').getAttribute('aria-valuetext'),rows[19].date+' ~ '+rows[58].date);
 await later.tap();
 assert.equal(await start.inputValue(),rows[20].date);
 assert.equal(await end.inputValue(),rows[59].date);
 const old=await start.inputValue();assert.equal(await surface.getAttribute('data-gesture'),'off');await pan(false);assert.equal(await start.inputValue(),old);
 await g.getByRole('button',{name:'그래프 조작 켜기'}).click();assert.equal(await surface.evaluate(n=>getComputedStyle(n).touchAction),'none');await pan(true);assert.equal(await start.inputValue(),old);await pan(false);assert.ok((await start.inputValue())>old);assert.equal(await size(),40);
 await pinch(true);const small=await size();assert.ok(small<40);await pinch(false);assert.ok((await size())>small);
 const undoRange=g.getByRole('button',{name:'구간 되돌리기'}),redoRange=g.getByRole('button',{name:'구간 다시 실행'});
 const afterPinch=[await start.inputValue(),await end.inputValue()];
 await undoRange.tap();assert.equal(await size(),small);
 await redoRange.tap();assert.deepEqual([await start.inputValue(),await end.inputValue()],afterPinch);
 assert.equal(await redoRange.isDisabled(),true);
 await surface.evaluate(el=>{
  el.dispatchEvent(new WheelEvent('wheel',{deltaY:10,ctrlKey:true,bubbles:true}));
  el.dispatchEvent(new WheelEvent('wheel',{deltaX:10,bubbles:true}));
 });
 assert.deepEqual([await start.inputValue(),await end.inputValue()],afterPinch);
 const dates=[await start.inputValue(),await end.inputValue()];assert.equal(await p.locator('#edScopeMonths').inputValue(),scope);assert.equal(await p.locator('#edListMonths').inputValue(),list);
 const full=g.getByRole('button',{name:'전체화면 / 닫기'});await full.click();await p.waitForFunction(()=>document.querySelector('#edChart .event-range button[aria-pressed="true"]')&&[...document.querySelectorAll('#edChart .event-range button')].some(b=>b.textContent==='전체화면 / 닫기'&&b.getAttribute('aria-pressed')==='true'));await full.click();await p.waitForFunction(()=>{const shell=document.querySelector('#edChart .event-range'),button=[...shell.querySelectorAll('button')].find(b=>b.textContent==='전체화면 / 닫기');return document.fullscreenElement!==shell&&!shell.classList.contains('range-expanded')&&button?.getAttribute('aria-pressed')==='false';});assert.equal(await full.getAttribute('aria-pressed'),'false');
 await g.evaluate(n=>{n.requestFullscreen=()=>Promise.reject(Error('synthetic unsupported'));});await full.click();assert.match(await g.getAttribute('class'),/range-expanded/);await p.setViewportSize({width:844,height:390});assert.equal(await p.evaluate(()=>matchMedia('(orientation: landscape)').matches),true);assert.equal(await g.evaluate(n=>n.scrollWidth<=n.clientWidth+1),true);assert.deepEqual([await start.inputValue(),await end.inputValue()],dates);
 await full.press('Escape');assert.doesNotMatch(await g.getAttribute('class'),/range-expanded/);assert.equal(await full.getAttribute('aria-pressed'),'false');assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('736 actual event graph calendar axis and automatic visible Y-axis on long and cropped local input',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:1280,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});
 const g=p.locator('#edChart .event-range').first(),starts=g.locator('input[type=date]').first(),ends=g.locator('input[type=date]').last();
 const check=async(a,z)=>{await starts.fill(rows[a].date);await ends.fill(rows[z].date);await g.getByRole('button',{name:'기간 적용'}).click();const labels=await g.locator('[data-axis-label="x"]').allTextContents();assert.equal(labels[0],rows[a].date);assert.equal(labels.at(-1),rows[z].date);assert.ok(labels.every(v=>rows.slice(a,z+1).some(r=>r.date===v)));const values=await g.locator('[data-axis-label="y"]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.axisValue)));assert.equal(values[0],Math.min(...rows.slice(a,z+1).map(r=>r.close)));assert.equal(values.at(-1),Math.max(...rows.slice(a,z+1).map(r=>r.close)));return labels;};
 await p.locator('#edMA').selectOption('20');const whole=await check(0,119),crop=await check(20,40);assert.ok(whole.length>=2&&crop.length>=2);
 await p.setViewportSize({width:390,height:850});await check(20,40);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('737 event chart all moving averages are crop-invariant and restart after actual input gap',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 const sample=Array.from({length:335},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1+(i>=300?12:0))).toISOString().slice(0,10),close:100+i}));const fixture={...data,asOf:sample.at(-1).date,requestedFrom:sample[0].date,series:{...data.series,NDX:{...data.series.NDX,rows:sample,count:sample.length,first:sample[0].date,last:sample.at(-1).date}}};
 await p.locator('#file').setInputFiles({name:'synthetic-gap.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edMA').selectOption('all');
 const g=p.locator('#edChart .event-range').first(),detail=g.locator('.event-range-surface p[aria-live="polite"]'),choose=async(a,z)=>{await g.locator('input[type=date]').first().fill(sample[a].date);await g.locator('input[type=date]').last().fill(sample[z].date);await g.getByRole('button',{name:'기간 적용'}).click();};
 const read=async()=>{const s=await detail.innerText();return [5,10,20,50,60,120,200,240].map(n=>{const m=s.match(new RegExp('(?:^| / )'+n+'일선 ([0-9,.]+|미확인)'));assert.ok(m,s);return m[1]==='미확인'?null:Number(m[1].replaceAll(',',''));});};
 await choose(0,299);const expected=[5,10,20,50,60,120,200,240].map(n=>Number((sample.slice(300-n,300).reduce((s,r)=>s+r.close,0)/n).toFixed(1)));assert.deepEqual(await read(),expected);await choose(290,299);assert.deepEqual(await read(),expected);
 await choose(295,305);assert.equal((await g.locator('[data-series="close"]').getAttribute('d')).match(/M/g).length,2);assert.deepEqual(await read(),[403,null,null,null,null,null,null,null]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('738 dense actual tracker browser keeps full axis tooltip and marker with bounded path commands',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 const r=await p.evaluate(async()=>{const {drawTrackerChart}=await import('/src/ui/pilot-tracker-chart.mjs');const target=document.createElement('div');target.id='dense-test';target.style.width='300px';document.body.append(target);
 const r=Array.from({length:9500},(_,i)=>({date:new Date(Date.UTC(2000,0,i+1)).toISOString().slice(0,10),close:i===123?10000:i===3099?null:100+i%19,...(i===6000?{gapBefore:true}:{})}));let chosen=null;drawTrackerChart(target,r,[{key:'close',label:'종가'}],{researchDates:true,selectedIndex:124,markers:[{date:r[123].date,label:'synthetic extreme'}],onMarkerSelect:m=>{chosen=m.date;},onSelect:v=>{target.dataset.selected=v.date;}});
 const path=target.querySelector('[data-series="close"]'),axis=[...target.querySelectorAll('[data-axis-label="y"]')].map(n=>Number(n.dataset.axisValue));return {rendered:Number(path.dataset.renderedPoints),gaps:(path.getAttribute('d').match(/M/g)||[]).length,max:axis.at(-1),selected:target.dataset.selected,previous:r[123].date,marker:target.querySelector('[data-event-marker-button]').getAttribute('data-event-marker-button'),input:r.length};});
 assert.ok(r.rendered<r.input/8);assert.equal(r.gaps,3);assert.equal(r.max,10000);assert.equal(r.marker,r.previous);await p.locator('#dense-test svg').press('ArrowLeft');assert.equal(await p.locator('#dense-test').getAttribute('data-selected'),r.previous);assert.match(await p.locator('#dense-test p[aria-live="polite"]').innerText(),/10,000/);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('740 exact recent three-month default and graph/notebook synchronization, empty initial range stays empty',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edIndex').selectOption('NDX');await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');
 const summary=p.locator('[data-event-display-scope="NDX"]'),graph=p.locator('#edChart .event-range').first(),bounds=graph.locator('input[type=date]');
 assert.equal(await p.locator('#edChartMonths').inputValue(),'3');assert.equal(await p.locator('#edScopeMonths').inputValue(),'36');assert.equal(await p.locator('#edListMonths').inputValue(),'1');assert.equal(await summary.getAttribute('data-requested-chart-from'),'2020-01-29');assert.equal(await summary.getAttribute('data-requested-chart-to'),'2020-04-29');assert.equal(await bounds.first().inputValue(),'2020-01-29');assert.equal(await bounds.last().inputValue(),'2020-04-29');assert.equal(await summary.getAttribute('data-chart-observation-count'),'92');
 await p.locator('#edChartMonths').selectOption('all');await p.locator('#edListMonths').selectOption('120');await p.locator('#edRows button').first().click();const [ticker,date,id]=await notebookIdentity(p);assert.equal(ticker,'NDX');
 await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();const entry={researchId:'synthetic-matching',version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id,ticker,date},title:'synthetic exact note',reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/synthetic',sourceVersion:'v1',publishedAt:'2019-01-01T00:00:00Z',availableAt:null,claim:'synthetic evidence',stance:'supports'}],relatedId:null};
 await p.locator('#nbFile').setInputFiles({name:'synthetic-exact.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[entry]}))});await p.waitForFunction(()=>document.getElementById('nbStatus').textContent.includes('로컬 기록 열기'));await p.locator('#evtTab1').click();
 assert.equal(await summary.getAttribute('data-chart-notebook-connected'),'true');assert.equal(await summary.getAttribute('data-chart-active-records'),'1');const stats=await p.locator('#edCountRows').textContent();
 const excluded=date===rows[0].date?rows.at(-1).date:rows[0].date;await bounds.first().fill(excluded);await bounds.last().fill(excluded);await graph.getByRole('button',{name:'기간 적용'}).click();assert.equal(await summary.getAttribute('data-chart-active-records'),'0');assert.equal(await p.locator('#edCountRows').textContent(),stats);
 await graph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await summary.getAttribute('data-chart-active-records'),'1');await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();await p.locator('#evtTab1').click();assert.equal(await summary.getAttribute('data-chart-notebook-connected'),'false');assert.equal(await summary.getAttribute('data-chart-active-records'),'');
 // A user-selected historical interval with no supplied rows must never silently widen to all dates.
 await p.locator('#edManual summary').click();await p.locator('#edCsvSource').fill('synthetic gap');await p.locator('#edCsvConsent').check();await p.locator('#edCsvFile').setInputFiles({name:'synthetic-gap.csv',mimeType:'text/csv',buffer:Buffer.from('Date,Close\n2020-01-01,100\n2020-01-02,101\n2024-04-29,100\n2024-04-30,95\n')});await p.waitForFunction(()=>document.getElementById('edCsvStatus').textContent.includes('서버 전송 없음'));await p.locator('#edIndex').selectOption('NDX');await p.locator('#edChartMonths').selectOption('3');await p.locator('#edScopeMonths').selectOption('custom');await p.locator('#edCustomFrom').fill('2022-05-01');await p.locator('#edCustomTo').fill('2022-05-02');
 assert.equal(await summary.getAttribute('data-requested-chart-from'),'2022-02-02');assert.equal(await summary.getAttribute('data-chart-observation-count'),'0');assert.match(await graph.locator('.event-range-surface').innerText(),/표시기간 내 입력 관측점 없음/);assert.equal(await graph.locator('svg').count(),0);
 await graph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await summary.getAttribute('data-chart-observation-count'),'4');await graph.getByRole('button',{name:'초기 기간'}).click();assert.equal(await summary.getAttribute('data-chart-observation-count'),'0');assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('741 graph period changes reuse research DOM and synchronize monthly display, retain selected event',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 const fixture={...data,series:{...data.series,SPX:{...data.series.NDX,ticker:'SPX',source_symbol:'^GSPC'}}};
 await p.locator('#file').setInputFiles({name:'synthetic-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edIndex').selectOption('both');await p.locator('#edKind').selectOption('all');await p.locator('#edWindow').selectOption('1');
 await p.locator('#edRows button').first().click();const selected=await p.locator('#nbEvent').textContent();await p.locator('#evtTab1').click();
 const selectors=['#edRows button','#edCountRows tr','[data-focus-index="NDX"]','[data-focus-index="SPX"]','#edChart .event-range','[data-monthly-display-ticker="NDX"]','[data-monthly-intramonth="NDX"]'];
 await p.evaluate(s=>{window.__periodNodes=s.map(v=>document.querySelector(v));},selectors);assert.equal(await p.evaluate(()=>window.__periodNodes.every(Boolean)),true);
 const stats=await p.locator('#edCountRows').textContent(),list=await p.locator('#edRows').textContent();const check=async(value,expectedStart,count)=>{await p.locator('#edChartMonths').selectOption(value);for(const ticker of ['NDX','SPX']){const summary=p.locator('[data-event-display-scope="'+ticker+'"]');assert.equal(await summary.getAttribute('data-requested-chart-from'),expectedStart);assert.equal(await summary.getAttribute('data-chart-observation-count'),String(count));}assert.equal(await p.evaluate(s=>s.every((v,i)=>document.querySelector(v)===window.__periodNodes[i]),selectors),true);assert.equal(await p.locator('#edCountRows').textContent(),stats);assert.equal(await p.locator('#edRows').textContent(),list);assert.equal(await p.locator('#nbEvent').textContent(),selected);};
 const monthly=p.locator('[data-monthly-display-ticker="NDX"]'),ticks=()=>monthly.locator('[data-axis-label="x"]').allTextContents();
 await check('all','2020-01-01',120);let dates=await ticks();assert.equal(dates[0],'2020-01-31');assert.equal(dates.at(-1),'2020-03-31');
 await check('1','2020-03-29',32);dates=await ticks();assert.ok(dates.length);assert.ok(dates.every(x=>x==='2020-03-31'));assert.match(await p.locator('#edScope').textContent(),/그래프 1개월 · 목록 1개월/);
 const graph=p.locator('#edChart .event-range').first();await graph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal((await ticks())[0],'2020-01-31');await graph.getByRole('button',{name:'초기 기간'}).click();assert.equal(await graph.locator('input[type=date]').first().inputValue(),'2020-03-29');assert.ok((await ticks()).every(x=>x==='2020-03-31'));
 await check('3','2020-01-29',92);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('742 graph-linked candidate list counts each visible event once and opens exact local notebook detail',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 const shock=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:i%2?110:100})),fixture={...data,asOf:shock.at(-1).date,requestedFrom:shock[0].date,series:{...data.series,NDX:{...data.series.NDX,count:shock.length,first:shock[0].date,last:shock.at(-1).date,rows:shock}}};
 await p.locator('#file').setInputFiles({name:'synthetic-shocks.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edIndex').selectOption('NDX');await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edChartMonths').selectOption('all');
 const linked=p.locator('[data-graph-linked-ticker="NDX"]'),types=linked.locator('[data-graph-linked-types]'),summary=p.locator('[data-event-display-scope="NDX"]'),items=linked.locator('[data-graph-linked-event]'),graph=p.locator('#edChart .event-range').first();assert.equal(await items.count(),0);const count=Number(await summary.getAttribute('data-chart-candidate-count'));assert.ok(count>20);assert.deepEqual(JSON.parse(await types.getAttribute('data-type-counts')),[['변동폭',count]]);const stats=await p.locator('#edCountRows').textContent(),list=await p.locator('#edRows').textContent();
 await linked.locator('summary').click();await items.first().waitFor({state:'visible'});assert.equal(await items.count(),20);const first=await items.first().getAttribute('data-graph-linked-event');await linked.getByRole('button',{name:'다음 20건'}).click();assert.notEqual(await items.first().getAttribute('data-graph-linked-event'),first);await linked.getByRole('button',{name:'이전 20건'}).click();assert.equal(await items.first().getAttribute('data-graph-linked-event'),first);
 const date=await items.first().getAttribute('data-event-date');await items.first().locator('button').click();assert.equal(await p.locator('#nbEvent').textContent(),'나스닥100 (NDX) · '+date+' · '+first);await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();const entry={researchId:'synthetic-visible-note',version:1,action:'create',recordedAt:'2024-05-01T00:00:00Z',event:{id:first,ticker:'NDX',date},title:'synthetic visible note',reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/synthetic',sourceVersion:'v1',publishedAt:'2019-01-01T00:00:00Z',availableAt:null,claim:'synthetic evidence',stance:'supports'}],relatedId:null};
 await p.locator('#nbFile').setInputFiles({name:'synthetic-note.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[entry]}))});await p.waitForFunction(()=>/로컬 기록 열기|열기 보류/.test(document.getElementById('nbStatus').textContent));assert.match(await p.locator('#nbStatus').textContent(),/로컬 기록 열기/);await p.locator('#evtTab1').click();assert.equal(await linked.locator('[data-graph-linked-record="synthetic-visible-note"]').count(),1);
 const priorList=await p.locator('#edRows').textContent();
 const notesFilter=linked.locator('[data-graph-filter=notes]');
 await notesFilter.selectOption('active');
 assert.equal(await items.count(),1);
 assert.equal(await items.first().getAttribute('data-graph-linked-event'),first);
 await notesFilter.selectOption('completed');
 assert.equal(await items.count(),0);
 await notesFilter.selectOption('none');
 assert.equal(await items.count(),20);
 assert.equal(await linked.locator('[data-graph-linked-record]').count(),0);
 assert.equal(await p.locator('#edRows').textContent(),priorList);
 assert.equal(await types.getAttribute('data-candidate-count'),String(count));
 await notesFilter.selectOption('all');
 const bounds=graph.locator('input[type=date]');await bounds.first().fill(shock[0].date);await bounds.last().fill(shock[0].date);await graph.getByRole('button',{name:'기간 적용'}).click();assert.equal(await items.count(),0);assert.equal(await types.getAttribute('data-candidate-count'),'0');assert.deepEqual(JSON.parse(await types.getAttribute('data-type-counts')),[]);assert.equal(await p.locator('#edCountRows').textContent(),stats);
 await graph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await types.getAttribute('data-candidate-count'),String(count));assert.equal(await items.count(),20);assert.equal(await linked.locator('[data-graph-linked-record="synthetic-visible-note"]').count(),1);
 await notesFilter.selectOption('active');await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();await p.locator('#evtTab1').click();assert.equal(await linked.locator('[data-graph-linked-record]').count(),0);assert.match(await linked.innerText(),/연구노트 미연결\/미확인/);assert.equal(await notesFilter.isDisabled(),true);assert.equal(await notesFilter.inputValue(),'all');
 await p.locator('#edKind').selectOption('all');const mix=JSON.parse(await types.getAttribute('data-type-counts'));assert.ok(mix.length>1);assert.equal(mix.reduce((n,x)=>n+x[1],0),Number(await summary.getAttribute('data-chart-candidate-count')));await linked.locator('summary').click();const kindFilter=linked.locator('[data-graph-filter=kind]');
 await kindFilter.selectOption('변동폭');
 assert.ok(await items.count()>0);
 assert.ok((await items.evaluateAll(nodes=>nodes.map(n=>n.dataset.eventKind))).every(k=>k==='move'));
 assert.deepEqual(JSON.parse(await types.getAttribute('data-type-counts')),mix);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('746 exact selected-event user annotations and local research number survive export/reopen, no source fabrication',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});
 await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');assert.ok(await p.locator('#edRows button').count()>1);await p.locator('#edRows button').first().click();
 await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('note-fixture');await p.locator('#nbTitle').fill('synthetic candidate');
 await p.locator('#nbAuthorNoteFields > summary').click();await p.locator('#nbNoteKind').selectOption('comment');await p.locator('#nbNoteText').fill('first comment');await p.locator('#nbApply').click();
 assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);const number=await p.locator('[data-notebook-research-number]').getAttribute('data-notebook-research-number');assert.match(number,/^EVR\/NDX\//);assert.equal(await p.locator('#nbOutput [data-notebook-author-note="comment"]').count(),1);assert.match(await p.locator('#nbOutput').innerText(),/근거 0건/);
 await p.locator('#nbNoteKind').selectOption('analysis-opinion');await p.locator('#nbNoteText').fill('independent opinion');await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();await p.locator('#evtTab2').click();await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/불일치/);assert.equal(await p.locator('#nbNoteText').inputValue(),'independent opinion');
 await p.locator('#evtTab1').click();await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);
 for(const k of ['hypothesis','additional-info','question','counter-evidence-claim']){await p.locator('#nbNoteKind').selectOption(k);await p.locator('#nbNoteText').fill('synthetic '+k);await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);}
 assert.equal(await p.locator('#nbOutput [data-notebook-author-note]').count(),6);await p.locator('#nbFrom').selectOption('1');await p.locator('#nbTo').selectOption('6');await p.locator('#nbCompare').click();assert.equal(await p.locator('#nbDiff [data-notebook-author-note]').count(),5);
 await p.locator('#nbAction').selectOption('append');await p.locator('#nbReason').fill('synthetic source');await p.locator('#nbEvidenceId').fill('synthetic-counter');await p.locator('#nbUrl').fill('https://example.org/synthetic');await p.locator('#nbSourceVersion').fill('v1');await p.locator('#nbPublished').fill('2020-04-01T00:00:00Z');await p.locator('#nbStance').selectOption('contradicts');await p.locator('#nbClaim').fill('synthetic contrary source');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);assert.match(await p.locator('#nbOutput').innerText(),/근거 1건/);
 const downloading=p.waitForEvent('download');await p.locator('#nbExport').click();const download=await downloading,bytes=await readFile(await download.path()),packet=JSON.parse(bytes);assert.equal(packet.entries.length,7);assert.ok(packet.entries.slice(0,6).every(e=>e.evidence.length===0&&e.noteRef&&Object.keys(e.noteRef).length===2));assert.equal(packet.entries[6].evidence[0].stance,'contradicts');assert.equal(packet.entries[6].noteRef,undefined);
 await p.locator('#nbConsent').uncheck();assert.equal(await p.locator('#nbOutput [data-notebook-author-note]').count(),0);await p.locator('#nbConsent').check();await p.locator('#nbFile').setInputFiles({name:'notebook.json',mimeType:'application/json',buffer:bytes});await p.locator('#nbRecord').selectOption('note-fixture');assert.equal(await p.locator('[data-notebook-research-number]').getAttribute('data-notebook-research-number'),number);assert.equal(await p.locator('#nbOutput [data-notebook-author-note]').count(),6);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}finally{await browser.close();}
});

test('747 integrated event timeline displays declared risk field and separate actual-input or missing price dates',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edRows button').first().click();
 await p.locator('#evtTab2').click();const [ticker,date,id]=await notebookIdentity(p);assert.equal(ticker,'NDX');await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('timeline-fixture');await p.locator('#nbTitle').fill('synthetic timeline');await p.locator('#nbAuthorNoteFields > summary').click();await p.locator('#nbNoteKind').selectOption('hypothesis');await p.locator('#nbNoteText').fill('synthetic exact date hypothesis');await p.locator('#nbNoteDomain').selectOption('R04');await p.locator('#nbNoteRelatedDate').fill(date);await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);
 await p.locator('#nbNoteKind').selectOption('question');await p.locator('#nbNoteText').fill('synthetic out-of-window question');await p.locator('#nbNoteRelatedDate').fill('2021-01-01');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);
 await p.locator('#nbTimeline > summary').click();const day=p.locator('[data-notebook-timeline-date="'+date+'"]'),missing=p.locator('[data-notebook-timeline-date="2021-01-01"]');assert.equal(await day.locator('[data-timeline-market]').getAttribute('data-timeline-market'),'observed');assert.match(await day.innerText(),/synthetic exact date hypothesis.*위험분야/s);assert.match(await day.innerText(),/기록시각/);assert.equal(await missing.locator('[data-timeline-market]').getAttribute('data-timeline-market'),'missing');assert.match(await missing.innerText(),/synthetic out-of-window question/);assert.match(await p.locator('#nbTimelineStatus').innerText(),/작성자 의견 2건/);
 const sampled=await p.locator('#nbTimelineRows [data-notebook-timeline-date]').count();await p.locator('#nbTimelineAll').check();assert.ok(await p.locator('#nbTimelineRows [data-notebook-timeline-date]').count()>sampled);
 await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();await p.locator('#evtTab2').click();assert.match(await p.locator('#nbTimelineStatus').innerText(),/동일 로컬 기록 없음/);assert.equal(await p.locator('#nbTimelineRows [data-timeline-annotation]').count(),0);
 await p.locator('#evtTab1').click();await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();assert.match(await p.locator('#nbTimelineStatus').innerText(),/작성자 의견 2건/);await p.locator('#nbConsent').uncheck();assert.equal(await p.locator('#nbTimelineRows').innerText(),'');assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}finally{await browser.close();}
});

test('748 selected research links and alias-declared AI content remain local and never auto-request external URL',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 let external=0;await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin){external++;return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('reference-fixture');await p.locator('#nbTitle').fill('synthetic links');await p.locator('#nbAuthorNoteFields > summary').click();await p.locator('#nbNoteKind').selectOption('reference');await p.locator('#nbNoteText').fill('synthetic reference');await p.locator('#nbReferenceType').selectOption('news');await p.locator('#nbReferenceUrl').fill('https://example.org/reference');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);
 const link=p.locator('#nbOutput [data-notebook-reference="news"]');assert.equal(await link.getAttribute('href'),'https://example.org/reference');assert.match(await link.getAttribute('rel'),/noreferrer/);assert.equal(await link.getAttribute('target'),'_blank');
 await p.locator('#nbNoteKind').selectOption('ai-analysis');await p.locator('#nbNoteText').fill('synthetic manual AI result');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/보류/);await p.locator('#nbNoteAuthor').fill('offline-alias');
 await p.locator('#nbEditorLabel').fill('editor-B');
 await p.locator('#nbApply').click();
 assert.equal(await p.locator('#nbEditorLabel').inputValue(),'');
 assert.match(await p.locator('#nbOutput [data-notebook-editors]').textContent(),/작성자 미기록.*변경자 editor-B/);
 assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);assert.match(await p.locator('#nbOutput [data-notebook-author-note="ai-analysis"]').textContent(),/offline-alias.*미인증/);assert.match(await p.locator('#nbOutput').innerText(),/근거 0건/);
 await p.locator('#nbCompare').click();
 const history=p.locator('#nbAnalysisHistory');
 assert.match(await history.innerText(),/offline-alias · 기존 0건 · 추가 1건/);
 await p.locator('#nbTo').selectOption('1');
 assert.equal(await history.count(),0);
 await p.locator('#nbCompare').click();assert.doesNotMatch(await p.locator('#nbDiff').textContent(),/offline-alias/);
 await p.locator('#nbTimeline > summary').click();assert.equal(await p.locator('#nbTimelineRows [data-notebook-reference="news"]').count(),1);assert.equal(external,0);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}finally{await browser.close();}
});

test('749 local attachment exact-event save, byte-exact download and notebook roundtrip without network upload',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 let external=0;await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin){external++;return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();await p.locator('#nbId').fill('file-fixture');await p.locator('#nbTitle').fill('synthetic attachment');await p.locator('#nbAuthorNoteFields > summary').click();await p.locator('#nbNoteKind').selectOption('attachment');await p.locator('#nbNoteText').fill('synthetic graph');
 const bytes=Buffer.from([137,80,78,71,13,10,26,10,1,2]);await p.locator('#nbAttachmentFile').setInputFiles({name:'graph.png',mimeType:'image/png',buffer:bytes});await p.waitForFunction(()=>document.querySelector('#nbAttachmentStatus').textContent.includes('로컬 파일 형식 확인:'));
 await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();await p.locator('#evtTab2').click();await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/불일치/);
 await p.locator('#evtTab1').click();await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/로컬 변경 추가/);assert.match(await p.locator('#nbOutput').innerText(),/근거 0건/);
 await p.locator('#nbOutput details summary').last().click();const download1=p.waitForEvent('download');await p.locator('#nbOutput [data-notebook-attachment="graph.png"]').click();assert.deepEqual(await readFile(await (await download1).path()),bytes);
 const download2=p.waitForEvent('download');await p.locator('#nbExport').click();const saved=await readFile(await (await download2).path());assert.equal(JSON.parse(saved).entries[0].noteRef.attachment.base64,bytes.toString('base64'));
 await p.locator('#nbConsent').uncheck();assert.equal(await p.locator('#nbOutput [data-notebook-attachment]').count(),0);await p.locator('#nbConsent').check();await p.locator('#nbFile').setInputFiles({name:'notebook.json',mimeType:'application/json',buffer:saved});await p.locator('#nbRecord').selectOption('file-fixture');assert.equal(await p.locator('#nbOutput [data-notebook-attachment="graph.png"]').count(),1);
 assert.equal(external,0);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}finally{await browser.close();}
});

test('750 exact-event research progress and explicit completion/reopening preparation retain prior versions',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();
 const [ticker,date,id]=await notebookIdentity(p);await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[{researchId:'progress-fixture',version:1,action:'create',recordedAt:'2024-05-01T00:00:00Z',event:{id,ticker,date},title:'synthetic research',reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/initial',sourceVersion:'v1',publishedAt:'2020-01-01T00:00:00Z',availableAt:null,claim:'synthetic source',stance:'supports'}],relatedId:null}]};
 await p.locator('#nbFile').setInputFiles({name:'notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.locator('#nbRecord').selectOption('progress-fixture');await p.locator('#nbProgress > summary').click();assert.match(await p.locator('#nbProgressStatus').innerText(),/연구 중.*v1/);assert.equal(await p.locator('#nbProgressComplete').isEnabled(),true);
 await p.locator('#nbProgressComplete').click();assert.equal(await p.locator('#nbAction').inputValue(),'complete');assert.match(await p.locator('#nbProgressStatus').innerText(),/연구 중.*v1/);await p.locator('#nbReason').fill('synthetic complete');await p.locator('#nbApply').click();assert.match(await p.locator('#nbProgressStatus').innerText(),/완료 선언.*v2/);assert.equal(await p.locator('#nbProgressReopen').isEnabled(),true);
 await p.locator('#nbProgressReopen').click();assert.equal(await p.locator('#nbAction').inputValue(),'reopen');await p.locator('#nbReason').fill('synthetic reconsideration');await p.locator('#nbApply').click();assert.match(await p.locator('#nbStatus').innerText(),/보류/);assert.match(await p.locator('#nbProgressStatus').innerText(),/완료 선언.*v2/);
 await p.locator('#nbEvidenceId').fill('new-counter');await p.locator('#nbUrl').fill('https://example.org/counter');await p.locator('#nbSourceVersion').fill('v1');await p.locator('#nbPublished').fill('2024-01-01T00:00:00Z');await p.locator('#nbClaim').fill('synthetic contrary source');await p.locator('#nbStance').selectOption('contradicts');await p.locator('#nbApply').click();assert.match(await p.locator('#nbProgressStatus').innerText(),/연구 중.*v3/);assert.match(await p.locator('#nbProgressRows').innerText(),/완료 선언 버전: v2 \/ 재개 버전: v3/);assert.match(await p.locator('#nbProgressRows').innerText(),/독립 검증 0건/);assert.match(await p.locator('#nbProgressRows').innerText(),/모델 반영 없음/);
 await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();await p.locator('#evtTab2').click();assert.match(await p.locator('#nbProgressStatus').innerText(),/기록 없음/);assert.equal(await p.locator('#nbProgressComplete').isDisabled(),true);assert.equal(await p.locator('#nbProgressReopen').isDisabled(),true);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}finally{await browser.close();}
});

test('751 local monthly and quarter event discussion brief filters by KST activity and exports only selected draft',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 let external=0;await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin){external++;return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#evtTab2').click();await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();
 const create=(id,date,recordedAt)=>({researchId:id,version:1,action:'create',recordedAt,event:{id:'event-'+id,ticker:'NDX',date},title:'synthetic '+id,reason:'synthetic',evidence:[],relatedId:null,noteRef:{kind:'question',text:'synthetic question '+id,authorLabel:'private-alias'}});
 const packet={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[create('march','2020-01-01','2024-03-31T14:59:59Z'),create('april','2020-01-02','2024-03-31T15:00:00Z'),create('may','2020-01-03','2024-04-30T15:00:00Z')]};
 await p.locator('#nbFile').setInputFiles({name:'notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.locator('#nbRecord').selectOption('april');
 await p.locator('#evtTab4').click();await p.locator('#nbMeeting > details > summary').click();await p.locator('#nbMeetingMonth').fill('2024-04');assert.match(await p.locator('#nbMeetingStatus').innerText(),/연구 1건/);assert.equal(await p.locator('[data-meeting-research="april"]').count(),1);assert.equal(await p.locator('[data-meeting-research="march"]').count(),0);assert.equal(await p.locator('[data-meeting-research="may"]').count(),0);
 const downloading=p.waitForEvent('download');await p.locator('#nbMeetingExport').click();const txt=await readFile(await (await downloading).path(),'utf8');assert.match(txt,/synthetic question april/);assert.doesNotMatch(txt,/private-alias|synthetic question may|synthetic question march/);await p.locator('#nbMeetingPeriod').selectOption('quarter');assert.match(await p.locator('#nbMeetingStatus').innerText(),/연구 2건/);assert.equal(await p.locator('[data-meeting-research="may"]').count(),1);
 await p.locator('#nbMeetingPeriod').selectOption('day');
 await p.locator('#nbMeetingDay').fill('2024-04-01');
 assert.match(await p.locator('#nbMeetingStatus').innerText(),/일간 브리핑.*연구 1건/);
 await p.locator('#nbMeetingPeriod').selectOption('week');
 assert.match(await p.locator('#nbMeetingStatus').innerText(),/2024-04-01 ~ 2024-04-07.*연구 1건/);
 await p.locator('#nbMeetingPeriod').selectOption('month');
 assert.equal(await p.locator('#nbMeetingMonth').inputValue(),'2024-04');
 await p.locator('#evtTab2').click();await p.locator('#nbConsent').uncheck();await p.locator('#evtTab4').click();assert.equal(await p.locator('#nbMeetingRows').textContent(),'');assert.equal(await p.locator('#nbMeetingExport').isDisabled(),true);assert.equal(external,0);assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}finally{await browser.close();}
});

test('752 local event automatic reference recall includes new author notes and prior declared domain, excludes other candidate',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage();await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edRows button').first().click();await p.locator('#evtTab2').click();const [ticker,date,id]=await notebookIdentity(p);
 await p.locator('#nbStudy > details > summary').click();await p.locator('#nbConsent').check();const make=(researchId,event,kind,text)=>({researchId,version:1,action:'create',recordedAt:'2024-05-01T00:00:00Z',event,title:researchId,reason:'synthetic',evidence:[],relatedId:null,noteRef:{kind,text,domainId:'R04'}});
 const notebook={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[make('prior',{id:'prior',ticker,date:'2001-01-01'},'counter-evidence-claim','synthetic prior counter'),make('selected',{id,ticker,date},'hypothesis','synthetic this hypothesis')]};
 await p.locator('#nbFile').setInputFiles({name:'notebook.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(notebook))});await p.locator('#nbRecord').selectOption('selected');assert.match(await p.locator('#nbReferenceRecallStatus').textContent(),/동일 1건.*공통분야 후보 1건/);assert.match(await p.locator('#nbReferenceRecallRows').textContent(),/synthetic prior counter/);
 const prior=p.locator('[data-prior-candidate="prior"]');assert.equal(await prior.count(),1);await prior.evaluate(n=>{for(let p=n.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});await prior.click();const popup=p.locator('#nbPriorEventDialog');assert.ok(await popup.isVisible());await popup.locator('summary').filter({hasText:/^노트 v1/}).click();assert.match(await popup.innerText(),/synthetic prior counter/);await popup.getByRole('button',{name:'닫기',exact:true}).click();
 await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();await p.locator('#evtTab2').click();assert.equal(await p.locator('#nbReferenceRecallRows').textContent(),'');
 }finally{await c.close();}}finally{await browser.close();}
});

test('753 discovery automatically prepares local initial reports; detail/export and reset stay exact',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block',acceptDownloads:true});try{
 let external=0;await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin){external++;return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage();await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');
 const status=p.locator('#edInitialDraftStatus');assert.ok(Number(await status.getAttribute('data-ready'))>0);assert.equal(await status.getAttribute('data-failed'),'0');assert.ok(await p.locator('#edOverviewRows button[data-initial-draft="ready"]').count()>0);
 await p.locator('#edOverviewRows button').first().click();await p.locator('#edInitialReport > summary').click();const draft=p.locator('#edInitialReportText');const first=await draft.textContent(),title=await p.locator('#edDetailTitle').textContent();assert.match(first,/초기 사건연구보고서/);assert.match(first,/최근 최대 5건 표시.*후속 수익률과 이후 유지 기간/s);assert.match(first,/거래량: 미연결/);assert.match(first,/원인: 자동 외부 확보 없음/);assert.ok(first.includes(title.split(' · ')[0]));assert.ok(first.includes(title.split(' · ').at(-1)));
 const download=p.waitForEvent('download');await p.locator('#edInitialReportExport').click();const d=await download;assert.equal(d.suggestedFilename(),'investlab-initial-event-report.txt');assert.equal(await readFile(await d.path(),'utf8'),first);
 await p.locator('#evtTab1').click();await p.locator('#edRows button').nth(1).click();const second=await draft.textContent();assert.notEqual(second,first);const title2=await p.locator('#edDetailTitle').textContent();assert.ok(second.includes(title2.split(' · ')[0]));
 await p.locator('#evtTab1').click();await p.locator('#edDirection').selectOption('up');assert.equal(await draft.textContent(),'');assert.equal(await p.locator('#edInitialReportExport').isDisabled(),true);assert.equal(external,0);
 }finally{await c.close();}}finally{await browser.close();}
});

test('755 selected event automatically finds local contrasting observed paths and opens exact record popup',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const outside=[],errors=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin){outside.push(u.href);return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 const closes=Array(120).fill(100);for(const [start,dir] of [[10,1],[35,-1],[65,-1]]){closes[start]=95;for(let j=1;j<=5;j++)closes[start+j]=95+dir*j;for(let j=6;j<=10;j++)closes[start+j]=closes[start+5]+(100-closes[start+5])*(j-5)/5;}
 const r=closes.map((close,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close})),fixture={...data,asOf:r.at(-1).date,requestedFrom:r[0].date,series:{NDX:{...data.series.NDX,first:r[0].date,last:r.at(-1).date,count:r.length,rows:r},SPX:{status:'unavailable'}}};
 await p.locator('#file').setInputFiles({name:'synthetic-contrast.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('1');await p.locator('#edDirection').selectOption('down');await p.locator('#edListMonths').selectOption('3');
 const current='EVT-NDX-down-'+r[65].date,older='EVT-NDX-down-'+r[10].date;await p.locator('#edRows tr[data-event-id="'+current+'"] button').click();await p.locator('#edContrastWindow').selectOption('5');
 const status=p.locator('#edContrastStatus');assert.equal(await status.getAttribute('data-contrast-scope'),'all-supplied-move-history');assert.ok(Number(await status.getAttribute('data-contrast-opposite'))>=1);assert.match(await status.textContent(),/선택 사건 하락/);
 const match=p.locator('[data-contrast-event="'+older+'"]');await match.click();const dialog=p.locator('#edContrastDialog');await dialog.waitFor({state:'visible'});assert.match(await dialog.innerText(),/5점 후.*상승|상승.*5점 후/);assert.match(await dialog.innerText(),/연구노트 미연결/);const touch=await dialog.locator('button:visible').evaluateAll(ns=>ns.map(n=>({height:n.getBoundingClientRect().height,font:parseFloat(getComputedStyle(n).fontSize)})));assert.ok(touch.length>=2&&touch.every(x=>x.height>=48&&x.font>=17),JSON.stringify(touch));await dialog.getByRole('button',{name:'이전 사건 심층연구 열기'}).click();assert.ok((await p.locator('#edDetailTitle').textContent()).includes(older));assert.equal(await dialog.count(),0);
 await p.locator('#evtTab1').click();await p.locator('#edDirection').selectOption('up');assert.equal(await p.locator('#edContrastRows').textContent(),'');assert.equal(await p.locator('#edContrastWindow').isDisabled(),true);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

 test('818 optional proposed initial threshold profile applies every selected window per ticker, survives chart scope, and keeps fixed matrix',async()=>{const b=await chromium.launch();try{for(const width of [390,320]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 const fixture=structuredClone(data);fixture.series.SPX={...fixture.series.NDX,ticker:'SPX',source_symbol:'^GSPC'};await p.locator('#file').setInputFiles({name:'synthetic-two-indices.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('#results').waitFor({state:'visible'});
 await p.locator('#edIndex').selectOption('both');await p.locator('#edKind').selectOption('move');await p.locator('#edWindow').selectOption('all');
 const ndx=p.locator('[data-event-threshold-profile="NDX"]'),spx=p.locator('[data-event-threshold-profile="SPX"]');
 const original=await ndx.getAttribute('data-hit-count'),matrix=await p.locator('#edCountRows').textContent();assert.equal(await spx.getAttribute('data-hit-count'),original);
 await p.locator('#edThreshold').selectOption('initial-index-window');assert.equal(await p.locator('#edIndividualThresholds').isVisible(),false);
 assert.match(await ndx.innerText(),/1 관측일 ±3%.*3 관측일 ±4%.*5 관측일 ±5%.*10 관측일 ±7%.*20 관측일 ±10%.*초기 제안값.*최적화·예측 검증 전/);
 assert.match(await spx.innerText(),/1 관측일 ±2%.*3 관측일 ±3%.*5 관측일 ±4%.*10 관측일 ±6%.*20 관측일 ±8%/);
 for(const [symbol,limit] of [['NDX','±3%'],['SPX','±2%']]){
  const study=p.locator('[data-threshold-study="'+symbol+'"]');
  await study.locator('summary').click();
  assert.equal(await study.locator('tbody tr').count(),5);
  assert.equal(await study.locator('tbody tr').first().locator('td').nth(3).innerText(),limit);
 }
 const counts=async()=>[await ndx.getAttribute('data-hit-count'),await spx.getAttribute('data-hit-count')];
 const expected=(thresholds,windows)=>rows.reduce((total,r,i)=>total+windows.filter(w=>i>=w&&Math.abs(100*(r.close/rows[i-w].close-1))+1e-9>=thresholds[w]).length,0);
 const n={1:3,3:4,5:5,10:7,20:10},s={1:2,3:3,5:4,10:6,20:8};
 assert.deepEqual(await counts(),[n,s].map(x=>String(expected(x,[1,3,5,10,20]))));
 for(const w of [1,3,5,10,20]){await p.locator('#edWindow').selectOption(String(w));assert.deepEqual(await counts(),[n,s].map(x=>String(expected(x,[w]))));}
 const single=await counts();await p.locator('#edChartMonths').selectOption('all');assert.deepEqual(await counts(),single);
 assert.equal(await p.locator('#edCountRows').textContent(),matrix);
 await p.locator('#edWindow').selectOption('all');await p.locator('#edThreshold').selectOption('both');assert.deepEqual(await counts(),[original,original]);
 assert.deepEqual(errors,[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}}finally{await b.close();}});

test('824 monthly event shows confirmed 1 and 12 month outcome path, incomplete windows withheld',async()=>{
 const prices=[100,105,110,115,120,125,90,95,100,120,130,132,131,133,134,135,136,137,138,139,140];
 const fixtureRows=Array.from({length:630},(_,i)=>{const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),m=(+date.slice(0,4)-2020)*12+(+date.slice(5,7)-1);return {date,close:prices[m]};}).filter(r=>r.close!==undefined);
 const fixture={...data,asOf:fixtureRows.at(-1).date,requestedFrom:fixtureRows[0].date,series:{NDX:{...data.series.NDX,first:fixtureRows[0].date,last:fixtureRows.at(-1).date,count:fixtureRows.length,rows:fixtureRows},SPX:{status:'unavailable'}}};
 const browser=await chromium.launch();try{for(const width of [320,1280]){const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#edIndex').selectOption('NDX');await p.locator('#edListMonths').selectOption('36');await p.locator('#edKind').selectOption('monthly-ma');
 const monthly=p.locator('[data-reentry="NDX"]');
 await monthly.locator('summary').click();
 await monthly.locator('[data-paired-breaks="1"]').getByText("비교 가능한 공통 사례 없음").waitFor();
 assert.match(await monthly.locator('[data-paired-breaks="1"]').innerText(),/200일선 관측 부족 1건[\s\S]*비교 가능한 공통 사례 없음/);
 const july=monthly.locator('[data-monthly-case="2020-07-31"]');
 assert.match(await july.innerText(),/기간 내 재진입 미확인/);
 await monthly.locator('select').selectOption('3');
 assert.match(await july.innerText(),/재진입 확인 2020-11-01/);
 assert.match(await monthly.locator('[data-false-break-review="3"]').innerText(),/거짓 이탈 검토 후보 1건/);
 assert.match(await july.innerText(),/거짓 이탈 검토 후보/);
 assert.match(await monthly.locator('[data-monthly-recovery="3"]').innerText(),/기간 내 재진입 · 기준가 상회 1건/);
 await monthly.locator('select').selectOption('1');
 assert.doesNotMatch(await july.innerText(),/2020-11-01|거짓 이탈 검토 후보/);
 assert.match(await monthly.locator('[data-false-break-review="1"]').innerText(),/재진입 미확인 1건/);
 await p.locator('#edRows button').filter({hasText:'2020-07-31'}).click();const one=p.locator('#edFollow tr').filter({has:p.locator('td').filter({hasText:/^1개월$/})}),long=p.locator('#edFollow tr').filter({has:p.locator('td').filter({hasText:/^12개월$/})});
 assert.equal(await one.getAttribute('data-follow-direction'),'up');assert.notEqual(await long.getAttribute('data-follow-path'),'unclassified');assert.match(await long.innerText(),/2021-07-31.*확인 2021-08-01/s);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await browser.close();}
});

async function checkPolicyContrast(page,risk){
 await page.locator('#ptStudy > details > summary').click();
 assert.equal(await page.locator('#ptFile').isDisabled(),true);
 await page.locator('#ptConsent').check();const transition={format:'INVESTLAB_POLICY_TRANSITION_LOCAL_V1',events:[{id:'earlier-hold',kind:'hold',publishedAt:rows[5].date+'T19:00:00Z',decisionAt:null,sourceUrl:'https://example.org/earlier',preCloseDate:rows[4].date,firstAffectedDate:rows[5].date},{id:'synthetic-hold',kind:'hold',publishedAt:rows[20].date+'T19:00:00Z',decisionAt:null,sourceUrl:'https://example.org/synthetic',preCloseDate:rows[19].date,firstAffectedDate:rows[20].date}]};
 transition.marketSigns=['NDX','SPX'].map(ticker=>({eventId:'synthetic-hold',ticker,metric:'advancing-share-pct',from:rows[9].date,to:rows[19].date,before:40,after:55,availableAt:rows[19].date+'T23:00:00Z',firstAvailableVerified:true,sourceRef:'synthetic breadth'}));
 await page.locator('#ptFile').setInputFiles({name:'synthetic-transition.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(transition))});
 await page.waitForFunction(()=>document.querySelectorAll('#ptRows tr').length===2);
 assert.match(await page.locator('#ptStatus').innerText(),/실증 미검증/);
 const cohort=page.locator('#ptCohorts [data-kind="hold"]');
 await cohort.locator(':scope > summary').click();
 const signs=cohort.locator('[data-sign-review]');
 await signs.locator(':scope > summary').click();
 assert.match(await signs.innerText(),/징후 미확인 1건.*징후 있음 · 1건/s);
 await signs.getByLabel('징후').selectOption('breadth');
 assert.match(await signs.innerText(),/징후 미확인 1건.*징후 있음 · 1건/s);
 await signs.getByLabel('징후').selectOption('credit');
 assert.match(await signs.innerText(),/징후 미확인 2건/);
 await signs.getByLabel('징후').selectOption('volatility');
 assert.match(await signs.innerText(),/징후 미확인 2건/);
 await signs.getByLabel('표본').selectOption('fixed');
 assert.match(await signs.innerText(),/중첩 제외 1건.*징후 미확인 1건.*차이 계산 보류/s);
 await signs.getByLabel('후속 관측').selectOption('60');
 await signs.locator(':scope > summary').click();
 assert.match(await cohort.locator('[data-period="5"]').innerText(),/기간별 · 2건.*60회 공통 · 1건/s);
 assert.match(await cohort.locator('[data-period="20"]').innerText(),/중첩 제외 1건.*synthetic-hold 제외/s);
 await page.getByRole('button',{name:'synthetic-hold',exact:true}).click();
 assert.match(await page.locator('#ptDetail').innerText(),/earlier-hold/);
 assert.match(await page.locator('#ptPriorCohorts').innerText(),/5회 · 채택 1건.*10회 · 채택 1건.*20회 · 채택 0건.*60회 · 채택 0건/s);
 assert.doesNotMatch(await page.locator('#ptPriorCohorts').innerText(),/synthetic-hold/);
 const prior=page.locator('#ptPriorCohorts [data-sign-review]');
 await prior.locator(':scope > summary').click();
 assert.match(await prior.innerText(),/징후 미확인 1건.*earlier-hold/s);
 await prior.getByLabel('표본').selectOption('fixed');
 assert.match(await prior.innerText(),/후속 미확보 1건.*징후 미확인 0건.*차이 계산 보류/s);
 await prior.getByLabel('징후').selectOption('volatility');
 await prior.getByLabel('후속 관측').selectOption('20');
 assert.doesNotMatch(await prior.innerText(),/synthetic-hold/);
 await prior.locator(':scope > summary').click();
 await page.locator('#ptDetail > details > summary').click();
 assert.match(await page.locator('#ptDetail > details').innerText(),/5 관측일/);
 assert.doesNotMatch(await page.locator('#ptDetail > details').innerText(),/20 관측일/);
 assert.equal(await page.locator('#ptDetail tbody tr').count(),4);
 assert.match(await page.locator('#ptDetail thead').innerText(),/반등 경로/);
 assert.match(await page.locator('#ptDetail tbody').innerText(),/후보 미충족|기준가 하회|종료일 최초 확인|혼합|기간 미확보/);
 assert.match(await page.locator('#ptDetail').innerText(),/실제 결정 미확인/);const pe=(id,assessment,availableAt)=>({id,eventId:'synthetic-hold',category:'statement',publishedAt:rows[20].date+'T10:00:00Z',availableAt,firstAvailableVerified:true,source:'fixture-policy',evidenceRef:'fixture-'+id,assessment});
 await page.locator('#ptEvConsent').check();
 await page.locator('#ptEvFile').setInputFiles({name:'policy-evidence.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_POLICY_TRANSITION_EVIDENCE_LOCAL_V1',records:[{...pe('credit','supports',rows[20].date+'T13:00:00Z'),category:'credit'},pe('a','supports',rows[20].date+'T11:00:00Z'),pe('b','counter',rows[20].date+'T12:00:00Z'),pe('late','supports',rows[20].date+'T19:00:00Z')]}))});
 await page.locator('#ptEvDetail tr').first().waitFor({state:'visible'});
 assert.match(await page.locator('#ptEvRows tr').first().innerText(),/상충 선언/);
 assert.equal(await page.locator('#ptEvDetail tr').count(),3);
 await page.locator('#ptEvFlow summary').first().click();
 assert.match(await page.locator('#ptEvFlow').innerText(),/선행 1회 · 동시 0회 · 후행 0회 · 결측 1회 · 시차 중앙값 2.00시간/);
 assert.match(await page.locator('#ptEvFlow').innerText(),/가용 시점 2개 · 동시 상충 0회 · 연속 시점 방향 반전 1회.*결정 전 여부 보류/s);
 assert.doesNotMatch(await page.locator('#ptEvFlow').innerText(),/T19:00/);
 assert.doesNotMatch(await page.locator('#ptEvDetail').innerText(),/fixture-late/);
 await page.locator('#ptEvClear').click();
 assert.equal(await page.locator('#ptEvDetail tr').count(),0);
 assert.equal(await page.locator('#ptEvFlow').textContent(),'');
 assert.equal(await page.locator('#ptEvFile').isDisabled(),true);
 await page.locator('#pcStudy summary').click();
 await page.locator('#pcId').fill('synthetic-research');
 await page.locator('#pcVersion').fill('v1');
 await page.locator('#pcDate').fill('2020-04-25');
 await page.locator('#pcCutoff').fill('2020-04-29T20:00:00Z');
 await page.locator('#pcChoose input[value="synthetic-hold"]').check();
 await page.locator('#pcConsent').check();
 await page.locator('#pcFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(risk))});
 await page.waitForFunction(()=>document.querySelector('#pcStatus').textContent.includes('파일 선택'));
 await page.locator('#pcRun').click();
 assert.match(await page.locator('#pcStatus').innerText(),/현재 기준점 미검증/);
 assert.equal(await page.locator('#pcOutput table:not([data-policy-price]) tr').count(),11);
 assert.equal(await page.locator('#pcOutput table[data-policy-price] tbody tr').count(),2);
 assert.match(await page.locator('#pcOutput').innerText(),/동일 3 제공 관측 간격/);
 assert.equal(await page.locator('[data-policy-prior-through]').getAttribute('data-policy-prior-through'),'2020-04-25T03:59:59.999Z');
 assert.match(await page.locator('[data-policy-disjoint]').innerText(),/동일 경과 비중첩/);
 assert.match(await page.locator('#pcOutput').innerText(),/과거와 비교 · 기준일 전.*과거와 비교 · 사후/s);
 assert.match(await page.locator('#pcOutput').innerText(),/혼합·기타 가설/);const policyDownload=page.waitForEvent('download');
 await page.locator('#pcExport').click();const policyFile=await policyDownload;const ref=JSON.parse(await readFile(await policyFile.path(),'utf8'));
 assert.equal(ref.researchId,'synthetic-research');
 assert.deepEqual(ref.caseIds,['synthetic-hold']);
 assert.equal(Object.keys(ref).length,7);
 const backdrop=page.locator('#pcBackdrop');
 await backdrop.locator(':scope > summary').click();
 const paste=backdrop.locator('textarea');
 await paste.fill(['CPI\t2019-12-31\t2\t2020-01-10T17:00:00Z\t2020-01-10T18:00:00Z\tfixture\tv1','CPI\t2020-03-31\t3.5\t2020-04-10T17:00:00Z\t2020-04-10T18:00:00Z\tfixture\tv1'].join('\n'));
 await backdrop.getByRole('button',{name:'추가 자료 대조'}).click();
 assert.match(await backdrop.innerText(),/기준일 전 − 과거 1.5%p/);
 await paste.fill('invalid');assert.equal(await backdrop.locator('details').count(),0);
 await backdrop.getByRole('button',{name:'추가 자료 대조'}).click();
 assert.match(await backdrop.innerText(),/1행/);
 await backdrop.getByRole('button',{name:'입력과 결과 지우기'}).click();
 assert.equal(await paste.inputValue(),'');
 await backdrop.locator(':scope > summary').click();
 const attach=page.locator('#pcPatternLink');
 await attach.locator('summary').click();
 const source=patternLink(ref,rows[5].date,rows[20].date,rows[25].date,rows[75].date);
 await attach.locator('input').setInputFiles({name:'link.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(source))});
 await attach.getByText(/일치 · synthetic-hold/).waitFor({timeout:6000});
 const studyDownload=page.waitForEvent('download');
 await attach.locator('button').click();
 const study=JSON.parse(await readFile(await (await studyDownload).path(),'utf8'));
 assert.deepEqual(study.link,source);assert.deepEqual(study.reference,ref);

 await page.locator('#ptConsent').uncheck();
 assert.equal(await page.locator('#ptRows tr').count(),0);
 assert.equal(await page.locator('#ptCohorts').textContent(),'');
 assert.equal(await page.locator('#pcOutput').innerText(),'');
 assert.equal(await page.locator('#pcExport').isDisabled(),true);
 assert.equal(await page.locator('#ptDetail').innerText(),'');
 assert.equal(await page.locator('#ptFile').isDisabled(),true);
}

test('policy transition compares pre-base and later evidence and clears on withdrawal',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#evtTab3').click();
 const riskRow=(date,value,release=date)=>({seriesId:'I10',sourceId:'fixture',versionId:'v1',value,observationDate:date,publishedAt:release+'T12:00:00Z',availableAt:release+'T12:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true});
const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'fixture',unit:'points',maxAgeDays:365}],records:[riskRow('2019-12-01',10),riskRow('2019-12-15',20),riskRow('2020-12-01',999)]};
 await checkPolicyContrast(page,risk);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});

test('24-30 notebook target and complete path rendering',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#results').waitFor({state:'visible'});
 assert.equal(await page.locator('#edScopeMonths').inputValue(),'36');assert.equal(await page.locator('#edChartMonths').inputValue(),'3');assert.equal(await page.locator('#edListMonths').inputValue(),'1');
 await page.locator('#evtTab2').click();
 if(!await page.locator("#nbConsent").isVisible())await page.locator("#nbStudy > details > summary").click({timeout:5000});
 await page.locator('#nbConsent').check();
 const [notebook,bundle]=eventContributionFixture();
 const load=(id,value)=>page.locator('#'+id).setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
 await load('nbFile',notebook);
 await page.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('변경 3개'));
 await page.locator('#nbContributionFile').locator('xpath=ancestor::details[1]/summary').click();
 const out=page.locator('#nbContributionOutput');
 await load('nbContributionFile',bundle);
 await page.waitForFunction(()=>document.querySelector('#nbContributionOutput').textContent.includes('전체 경로 MAE'));
 assert.match(await out.innerText(),/4.50 → 1.50%p/);
 await out.locator('summary').click();
 assert.match(await out.innerText(),/계획점 모두 비교 2[/]2/);
 assert.equal(await out.evaluate(e=>e.scrollWidth>e.clientWidth+4),false);
 assert.match(await out.innerText(),/심층연구 연결 v2 · 후속 관측 v3/);
 bundle.forecast.forecasts[1].points[0].value=80;
 await load('nbContributionFile',bundle);
 await page.waitForFunction(()=>document.querySelector('#nbContributionOutput').textContent.includes('목표일과 반대로 변화'),null,{timeout:6000});
 assert.match(await out.textContent(),/목표일·전체 경로 개선 여부 상충 1건/);
 bundle.forecast.forecasts[1].points.shift();
 await load('nbContributionFile',bundle);
 await page.waitForFunction(()=>document.querySelector('#nbContributionOutput').textContent.includes('전체 경로 비교 보류'));
 assert.match(await out.innerText(),/목표일 MAE 5.00 → 2.00%p/);
 assert.doesNotMatch(await out.textContent(),/4.50 → 1.50|목표일과 반대로 변화/);
 assert.match(await out.innerText(),/첫 경로 누락 2024-01-05 · 지표 추가 예측/);
 bundle.links[0].processNotebookVersion=1;
 bundle.forecast.forecasts.pop();
 await load('nbContributionFile',bundle);
 await page.waitForFunction(()=>document.querySelector('#nbContributionOutput').textContent.includes('후속 관측이 참조한 심층연구 v2'));
 assert.match(await out.innerText(),/연결 보류 1건 · 기간별 첫 사유 · 버전 불일치 1건/);
 assert.match(await out.innerText(),/비교 예측 누락.*v1 .해당 유형 없음.*v3 .확인/);
 assert.doesNotMatch(await out.textContent(),/MAE|첫 경로 누락/);
 assert.equal(await out.evaluate(e=>e.scrollWidth>e.clientWidth+4),false);
 bundle.links=[];
 await load('nbContributionFile',bundle);
 await page.waitForFunction(()=>document.querySelector('#nbContributionOutput').textContent.includes('기간별 첫 사유 · 연결 없음 1건'));
 assert.doesNotMatch(await out.textContent(),/MAE/);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});

async function checkMacroCredit(page){
 const macroDates=['2020-01-02','2020-02-03'],macroUnits={I06:'percent',I07:'percent',I08:'percent',I13:'percent',I18:'percent',I20:'index-points','index-close':'index-points','inflation-yoy':'percent','cdx-ig':'bp'},macroCore={I06:[5,4.75],I07:[4.8,4],I08:[4.9,4.16],I13:[3,2],I18:[4,3.9],I20:[100,101]},macroExtra={'index-close':[7000,6700],'inflation-yoy':[3,2.5],'cdx-ig':[70,81]},macroBind=o=>Object.keys(o).map(seriesId=>({seriesId,sourceId:'synthetic-'+seriesId,unit:macroUnits[seriesId],maxAgeDays:40})),macroRecords=o=>Object.entries(o).flatMap(([seriesId,values])=>values.map((value,i)=>({seriesId,sourceId:'synthetic-'+seriesId,versionId:'v'+i,value,observationDate:macroDates[i],publishedAt:macroDates[i]+'T10:00:00Z',availableAt:macroDates[i]+'T11:00:00Z',evidenceRef:'synthetic',firstAvailableVerified:true})));const macroPacket={format:'INVESTLAB_MACRO_CREDIT_LOCAL_V1',ticker:'SPX',from:macroDates[0]+'T23:00:00Z',to:macroDates[1]+'T23:00:00Z',risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:macroBind(macroCore),records:macroRecords(macroCore)},extras:{bindings:macroBind(macroExtra),records:macroRecords(macroExtra)},thresholds:{spreadBp:16,indexBelow:6800,cdxAboveBp:80}};macroPacket.followupAt='2020-02-04T23:00:00Z';
 macroPacket.extras.records.push({...macroPacket.extras.records[1],versionId:'later',observationDate:'2020-02-04',publishedAt:'2020-02-04T10:00:00Z',availableAt:'2020-02-04T11:00:00Z',value:7370});
 await page.locator('#maCreditFile').setInputFiles({name:'synthetic-macro.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(macroPacket))});await page.waitForFunction(()=>document.querySelector('#maCreditStatus').textContent.includes('자동 반영 없음'));assert.match(await page.locator('#maCreditOutput').innerText(),/세 조건 모두 충족: 충족/);assert.match(await page.locator('#maCreditOutput').innerText(),/기준금리 인하 · 물가 안정 가설 · 충족/);assert.match(await page.locator('#maCreditOutput').innerText(),/기준금리 인하 · 경기 위축 가설 · 미충족/);assert.match(await page.locator('#maCreditOutput').innerText(),/복합 판정 미충족 → 충족 · 충족 전환/);
 assert.match(await page.locator('#maCreditOutput').innerText(),/10년물 -74 bp − 2년물 .-80 bp. = 6 bp/);
 assert.match(await page.locator('#maCreditOutput').innerText(),/연착륙 가설 · 충족/);
 assert.match(await page.locator('#maCreditOutput').innerText(),/후속 지수 수익률 10%/);
 macroPacket.extras.records=macroPacket.extras.records.filter(r=>r.seriesId!=='cdx-ig');await page.locator('#maCreditFile').setInputFiles({name:'missing-cdx.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(macroPacket))});await page.waitForFunction(()=>document.querySelector('#maCreditOutput').textContent.includes('세 조건 모두 충족: 미확인'));assert.match(await page.locator('#maCreditOutput').innerText(),/복합 판정 미확인 → 미확인/);
 assert.doesNotMatch(await page.locator('#maCreditOutput').innerText(),/복합 판정 미충족 → 충족/);
 await page.locator('#maCreditConsent').uncheck();assert.equal(await page.locator('#maCreditOutput').innerText(),'');await page.locator('#macroCredit > details > summary').click();
}
test('macro credit transitions and reset',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 assert.equal(await page.locator('#results').isHidden(),true);
 await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#results').waitFor({state:'visible'});
 await page.locator('#evtTab3').click();
 await page.locator('#macroCredit summary').first().click();
 await page.locator('#maCreditConsent').check();
 await checkMacroCredit(page);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});

import './phase2-peak-approach.browser.test.mjs';

test('23-75 explicit Fed links survive a real download and reload with two same-day records',async()=>{
 const b=await chromium.launch();
 try{for(const width of [320,1280]){
  const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
   const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(8000);
   await p.goto(root+'market-inflection-research.html');await p.locator('#evtTab2').click();
   await p.locator('#nbStudy > details > summary').click();
   const entries=['statement','projection'].map(id=>({researchId:id,version:1,action:'create',
    recordedAt:'2024-04-01T00:00:00Z',event:{id:'event-'+id,ticker:'NDX',date:'2023-09-20'},
    title:'synthetic '+id,reason:'synthetic',evidence:[{id:'initial',domainId:'R04',sourceUrl:'https://example.org/'+id,
    sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,claim:'synthetic',stance:'supports'}],relatedId:null}));
   const load=async buffer=>{
    await p.locator('#nbConsent').check();
    await p.locator('#nbFile').setInputFiles({name:'events.json',mimeType:'application/json',buffer});
    await p.waitForFunction(()=>document.querySelector('#nbSummary').textContent.includes('연구 2건'));
   };
   await load(Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries})));
   const ids=['FRB/monetary20230920a','FRB/fomcprojtabl20230920'];
   const linked=p.locator('#nbOutput [data-linked-source]');
   for(const [i,x] of entries.entries()){
    await p.locator('#nbRecord').selectOption(x.researchId);
    assert.equal(await linked.getAttribute('data-linked-source'),'');
    const d=p.locator('#nbOutput [data-event-sources] details').filter({hasText:ids[i]});
    await d.locator('summary').click();await d.locator('button').click();
    assert.equal(await linked.getAttribute('data-linked-source'),ids[i]);
   }
   const saved=p.waitForEvent('download');await p.locator('#nbExport').click();
   const buffer=await readFile(await (await saved).path());
   assert.deepEqual(JSON.parse(buffer).entries.slice(0,2),entries);
   await p.locator('#nbConsent').uncheck();assert.equal(await linked.count(),0);
   await load(buffer);
   for(const [i,x] of entries.entries()){
    await p.locator('#nbRecord').selectOption(x.researchId);
    assert.equal(await linked.getAttribute('data-linked-source'),ids[i]);
    await p.locator('#nbCompare').click();
    assert.ok((await p.locator('#nbDiff').textContent()).includes(ids[i]));
   }
   const register=p.locator('#nbRegister');
   await register.locator('summary').click();
   const downloading=p.waitForEvent('download');
   await register.getByText('번호 대장과 연구노트 저장').click();
   const copy=await readFile(await (await downloading).path());
   const numbers=JSON.parse(copy).numbers;
   assert.equal(new Set(numbers.map(x=>x.number)).size,2);
   await p.locator('#nbConsent').uncheck();
   assert.equal(await register.count(),0);
   await load(copy);
   await register.locator('summary').click();
   await register.locator('input[type=search]').fill(numbers[1].number);
   await register.locator('button').filter({hasText:numbers[1].number}).click();
   assert.equal(await p.locator('#nbRecord').inputValue(),'projection');
   const box=p.locator('#nbOutput [data-event-sources]');
   await box.locator('summary').click();await box.getByText('이 연결 해제').click();
   assert.equal(await linked.getAttribute('data-linked-source'),'');
   await register.locator('summary').click();
   const compare=buffer=>register.locator('input[type=file]').setInputFiles({name:'previous.json',mimeType:'application/json',buffer});
   await compare(copy);
   await register.getByText('이전 판본 유지 확인').waitFor();
   assert.match(await register.innerText(),/이력 추가 · 이전 2 \/ 현재 3/);
   const altered=JSON.parse(copy);altered.numbers[0].number='other';
   await compare(Buffer.from(JSON.stringify(altered)));
   await register.getByText(/대조 보류/).waitFor();
   await p.locator('#nbRecord').selectOption('statement');
   assert.equal(await linked.getAttribute('data-linked-source'),ids[0]);
   assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});

test('25-50 reuse current public event dates in the same tab without export, refetch or private fallback',async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:390,height:850},hasTouch:true});
  await page.clock.setFixedTime(new Date('2020-04-30T03:00:00Z'));
  let reads=0;
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==new URL(root).origin||route.request().method()!=='GET')return route.abort();
   if(url.pathname==='/research/public-price-history.json'){
    reads++;
    return route.fulfill({json:data});
   }
   const f=path.resolve(site,url.pathname.slice(1));
   if(!f.startsWith(site+path.sep))return route.abort();
   try{return await route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':'text/javascript'});}
   catch{return route.fulfill({status:404,body:'not found'});}
  });
  page.setDefaultTimeout(8000);
  await page.goto(root+'market-inflection-research.html');
  await page.waitForFunction(()=>!document.getElementById('exportAnchors').disabled);
  const open=async()=>{
   await page.locator('#commonAlertOpen').click();
   await page.locator('#caEventReview > summary').click();
  };
  await open();
  const current=page.locator('#ceCurrent'),consent=page.locator('#ceConsent');
  assert.equal(await current.isDisabled(),true);
  await consent.check();
  await current.click();
  assert.match(await page.locator('#ceStatus').innerText(),/현재 11번 자료.*NDX.*연구 후보 0건/);
  await page.locator('#ceDays').selectOption('30');
  assert.match(await page.locator('#ceStatus').innerText(),/연구 후보 1건 · 실제 알림 없음/);
  assert.match(await page.locator('#ceResults').innerText(),/2020-04-10/);
  assert.equal(await page.locator('#ceFiles').inputValue(),'');
  assert.equal(await page.locator('#ceResearchEvent option').count(),1);
  await consent.uncheck();
  assert.equal(await page.locator('#ceResults').textContent(),'');
  assert.equal(await page.locator('#ceResearchEvent option').count(),0);
  await consent.check();
  await current.click();
  await page.locator('#mode').evaluate(el=>{el.value='surge';el.dispatchEvent(new Event('change'));});
  assert.equal(await page.locator('#ceResults').textContent(),'');
  assert.match(await current.textContent(),/상승/);
  await page.keyboard.press('Escape');
  await page.locator('#commonAlertDialog').waitFor({state:'detached'});
  await page.locator('#ticker').evaluate(el=>{el.value='SPX';el.dispatchEvent(new Event('change'));});
  await open();
  assert.equal(await current.isHidden(),true);
  assert.equal(await consent.isChecked(),false);
  assert.equal(reads,1);
 }finally{await browser.close();}
});
