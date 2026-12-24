import {storedReleaseFixture,storedReleaseCategoryFixture} from './fixtures/stored-release-display-fixture.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:100+i}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('overview distinguishes real fixed research from optional fixture prices and absent forecasts',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));const reads=[];
 page.on('request',req=>{const path=new URL(req.url()).pathname;if(path.endsWith('model-review.json')||path.endsWith('macro-research-summary.json'))reads.push(path.split('/').at(-1));});
 await page.goto(root+'market-research-overview.html');
 await page.waitForFunction(()=>document.querySelector('#usFiveStatus').textContent.includes('5개 지표 준비 현황'));assert.equal(await page.locator('#usFiveRows details').count(),5);assert.match(await page.locator('#usFiveStatus').innerText(),/실제 수치\/검증된 위험수준 미연결/);assert.match(await page.locator('[data-metric="US-MON-02"] summary').innerText(),/직접 H.6 322개월 기술검토/);await page.locator('[data-metric="US-MON-02"] summary').click();assert.match(await page.locator('[data-metric="US-MON-02"] .us-five-receipt').innerText(),/2026-12-22 발표본.*17행.*1건 일치.*최초 이용 가능 시각 미확인/);assert.match(await page.locator('[data-metric="US-MON-02"]').innerText(),/최근 3년 36개.*최초 공개시각 증거 아님/);await page.locator('[data-metric="US-MON-02"] summary').click();assert.match(await page.locator('[data-metric="US-MON-04"] summary').innerText(),/동일 엑셀 2개 확인/);assert.match(await page.locator('[data-metric="US-MON-05"] summary').innerText(),/12월 21일 기준 ES·NQ 2행 저장 대조/);await page.locator('[data-metric="US-MON-05"] summary').press('Enter');
 assert.match(await page.locator('#usFiveStatus').innerText(),/반복 수집 승인 범위.*수집 실행 안 함/);
 assert.match(await page.locator('[data-metric="US-MON-05"] .us-five-receipt').innerText(),/증감 8항목 확인.*최초 이용 가능 시각 미확인/);
 assert.match(await page.locator('[data-metric="US-MON-05"] .us-five-receipt').innerText(),/2026-12-23 15:30 ET.*실측 아님/);
 await page.locator('[data-metric="US-MON-02"] summary').click();assert.match(await page.locator('[data-metric="US-MON-02"] .us-five-receipt').innerText(),/2026-12-22 13:00 ET.*실측 아님/);await page.locator('[data-metric="US-MON-02"] summary').click();
 for(const [id,pattern] of [['US-MON-01',/복제 제한.*수집·저장 보류/],['US-MON-04',/자동 수집·DB 구축 금지.*Supabase 저장 보류/]]){const detail=page.locator('[data-metric="'+id+'"]');await detail.locator('summary').click();assert.match(await detail.locator('.us-five-policy').innerText(),pattern);await detail.locator('summary').click();}

 if(width===390){
  await page.locator('#storedReleaseReview summary').click();
  assert.equal(await page.locator('#storedReleaseFile').isDisabled(),true);
  await page.locator('#storedReleaseConsent').check();
  await page.locator('#storedReleaseFile').setInputFiles({name:'synthetic-release.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(storedReleaseFixture()))});
  await page.locator('[data-m2-month="2025-07"]').waitFor();
  assert.equal(await page.locator('#storedReleaseResult [data-m2-month]').count(),17);
  assert.equal(await page.locator('#storedReleaseResult [data-tff-contract]').count(),8);
  assert.match(await page.locator('[data-m2-month="2025-07"]').innerText(),/101\.0.*100\.0/s);
  await page.locator('#storedM2HistoryMonth').selectOption('2025-07');
  assert.equal(await page.locator('[data-m2-history-release]').count(),2);
  assert.match(await page.locator('[data-m2-history-release="2026-12-22"]').innerText(),/101\.0.*값 변경/s);
  await page.locator('#storedM2Edition').selectOption('2026-11-24');
  assert.equal(await page.locator('#storedM2HistoryMonth').inputValue(),'2025-07');
  assert.equal(await page.locator('[data-m2-history-release]').count(),1);
  assert.equal(await page.locator('[data-m2-month="2026-11"]').count(),0);
  assert.equal(await page.locator('#storedM2HistoryMonth option[value="2026-11"]').count(),0);
  assert.match(await page.locator('[data-m2-month="2025-07"]').innerText(),/100\.0.*보관 이력 없음/s);
  await page.locator('#storedM2Edition').selectOption('2026-12-22');
  await page.locator('#storedM2HistoryMonth').selectOption('2025-06');
  assert.equal(await page.locator('[data-m2-month="2025-06"]').count(),0);
  assert.equal(await page.locator('[data-m2-history-release]').count(),1);
  assert.match(await page.locator('#storedM2History').innerText(),/2025-06.*2026-11-24/s);
  assert.match(await page.locator('#storedM2History').innerText(),/실제 최초 발표값으로 인증되지 않았습니다/);
  assert.match(await page.locator('#storedReleaseStatus').innerText(),/최초 공개 시각 미확인.*모델 연결 없음/);
  assert.equal(await page.locator('#marketRiskState').innerText(),'판단 보류');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
  await page.locator('#storedReleaseConsent').uncheck();
  assert.equal(await page.locator('#storedReleaseResult > section').count(),0);
  assert.equal(await page.locator('#storedReleaseServer').isDisabled(),true);
  const synthetic=storedReleaseFixture().map((doc,i)=>({...doc,document_key:['board_h6_releases_202312_202611','board_h6_releases_20261222_fixture','tff_release_20261216_fixture','tff_release_20261221_fixture'][i]}));
  synthetic.push(storedReleaseCategoryFixture(synthetic));
  await page.evaluate(docs=>{
   localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_synthetic'}));
   localStorage.setItem('investlab_shared_data_auth_v1','synthetic');
   window.syntheticReleaseReads=0;
   window.supabase={createClient:()=>({
    auth:{getUser:async()=>({data:{user:{id:'synthetic-owner'}},error:null}),onAuthStateChange:fn=>{window.syntheticReleaseAuth=fn;return {data:{subscription:{unsubscribe(){}}}};}},
    from:()=>{const query={select:()=>query,eq:()=>query,like:()=>query,limit:async()=>({data:[docs[window.syntheticReleaseReads++]],error:null})};return query;}
   })};
  },synthetic);
  await page.locator('#storedReleaseConsent').check();
  await page.locator('#storedReleaseServer').click();
  await page.waitForFunction(()=>document.querySelector('#storedReleaseStatus').textContent.includes('본인 TEST 계정 보관값 대조'));
  assert.equal(await page.locator('#storedReleaseResult [data-m2-month]').count(),17);
  assert.equal(await page.locator('#storedReleaseResult [data-tff-contract]').count(),8);
  assert.equal(await page.evaluate(()=>window.syntheticReleaseReads),5);
  assert.equal(await page.locator('[data-tff-category]').count(),10);
  assert.match(await page.locator('[data-tff-category]').first().innerText(),/헤지 여부는 미확인/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
  await page.evaluate(()=>window.syntheticReleaseAuth('SIGNED_OUT',null));
  assert.equal(await page.locator('#storedReleaseResult > section').count(),0);
  await page.locator('#storedReleaseConsent').uncheck();
  await page.evaluate(()=>{localStorage.removeItem('investlab_shared_data_connection_v1');localStorage.removeItem('investlab_shared_data_auth_v1');delete window.supabase;});

  await page.locator('#storedReleaseReview summary').click();
 }
 assert.equal(await page.locator('#usFiveRows .us-five-policy').count(),5);
 assert.doesNotMatch(await page.locator('#usFiveRows').textContent(),/새 수집 별도 승인 필요/);
 assert.match(await page.locator('[data-metric="US-MON-05"]').innerText(),/현물 순매수액이나 일별 거래가 아닙니다/);assert.match(await page.locator('[data-metric="US-MON-05"]').innerText(),/CFTC TFF ES·NQ/);assert.match(await page.locator('[data-metric="US-MON-05"]').innerText(),/13F 수집 제외/);await page.locator('[data-metric="US-MON-05"] summary').press('Enter');assert.equal(await page.locator('#marketRiskState').innerText(),'판단 보류');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);

 assert.equal(await page.getByRole('button',{name:/분석 조건.*저장|분석 결과.*저장|저장 기록 불러오기/}).count(),0);assert.equal(await page.locator('#historyRows,#coverageRows').count(),0);
 assert.deepEqual(reads,[]);
 await page.locator('#openHistoricalEvidence').click();
 await page.waitForURL('**/model-review.html#fixedHistoricalEvidence');
 await page.locator('#historyRows tr').last().waitFor();
 assert.deepEqual(reads.sort(),['macro-research-summary.json','model-review.json']);
 assert.equal(await page.locator('#historyRows tr').count(),2);assert.match(await page.locator('#historyRows').innerText(),/나스닥100 \(NDX\)\s+87\s+0 \/ 8/);assert.match(await page.locator('#coverageRows').innerText(),/5032/);assert.match(await page.locator('#historyRows').innerText(),/S&P500 \(SPX\)/);
 if(width===390){
  await page.route('**/macro-research-summary.json',r=>r.fulfill({status:404,body:'missing'}),{times:1});
  await page.reload();
  await page.locator('#historicalStatus').filter({hasText:'확인 불가'}).waitFor({timeout:5000});
  assert.equal(await page.locator('#coverageRows tr,#historyRows tr').count(),0);
  assert.equal(await page.locator('#pair').isEnabled(),true);
  assert.match(await page.locator('#historicalStatus').innerText(),/화면 확인 실패.*한국시간/);
  reads.length=0;
  await page.route('**/macro-research-summary.json',r=>r.fulfill({status:503,body:'busy'}),{times:1});
  await page.reload();
  await page.locator('#historyRows tr').last().waitFor({timeout:5000});
  assert.deepEqual(reads.sort(),['macro-research-summary.json','macro-research-summary.json','model-review.json']);
 }
 await page.goto(root+'market-research-overview.html');
 const dates=page.locator('#overviewDataDates'),analysisTime=page.locator('#overviewAnalysisTime');
 assert.equal(await dates.innerText(),'미확인');
 assert.equal(await analysisTime.innerText(),'미확인');
 assert.match(await page.locator('#obsNDX').innerText(),/미확인/);assert.equal(await page.locator('#chartNDX svg').count(),0);
 await page.locator('#loadPrices').click();await page.waitForFunction(()=>document.querySelector('#observationStatus').textContent.includes('미게시'));
 await page.locator('#priceFile').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.locator('#chartNDX svg').waitFor();
 assert.match(await dates.innerText(),/로컬 입력.*나스닥100.*2020-04-29.*S&P500.*미확인/);
 assert.equal(await analysisTime.innerText(),'미확인');
 assert.match(await page.locator('#obsNDX').innerText(),/관측 기준일 2020-04-29 · 219/);assert.match(await page.locator('#obsNDX').innerText(),/1관측일 \+0\.46% · 2020-04-28 ~ 2020-04-29/);assert.match(await page.locator('#obsNDX').innerText(),/1주 \(5관측일\) \+2\.34% · 2020-04-24 ~ 2020-04-29/);assert.match(await page.locator('#obsNDX').innerText(),/1개월 \(20관측일\) \+10\.05% · 2020-04-09 ~ 2020-04-29/);assert.match(await page.locator('#observationStatus').innerText(),/실시간 시세 아님/);assert.match(await page.locator('#observationStatus').innerText(),/로컬 입력자료 \(실제·가상 여부 미확인\)/);assert.match(await page.locator('#chartNDX').innerText(),/로컬 입력 흐름/);assert.match(await page.locator('#chartNDX svg').getAttribute('aria-label'),/로컬 입력 흐름/);assert.doesNotMatch(await page.locator('#rangeNDX').innerText(),/실제 관측/);assert.equal(await page.locator('#chartSPX svg').count(),0);
 const coordinateCheck=await page.evaluate(async()=>{
  const {drawTrackerChart}=await import('./src/ui/pilot-tracker-chart.mjs');
  const {statementTracker}=await import('./src/ui/phase2-statement-dates.mjs');
  const host=document.createElement('div');
  document.body.append(host);
  try{
   const prices=['2020-03-02','2020-03-03','2020-03-04'].map((date,i)=>({date,close:1000+i}));
   const rows=prices.map(({date},i)=>({date,actual:i-1}));
   const draw=shown=>drawTrackerChart(host,shown,[{key:'actual',label:'수익률'}],{
    researchDates:true,fixedBounds:[-1,1],onPlot:statementTracker(shown,{prices,returnChart:true})
   });
   draw(rows);
   const dot=host.querySelector('[data-policy-observed]');
   const centered=+dot.getAttribute('cy')===117;
   const line=host.querySelector('[data-policy-date]');
   const aligned=dot.getAttribute('cx')===line.getAttribute('x1');
   draw([rows[0],rows[2]]);
   return [centered,aligned,host.querySelectorAll('[data-policy-date]').length,host.querySelector('[data-policy-dates]').textContent.includes('날짜 좌표 없음')];
  }finally{host.remove();}
 });
 assert.deepEqual(coordinateCheck,[true,true,0,true]);
 const holiday=await page.evaluate(async()=>{
  const {statementTracker}=await import('./src/ui/phase2-statement-dates.mjs');
  const prices=['2025-01-08','2025-01-10'].map(date=>({date,close:100}));
  const node=document.createElement('div'),graph=document.createElementNS('http://www.w3.org/2000/svg','svg');
  statementTracker(prices,{ticker:'NDX'})(node,graph,{x:()=>null,y:()=>null,top:0,bottom:100});
  return [node.textContent,graph.childElementCount,statementTracker(prices,{ticker:'SPX'})===null];
 });
 assert.match(holiday[0],/2025-01-09.*날짜 좌표 없음.*나스닥 휴장.*2025-01-08.*2025-01-10/s);
 assert.equal(holiday[2],true);
 const policy=page.locator('#chartNDX [data-policy-date="2020-03-03"]');
 assert.equal(await policy.count(),1);
 assert.equal(await page.locator('#chartNDX [data-policy-observed="2020-03-03"]').count(),1);
 await page.locator('#oeShowMarkers').evaluate(n=>n.click());
 assert.equal(await policy.isVisible(),false);
 await page.locator('#oeShowMarkers').evaluate(n=>n.click());
 assert.match(await page.locator('main').innerText(),/검증된 전망 없음/);
 assert.equal(await page.locator('#marketRiskState').innerText(),'판단 보류');assert.match(await page.locator('#peakNDX').innerText(),/2020-04-29.*0일 경과/);assert.match(await page.locator('#rangeNDX').innerText(),/시작 자료 부족/);await page.locator('#overviewPeriod').selectOption('1');assert.match(await page.locator('#rangeNDX').innerText(),/2020-03-29/);await page.locator('[data-overview-ma="20"]').check();assert.equal(await page.locator('#chartNDX [data-series="ma20"]').count(),1);await page.locator('[data-overview-ma="20"]').uncheck();assert.equal(await page.locator('#chartNDX [data-series="ma20"]').count(),0);
 assert.equal(await policy.count(),0);
 // 24-16 shared anchor import, exact chart date and range synchronization.
 const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:data.source,calendar:data.calendar,data_as_of:rows.at(-1).date,first_observation:rows[0].date,last_observation:rows.at(-1).date,observation_count:120,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:['2020-03-30','2020-04-05'].map(date=>({id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'}))};
 await page.locator('#oePanel > summary').click();assert.equal(await page.locator('#oeFile').isDisabled(),true);await page.locator('#oeConsent').check();await page.locator('#oeFile').setInputFiles({name:'anchors.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(anchor))});await page.waitForFunction(()=>document.querySelector('#oeStatus').textContent.includes('1개 연결'));
 assert.equal(await page.locator('#chartNDX [data-event-marker-button="2020-04-05"]').count(),1);assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),2);assert.equal(await page.locator('#oeListSPX [data-oe-event]').count(),0);
 const ovGraph=page.locator('#chartNDX .event-range'),ovStart=await ovGraph.locator('input[type=date]').first().inputValue();assert.equal(await page.locator('#chartNDX [data-event-marker-button="2020-04-05"]').getAttribute('data-marker-family'),'move-down');await page.locator('#oeShowMarkers').uncheck();assert.equal(await page.locator('#chartNDX [data-event-marker-button="2020-04-05"]').isVisible(),false);const extrema=page.locator('#chartNDX [data-event-marker][data-marker-family=""]');assert.equal(await extrema.count(),2);assert.ok(await extrema.evaluateAll(ns=>ns.every(n=>getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility==='visible'&&Number(n.getAttribute('y2'))>Number(n.getAttribute('y1')))));assert.equal(await page.locator('#chartNDX [data-event-marker-button][data-marker-family=""]:visible').count(),2);const lowMarker=page.locator('#chartNDX [data-event-marker-button][data-marker-family=""]').filter({has:page.locator('title',{hasText:'그래프 표시구간 최저 종가'})});await lowMarker.press('Enter');assert.match(await page.locator('#chartNDX svg ~ p[aria-live="polite"]').textContent(),/^2020-03-29 · 나스닥100 종가/);assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),2);assert.equal(await ovGraph.locator('input[type=date]').first().inputValue(),ovStart);await ovGraph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await page.locator('#chartNDX [data-event-marker-button="2020-04-05"]').isVisible(),false);await ovGraph.getByRole('button',{name:'초기 기간'}).click();await page.locator('#oeShowMarkers').check();assert.equal(await page.locator('#chartNDX [data-event-marker-button="2020-04-05"]').isVisible(),true);await page.locator('#chartNDX [data-event-marker-button="2020-04-05"]').click();{const pop=page.locator('#linkedEventPopup');assert.equal(await pop.isVisible(),true);assert.equal(await pop.locator('[data-popup-event-key="NDX|DD-2020-04-05"]').count(),1);const lineage=pop.locator('[data-popup-lineage-key]').first();await page.waitForFunction(()=>document.querySelector('#linkedEventPopup [data-popup-lineage-key]')?.dataset.lineageState==='available');assert.match(await lineage.getAttribute('data-packet-hash'),/^[0-9a-f]{64}$/);assert.match(await lineage.getAttribute('data-event-hash'),/^[0-9a-f]{64}$/);const expectedHash=await page.evaluate(async packet=>{const {fingerprint}=await import('/src/analysis/briefing-review-archive.mjs');return fingerprint(packet);},anchor);assert.equal(await lineage.getAttribute('data-packet-hash'),expectedHash);assert.match(await pop.locator('[data-popup-event-link="NDX|DD-2020-04-05"]').getAttribute('href'),/event=/);assert.match(await pop.textContent(),/EVR\/NDX\/2020-04-05\/DD-2020-04-05/);assert.match(await page.locator('#oeListNDX [data-oe-event="DD-2020-04-05"]').textContent(),/EVR\/NDX\/2020-04-05\/DD-2020-04-05/);assert.match(await pop.textContent(),/최초 가용성/);if(width<=1099){const sizes=await pop.locator('button:visible,a[href]:visible,summary:visible').evaluateAll(ns=>ns.map(n=>({font:parseFloat(getComputedStyle(n).fontSize),height:n.getBoundingClientRect().height})));assert.ok(sizes.length>=3);assert.ok(sizes.every(x=>x.font>=17&&x.height>=48),JSON.stringify(sizes));assert.ok(await pop.evaluate(n=>n.scrollWidth<=n.clientWidth+4));}await pop.getByRole('button',{name:'닫기',exact:true}).click();assert.equal(await pop.count(),0);}assert.equal(await page.locator('#oeListNDX [data-oe-event="DD-2020-04-05"]').evaluate(e=>e.open),true);assert.match(await page.locator('#oeListNDX [data-oe-event="DD-2020-04-05"] a[href^="market-inflection-research.html"]').getAttribute('href'),/ticker=NDX&mode=decline&event=DD-2020-04-05/);
 const overviewPopup=c.waitForEvent('page');await page.locator('#oeListNDX [data-oe-event="DD-2020-04-05"] a[href^="market-inflection-research.html"]').click();const linkedPage=await overviewPopup;await linkedPage.locator('#linkedEventStatus').waitFor();assert.match(await linkedPage.locator('#linkedEventStatus').textContent(),/DD-2020-04-05.*직접 불러오세요/);await linkedPage.locator('#file').setInputFiles({name:'synthetic-no-match.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await linkedPage.locator('#results').waitFor({state:'visible'});assert.match(await linkedPage.locator('#linkedEventStatus').textContent(),/다른 사건으로 대체하지 않습니다/);assert.equal(await linkedPage.locator('#detail').isHidden(),true);const matchedRows=rows.map(row=>row.date==='2020-04-05'?{...row,close:100}:row),matchedData={...data,series:{...data.series,NDX:{...data.series.NDX,rows:matchedRows}}};await linkedPage.locator('#file').setInputFiles({name:'synthetic-match.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(matchedData))});await linkedPage.waitForFunction(()=>document.querySelector('#linkedEventStatus').textContent.includes('동일 식별자 후보 표시'));assert.match(await linkedPage.locator('#title').textContent(),/2020-04-05/);assert.equal(await page.locator('#oeListNDX [data-oe-event="DD-2020-04-05"]').getAttribute('data-event-reference'),'NDX|DD-2020-04-05');assert.match(await linkedPage.locator('#linkedEventStatus').textContent(),/NDX\|DD-2020-04-05/);await linkedPage.close();
 const surge={...anchor,mode:'surge',events:[{id:'UP-2020-04-05',observation_date:'2020-04-05',context_cutoff_date:'2020-04-05',kind:'surge'}]};await page.locator('#oeFile').setInputFiles([{name:'anchors.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(anchor))},{name:'surge.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(surge))}]);await page.waitForFunction(()=>document.querySelector('#oeStatus').textContent.includes('2개 연결'));const sameDate=page.locator('#chartNDX [data-event-marker-button="2020-04-05"][data-marker-family="mixed"]');assert.equal(await sameDate.count(),1);assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),3);assert.equal(await page.locator('#oeListNDX [data-event-opinion-number="EVR/NDX/2020-04-05/DD-2020-04-05"]').count(),1);assert.equal(await page.locator('#oeListNDX [data-event-opinion-number="EVR/NDX/2020-04-05/UP-2020-04-05"]').count(),1);const type=page.locator('#chartNDX [data-marker-type="move-down"]');const snapshot=await page.locator('#oeListNDX').textContent();await type.uncheck();assert.equal(await sameDate.count(),0);assert.equal(await page.locator('#chartNDX [data-event-marker-button="2020-04-05"][data-marker-family="move-up"]').count(),1);assert.equal(await page.locator('#oeListNDX').textContent(),snapshot);assert.equal(await page.locator('#chartNDX [data-event-marker][data-marker-family=""]').count(),2);await type.check();assert.equal(await sameDate.count(),1);await sameDate.press('Enter');{const pop=page.locator('#linkedEventPopup');assert.equal(await pop.isVisible(),true);assert.deepEqual(await pop.locator('[data-popup-event-key]').evaluateAll(nodes=>nodes.map(n=>n.dataset.popupEventKey)),['NDX|DD-2020-04-05','NDX|UP-2020-04-05']);await pop.press('Escape');await pop.waitFor({state:'detached'});}for(const key of ['NDX|DD-2020-04-05','NDX|UP-2020-04-05']){const item=page.locator('#oeListNDX [data-event-reference="'+key+'"]');assert.equal(await item.evaluate(e=>e.open),true);assert.match(await item.locator('a[href^="market-inflection-research.html"]').getAttribute('href'),new RegExp('event='+key.split('|')[1]));assert.match(await item.locator('a[data-event-opinion-number]').getAttribute('href'),new RegExp('date=2020-04-05.*'+key.split('|')[1]));}await page.locator('#oeFile').setInputFiles({name:'anchors.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(anchor))});await page.waitForFunction(()=>document.querySelector('#oeStatus').textContent.includes('1개 연결'));

 const beforeDateFilter=await page.locator('#oeListNDX [data-oe-event]').count();
 assert.ok(beforeDateFilter>0);
 await page.locator('#oeStart').fill('2099-01-01');
 assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),0);
 await page.locator('#oeStart').fill('');
 assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),beforeDateFilter);
 await page.locator('#oeKind').selectOption('none');assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),0);await page.locator('#oeKind').selectOption('all');assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),2);
 const eventGraph=page.locator('#chartNDX .event-range');await eventGraph.locator('input[type=date]').first().fill('2020-04-01');await eventGraph.locator('input[type=date]').last().fill('2020-04-10');await eventGraph.getByRole('button',{name:'기간 적용'}).click();assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),1);assert.equal(await page.locator('#oeListNDX [data-oe-event="DD-2020-04-05"]').count(),1);
 await page.locator('#oeClear').click();assert.equal(await page.locator('#oeListNDX [data-oe-event]').count(),0);
 assert.ok(await page.locator('#chartNDX [data-axis-label=x]').count()>0);const scope=await page.locator('#rangeNDX').innerText(),graph=page.locator('#chartNDX .event-range');await graph.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await graph.locator('input[type=date]').first().inputValue(),rows[0].date);assert.equal(await page.locator('#rangeNDX').innerText(),scope);await graph.locator('input[type=date]').first().fill(rows[10].date);await graph.locator('input[type=date]').last().fill(rows[20].date);await graph.getByRole('button',{name:'기간 적용'}).click();assert.match(await graph.getByRole('status').innerText(),/11 입력 관측점/);assert.equal(await graph.locator('svg title').filter({hasText:'그래프 표시구간 최고 종가 '+rows[20].date}).count(),1);assert.equal(await graph.locator('svg title').filter({hasText:'그래프 표시구간 최저 종가 '+rows[10].date}).count(),1);await graph.locator('[data-event-marker-button="'+rows[10].date+'"]').press('Enter');assert.match(await graph.locator('svg ~ p[aria-live="polite"]').textContent(),new RegExp('^'+rows[10].date+' · 나스닥100 종가'));assert.equal(await page.locator('#rangeNDX').innerText(),scope);await graph.getByRole('button',{name:'초기 기간'}).click();assert.equal(await page.locator('#rangeNDX').innerText(),scope);
 // 03: independent two-index observations, exact negative return and prior high; no shared as-of substitution.
 const spRows=rows.slice(0,100).map((r,i)=>({date:r.date,close:200-i}));const both={...data,series:{...data.series,SPX:{...data.series.NDX,ticker:'SPX',source_symbol:'^GSPC',count:spRows.length,first:spRows[0].date,last:spRows.at(-1).date,rows:spRows}}};
 await page.locator('#priceFile').setInputFiles({name:'two-index-synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(both))});await page.locator('#chartSPX svg').waitFor();
 assert.match(await dates.innerText(),/나스닥100.*2020-04-29.*S&P500.*2020-04-09/);
 assert.match(await page.locator('#obsNDX').innerText(),/관측 기준일 2020-04-29 · 219/);
 assert.match(await page.locator('#obsSPX').innerText(),/관측 기준일 2020-04-09 · 101/);
 assert.match(await page.locator('#obsSPX').innerText(),/1개월 \(20관측일\) -16\.53% · 2020-03-20 ~ 2020-04-09/);
 assert.match(await page.locator('#peakSPX').innerText(),/최근 1년 관측 최고 종가 200[^0-9]*2020-01-01.*-49\.50%.*99일 경과.*2020-01-01 ~ 2020-04-09.*시작 자료 부족/);
 const periods=[['1','2020-03-29'],['3','2020-01-29'],['6','2019-10-29'],['12','2019-04-29'],['36','2017-04-29'],['60','2015-04-29']];for(const [value,from] of periods){await page.locator('#overviewPeriod').selectOption(value);assert.match(await page.locator('#rangeNDX').innerText(),new RegExp('조회 '+from+' ~ 2020-04-29'));}for(const n of [20,60,120,240]){await page.locator('[data-overview-ma="'+n+'"]').check();}const detail=page.locator('#chartNDX svg ~ p[aria-live="polite"]');assert.match(await detail.textContent(),/20 관측일 이동평균 209\.5/);assert.match(await detail.textContent(),/60 관측일 이동평균 189\.5/);assert.match(await detail.textContent(),/120 관측일 이동평균 159\.5/);assert.match(await detail.textContent(),/240 관측일 이동평균 미확인/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);
 assert.equal(await analysisTime.innerText(),'미확인');
 if(width===390){
  let release,started;
  const held=new Promise(resolve=>{release=resolve;}),requested=new Promise(resolve=>{started=resolve;});
  let count=0;
  await page.route('**/public-price-history.json',async route=>{
   count++;started();await held;
   await route.fulfill({status:404,body:'missing'}).catch(()=>{});
  });
  await page.locator('#loadPrices').click();
  await requested;
  try{
   assert.equal(await page.locator('#loadPrices').isDisabled(),true);
   assert.equal(await dates.innerText(),'미확인');
   assert.equal(await page.locator('#chartNDX svg,#chartSPX svg').count(),0);
   await page.locator('#loadPrices').evaluate(button=>button.click());
   await page.locator('#priceFile').setInputFiles({name:'local.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await page.locator('#chartNDX svg').waitFor();
  }finally{release();}
  assert.equal(count,1);
  assert.equal(await page.locator('#loadPrices').isEnabled(),true);
  assert.match(await dates.innerText(),/로컬 입력/);
  assert.equal(await page.locator('#chartSPX svg').count(),0);
 }
 await page.locator('#priceFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 await page.waitForFunction(()=>document.querySelector('#observationStatus').textContent.includes('검증 실패'));
 assert.equal(await dates.innerText(),'미확인');
 assert.equal(await analysisTime.innerText(),'미확인');
 }finally{await c.close();}
 }}finally{await b.close();}
});

import './phase2-overview-reopen.browser.test.mjs';
