import './expanded-candidate-pattern-detail.browser.test.mjs';
import test from 'node:test';
import {reviewSavedPatterns} from '../src/analysis/phase2-pattern-performance.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {INDEXES,WINDOWS,HORIZONS,METHODS} from '../src/analysis/index-forward-summary.mjs';
function syntheticForwardHistory(){
 const map=(keys,fn)=>Object.fromEntries(keys.map(key=>[key,fn(key)]));
 const records=Array.from({length:8},(_,i)=>{
  const day=d=>new Date(Date.UTC(2024,i,1+d)).toISOString().slice(0,10);
  return {session:day(0),nextSession:day(1),recordedAt:day(0)+'T22:00:00.000Z',macroAvailable:true,
   series:map(INDEXES,()=>({
    referenceClose:100+i,
    forecasts:map(WINDOWS,()=>map(METHODS,()=>map(HORIZONS,h=>({
     n:24,medianPath:Array.from({length:h},(_,j)=>j/10),frequency:{3:.3,5:.2,10:.1}
    })))),
    outcomes:map(HORIZONS,h=>({end:day(h),actualPath:Array.from({length:h},(_,j)=>j/10-i)}))
   }))};
 });
 return {format:'INVESTLAB_INDEX_FORWARD_HISTORY_V1',notificationsEnabled:false,totalRecords:records.length,records};
}
async function verifyHistoryCharts(page){
 await page.locator('#indexHistoryPanelDetails > summary').click({timeout:5000});
 const path=page.locator('#historyPathChart .event-range');
 const mae=page.locator('#historyMaeChart .event-range'),risk=page.locator('#historyRiskChart .event-range');
 const state=()=>page.evaluate(()=>['historyCaseRows','historyCaseInfo','historyTrendInfo'].map(id=>document.getElementById(id).textContent));
 await path.locator('svg').waitFor({timeout:5000});
 const before=await state();
 const bounds=graph=>graph.locator('.event-range-controls input').evaluateAll(ns=>ns.map(n=>n.value));
 const span=await bounds(risk);
 assert.deepEqual(span,['2024-01-01','2024-08-01']);
 await path.getByRole('button',{name:'확대 +',exact:true}).click();
 assert.ok(await path.getByRole('button',{name:'구간 되돌리기'}).isEnabled());
 await mae.getByRole('button',{name:'확대 +',exact:true}).click();
 assert.notDeepEqual(await bounds(mae),span);
 assert.deepEqual(await bounds(risk),span);
 assert.deepEqual(await state(),before);
 await risk.getByRole('button',{name:'확대 +',exact:true}).click();
 await risk.getByRole('button',{name:'초기 기간'}).click();
 assert.deepEqual(await bounds(risk),span);
 await page.locator('#historyIndex').selectOption('SPX');
 for(const graph of [path,mae,risk])assert.ok(await graph.getByRole('button',{name:'구간 되돌리기'}).isDisabled());
 await page.locator('#indexHistoryPanelDetails > summary').click();
}
const root='https://research.invalid/',site=path.resolve('.');
const rows=[];let p=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<2400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:p,open:p*.99,high:p*1.01,low:p*.98});d.setUTCDate(d.getUTCDate()+1);}
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},BITU:{status:'unavailable'}}};
test('research page loads public fixture, changes horizons, suppresses unavailable statistics, no network or overflow',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 if(width===390)await c.route('**/research/index-forward-history.json',r=>r.fulfill({json:syntheticForwardHistory()}));
 let opsReads=0;
 if(width===390)await c.route('**/research/index-operations.json',r=>{
  if(++opsReads===1)return r.fulfill({status:404,body:'missing'});
  return r.fulfill({json:{
   format:'INVESTLAB_INDEX_OPERATIONS_V1',notificationsEnabled:false,snapshotAt:'2024-08-02T00:00:00.000Z',
   chartSession:null,archiveFirst:'2024-01-01',archiveLast:'2024-07-01',coverage:'SOURCE_UNAVAILABLE',
   missingDates:[],missingTotal:0,latestAttempt:null,
   evaluation:Object.fromEntries(HORIZONS.map(h=>[h,{due:null,completed:7,pending:0,overdue:null}]))
  }});
 });
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'pattern-research.html');await page.waitForFunction(()=>document.getElementById('researchPanel-formation').hasAttribute('data-research-inactive'));assert.equal(await page.locator('#researchTab-explore').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#researchPanel-explore').isVisible(),true);assert.equal(await page.locator('#researchPanel-formation').isHidden(),true);assert.match(await page.locator('#researchRoleDistinction').textContent(),/패턴 발견·형성 원인·이후 흐름·이탈 원인/);assert.equal(await page.locator('#researchRoleDistinction a').getAttribute('href'),'market-research-overview.html');
 if(width===390){
  await page.locator('#researchOpsView').click();
  await verifyHistoryCharts(page);
  const selectedDate=await page.locator('#historyDate').inputValue();
  await page.getByRole('button',{name:'운영 상태 다시 확인'}).click({timeout:6000});
  const gap=page.locator('#indexPublicationGap');
  await gap.waitFor({timeout:6000});
  assert.match(await gap.innerText(),/최근 기록일.*전체 기록 수.*운영 상태.*2024-07-01.*예측 이력.*2024-08-01/s);
  assert.equal(opsReads,2);
  assert.equal(await page.locator('#historyDate').inputValue(),selectedDate);
  assert.equal(await page.locator('#opsEvaluation tr').count(),3);
  assert.equal(await page.locator('#opsEvaluation [data-backlog=unknown]').count(),3);
  assert.match(await page.locator('#opsEvaluation').textContent(),/도래 여부 미확인/);
  assert.match(await page.locator('#opsRows').textContent(),/나스닥100.*S&P500/s);

  await page.locator('#lcSample').click({timeout:5000});
  await page.locator('#lcProfile').selectOption('20/20/10');
  await page.locator('#lcRun').click();
  const graph=page.locator('#lcPathChart .event-range'),table=page.locator('#lcOutput table');
  const results=await table.textContent();
  await graph.locator('select').first().selectOption('D+2',{timeout:5000});
  await graph.locator('select').last().selectOption('D+11');
  await graph.getByRole('button',{name:'기간 적용'}).click();
  assert.match(await graph.locator('[role=status]').first().textContent(),/10 경로 관측점/);
  assert.equal(await table.textContent(),results);
  await graph.getByRole('button',{name:'초기 기간'}).click();
  assert.equal(await graph.locator('select').first().inputValue(),'기준');
  await page.locator('#lcClear').click();
  await page.locator('#researchTab-explore').click();
 }
 assert.equal(await page.locator('#advancedControls').getAttribute('open'),null);await page.locator('#advancedControls summary').first().click();await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료 (실제·가상 여부 미확인)'));assert.match(await page.locator('#source').innerText(),/로컬 입력자료 \(실제·가상 여부 미확인\)/);assert.equal(await page.locator('#researchPairDetails').getAttribute('open'),null);await page.locator('#researchPairDetails > summary').click();await page.waitForFunction(()=>document.getElementById('indexPairStatus').textContent.includes('모두 필요'));assert.equal(await page.locator('#indexPairStatus').isVisible(),true);assert.match(await page.locator('#indexPairStatus').innerText(),/모두 필요/);await page.locator('#researchPairDetails > summary').click();assert.equal(await page.locator('#caseCount').inputValue(),'5');assert.deepEqual(await page.locator('#caseCount option').evaluateAll(a=>a.map(x=>x.value)),['3','5','10','20']);await page.locator('#analyze').click();await page.waitForFunction(()=>document.getElementById('researchTab-compare').getAttribute('aria-selected')==='true');assert.equal(await page.locator('#matches tr').count(),5);assert.equal(await page.locator('#historyChart [data-series="current"]').count(),1);assert.equal(await page.locator('#historyChart [data-series^="case"]').count(),5);for(let i=0;i<5;i++){const cells=await page.locator('#matches tr').nth(i).locator('td').allTextContents(),button=page.locator('#topCases button').nth(i);assert.equal(await button.locator('strong').textContent(),(i+1)+' · '+rows.at(-20).date+' ~ '+rows.at(-1).date);assert.equal(await button.locator('small').textContent(),'↔ '+cells[1]+' ~ '+cells[2]+' · 거리 '+cells[4]);assert.ok(Number(cells[4])>=0&&Number(cells[4])<=8);}await page.locator('#researchTab-compare').click();assert.equal(await page.locator('#historyChart').isVisible(),true);assert.equal(await page.locator('#futurePanel').isHidden(),true);assert.equal(await page.locator('#researchCaseDetails').getAttribute('open'),null);await page.locator('#researchTab-compare').press('ArrowRight');assert.equal(await page.locator('#researchTab-follow').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#futurePanel').isVisible(),true);assert.equal(await page.locator('#historyChart').isHidden(),true);assert.equal(await page.locator('#researchHistoricOutcome').getAttribute('open'),null);await page.locator('#researchTab-formation').click();assert.equal(await page.locator('#patternFormation').isVisible(),true);assert.equal(await page.locator('#researchPanel-explore').isHidden(),true);await page.locator('#researchTab-formation').press('Home');assert.equal(await page.locator('#researchTab-explore').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#technicalChart').isVisible(),true);assert.equal(await page.locator('#longChart').isVisible(),true);await page.waitForFunction(()=>{const root=document.getElementById('longChart'),svg=root.querySelector('svg');return svg&&Math.abs(svg.viewBox.baseVal.width-Math.max(260,root.clientWidth))<=2;});assert.equal(await page.locator('#researchPairDetails').getAttribute('open'),null);assert.equal(await page.locator('#researchMoreMaps').getAttribute('open'),null);assert.equal(await page.locator('#result').isHidden(),true);const anchorRows=rows.filter(r=>r.date<='2025-06-30'),eventDate=anchorRows.at(-10).date,anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:data.source,calendar:data.calendar,data_as_of:anchorRows.at(-1).date,first_observation:anchorRows[0].date,last_observation:anchorRows.at(-1).date,observation_count:anchorRows.length,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-'+eventDate,observation_date:eventDate,context_cutoff_date:eventDate,kind:'decline'}]};await page.locator('#patternEventOverlay summary').click();await page.locator('#patternEventOverlay [data-event-consent]').check();await page.locator('#patternEventOverlay [data-event-file]').setInputFiles({name:'anchor.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(anchor))});await page.waitForFunction(()=>document.querySelector('#patternEventOverlay [data-event-status]').textContent.includes('1개 연결'));assert.equal(await page.locator('#longChart [data-history-event-marker]').count(),1);assert.equal(await page.locator('#longChart [data-history-event-marker]').getAttribute('data-marker-family'),'move-down');const technicalRange=page.locator('#technicalChart .event-range');await technicalRange.locator('input[type=date]').first().fill(anchorRows.at(-20).date);await technicalRange.locator('input[type=date]').last().fill(anchorRows.at(-1).date);await technicalRange.getByRole('button',{name:'기간 적용',exact:true}).click();const technicalMarker=technicalRange.locator('[data-history-event-marker]');assert.equal(await technicalMarker.count(),1);assert.equal(await technicalMarker.getAttribute('data-history-event-marker'),'DD-'+eventDate);await technicalRange.locator('svg').press('ArrowLeft');const technicalSelection=await technicalRange.locator('svg ~ p[aria-live="polite"]').textContent(),technicalStart=await technicalRange.locator('input[type=date]').first().inputValue(),technicalEnd=await technicalRange.locator('input[type=date]').last().inputValue(),technicalCandles=await technicalRange.locator('[data-candle]').count();await page.locator('#patternEventOverlay [data-marker-type="move-down"]').uncheck();assert.equal(await page.locator('#longChart [data-history-event-marker]').count(),0);assert.equal(await technicalMarker.count(),0);assert.equal(await technicalRange.locator('input[type=date]').first().inputValue(),technicalStart);assert.equal(await technicalRange.locator('input[type=date]').last().inputValue(),technicalEnd);assert.equal(await technicalRange.locator('svg ~ p[aria-live="polite"]').textContent(),technicalSelection);assert.equal(await technicalRange.locator('[data-candle]').count(),technicalCandles);assert.equal(await page.locator('#patternEventOverlay [data-history-event]').count(),1);assert.equal(await page.locator('#matches tr').count(),5);await page.locator('#patternEventOverlay [data-marker-type="move-down"]').check();assert.equal(await technicalMarker.count(),1);await technicalMarker.press('Enter');{const pop=page.locator('#linkedEventPopup');assert.equal(await pop.locator('[data-popup-event-key]').getAttribute('data-popup-event-key'),'NDX|DD-'+eventDate);await pop.getByRole('button',{name:'닫기',exact:true}).click();}await technicalRange.getByRole('button',{name:'초기 기간',exact:true}).click();assert.equal(await technicalMarker.count(),0);await page.locator('#patternEventOverlay [data-event-show-markers]').uncheck();assert.equal(await page.locator('#longChart [data-history-event-marker]').count(),0);assert.equal(await page.locator('#patternEventOverlay [data-history-event]').count(),1);assert.equal(await page.locator('#matches tr').count(),5);await page.locator('#patternEventOverlay [data-event-show-markers]').check();await page.locator('#longChart [data-history-event-marker]').click();{const pop=page.locator('#linkedEventPopup');assert.equal(await pop.isVisible(),true);assert.equal(await pop.locator('[data-popup-event-key]').getAttribute('data-popup-event-key'),'NDX|DD-'+eventDate);const lineage=pop.locator('[data-popup-lineage-key]').first();await page.waitForFunction(()=>document.querySelector('#linkedEventPopup [data-popup-lineage-key]')?.dataset.lineageState==='available');assert.match(await lineage.getAttribute('data-packet-hash'),/^[0-9a-f]{64}$/);assert.match(await lineage.getAttribute('data-event-hash'),/^[0-9a-f]{64}$/);const expectedHash=await page.evaluate(async packet=>{const {fingerprint}=await import('/src/analysis/briefing-review-archive.mjs');return fingerprint(packet);},anchor);assert.equal(await lineage.getAttribute('data-packet-hash'),expectedHash);await pop.getByRole('button',{name:'닫기',exact:true}).click();}assert.equal(await page.locator('#patternEventOverlay [data-history-event]').evaluate(e=>e.open),true);await page.locator('#patternEventOverlay [data-event-kind]').selectOption('none');assert.equal(await page.locator('#longChart [data-history-event-marker]').count(),0);await page.locator('#patternEventOverlay [data-event-consent]').uncheck();const mapCase=page.locator('#longChart [data-case="2"]');const mappedDates=await mapCase.getAttribute('aria-label');const rowDates=await page.locator('#matches tr').nth(1).locator('td').allTextContents();assert.equal(mappedDates,'2 '+rowDates[1]+' ~ '+rowDates[2]);const dateIndex=new Map(rows.map((r,i)=>[r.date,i]));async function checkMapGeometry(){const chart=page.locator('#longChart svg'),viewWidth=await chart.evaluate(el=>el.viewBox.baseVal.width),project=i=>64+(viewWidth-76)*i/(rows.length-1);for(const marker of await page.locator('#longChart [data-case]').all()){const rank=Number(await marker.getAttribute('data-case'));const cells=await page.locator('#matches tr').nth(rank-1).locator('td').allTextContents();assert.equal(await marker.getAttribute('data-case-start'),cells[1]);assert.equal(await marker.getAttribute('data-case-end'),cells[2]);const rect=marker.locator('rect'),left=project(dateIndex.get(cells[1])),right=project(dateIndex.get(cells[2]));assert.ok(Math.abs(Number(await rect.getAttribute('x'))-left)<.01);assert.ok(Math.abs(Number(await rect.getAttribute('width'))-Math.max(3,right-left))<.01);}const query=chart.locator('[data-query-start]');assert.equal(await query.getAttribute('data-query-start'),await page.locator('#windowStart').inputValue());assert.equal(await query.getAttribute('data-query-end'),await page.locator('#windowEnd').inputValue());assert.equal(await query.getAttribute('pointer-events'),'none');assert.ok(Math.abs(Number(await query.getAttribute('x'))-project(dateIndex.get(await query.getAttribute('data-query-start'))))<.01);}await checkMapGeometry();await mapCase.focus();await mapCase.press('Enter');assert.equal(await page.locator('#researchTab-compare').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#researchCaseDetails').getAttribute('open'),'');assert.equal(await page.locator('#caseTitle').textContent(),'2 상세 비교');assert.ok((await page.locator('#caseDates').textContent()).includes('과거 '+rowDates[1]+' ~ '+rowDates[2]));await page.locator('#researchTab-explore').click();assert.equal(await mapCase.getAttribute('aria-pressed'),'true');const mapWidth=await page.locator('#longChart svg').evaluate(e=>e.viewBox.baseVal.width);await page.setViewportSize({width:width===1280?1000:width===390?350:360,height:850});await page.waitForFunction(w=>{const root=document.getElementById('longChart'),svg=root.querySelector('svg');return svg&&Math.abs(svg.viewBox.baseVal.width-Math.max(260,root.clientWidth))<=2&&svg.viewBox.baseVal.width!==w;},mapWidth);assert.equal(await mapCase.getAttribute('aria-pressed'),'true');assert.equal(await mapCase.getAttribute('aria-label'),mappedDates);await checkMapGeometry();assert.equal(await mapCase.locator('rect').evaluate(el=>getComputedStyle(el).strokeWidth),'3px');await page.setViewportSize({width,height:850});await page.waitForFunction(w=>{const svg=document.querySelector('#longChart svg');return svg&&Math.abs(svg.viewBox.baseVal.width-w)<=2;},mapWidth);assert.equal(await mapCase.getAttribute('aria-pressed'),'true');await page.locator('#researchOpsView').click();assert.equal(await page.locator('#researchOperations').isVisible(),true);assert.equal(await page.locator('#researchPanel-explore').isHidden(),true);await page.evaluate(()=>{location.hash='patternFormation';});await page.waitForFunction(()=>document.getElementById('researchTab-formation').getAttribute('aria-selected')==='true');await page.locator('#researchAllView').click();assert.equal(await page.locator('#matches tr').count(),5);assert.equal(await page.locator('#futurePanel').isVisible(),true);await page.locator('#pfCalendar > summary').click();assert.equal(await page.locator('#pfResults > table > tbody tr').count(),4);assert.equal(await page.locator('#pfResults > details').count(),3);assert.ok(await page.locator('#pfResults details').first().locator('tbody tr').count()>0);assert.match(await page.locator('#pfStatus').innerText(),/이전 비교자료/);assert.match(await page.locator('#patternFormation').innerText(),/공식 거래일 미검증/);assert.match(await page.locator('#pfResults').innerText(),/인과·예측 성능 미검증/);assert.equal(await page.locator('#patternFormation a[href="institution-outlook.html"]').count(),1);assert.equal(await page.locator('#patternFormation a[href="knowledge-center.html#compose=09"]').count(),1);await page.locator('#pfCalendar > summary').click();
 await page.locator('#windowSlider').evaluate(el=>{el.value='1800';el.dispatchEvent(new Event('change',{bubbles:true}));});await page.locator('#pfContext > summary').click();await page.locator('#pcConsent').check();const pc={format:'INVESTLAB_PATTERN_CONTEXT_LOCAL_V1',ticker:'NDX',institution:{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[]},availability:[],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]}};await page.locator('#pcFile').setInputFiles({name:'context.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pc))});await page.waitForFunction(()=>document.querySelector('#pcStatus').textContent.includes('5개 시점 비교'));assert.equal(await page.locator('#pcResults > details').count(),8);await page.locator('#pcResults > details').first().locator('summary').click();assert.equal(await page.locator('#pcResults > details').first().locator('table').last().locator('tbody tr').count(),16);await page.locator('#pcCase').selectOption('1');assert.match(await page.locator('#pcStatus').innerText(),/선택 사례 2번/);await page.locator('#pfExport > summary').click();await page.locator('#pkCase').selectOption('1');await page.locator('#pkConsent').check();await page.locator('#pkPreview').click();assert.match(await page.locator('#pkStatus').innerText(),/미리보기 생성/);assert.match(await page.locator('#pkText').innerText(),/선택 2\//);
 assert.match(await page.locator('#pkText').innerText(),/연구 기준일.*과거 후속.*예측 목표일은 이 요약에 없습니다/s);
 const exportStart=await page.locator('#windowStart').inputValue();
 await page.locator('#windowStart').fill('');
 assert.equal(await page.locator('#pkText').textContent(),'');
 assert.equal(await page.locator('#pkSave').isDisabled(),true);
 assert.equal(await page.locator('#pkConsent').isChecked(),false);
 await page.locator('#windowStart').fill(exportStart);
 await page.locator('#pkConsent').check();
 await page.locator('#pkPreview').click();
 await page.locator('#pkPolicy summary').click();
 await page.locator('#pkStudyId').fill('synthetic-research');
 await page.locator('#pkDataVersion').fill('v1');
 await page.locator('#pkEventId').fill('synthetic-hold');
 const patternDownload=page.waitForEvent('download');
 await page.locator('#pkPolicy button').click();
 const policyPatternFile=JSON.parse(await readFile(await (await patternDownload).path(),'utf8'));
 assert.equal(policyPatternFile.pattern.case.selected.rank,2);
 assert.equal(policyPatternFile.eventId,'synthetic-hold');
 await page.locator('#pkPolicy summary').click();
 const pkDownload=page.waitForEvent('download');await page.locator('#pkSave').click();const pk=JSON.parse(await readFile(await (await pkDownload).path(),'utf8'));assert.equal(pk.case.selected.rank,2);assert.equal(pk.case.context.length,5);assert.doesNotMatch(JSON.stringify(pk),/sourceUrl|records/);const kp=await c.newPage();try{kp.on('pageerror',e=>errors.push(e.message));await kp.goto(root+'knowledge-center.html#forecastCaseImport');await kp.locator('#fkiConsent').check();await kp.locator('#fkiFile').setInputFiles({name:'pattern-case.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pk))});await kp.waitForFunction(()=>!document.querySelector('#fkiAdd').disabled);assert.match(await kp.locator('#fkiPreview').innerText(),/유사 사례 2\//);await kp.locator('#fkiAdd').click();assert.match(await kp.locator('#selectedTitle').innerText(),/유사패턴 연구 나스닥100 \(NDX\)/);
 assert.ok(await kp.locator('#returnToPattern').isVisible());
 const opened=c.waitForEvent('page',{timeout:5000});
 await kp.locator('#returnToPattern').click();
 const reopenedCase=await opened;
 await reopenedCase.waitForURL('**/pattern-research.html#patternCase=*',{timeout:5000});
 const coords=new URLSearchParams(new URL(reopenedCase.url()).hash.slice(1));
 assert.equal(coords.get('start'),pk.case.selected.start);
 assert.equal(coords.get('queryEnd'),pk.case.queryEnd);
 assert.equal(coords.size,9);
 await reopenedCase.close();
 const periodText=await kp.locator('#selectedBody').textContent();
 assert.ok(periodText.includes('연구 기준일 '+pk.case.queryEnd));
 assert.ok(periodText.includes('예측 목표일은 이 요약에 없습니다'));
 assert.ok(periodText.includes('비교 구간 '+pk.case.queryStart+' ~ '+pk.case.queryEnd));
 assert.ok(periodText.includes('기준 종가일 '+pk.case.selected.end+' ~ 관측 종료일 '+pk.case.selected.outcomeEnd));
 await kp.locator('#aiConsent').check();
 await kp.locator('#makeRequest').click();
 assert.equal(JSON.parse(await kp.locator('#aiPreview').inputValue()).context.periodSummary,undefined);
 await kp.locator('#includeText').check();
 await kp.locator('#makeRequest').click();
 const aiSummary=JSON.parse(await kp.locator('#aiPreview').inputValue()).context.periodSummary;
 assert.ok(aiSummary.includes('관측 종료일 '+pk.case.selected.outcomeEnd));
 await kp.locator('#aiConsent').uncheck();
 assert.equal(await kp.locator('#aiPreview').inputValue(),'');
 assert.equal(await kp.locator('#results article').count(),1);await kp.locator('#fkiAdd').click();assert.match(await kp.locator('#fkiStatus').innerText(),/중복 없음/);assert.equal(await kp.locator('#results article').count(),1);}finally{await kp.close();}await page.locator('#pkConsent').check();await page.locator('#pkPreview').click();assert.equal(await page.locator('#pkSave').isDisabled(),false);await page.locator('#pfExport > summary').click();await page.locator('#latestWindow').click();assert.equal(await page.locator('#pcResults > details').count(),0);assert.equal(await page.locator('#pkSave').isDisabled(),true);assert.equal(await page.locator('#pkText').textContent(),'');await page.locator('#pcClear').click();assert.equal(await page.locator('#pcFile').isDisabled(),true);await page.locator('#pfContext > summary').click();
 await page.locator('#patternFollowup summary').click();assert.equal(await page.locator('#patternFollowupRows tr').count(),6);assert.match(await page.locator('#patternFollowupRows tr[data-sessions="20"] td').first().innerText(),/1개월 \(20 관측일\)/);assert.match(await page.locator('#patternFollowupRows tr[data-sessions="1"]').innerText(),/과거 연구용/);assert.match(await page.locator('#patternFollowupRows tr[data-sessions="60"]').innerText(),/선택 기간 밖/);const dl=page.locator('#patternFollowupRows tr[data-sessions="20"] td');assert.match(await dl.nth(7).innerText(),/^\d+ \/ \d+$/);assert.match(await dl.nth(9).innerText(),/^\d+ \/ \d+$/);assert.match(await dl.nth(13).innerText(),/독립 표본·가용성 미검증/);const fixedFollowup=await dl.nth(7).innerText(),fixedMatches=await page.locator('#matches').textContent();await page.locator('#patternSidewaysBand').selectOption('5');assert.equal(await dl.nth(7).innerText(),fixedFollowup);assert.equal(await page.locator('#matches').textContent(),fixedMatches);await page.locator('#patternSidewaysBand').selectOption('2');assert.equal(await page.locator('#patternFollowupRows tr[data-sessions="60"] td').nth(7).innerText(),'—');await page.locator('#patternFollowup summary').click();
 assert.equal(await page.locator('#historyChart svg').count(),1);assert.equal(await page.locator('#pathOverview svg').count(),1);assert.match(await page.locator('#pathNote').innerText(),/실제 미래 확률 아님/);assert.equal(await page.locator('#caseCurrent [data-ma="60"]').count(),1);assert.equal(await page.locator('#caseCurrent [data-ma="50"]').count(),0);assert.equal(await page.locator('#maProfile').inputValue(),'requested');assert.ok(await page.locator('#futureChart [data-percentile-band]').count()>0);assert.equal(await page.locator('#futureChart [data-series=median]').getAttribute('stroke-width'),'3.6');assert.equal(await page.locator('#technicalControls select').inputValue(),'20');assert.ok(await page.evaluate(()=>document.querySelector('#currentMarket').getBoundingClientRect().top<document.querySelector('#longMarket').getBoundingClientRect().top));for(const id of ['indexOperationsPanelDetails','indexForwardPanelDetails','indexHistoryPanelDetails','allCases'])assert.equal(await page.locator('#'+id).getAttribute('open'),null);await page.locator('#allCases summary').click();assert.ok(await page.locator('#matches tr').first().isVisible());await page.locator('#allCases summary').click();assert.equal(await page.locator('#topCases button').count(),5);assert.equal(await page.locator('#longChart [data-case]').count(),5);const before=await page.locator('#caseCurrent svg').evaluate(el=>({markup:el.outerHTML,axis:[...el.querySelectorAll('text')].map(x=>x.textContent)}));await page.locator('#topCases button').nth(1).click();assert.deepEqual(await page.locator('#caseCurrent svg').evaluate(el=>({markup:el.outerHTML,axis:[...el.querySelectorAll('text')].map(x=>x.textContent)})),before);assert.equal(await page.locator('#caseActualCurrent svg').count(),1);assert.equal(await page.locator('#caseActualPast svg').count(),1);assert.equal(await page.locator('#caseRawRows tr').count(),40);const caseRange=page.locator('#caseFuture .event-range'),caseDates=await page.locator('#caseDates').textContent(),caseRaw=await page.locator('#caseRawRows').textContent();assert.equal(await caseRange.count(),1);if(width<=650)await page.locator('[data-case-chart-choice=follow]').click();assert.ok(await caseRange.isVisible());await caseRange.getByRole('button',{name:'확대 +',exact:true}).click();assert.equal(await page.locator('#caseDates').textContent(),caseDates);assert.equal(await page.locator('#caseRawRows').textContent(),caseRaw);await caseRange.getByRole('button',{name:'전체 기간',exact:true}).click();await page.locator('#openCasePopup').click();assert.equal(await page.locator('#casePopup').evaluate(x=>x.open),true);assert.equal(await page.locator('#casePopup #caseActualPast svg').count(),1);await page.locator('#closeCasePopup').click();assert.equal(await page.locator('#casePopup').evaluate(x=>x.open),false);assert.equal(await page.locator('#caseDetailHome #caseDetail').count(),1);for(const id of ['caseActualCurrent','caseActualPast','caseCurrent','casePast','longChart','technicalChart']){const labels=await page.locator('#'+id+' [data-axis-date]').allTextContents();assert.ok(labels.length>=2,id);assert.ok(labels.every(t=>/^\d{4}-\d{2}-\d{2}$/.test(t)),id);}if(width<=650)await page.locator('[data-case-chart-choice=actual]').click();assert.ok(await page.locator('#caseActualPast svg').isVisible());await page.locator('#caseActualPast svg').focus();await page.keyboard.press('ArrowLeft');assert.match(await page.locator('#caseActualPast .event-range-surface p[aria-live="polite"]').innerText(),/직전 표시 관측일|직전 표시 관측값 없음/);assert.equal(await page.locator('#caseActualCurrent [data-volume="actual"]').count(),0);assert.equal(await page.locator('#partialCases button').count(),0);assert.match(await page.locator('#caseDates').innerText(),/현재 .*↔ 과거/);assert.equal(await page.locator('#partialResearch').getAttribute('open'),null);await page.locator('#partialResearch summary').click();await page.locator('#partialCases button').first().waitFor({state:'visible'});assert.ok(await page.locator('#partialCases button').count()>=4);await page.locator('#partialCases button').first().click();assert.match(await page.locator('#caseTitle').innerText(),/P1/);if(width<=650)await page.locator('[data-case-chart-choice=follow]').click();assert.ok(await page.locator('#caseFutureNote').isVisible());assert.match(await page.locator('#caseFutureNote').innerText(),/부분 구간 참고용/);assert.match(await page.locator('#caseVolume').innerText(),/거래량 없음/);assert.ok(await page.locator('#technicalChart [data-candle="actual"]').count()>0);assert.equal(await page.locator('#technicalChart [data-volume="actual"]').count(),0);if(width<=650)await page.locator('[data-case-chart-choice=relative]').click();await page.locator('#partialResearch summary').click();
 // Requirement 19-5: visual selection only, no re-search or sample/statistics mutation.
 const fixed=await page.locator('#historyChart svg [data-series=current]').getAttribute('d');
 const selectionStats=async()=>({history:await page.locator('#historyChart svg [data-series=current]').getAttribute('d'),median:await page.locator('#futureChart svg [data-series=median]').getAttribute('d'),band:await page.locator('#futureChart svg [data-percentile-band]').first().getAttribute('d'),joinedMedian:await page.locator('#pathOverview svg [data-series=median]').getAttribute('d'),rows:await page.locator('#patternFollowupRows').textContent(),matches:await page.locator('#matches').textContent()});
 const beforeSelection=await selectionStats(),choices=page.locator('#overlayChoices input');assert.equal(await choices.count(),5);assert.equal(await page.locator('#overlayChoices input:checked').count(),5);
 assert.equal(await page.locator('#futureChart [data-series^=case]').count(),5);assert.equal(await page.locator('#pathOverview [data-series^=case]').count(),5);
 await choices.first().uncheck();assert.equal(await page.locator('#overlayChoices input:checked').count(),4);
 for(const chart of ['historyChart','futureChart','pathOverview']){assert.equal(await page.locator('#'+chart+' [data-series^=case]').count(),4);assert.equal(await page.locator('#'+chart+' [data-series=case0]').count(),0);assert.equal(await page.locator('#'+chart+' [data-series=case1]').count(),1);}
 assert.deepEqual(await selectionStats(),beforeSelection);
 await choices.first().check();assert.equal(await page.locator('#overlayChoices input:checked').count(),5);for(const chart of ['historyChart','futureChart','pathOverview'])assert.equal(await page.locator('#'+chart+' [data-series^=case]').count(),5);assert.deepEqual(await selectionStats(),beforeSelection);
 await page.locator('#clearAllCases').click();assert.equal(await page.locator('#overlayChoices input:checked').count(),0);for(const chart of ['historyChart','futureChart','pathOverview'])assert.equal(await page.locator('#'+chart+' [data-series^=case]').count(),0);assert.equal(await page.locator('#historyChart svg [data-series=current]').getAttribute('d'),fixed);assert.deepEqual(await selectionStats(),beforeSelection);
 await page.locator('#selectAllCases').click();assert.equal(await page.locator('#overlayChoices input:checked').count(),5);for(const chart of ['historyChart','futureChart','pathOverview'])assert.equal(await page.locator('#'+chart+' [data-series^=case]').count(),5);assert.deepEqual(await selectionStats(),beforeSelection);
 const overlay=page.locator('#historyChart .event-range');
 const pathBounds=page.locator('#pathOverview .event-range-controls select');
 const originalWindow=await page.locator('#windowEnd').inputValue();
 await overlay.getByRole('button',{name:'확대 +',exact:true}).click({timeout:5000});
 const cropped=await overlay.locator('input[type=date]').first().inputValue();
 await pathBounds.first().selectOption('D+2');
 await pathBounds.last().selectOption('D+11');
 await page.locator('#pathOverview').getByRole('button',{name:'기간 적용'}).click();
 await choices.first().uncheck();
 assert.equal(await overlay.locator('input[type=date]').first().inputValue(),cropped);
 assert.equal(await pathBounds.first().inputValue(),'D+2');
 assert.equal(await page.locator('#pathOverview [data-series=case0]').count(),0);
 assert.equal(await page.locator('#windowEnd').inputValue(),originalWindow);
 await choices.first().check();
 await overlay.getByRole('button',{name:'구간 되돌리기'}).click();
 await page.locator('#pathOverview').getByRole('button',{name:'구간 되돌리기'}).click();
 assert.deepEqual(await selectionStats(),beforeSelection);
 await page.locator('#caseCount').selectOption('10');await page.locator('#analyze').click();assert.equal(await page.locator('#matches tr').count(),10);assert.equal(await page.locator('#overlayChoices input').count(),10);assert.match(await page.locator('#source').innerText(),/로컬 입력자료/);
 await page.locator('#rangeEditor summary').click();const edge=page.locator('#rangeEditorChart [data-range-edge="start"]');const startBefore=await page.locator('#windowStart').inputValue(),endBefore=await page.locator('#windowEnd').inputValue();await edge.focus();await edge.press('ArrowLeft');assert.equal(await page.locator('#windowStart').inputValue(),rows.at(-21).date);assert.equal(await page.locator('#windowEnd').inputValue(),endBefore);assert.equal(await page.locator('#result').isVisible(),true);await edge.press('ArrowRight');assert.equal(await page.locator('#windowStart').inputValue(),startBefore);
 const endEdge=page.locator('#rangeEditorChart [data-range-edge="end"]');await endEdge.focus();await endEdge.press('ArrowLeft');assert.equal(await page.locator('#windowEnd').inputValue(),rows.at(-2).date);assert.equal(await page.locator('#windowStart').inputValue(),startBefore);assert.equal(await page.locator('#rangeEditorChart [data-range-price-through]').getAttribute('data-range-price-through'),rows.at(-2).date);await endEdge.press('ArrowRight');assert.equal(await page.locator('#windowEnd').inputValue(),endBefore);

 const handle=edge.locator('rect');await handle.scrollIntoViewIfNeeded();const box=await handle.boundingBox(),chart=await page.locator('#rangeEditorChart svg').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2-chart.width*.08,box.y+box.height/2,{steps:5});assert.equal(await page.locator('#windowStart').inputValue(),startBefore);await page.mouse.up();assert.ok((await page.locator('#windowStart').inputValue())<startBefore);assert.equal(await page.locator('#windowEnd').inputValue(),endBefore);assert.equal(await page.locator('#result').isVisible(),true);await page.locator('#windowStart').fill(startBefore);await page.locator('#applyWindow').click();
 await page.locator('#rangeEditor summary').click();
 await page.locator('#deStudy > details > summary').click();await page.locator('#deConsent').check();const deBase=d=>({sourceId:'fixture',evidenceRef:'synthetic',observationDate:d,publishedAt:d+'T22:00:00Z',availableAt:d+'T22:00:00Z',firstAvailableVerified:true});const deFuture=(i,settlement)=>({...deBase(rows.at(i).date),root:'NQ',contract:'H',expiry:'2099-03-20',settlement,volume:100,openInterest:200,spotClose:null,spotAvailableAt:null});const de={format:'INVESTLAB_DERIVATIVES_LOCAL_V1',futures:[deFuture(-30,100),deFuture(-5,120),deFuture(-1,999)],positions:[{...deBase(rows.at(-30).date),root:'NQ',scope:'futures-only',category:'asset-manager',long:100,short:60}],volatility:[]};await page.locator('#deFile').setInputFiles({name:'derivatives.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(de))});await page.waitForFunction(()=>document.querySelectorAll('#deFutures tr').length===1);assert.match(await page.locator('#deFutures').innerText(),/120/);assert.doesNotMatch(await page.locator('#deFutures').innerText(),/999/);assert.equal(await page.locator('#dePositions tr').count(),1);
 const positionPanel=page.locator('#deIndexPositions');
 await positionPanel.locator('summary').first().click();
 assert.match(await positionPanel.innerText(),/한 종목 자료만 있음/);
 const pos=(root,i,long,short)=>({...de.positions[0],...deBase(rows.at(i).date),root,long,short});
 const matched={...de,positions:[de.positions[0],pos('NQ',-5,110,50),pos('ES',-30,60,40),pos('ES',-5,60,50)]};
 await page.locator('#deFile').setInputFiles({name:'pair.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(matched))});
 await positionPanel.locator('summary').first().click();
 assert.match(await positionPanel.innerText(),/순변화 방향 엇갈림/);
 assert.match(await positionPanel.innerText(),/롱 증감 \+10 · 숏 증감 -10 · 순변화 \+20/);
 const positionHistory=positionPanel.locator('[data-position-history]');
 await positionHistory.locator(':scope > summary').click();
 assert.match(await positionHistory.innerText(),/관측 이력 2일 · 두 종목 비교 가능 1구간/);
 await positionHistory.locator(':scope > div > details > summary').first().click({timeout:5000});
 assert.match(await positionHistory.innerText(),/네 관측이 모두 가용한 시각.*ES.*순변화 -10.*NQ.*순변화 \+20/s);
 await page.locator('#dePositions tr').first().locator('summary').click();
 assert.match(await page.locator('#dePositions').innerText(),/직전 순포지션 40/);
 await page.locator('#deRoot').selectOption('ES');
 assert.equal(await positionPanel.textContent(),'');
 await page.locator('#deRoot').selectOption('all');
 const members={...matched,positions:[...matched.positions,...[-30,-5].map((i,n)=>({...pos('NQ',i,40,10+n),category:'dealer'}))]};
 await page.locator('#deFile').setInputFiles({name:'members.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(members))});
 const participants=page.locator('#deParticipantPeriods');
 await participants.locator('summary').first().click();
 await participants.locator('summary').filter({hasText:'2개 주체 비교'}).click({timeout:5000});
 assert.match(await participants.innerText(),/딜러 · 순변화 -1.*자산운용사 · 순변화 \+20.*레버리지 펀드 · 해당일 자료 없음/s);
 await page.locator('#deRoot').selectOption('ES');
 assert.doesNotMatch(await participants.textContent(),/NQ/);
 await page.locator('#deRoot').selectOption('all');
 await page.locator('#deFile').setInputFiles({name:'derivatives.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(de))});
 await page.waitForFunction(()=>document.querySelectorAll('#dePositions tr').length===1);
 await page.locator('#deRoot').selectOption('ES');assert.equal(await page.locator('#deFutures tr').count(),0);await page.locator('#deRoot').selectOption('all');assert.equal(await page.locator('#deMaturities tr').count(),6);assert.match(await page.locator('#deMaturities').innerText(),/45 이상.*200.*100.*100/);const vx=(contract,expiry,settlement)=>({...deFuture(-5,settlement),root:'VX',contract,expiry});const vxPacket={...de,futures:[...de.futures,vx('vx1','2098-01-01',15),vx('vx2','2098-02-01',17),vx('vx3','2098-03-01',16)]};await page.locator('#deFile').setInputFiles({name:'derivatives-vx.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(vxPacket))});await page.waitForFunction(()=>document.querySelectorAll('#deCurvePoints tr').length===3);assert.match(await page.locator('#deCurvePoints tr').last().innerText(),/vx3.*16.*-1/);await page.locator('#deRoot').selectOption('NQ');assert.equal(await page.locator('#deMaturities tr').count(),6);assert.match(await page.locator('#deTheory').innerText(),/입력 미확보/);const deDate=rows.at(-5).date,at=deDate+'T20:00:00Z',rate=(annualPct)=>({sourceId:'fixture-rate',evidenceRef:'synthetic',observedAt:deDate+'T18:00:00Z',publishedAt:deDate+'T19:00:00Z',availableAt:deDate+'T19:30:00Z',firstAvailableVerified:true,annualPct}),expiry=new Date(Date.parse(at)+365*86400000).toISOString(),carry={futureObservedAt:at,spotObservedAt:at,spotSourceId:'fixture-spot',spotEvidenceRef:'synthetic',spotPublishedAt:at,spotFirstAvailableVerified:true,expiryAt:expiry,rate:rate(5),dividend:rate(2)},theoryRow={...deFuture(-5,120),expiry:expiry.slice(0,10),spotClose:100,spotAvailableAt:deDate+'T22:00:00Z',carry};const theoryPacket={...de,format:'INVESTLAB_DERIVATIVES_LOCAL_V2',futures:[theoryRow]};await page.locator('#deFile').setInputFiles({name:'theory.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(theoryPacket))});await page.waitForFunction(()=>document.querySelector('#deTheory').textContent.includes('로컬 가정 계산'));assert.match(await page.locator('#deTheory').innerText(),/103\.045/);await page.locator('#deFile').setInputFiles({name:'late-theory.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...theoryPacket,futures:[{...theoryRow,carry:{...carry,rate:{...carry.rate,annualPct:99,availableAt:deDate+'T21:00:00Z'}}}]}))});await page.waitForFunction(()=>document.querySelector('#deTheory').textContent.includes('시점 이후 자료'));assert.doesNotMatch(await page.locator('#deTheory').innerText(),/99\b|103\.045/);await page.locator('#deFile').setInputFiles({name:'derivatives.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(de))});await page.waitForFunction(()=>document.querySelectorAll('#deCurvePoints tr').length===0&&document.querySelectorAll('#deFutures tr').length===1);await page.locator('#deRoot').selectOption('all');
 await page.locator('#oeStudy summary').click();await page.locator('#oeConsent').check();const oeBase=d=>({sourceId:'fixture',evidenceRef:'synthetic',observationDate:d,publishedAt:d+'T22:00:00Z',availableAt:d+'T22:00:00Z',firstAvailableVerified:true,ticker:'NDX',product:'Fixture NDX'});const oeChain=(id,i)=>({...oeBase(rows.at(i).date),id,expiry:'2099-03-20',settlementType:'PM',multiplier:100,underlying:100,completeChain:true,contracts:[{strike:100,side:'call',oi:10,volume:5,gamma:.01,ivPct:20},{strike:100,side:'put',oi:20,volume:5,gamma:.01,ivPct:25}]});const oe={format:'INVESTLAB_OPTIONS_LOCAL_V1',chains:[oeChain('old',-30),oeChain('latest',-5),oeChain('future',-1)],metrics:[{...oeBase(rows.at(-30).date),id:'metrics',vvix:100,skew:130,ivPct:25,rvPct:20,tenorDays:30,convention:'fixture',put25IvPct:28,call25IvPct:22}]};await page.locator('#oeFile').setInputFiles({name:'options.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(oe))});await page.waitForFunction(()=>document.querySelectorAll('#oeChains tr').length===1);assert.equal(await page.locator('#oeBuckets tr').count(),6);assert.match(await page.locator('#oeGroups').innerText(),new RegExp(rows.at(-5).date));assert.equal(await page.locator('#oeMetrics tr').count(),1);await page.locator('#oeChains button').click();assert.match(await page.locator('#oeDetail').innerText(),/가정 A/);assert.match(await page.locator('#oeDetail').innerText(),/Zero Gamma Level 미확인/);assert.equal(await page.locator('#oeStrikes tr').count(),1);assert.match(await page.locator('#oeStrikes').innerText(),/100/);assert.match(await page.locator('#oeBuckets').innerText(),/100/);
 const originalEnd=await page.locator('#windowEnd').inputValue(),originalStart=await page.locator('#windowStart').inputValue();const observationIndex=new Map(rows.map((r,i)=>[r.date,i]));const rangeIndices=async()=>[observationIndex.get(await page.locator('#windowStart').inputValue()),observationIndex.get(await page.locator('#windowEnd').inputValue())];const originalLength=observationIndex.get(originalEnd)-observationIndex.get(originalStart)+1;assert.equal(originalLength,20);await page.locator('#windowSlider').evaluate(el=>{el.value=String(Number(el.max)-10);el.dispatchEvent(new Event('input',{bubbles:true}));});assert.equal(await page.locator('#result').isHidden(),true);assert.equal(await page.locator('#windowEnd').inputValue(),rows.at(-11).date);const shifted=await rangeIndices();assert.equal(shifted[1]-shifted[0]+1,originalLength);assert.equal(shifted[0],observationIndex.get(originalStart)-10);assert.match(await page.locator('#oeGroups').innerText(),new RegExp(rows.at(-30).date));assert.equal(await page.locator('#oeDetail').innerText(),'');await page.locator('#oeConsent').uncheck();assert.equal(await page.locator('#oeChains tr').count(),0);await page.locator('#oeStudy summary').click();assert.match(await page.locator('#deFutures').innerText(),/100/);assert.doesNotMatch(await page.locator('#deFutures').innerText(),/120/);await page.locator('#deConsent').uncheck();assert.equal(await page.locator('#deFutures tr').count(),0);await page.locator('#deStudy > details > summary').click();await page.locator('#windowSlider').evaluate(el=>el.dispatchEvent(new Event('change',{bubbles:true})));assert.equal(await page.locator('#result').isVisible(),true);await page.locator('#prevWindow').click();const previous=await rangeIndices();assert.deepEqual(previous,shifted.map(i=>i-originalLength));assert.equal(await page.locator('#result').isVisible(),true);await page.locator('#nextWindow').click();assert.deepEqual(await rangeIndices(),shifted);assert.equal(await page.locator('#result').isVisible(),true);await page.locator('#prevWindow').click();assert.deepEqual(await rangeIndices(),previous);assert.notEqual(await page.locator('#windowEnd').inputValue(),originalEnd);assert.equal(await page.locator('#pastOutcomePanel').isVisible(),true);assert.equal(await page.locator('#actualOutcomeChart svg').count(),0);const cutoff=await page.locator('#windowEnd').inputValue(),tech=page.locator('#technicalChart .event-range');await tech.getByRole('button',{name:'전체 기간',exact:true}).click();assert.equal(await tech.locator('input[type=date]').last().inputValue(),cutoff);assert.equal(await tech.locator('input[type=date]').last().getAttribute('max'),cutoff);assert.equal(await page.locator('#windowEnd').inputValue(),cutoff);assert.equal(await page.locator('#actualOutcomeChart svg').count(),0);await tech.getByRole('button',{name:'초기 기간',exact:true}).click();assert.equal(await page.locator('#rangeEditorChart [data-range-price-through]').getAttribute('data-range-price-through'),await page.locator('#windowEnd').inputValue());await page.locator('#revealOutcome').click();assert.equal(await page.locator('#actualOutcomeChart [data-series=actual]').count(),1);assert.ok(await page.locator('#outcomeRepeat tbody tr').count()>0);
 assert.match(await page.locator('#limits').textContent(),/중복 제외/);
 assert.equal(await page.locator('[data-episode-sample]').count(),1);
 assert.match(await page.locator('[data-episode-comparison]').innerText(),/기존 중앙값/);
 await page.locator('#windowStart').fill(rows[1500].date);await page.locator('#windowEnd').fill(rows[1536].date);await page.locator('#applyWindow').click();assert.match(await page.locator('#windowStatus').innerText(),/37 관측 거래일/);assert.deepEqual(await rangeIndices(),[1500,1536]);assert.equal(await page.locator('#windowSlider').getAttribute('min'),'36');assert.equal(await page.locator('#windowSlider').inputValue(),'1536');await page.locator('#partialResearch summary').click();await page.waitForFunction(()=>document.getElementById('partialNote').textContent.includes('시작 부분 2관측일은 짧아 분할 검색 제외'));assert.match(await page.locator('#partialNote').innerText(),/시작 부분 2관측일은 짧아 분할 검색 제외/);assert.match(await page.locator('#partialNote').innerText(),/1주 \(5 관측일\)/);await page.locator('#partialResearch summary').click();assert.equal(await page.locator('#actualOutcomeChart svg').count(),0);assert.equal(await page.locator('#outcomeRepeat tbody tr').count(),0);assert.equal(await page.locator('[data-episode-comparison]').count(),0);await page.locator('#patternTracking > summary').click();await page.locator('#freezePattern').click();assert.match(await page.locator('#trackingStatus').innerText(),/최초 기록/);await page.locator('#frozenPathReview > summary').click();await page.locator('#reviewFrozenPath').click();assert.match(await page.locator('#frozenPathStatus').textContent(),/이후 관측 대기/);assert.equal(await page.locator('#frozenPathRows tr').count(),0);await page.locator('#nextWindow').click();await page.locator('#reviewFrozenPath').click();const frozenDate=await page.locator('#windowEnd').inputValue();const frozenHorizon=Number(await page.locator('#horizon').inputValue()),frozenThrough=date=>rows[Math.min(observationIndex.get(date),1536+frozenHorizon)].date;const frozenRows=page.locator('#frozenPathRows tr');assert.equal(await frozenRows.count(),Math.min(observationIndex.get(frozenDate)-1536,frozenHorizon));assert.equal(await frozenRows.last().getAttribute('data-observed-date'),frozenThrough(frozenDate));assert.ok(await frozenRows.evaluateAll(a=>a.every(x=>x.dataset.observedDate<=document.getElementById('windowEnd').value)));assert.equal(await page.locator('#frozenPathChart [data-series=actual]').count(),1);await page.locator('#frozenEpisodes > summary').click();const expectedEpisodeCount=await frozenRows.evaluateAll(rows=>{let previous='within',count=0;for(const row of rows){const current=row.dataset.position;if(current!=='within'&&current!==previous)count++;previous=current;}return count;});assert.equal(await page.locator('#frozenEpisodeRows tr').count(),expectedEpisodeCount);assert.match(await page.locator('#frozenEpisodeStatus').textContent(),new RegExp('이탈 구간 '+expectedEpisodeCount+'건'));assert.match(await page.locator('#frozenEpisodeStatus').textContent(),/범위 내 .*상단 초과 .*하단 미달 .*복귀 미확인/);await page.locator('#comparePattern').click();assert.match(await page.locator('#trackingStatus').innerText(),/동일 검색조건/);await page.locator('#trackingHistory > summary').click();assert.match(await page.locator('#trackingHistoryStatus').innerText(),/비교기록 1건/);await page.locator('#fixedTracking > summary').click();const fixedCount=await page.locator('#fixedTrackingRows tr').count();assert.ok(fixedCount>0);
 assert.equal(await page.locator('#fixedCaseSelect option').count(),fixedCount);
 await page.locator('#fixedCaseSelect').selectOption(String(fixedCount));
 assert.equal(await page.locator('#fixedCaseRows tr').count(),2);
 assert.match(await page.locator('#fixedTrackingStatus').innerText(),/비교 1회/);const firstCheckpoint=await page.locator('#windowEnd').inputValue();await page.locator('#comparePattern').click();assert.match(await page.locator('#trackingHistoryStatus').innerText(),/비교기록 1건/);await page.locator('#trackLaterAnalyses').check();
 await page.locator('#nextWindow').click();
 assert.match(await page.locator('#trackingStatus').innerText(),/자동 추가/);
 assert.match(await page.locator('#trackingHistoryStatus').innerText(),/비교기록 2건/);
 await page.locator('#trackLaterAnalyses').uncheck();
 assert.equal(await page.locator('#frozenPathRows tr').count(),0);assert.equal(await page.locator('#frozenEpisodeRows tr').count(),0);assert.equal(await page.locator('#frozenPathChart svg').count(),0);await page.locator('#reviewFrozenPath').click();const secondFrozenDate=await page.locator('#windowEnd').inputValue();assert.equal(await frozenRows.count(),Math.min(observationIndex.get(secondFrozenDate)-1536,frozenHorizon));assert.equal(await frozenRows.last().getAttribute('data-observed-date'),frozenThrough(secondFrozenDate));await page.locator('#comparePattern').click();assert.match(await page.locator('#trackingHistoryStatus').innerText(),/비교기록 2건/);assert.equal(await page.locator('#fixedTrackingRows tr').count(),fixedCount*2);
 assert.equal(await page.locator('#fixedCaseSelect').inputValue(),String(fixedCount));
 assert.equal(await page.locator('#fixedCaseRows tr').count(),3);
 const jumps=page.locator('#fixedChangeLinks button');
 assert.match(await page.locator('#fixedChangeLinks').innerText(),/인접한 저장 기록/);
 for(const jump of await jumps.all()){
  const target=await jump.getAttribute('data-end');
  await jump.click();
  assert.equal(await page.locator('#fixedCaseRows tr:focus td').first().innerText(),target);
 }
 assert.equal(await page.locator('#fixedTo option').count(),2);
 const intervalStart=page.locator('#fixedFrom');
 assert.equal(await intervalStart.inputValue(),'');
 await intervalStart.selectOption({index:1});
 assert.match(await page.locator('#fixedCohort').innerText(),/저장 기록 3개/);
 assert.equal(await page.locator('#fixedCohort button[data-rank]').count(),fixedCount);
 const movement=page.locator('#fixedSelectionChanges');
 await movement.locator(':scope > summary').click();
 assert.equal(await movement.locator('[data-selection-date]').count(),2);
 const initialMovement=movement.locator('[data-selection-date]').first();
 await initialMovement.locator('summary').click();
 await initialMovement.locator('button').first().click();
 assert.equal(await page.locator('#fixedCaseRows tr:focus td').first().innerText(),firstCheckpoint);
 const distancePaths=page.locator('#fixedDistancePaths');
 await distancePaths.locator(':scope > summary').click();
 assert.match(await distancePaths.innerText(),/방향 전환.*거리 한도/);
 const firstPath=distancePaths.locator('[data-path-rank]').first();
 if(await firstPath.count()){
  await firstPath.locator('summary').click();
  assert.match(await firstPath.innerText(),/거리 감소.*증가.*동일/);
  const point=firstPath.locator('button').first();
  if(await point.count()){
   const date=await point.getAttribute('data-checkpoint');
   await point.click();
   assert.equal(await page.locator('#fixedCaseRows tr:focus td').first().innerText(),date);
  }
 }
 const originalButton=page.locator('#fixedCohort button[data-rank="'+fixedCount+'"]');
 assert.ok(await originalButton.evaluate(n=>n.getBoundingClientRect().height>=48));
 await originalButton.click();
 assert.ok(await page.locator('#fixedCaseRows tr:focus').count());
 await intervalStart.selectOption(firstCheckpoint);
 assert.equal(await movement.locator('[data-selection-date]').count(),1);
 assert.match(await page.locator('#fixedCohort').innerText(),/저장 기록 2개/);
 await page.locator('#fixedTo').selectOption(firstCheckpoint);
 assert.equal(await intervalStart.inputValue(),'');
 assert.equal(await intervalStart.locator('option').count(),2);
 assert.match(await page.locator('#fixedCohort').innerText(),/더 유사 .*덜 유사 .*비교 불가/);
 assert.equal(await page.locator('#fixedCaseSelect').inputValue(),String(fixedCount));
 assert.match(await page.locator('#fixedTrackingStatus').innerText(),/비교 2회/);assert.ok(await page.locator('#trackingHistoryRows tr[data-checkpoint="'+firstCheckpoint+'"]').count()>0);const preserved=await page.locator('#trackingHistoryRows').textContent(),fixedPreserved=await page.locator('#fixedTrackingRows').textContent();const downloadPromise=page.waitForEvent('download');await page.locator('#exportPatternArchive').click();const archiveDownload=await downloadPromise;const archivePath=await archiveDownload.path();assert.ok(archivePath);await page.locator('#patternSnapshotFile').setInputFiles(archivePath);await page.waitForFunction(()=>document.getElementById('trackingStatus').textContent.includes('기존 기준 기록'));assert.equal(await page.locator('#trackingHistoryRows').textContent(),preserved);await page.locator('#clearPattern').click();await page.locator('#patternSnapshotFile').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V1',privateOnly:false}))});await page.waitForFunction(()=>document.getElementById('trackingStatus').textContent.includes('개인 연구기록 파일 형식 오류'));assert.equal(await page.locator('#exportPatternArchive').isDisabled(),true);assert.equal(await page.locator('#trackingHistoryRows tr').count(),0);await page.locator('#patternSnapshotFile').setInputFiles(archivePath);await page.waitForFunction(()=>document.getElementById('trackingStatus').textContent.includes('개인 전체 기록 2건 복원'));assert.equal(await page.locator('#trackingHistoryRows').textContent(),preserved);assert.equal(await page.locator('#fixedTrackingRows').textContent(),fixedPreserved);
 const restoreStart=await page.locator('#windowStart').inputValue(),restoreEnd=await page.locator('#windowEnd').inputValue(),restoreCount=await page.locator('#caseCount').inputValue();
 await page.locator('#caseCount').selectOption(restoreCount==='3'?'5':'3');
 await page.locator('#windowStart').fill('');
 await page.locator('#restorePattern').click();
 assert.match(await page.locator('#status').innerText(),/입력 중인 날짜/);
 assert.notEqual(await page.locator('#caseCount').inputValue(),restoreCount);
 await page.locator('#windowStart').fill(restoreStart);
 await page.locator('#window').selectOption('20');
 assert.notEqual(await page.locator('#windowStart').inputValue(),restoreStart);

 await page.locator('#restorePattern').click();
 assert.equal(await page.locator('#caseCount').inputValue(),restoreCount);
 assert.equal(await page.locator('#windowEnd').inputValue(),restoreEnd);
 assert.equal(await page.locator('#windowStart').inputValue(),restoreStart);
 assert.equal(await page.locator('#window').inputValue(),'custom');
 assert.match(await page.locator('#status').innerText(),/최초 검색조건 복원/);
 assert.equal(await page.locator('#trackLaterAnalyses').isChecked(),false);
 assert.equal(await page.locator('#comparePattern').isDisabled(),true);
 assert.equal(await page.locator('#trackingHistoryRows').textContent(),preserved);
 await page.locator('#analyze').click();
 await page.locator('#prevWindow').click();await page.locator('#comparePattern').click();assert.match(await page.locator('#trackingStatus').textContent(),/이후 기준일/);assert.equal(await page.locator('#trackingHistoryRows').textContent(),preserved);await page.locator('#clearPattern').click();assert.equal(await page.locator('#trackingHistoryRows tr').count(),0);assert.equal(await page.locator('#fixedTrackingRows tr').count(),0);assert.equal(await page.locator('#fixedCaseRows tr').count(),0);assert.equal(await page.locator('#frozenPathRows tr').count(),0);assert.equal(await page.locator('#frozenPathChart svg').count(),0);assert.equal(await page.locator('#reviewFrozenPath').isDisabled(),true);assert.match(await page.locator('#trackingHistoryStatus').textContent(),/비교기록 0건/);assert.equal(await page.locator('#comparePattern').isDisabled(),true);await page.locator('#latestWindow').click();assert.equal(await page.locator('#windowEnd').inputValue(),originalEnd);assert.equal(await page.locator('#pastOutcomePanel').isHidden(),true);await page.locator('#caseCount').selectOption('5');
 const originalHorizon=await page.locator('#horizon').inputValue();const end20=await page.locator('#windowEnd').inputValue();for(const n of ['5','10','20','60','120'])assert.ok(await page.locator('#window option[value="'+n+'"]').count());for(const n of ['5','20','60','120','240'])assert.ok(await page.locator('#horizon option[value="'+n+'"]').count());await page.locator('#window').selectOption('5');assert.equal(await page.locator('#horizon').inputValue(),originalHorizon);assert.equal(await page.locator('#windowEnd').inputValue(),end20);assert.equal(await page.locator('#windowStart').inputValue(),rows.at(-5).date);await page.locator('#analyze').click();assert.match(await page.locator('#status').innerText(),/연구용|부족/);await page.locator('#window').selectOption('20');assert.equal(await page.locator('#horizon').inputValue(),originalHorizon);assert.equal(await page.locator('#windowStart').inputValue(),rows.at(-20).date);await page.locator('#analyze').click();
 const rangeBeforeHorizon=await page.locator('#windowStatus').textContent();await page.locator('#threshold').selectOption('3');await page.locator('#horizon').selectOption('5');assert.equal(await page.locator('#window').inputValue(),'20');assert.equal(await page.locator('#windowStatus').textContent(),rangeBeforeHorizon);assert.equal(await page.locator('#result').isHidden(),true);
 await page.locator('#analyze').click();await page.locator('#analysisLimits summary').click();assert.match(await page.locator('#limits').innerText(),/이후 1주 \(5거래일\) 중 -3%/);assert.match(await page.locator('#limits').innerText(),/5\/20\/60\/120일/);await page.locator('#maProfile').selectOption('legacy');assert.equal(await page.locator('#result').isHidden(),true);await page.locator('#analyze').click();assert.match(await page.locator('#limits').innerText(),/5\/20\/50\/120\/200일/);
 await page.locator('#patternClaims > details > summary').click();assert.equal(await page.locator('#pclCatalog details').count(),8);await page.locator('#pclConsent').check();const pclDate=i=>'2024-01-'+String(i).padStart(2,'0'),pclBase={id:'wave4',kind:'wave',pattern:null,stage:'4',origin:'external',sourceUrl:'https://example.org/synthetic',publishedAt:'2024-01-06T10:00:00Z',availableAt:'2024-01-06T11:00:00Z',interpretation:'synthetic wave4',counterargument:'other count',pivots:[1,2,3,4].map(i=>({date:pclDate(i),label:String(i)})),targetPct:5,invalidatePct:-5},pclPacket={format:'INVESTLAB_PATTERN_CLAIMS_LOCAL_V1',ticker:'NDX',cutoff:'2024-01-06T12:00:00Z',anchorDate:pclDate(5),horizon:5,priceSource:'https://example.org/synthetic',observations:[99,97,105,99,100,150,106,93,99,100,101].map((close,i)=>({date:pclDate(i+1),close})),claims:[pclBase,{...pclBase,id:'wave5',stage:'5',origin:'researcher',pivots:[1,2,3,4,5].map(i=>({date:pclDate(i),label:String(i)})),targetPct:-5,invalidatePct:5}]};await page.locator('#pclFile').setInputFiles({name:'synthetic-pattern.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pclPacket))});await page.waitForFunction(()=>document.querySelector('#pclStatus').textContent.includes('자동 모델 반영 없음'));assert.equal(await page.locator('#pclOutput > div tbody tr').count(),2);assert.match(await page.locator('#pclOutput > div tbody tr').first().innerText(),/목표 먼저 도달/);assert.match(await page.locator('#pclOutput > div tbody tr').last().innerText(),/폐기조건 먼저 도달/);await page.locator('#pclOutput details').first().locator('summary').click();assert.match(await page.locator('#pclOutput details').first().innerText(),/외부 주장/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);await page.locator('#pclConsent').uncheck();assert.equal(await page.locator('#pclOutput').innerText(),'');await page.locator('#patternClaims > details > summary').click();
 await page.locator('#scenarioReview summary').click();await page.locator('#srConsent').check();for(const [id,value] of Object.entries({srId:'synthetic-scenario',srLower:'-3',srUpper:'3',srRationale:'synthetic initial hypothesis'}))await page.locator('#'+id).fill(value);for(const k of ['options','price','credit','fx','shock'])await page.locator('#sr-condition-'+k).fill('synthetic '+k+' condition');await page.locator('#srCreate').click();assert.match(await page.locator('#srOutput').innerText(),/최초 가정: 하락: -100% 이상 -3% 미만/);await page.locator('#srAction').selectOption('maintain');await page.locator('#srReason').fill('test unknown');await page.locator('#srAppend').click();assert.match(await page.locator('#srStatus').innerText(),/유지 확정 보류/);await page.locator('#srAction').selectOption('revise');await page.locator('#srReason').fill('test revision');await page.locator('#srNewLower').fill('-5');await page.locator('#srNewUpper').fill('2');await page.locator('#srAppend').click();assert.match(await page.locator('#srOutput').innerText(),/v2 · 수정 선언/);assert.match(await page.locator('#srOutput').innerText(),/최초 가정: 하락: -100% 이상 -3% 미만/);assert.match(await page.locator('#srOutput').innerText(),/최신 가정: 하락: -100% 이상 -5% 미만/);const srDownload=page.waitForEvent('download');await page.locator('#srExport').click();const srSaved=JSON.parse(await readFile(await (await srDownload).path(),'utf8'));assert.equal(srSaved.initialBands.lowerPct,-3);assert.equal(srSaved.reviews.length,1);await page.locator('#srClear').click();assert.equal(await page.locator('#srOutput').innerText(),'');await page.locator('#srConsent').check();await page.locator('#srFile').setInputFiles({name:'scenario.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(srSaved))});await page.waitForFunction(()=>document.querySelector('#srOutput').textContent.includes('v2 · 수정 선언'));await page.locator('#srAction').selectOption('invalidate');await page.locator('#srReturn').fill('2');
assert.match(await page.locator('#srVersions').innerText(),/v1 · 횡보[\s\S]*v2 · 상승/);
await page.locator('#srReturn').fill('-101');
assert.match(await page.locator('#srVersions').innerText(),/-100% 이상/);
await page.locator('#srReason').fill('test invalidation');await page.locator('#srAppend').click();assert.match(await page.locator('#srOutput').innerText(),/폐기 선언/);assert.equal(await page.locator('#srAppend').isDisabled(),true);
assert.match(await page.locator('#srOutput').innerText(),/폐기된 가정의 과거 경계/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);await page.locator('#srConsent').uncheck();assert.equal(await page.locator('#srOutput').innerText(),'');await page.locator('#scenarioReview summary').click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 // 20-1: test every requested count and an intentionally short observed history without padding.
 await page.locator('#method').selectOption('price');await page.locator('#window').selectOption('20');await page.locator('#horizon').selectOption('20');await page.locator('#analyze').click();
 for(const n of [3,5,10,20]){await page.locator('#caseCount').selectOption(String(n));await page.locator('#analyze').click();assert.equal(await page.locator('#matches tr').count(),n);assert.equal(await page.locator('#overlayChoices input').count(),n);assert.equal(await page.locator('#topCases button').count(),n);assert.equal(await page.locator('#topCaseTitle').textContent(),'선택 '+n+'건 중 실제 '+n+'건');for(const chart of ['historyChart','futureChart','pathOverview'])assert.equal(await page.locator('#'+chart+' [data-series^=case]').count(),n);assert.equal(await page.locator('#patternFollowupRows tr[data-sessions="20"] td').nth(1).textContent(),String(n));}
 await page.locator('#windowStart').fill(rows[80].date);await page.locator('#windowEnd').fill(rows[99].date);await page.locator('#applyWindow').click();
 const shortCount=await page.locator('#matches tr').count();assert.ok(shortCount>0&&shortCount<3);assert.equal(await page.locator('#overlayChoices input').count(),shortCount);assert.equal(await page.locator('#topCaseTitle').textContent(),'선택 20건 중 실제 '+shortCount+'건');assert.match(await page.locator('#status').textContent(),/유사 사례 부족 · 집계 통계 보류/);assert.equal(await page.locator('#futureChart [data-series=median]').count(),0);assert.equal(await page.locator('#futurePanel').isHidden(),true);assert.equal(await page.locator('#historyChart [data-series^=case]').count(),shortCount);const shortRow=page.locator('#patternFollowupRows tr[data-sessions="20"]');assert.equal(await shortRow.locator('td').nth(1).textContent(),String(shortCount));assert.match(await shortRow.textContent(),/표본 부족/);assert.equal(await shortRow.locator('td').nth(2).textContent(),'—');assert.equal(await shortRow.locator('td').nth(7).textContent(),'—');
 // 19-4: complete lack of matches is distinct from absent input; no fabricated case or probability.
 const steep=rows.map((r,i)=>{if(i<rows.length-20)return r;const close=rows.at(-21).close*1.12**(i-(rows.length-21));return {...r,close,open:close*.99,high:close*1.01,low:close*.98};});const noMatch={...data,series:{...data.series,NDX:{...data.series.NDX,rows:steep}}};await page.locator('#file').setInputFiles({name:'no-match.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(noMatch))});await page.waitForFunction(d=>document.getElementById('windowEnd').value===d,rows.at(-1).date);await page.locator('#caseCount').selectOption('5');await page.locator('#analyze').click();assert.equal(await page.locator('#topCaseTitle').textContent(),'선택 5건 중 실제 0건');assert.match(await page.locator('#status').textContent(),/유사 사례 없음 · 집계 통계 보류/);assert.equal(await page.locator('#matches tr').count(),0);assert.equal(await page.locator('#topCases button').count(),0);assert.equal(await page.locator('#overlayChoices input').count(),0);assert.equal(await page.locator('#historyChart [data-series="current"]').count(),1);assert.equal(await page.locator('#historyChart [data-series^="case"]').count(),0);assert.equal(await page.locator('#futurePanel').isHidden(),true);assert.equal(await page.locator('#caseDetail').isHidden(),true);assert.equal(await page.locator('#longChart [data-case]').count(),0);
 // 19-15/20-6: positive excursion fixture, after unchanged original baseline; desktop only, existing zero/noise case covers all widths.
 if(width===1280){const changed=rows.map((row,i)=>{const ratio={1537:.7,1538:.6,1539:1.3}[i];if(!ratio)return row;const close=rows[1536].close*ratio;return {...row,close,open:close*.99,high:close*1.01,low:close*.98};});const episodeData={...data,series:{...data.series,NDX:{...data.series.NDX,rows:changed}}};await page.locator('#file').setInputFiles({name:'episode-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(episodeData))});await page.waitForFunction(d=>document.getElementById('windowEnd').value===d,rows.at(-1).date);await page.locator('#researchAllView').click();await page.locator('#method').selectOption('price');await page.locator('#caseCount').selectOption('5');await page.locator('#horizon').selectOption('20');await page.locator('#windowStart').fill(rows[1500].date);await page.locator('#windowEnd').fill(rows[1536].date);await page.locator('#applyWindow').click();await page.locator('#researchAllView').click();for(const id of ['patternTracking','frozenPathReview','frozenEpisodes']){const detail=page.locator('#'+id);if(await detail.getAttribute('open')===null)await detail.locator(':scope > summary').click();}await page.locator('#freezePattern').click();assert.match(await page.locator('#trackingStatus').textContent(),/최초 기록/);await page.locator('#windowStart').fill(rows[1504].date);await page.locator('#windowEnd').fill(rows[1540].date);await page.locator('#applyWindow').click();await page.locator('#researchAllView').click();await page.locator('#reviewFrozenPath').click();assert.deepEqual(await page.locator('#frozenPathRows tr').evaluateAll(a=>a.map(x=>x.dataset.position)),['below','below','above','within']);const episodes=page.locator('#frozenEpisodeRows tr');assert.equal(await episodes.count(),2);assert.deepEqual(await episodes.evaluateAll(a=>a.map(x=>[x.dataset.direction,x.dataset.endReason])),[['below','opposite-side'],['above','returned-within']]);const cells=await episodes.first().locator('td').allTextContents();assert.equal(cells[1],rows[1537].date);assert.equal(cells[2],rows[1538].date);assert.equal(cells[3],'2');assert.equal(cells[5],rows[1538].date);assert.equal(cells[7],rows[1539].date);assert.equal(await episodes.last().locator('td').nth(7).textContent(),rows[1540].date);await page.locator('#episodeContext > summary').click();assert.equal(await page.locator('#episodeContextSelect option').count(),2);assert.equal(await page.locator('#episodeContextFile').isDisabled(),true);await page.locator('#episodeContextConsent').check();const emptyContext={format:'INVESTLAB_PATTERN_CONTEXT_LOCAL_V1',ticker:'NDX',institution:{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[]},availability:[],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]}};await page.locator('#episodeContextFile').setInputFiles({name:'episode-context.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(emptyContext))});await page.waitForFunction(()=>document.getElementById('episodeContextStatus').textContent.includes('5개 시점 비교'));assert.equal(await page.locator('#episodeContextResults > details[data-role]').count(),5);assert.equal(await page.locator('#episodeContextResults > details:not([data-role]) [data-comparison-basis]').count(),160);assert.equal(await page.locator('#episodeEvidenceTimeline [data-comparison-basis]').count(),80);assert.ok(await page.locator('#episodeContextResults > details:not([data-role]) [data-comparison-basis=missing]').count()>0);assert.equal(await page.locator('#episodeContextResults > details[data-role=baseline] > .scroll tbody tr').count(),16);assert.equal(await page.locator('#episodeContextResults > details[data-role=baseline] [data-indicator-evidence] tbody tr').count(),40);assert.equal(await page.locator('#episodeContextResults > details[data-role=baseline] [data-indicator-evidence] tr[data-status=unbound-source]').count(),40);const st=(id,idx,value)=>({id,groupId:'episode-fixture',institution:'Synthetic institution',ticker:'NDX',publishedAt:rows[idx].date+'T12:00:00Z',target:'2024-12-31',precision:'day',scenario:'base',unit:'index_points',value,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'synthetic'});const records=[st('first',1535,100),st('later',1537,110),st('future',1540,999999)];const riskRecord=(idx,value)=>({seriesId:'I10',sourceId:'synthetic-risk',versionId:'v1',value,observationDate:rows[idx].date,publishedAt:rows[idx].date+'T12:00:00Z',availableAt:rows[idx].date+'T13:00:00Z',evidenceRef:'fixture-risk-'+idx,firstAvailableVerified:true});const populated={...emptyContext,institution:{...emptyContext.institution,records},availability:records.map(r=>({id:r.id,availableAt:r.publishedAt.replace('12:00:00','13:00:00'),evidenceRef:'synthetic '+r.id})),risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic-risk',unit:'points',maxAgeDays:20}],records:[riskRecord(1535,10),riskRecord(1537,15),riskRecord(1540,999999)]}};await page.locator('#episodeContextFile').setInputFiles({name:'episode-populated.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(populated))});await page.waitForFunction(()=>document.querySelector('#episodeContextResults [data-role=baseline]')?.textContent.includes('Synthetic institution'));const epDetails=page.locator('#episodeContextResults > details[data-role]');assert.deepEqual(await epDetails.locator(':scope > summary').allTextContents(),['최초 분석일 · '+rows[1536].date+' · 선언 가용 발표 1건','이탈 시작일 · '+rows[1537].date+' · 선언 가용 발표 1건','최대 이탈일 · '+rows[1538].date+' · 선언 가용 발표 2건','마지막 이탈일 · '+rows[1538].date+' · 선언 가용 발표 2건','다음 관측일 · '+rows[1539].date+' · 선언 가용 발표 2건']);assert.doesNotMatch(await page.locator('#episodeContextResults').textContent(),/999999/);assert.equal(await epDetails.first().locator('a').getAttribute('href'),'https://example.org/report');const indicator=epDetails.filter({has:page.locator('summary').filter({hasText:'최대 이탈일'})}).locator('tr[data-indicator=I10]');assert.equal(await indicator.getAttribute('data-status'),'available-for-review');const indicatorCells=await indicator.locator('td').allTextContents();assert.equal(indicatorCells[2],rows[1537].date);assert.equal(indicatorCells[3],'15');assert.equal(indicatorCells[5],'synthetic-risk');assert.equal(indicatorCells[7],rows[1537].date+'T13:00:00Z');assert.equal(indicatorCells[9],'fixture-risk-1537');await page.locator('#episodeContextSelect').selectOption('1');assert.match(await page.locator('#episodeContextStatus').textContent(),/선택 이탈 2번/);assert.doesNotMatch(await page.locator('#episodeContextResults').textContent(),/999999/);await page.locator('#episodeContextConsent').uncheck();assert.equal(await page.locator('#episodeContextResults > details').count(),0);assert.equal(await page.locator('#episodeContextFile').isDisabled(),true);await page.locator('#clearPattern').click();assert.equal(await episodes.count(),0);assert.equal(await page.locator('#episodeContextSelect').isDisabled(),true);assert.equal(await page.locator('#episodeContextResults > details').count(),0);}
 assert.deepEqual(await page.locator('#symbol option').evaluateAll(a=>a.map(x=>x.value)),['NDX','SPX','TSLA','QLD','USD']);await page.locator('#symbol').selectOption('SPX');await page.locator('#analyze').click();assert.match(await page.locator('#status').innerText(),/확보 실패/);assert.equal(await page.locator('#result').isHidden(),true);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});


test('761 actual-date partial maps share filtered anchor references without changing case selections',async()=>{const b=await chromium.launch();try{const ctx=await b.newContext({viewport:{width:320,height:850}});try{
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin!==new URL(root).origin)return route.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return route.abort();try{return route.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return route.fulfill({status:404,body:'not found'});}});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(root+'pattern-research.html');const localRows=rows.filter(r=>r.date<='2025-06-30'),local={...data,asOf:localRows.at(-1).date,series:{NDX:{...data.series.NDX,rows:localRows,count:localRows.length,last:localRows.at(-1).date},BITU:{status:'unavailable'}}};await p.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(local))});await p.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));await p.locator('#analyze').click();await p.waitForFunction(()=>document.getElementById('researchTab-compare').getAttribute('aria-selected')==='true');if(!await p.locator('#partialResearch').evaluate(e=>e.open))await p.locator('#partialResearch > summary').click();await p.locator('#partialLongMap svg').waitFor({state:'attached'});await p.locator('#researchTab-explore').click();if(!await p.locator('#researchMoreMaps').evaluate(e=>e.open))await p.locator('#researchMoreMaps > summary').click();const date=localRows.at(-10).date,packet={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:data.source,calendar:data.calendar,data_as_of:local.asOf,first_observation:localRows[0].date,last_observation:local.asOf,observation_count:localRows.length,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'}]};await p.locator('#patternEventOverlay > details > summary').click();await p.locator('#patternEventOverlay [data-event-consent]').check();await p.locator('#patternEventOverlay [data-event-file]').setInputFiles({name:'anchor.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await p.waitForFunction(()=>document.querySelector('#patternEventOverlay [data-event-status]').textContent.includes('1개 연결'));
 const markerIds=['longChart','technicalChart','partialRecentMap','partialLongMap'];for(const id of markerIds){const m=p.locator('#'+id+' [data-history-event-marker]');assert.equal(await m.count(),1,id);assert.equal(await m.getAttribute('data-history-event-marker'),'DD-'+date,id);}

 const previous=await p.locator('#partialLongMap [data-case]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.case,n.dataset.caseStart,n.getAttribute('aria-pressed')]));const list=await p.locator('#patternEventOverlay [data-history-event]').count();await p.locator('#patternEventOverlay [data-marker-type="move-down"]').uncheck();for(const id of markerIds)assert.equal(await p.locator('#'+id+' [data-history-event-marker]').count(),0,id);assert.deepEqual(await p.locator('#partialLongMap [data-case]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.case,n.dataset.caseStart,n.getAttribute('aria-pressed')])),previous);assert.equal(await p.locator('#patternEventOverlay [data-history-event]').count(),list);await p.locator('#patternEventOverlay [data-marker-type="move-down"]').check();await p.locator('#partialRecentMap [data-history-event-marker]').press('Enter');const pop=p.locator('#linkedEventPopup');assert.equal(await pop.locator('[data-popup-event-key]').getAttribute('data-popup-event-key'),'NDX|DD-'+date);await pop.getByRole('button',{name:'닫기',exact:true}).click();
 // 762: individually dated selected-case price paths and realized past follow-up only.
 const paired=await p.locator('#pairedDays tr').evaluateAll(ns=>ns.map(n=>[n.cells[0].textContent,n.cells[2].textContent]));assert.ok(paired.length>=5);const pastDate=paired[Math.floor(paired.length/2)][1],pastEnd=paired.at(-1)[1],followDate=localRows.find(r=>r.date>pastEnd)?.date;assert.ok(followDate);const selectedCase=await p.locator('#caseTitle').textContent();const dates=[...new Set([date,pastDate,followDate])].sort();assert.equal(dates.length,3);const revised={...packet,events:dates.map(d=>({id:'DD-'+d,observation_date:d,context_cutoff_date:d,kind:'decline'}))};await p.locator('#patternEventOverlay [data-event-file]').setInputFiles({name:'anchors.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(revised))});await p.locator('#caseActualPast [data-history-event-marker="DD-'+pastDate+'"]').waitFor({state:'attached'});
 const caseExpected={caseCurrent:date,caseActualCurrent:date,casePast:pastDate,caseActualPast:pastDate,caseFuture:followDate};for(const [id,d] of Object.entries(caseExpected))assert.equal(await p.locator('#'+id+' [data-history-event-marker="DD-'+d+'"]').count(),1,id);
 assert.equal(await p.locator('#historyChart [data-history-event-marker],#pathOverview [data-history-event-marker],#caseVolume [data-history-event-marker]').count(),0);await p.locator('#patternEventOverlay [data-marker-type="move-down"]').uncheck();for(const id of Object.keys(caseExpected))assert.equal(await p.locator('#'+id+' [data-history-event-marker]').count(),0,id);assert.equal(await p.locator('#caseTitle').textContent(),selectedCase);assert.equal(await p.locator('#patternEventOverlay [data-history-event]').count(),3);await p.locator('#patternEventOverlay [data-marker-type="move-down"]').check();
 await p.locator('#researchTab-compare').click();if(!await p.locator('#researchCaseDetails').evaluate(e=>e.open))await p.locator('#researchCaseDetails > summary').click();assert.ok(await p.locator('#caseDetailHome #caseRelativeGroup').isVisible());assert.ok(await p.locator('#caseDetailHome #caseActualGroup').isHidden());await p.locator('#openCasePopup').click();assert.equal(await p.locator('#casePopup').evaluate(e=>e.open),true);
 // 24-13: a mobile selected-case detail exposes two related plots at once, without dropping the other four.
 const choice=key=>p.locator('[data-case-chart-choice="'+key+'"]');
 const visible=async()=>await p.locator('#caseDetail [data-case-chart-group]:visible').evaluateAll(ns=>ns.map(n=>n.id));
 assert.deepEqual(await visible(),['caseRelativeGroup']);
 assert.equal(await p.locator('#caseCurrent svg').isVisible(),true);assert.equal(await p.locator('#casePast svg').isVisible(),true);
 assert.ok((await choice('actual').boundingBox()).height>=48);
 const savedTable=await p.locator('#pairedDays').textContent(),savedCase=await p.locator('#caseTitle').textContent();
 await choice('actual').click();assert.deepEqual(await visible(),['caseActualGroup']);assert.equal(await choice('actual').getAttribute('aria-pressed'),'true');
 const actual=p.locator('#caseActualCurrent .event-range'),bounds=()=>actual.locator('input[type=date]').evaluateAll(es=>es.map(e=>e.value));
 const fullBounds=await bounds();await actual.locator('input[type=date]').last().fill(fullBounds[0]);await actual.getByRole('button',{name:'기간 적용',exact:true}).click();const cropped=await bounds();assert.deepEqual(cropped,[fullBounds[0],fullBounds[0]]);assert.notDeepEqual(cropped,fullBounds);
 await choice('follow').click();assert.deepEqual(await visible(),['caseVolume','caseFollowGroup']);assert.ok(await p.locator('#caseFuture svg').isVisible());
 assert.equal(await p.locator('#pairedDays').textContent(),savedTable);assert.equal(await p.locator('#caseTitle').textContent(),savedCase);
 await choice('actual').click();assert.deepEqual(await bounds(),cropped);
 await p.setViewportSize({width:1280,height:850});assert.equal(await choice('actual').isHidden(),true);assert.deepEqual(await visible(),['caseRelativeGroup','caseActualGroup','caseVolume','caseFollowGroup']);
 await p.setViewportSize({width:320,height:850});assert.deepEqual(await visible(),['caseActualGroup']);assert.deepEqual(await bounds(),cropped);
 await actual.getByRole('button',{name:'구간 되돌리기'}).click();assert.deepEqual(await bounds(),fullBounds);
 await choice('relative').click();assert.deepEqual(await visible(),['caseRelativeGroup']);
 const caseMarker=p.locator('#caseCurrent [data-history-event-marker="DD-'+date+'"]');await caseMarker.focus();await p.waitForFunction(()=>{const root=document.querySelector('#caseCurrent .event-range-surface'),svg=root?.querySelector('svg');return svg&&Math.abs(Number(svg.getAttribute('viewBox').split(' ')[2])-Math.max(280,Math.round(root.clientWidth)))<=2;});assert.equal(await caseMarker.evaluate(n=>n===document.activeElement),true);await p.keyboard.press('Enter');const caseEventPopup=p.locator('#linkedEventPopup');assert.equal(await caseEventPopup.locator('[data-popup-event-key]').getAttribute('data-popup-event-key'),'NDX|DD-'+date);const touch=await caseEventPopup.locator('button:visible,a[href]:visible,summary:visible').evaluateAll(ns=>ns.map(n=>({height:n.getBoundingClientRect().height,font:parseFloat(getComputedStyle(n).fontSize)})));assert.ok(touch.length>=3&&touch.every(x=>x.height>=48&&x.font>=17),JSON.stringify(touch));await caseEventPopup.getByRole('button',{name:'닫기',exact:true}).click();assert.equal(await p.locator('#casePopup').evaluate(e=>e.open),true);await p.locator('#closeCasePopup').click();assert.equal(await p.locator('#caseTitle').textContent(),selectedCase);assert.deepEqual(errs,[]);
 await p.locator('#researchTab-explore').click();if(!await p.locator('#researchMoreMaps').evaluate(e=>e.open))await p.locator('#researchMoreMaps > summary').click();
 const map=p.locator('#partialLongMap'),targets=await map.locator('[data-case]').evaluateAll(ns=>ns.map(n=>({id:n.dataset.case,start:n.dataset.caseStart,end:n.dataset.caseEnd})));assert.ok(targets.length);const target=targets[0],inside=localRows.find(r=>r.date>target.start&&r.date<target.end)?.date??target.start;const before=await p.locator('#matches').textContent();await map.locator('[data-case="'+target.id+'"]').press('Enter');await p.locator('#researchTab-explore').click();if(!await p.locator('#researchMoreMaps').evaluate(e=>e.open))await p.locator('#researchMoreMaps > summary').click();await map.locator('input[type=date]').nth(0).fill(inside);await map.locator('input[type=date]').nth(1).fill(inside);await map.getByRole('button',{name:'기간 적용',exact:true}).click();const item=map.locator('[data-case="'+target.id+'"]');assert.equal(await item.getAttribute('data-case-start'),target.start);assert.equal(await item.getAttribute('data-case-end'),target.end);assert.equal(await item.getAttribute('data-visible-case-start'),inside);assert.equal(await item.getAttribute('data-visible-case-end'),inside);assert.equal(await item.getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#matches').textContent(),before);await map.getByRole('button',{name:'전체 기간',exact:true}).click();assert.deepEqual(await map.locator('[data-case]').evaluateAll(ns=>ns.map(n=>({id:n.dataset.case,start:n.dataset.caseStart,end:n.dataset.caseEnd}))),targets);assert.equal(await item.getAttribute('aria-pressed'),'true');
 assert.deepEqual(errs,[]);
 }finally{await ctx.close();}}finally{await b.close();}});

test('826 range editor and paired index graphs show only exact selected ticker cutoff markers, independent toggles',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(root+'pattern-research.html');const localRows=rows.filter(r=>r.date<='2025-06-30'),last=localRows.at(-1).date,day=localRows.at(-4).date,future=localRows.at(-2).date;
 const ndx={...data.series.NDX,rows:localRows,count:localRows.length,last},spx={...ndx,ticker:'SPX',source_symbol:'^GSPC',rows:localRows.map(r=>({...r,close:r.close*2,open:r.open*2,high:r.high*2,low:r.low*2}))};
 const local={...data,asOf:last,series:{NDX:ndx,SPX:spx}};await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(local))});await p.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));await p.locator('#analyze').click();await p.waitForFunction(()=>document.getElementById('researchTab-compare').getAttribute('aria-selected')==='true');await p.locator('#researchTab-explore').click();
 for(const id of ['rangeEditor','researchPairDetails','researchMoreMaps'])if(!await p.locator('#'+id).evaluate(e=>e.open))await p.locator('#'+id+' > summary').click();
 const ov=p.locator('#patternEventOverlay details').first();if(!await ov.evaluate(e=>e.open))await ov.locator('summary').first().click();
 const make=ticker=>({format:'INVESTLAB_EVENT_ANCHORS_V1',ticker,mode:'decline',source:data.source,calendar:data.calendar,data_as_of:last,first_observation:localRows[0].date,last_observation:last,observation_count:localRows.length,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[day,future].map(date=>({id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'}))});
 await p.locator('#patternEventOverlay [data-event-consent]').check();await p.locator('#patternEventOverlay [data-event-file]').setInputFiles(['NDX','SPX'].map(ticker=>({name:ticker+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(make(ticker)))})));
 const ids=['rangeEditorChart','indexPairChart','indexSpreadChart'],key='NDX|DD-'+day;await p.locator('#indexPairChart [data-history-event-marker]').first().waitFor({state:'attached'});
 for(const id of ids){const keys=await p.locator('#'+id+' [data-history-event-keys]').evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.getAttribute('data-history-event-keys'))));assert.ok(keys.includes(key),id);assert.ok(keys.every(k=>k.startsWith('NDX|')),id);}
 const m=p.locator('#indexPairChart [data-history-event-marker]').first();await m.press('Enter');const pop=p.locator('#linkedEventPopup');assert.ok((await pop.locator('[data-popup-event-key]').evaluateAll(ns=>ns.map(n=>n.dataset.popupEventKey))).includes(key));await pop.getByRole('button',{name:'닫기',exact:true}).click();
 const pair=p.locator('#indexPairChart'),spread=p.locator('#indexSpreadChart'),pairMetrics=await p.locator('#indexPairMetrics').textContent(),pairState=await p.locator('#indexPairState').textContent(),pairStatus=await p.locator('#indexPairStatus').textContent(),cut=await p.locator('#windowEnd').inputValue();
 const markerKeys=el=>el.locator('[data-history-event-keys]').evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.getAttribute('data-history-event-keys'))).sort());
 const allKeys=await markerKeys(spread),pairPath=await pair.locator('path[data-series]').evaluateAll(ns=>ns.map(n=>n.getAttribute('d')));assert.ok(pairPath.length===2);assert.match(pairStatus,/1개월 \(20거래일\).*나스닥100/);
 await pair.locator('input[type=date]').first().fill(future);await pair.getByRole('button',{name:'기간 적용',exact:true}).click();assert.deepEqual(await markerKeys(pair),['NDX|DD-'+future]);assert.deepEqual(await markerKeys(spread),allKeys);assert.equal(await p.locator('#indexPairMetrics').textContent(),pairMetrics);assert.equal(await p.locator('#indexPairState').textContent(),pairState);assert.equal(await p.locator('#indexPairStatus').textContent(),pairStatus);assert.equal(await p.locator('#windowEnd').inputValue(),cut);
 await pair.getByRole('button',{name:'초기 기간',exact:true}).click();assert.deepEqual(await markerKeys(pair),allKeys);assert.deepEqual(await pair.locator('path[data-series]').evaluateAll(ns=>ns.map(n=>n.getAttribute('d'))),pairPath);
 await spread.locator('input[type=date]').last().fill(day);await spread.getByRole('button',{name:'기간 적용',exact:true}).click();assert.deepEqual(await markerKeys(spread),[key]);assert.deepEqual(await markerKeys(pair),allKeys);await spread.getByRole('button',{name:'전체 기간',exact:true}).click();
 await p.locator('#patternEventOverlay [data-marker-type="move-down"]').uncheck();for(const id of ids)assert.equal(await p.locator('#'+id+' [data-history-event-marker]').count(),0,id);await p.locator('#patternEventOverlay [data-marker-type="move-down"]').check();
 await p.locator('#windowEnd').fill(day);await p.locator('#windowStart').fill(localRows.at(-24).date);await p.locator('#applyWindow').click();assert.equal(await p.locator('#rangeEditorChart [data-range-price-through]').getAttribute('data-range-price-through'),day);assert.ok(!(await p.locator('#rangeEditorChart [data-history-event-keys]').evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.getAttribute('data-history-event-keys'))))).includes('NDX|DD-'+future));assert.equal(await p.locator('#indexPairChart [data-history-event-marker]').count(),0);
 await p.locator('#patternEventOverlay [data-event-consent]').uncheck();assert.equal(await p.locator('#rangeEditorChart [data-history-event-marker]').count(),0);assert.deepEqual(errs,[]);
 }finally{await c.close();}}finally{await b.close();}
});

test('827 explicit pattern episode history is preserved on date change, private export and exact restore',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},acceptDownloads:true,serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'pattern-research.html');
 const changed=rows.map((row,i)=>{const ratio={1537:.7,1538:.6,1539:1.3}[i];if(!ratio)return row;const close=rows[1536].close*ratio;return {...row,close,open:close*.99,high:close*1.01,low:close*.98};});
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...data,series:{...data.series,NDX:{...data.series.NDX,rows:changed}}}))});await p.waitForFunction(d=>document.getElementById('windowEnd').value===d,rows.at(-1).date);
 await p.locator('#researchAllView').click();if(!await p.locator('#advancedControls').evaluate(n=>n.open))await p.locator('#advancedControls > summary').click();await p.locator('#method').selectOption('price');await p.locator('#caseCount').selectOption('5');await p.locator('#horizon').selectOption('20');
 const set=async(a,z)=>{await p.locator('#windowStart').fill(rows[a].date);await p.locator('#windowEnd').fill(rows[z].date);await p.locator('#applyWindow').click();await p.locator('#researchAllView').click();};
 const open=async()=>{for(const id of ['patternTracking','frozenPathReview','frozenEpisodes','savedEpisodeHistory']){const q=p.locator('#'+id);if(!await q.evaluate(n=>n.open))await q.locator(':scope > summary').click();}};
 await set(1500,1536);await open();await p.locator('#freezePattern').click();assert.equal(await p.locator('#saveEpisodeReview').isDisabled(),true);await p.locator('#reviewFrozenPath').click();assert.equal(await p.locator('#saveEpisodeReview').isDisabled(),true);
 await set(1502,1538);await open();await p.locator('#reviewFrozenPath').click();await p.locator('#saveEpisodeReview').click();await p.locator('#saveEpisodeReview').click();assert.equal(await p.locator('#savedEpisodeRows tr').count(),1);assert.match(await p.locator('#savedEpisodeRows').innerText(),/기준일 종료/);
 await set(1504,1540);await open();assert.equal(await p.locator('#saveEpisodeReview').isDisabled(),true);assert.equal(await p.locator('#savedEpisodeRows tr').count(),1);await p.locator('#reviewFrozenPath').click();await p.locator('#saveEpisodeReview').click();assert.equal(await p.locator('#savedEpisodeRows tr').count(),2);assert.match(await p.locator('#savedEpisodeRows tr').last().innerText(),/반대 방향 이탈.*범위 복귀 관측/);
 const resolution=p.locator('#episodeResolution');
 await resolution.locator('summary').click();
 assert.match(await resolution.innerText(),/하단 시작 1건 .*지속 1일.*1회 후 · 복귀 0 · 반대편 전환 0 · 계속 이탈 1 · 미확인 0.*3회 후 · 복귀 0 · 반대편 전환 1.*상단 시작 1건 .*직접 전환 1건.*1회 후 · 복귀 1/s);
 await p.locator('#episodeContext > summary').click();
 await p.locator('#episodeContextConsent').check();
 const packet={format:'INVESTLAB_PATTERN_CONTEXT_LOCAL_V1',ticker:'NDX',institution:{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[]},availability:[],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]}};
 await p.locator('#episodeContextFile').setInputFiles({name:'context.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 const timeline=p.locator('#episodeEvidenceTimeline');
 await timeline.waitFor({timeout:5000});
 assert.equal(await timeline.locator('[data-phase=opening] [data-questions] > details').count(),6);
 assert.equal(await timeline.locator('[data-phase=opening] tbody tr').count(),16);
 assert.match(await timeline.innerText(),/0개 분야/);
 assert.ok(await timeline.locator('[data-phase=later]').count()>0);
 const opening=timeline.locator('[data-phase=opening]');
 assert.equal(await opening.locator('[data-interval-domain]').count(),16);
 assert.equal(await opening.locator('[data-interval-basis=absent]').count(),40);
 assert.match(await opening.locator('[data-questions]').textContent(),/R05, R07/);
 const first=rows[1536].date;
 packet.risk.bindings=[{seriesId:'I21',sourceId:'fixture',unit:'ratio',maxAgeDays:30}];
 packet.risk.records=[{seriesId:'I21',sourceId:'fixture',versionId:'v1',observationDate:first,publishedAt:first+'T10:00:00Z',availableAt:first+'T12:00:00Z',firstAvailableVerified:true,value:11,evidenceRef:'early-only'}];
 await p.locator('#episodeContextFile').setInputFiles({name:'context2.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 const gained=opening.locator('[data-interval-domain=R07] [data-interval-basis=gained]');
 await gained.waitFor({state:'attached',timeout:5000});
 assert.match(await gained.textContent(),/공표 .*10:00:00Z.*가용 .*12:00:00Z.*early-only/);
 assert.equal(await timeline.locator('[data-phase=later] [data-interval-basis=gained]').count(),0);
 const changes=p.locator('#episodeChangeLedger');
 const firstInterval=changes.locator('details').first();
 await firstInterval.locator('summary').click();
 assert.match(await firstInterval.innerText(),/이탈 당시.*변동 0개 지표.*자료 추가 1.*R07.*기업 실적/s);
 await p.locator('#episodeContextConsent').uncheck();
 assert.equal(await changes.count(),0);
 assert.equal(await timeline.count(),0);
 const pending=p.waitForEvent('download');await p.locator('#exportPatternArchive').click();const archive=JSON.parse(await readFile(await (await pending).path(),'utf8'));assert.equal(archive.format,'INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V2');assert.equal(archive.episodeHistory.length,2);assert.equal(archive.modelEligible,false);
 for(const entry of archive.episodeHistory){
  const review=reviewSavedPatterns([archive],{consent:true,through:entry.asOf});
  assert.deepEqual(review.rows[0].trajectory.map(x=>x.date),entry.observations.map(x=>x.date));
  assert.equal(review.rows[0].asOf,entry.asOf);
  assert.equal(review.eligible,0);
 }
 await p.locator('#clearPattern').click();assert.equal(await resolution.count(),0);assert.equal(await p.locator('#savedEpisodeRows tr').count(),0);await p.locator('#patternSnapshotFile').setInputFiles({name:'private-synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(archive))});await p.waitForFunction(()=>document.querySelectorAll('#savedEpisodeRows tr').length===2);assert.equal(await p.locator('#saveEpisodeReview').isDisabled(),true);assert.equal(await p.locator('#savedEpisodeRows tr').first().getAttribute('data-saved-as-of'),rows[1538].date);assert.equal(await p.locator('#savedEpisodeRows tr').last().getAttribute('data-saved-as-of'),rows[1540].date);assert.deepEqual(errors,[]);
 const priorFile=d=>p.locator('#patternPriorPrices').setInputFiles({name:'prior.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 const earlier=structuredClone(data);
 earlier.series.NDX.rows[100].close+=1;
 await priorFile(earlier);
 await p.locator('#batchPattern').click({timeout:5000});
 await p.locator('#batchPatternStatus').filter({hasText:'시세 변경'}).waitFor({timeout:4000});
 assert.match(await p.locator('#patternInputDiff').innerText(),/다른 날짜 1건.*종가/s);
 if(!await p.locator('#fixedTracking').evaluate(n=>n.open))await p.locator('#fixedTracking > summary').click({timeout:4000});
 assert.equal(await p.locator('#fixedCaseRows tr').count(),1);
 assert.match(await p.locator('#fixedCaseRows tr').innerText(),/최초/);
 const many=structuredClone(data);
 for(let i=100;i<=121;i++)many.series.NDX.rows[i].close*=1.001;
 await priorFile(many);
 await p.locator('#batchPattern').click();
 const diffView=p.locator('#patternInputDiff');
 await diffView.getByText(/다른 날짜 22건/).waitFor({timeout:5000});
 assert.equal(await diffView.locator('[data-diff-date]').count(),20);
 await diffView.locator('select').selectOption('close');
 await diffView.getByRole('button',{name:'마지막',exact:true}).click();
 assert.equal(await diffView.locator('[data-diff-date]').count(),2);
 await diffView.locator('input[type=date]').fill(rows[100].date);
 await diffView.locator('input[type=date]').dispatchEvent('change');
 assert.equal(await diffView.locator('[data-diff-date]').count(),1);
 assert.match(await p.locator('#batchPatternStatus').innerText(),/시세 변경/);
 assert.equal(await p.locator('#fixedCaseRows tr').count(),1);
 await priorFile(data);
 const previousCaseCount=await p.evaluate(()=>{
  const input=document.getElementById('caseCount'),old=input.value;
  document.getElementById('batchPattern').click();
  input.value=old==='3'?'5':'3';
  return old;
 });
 await p.locator('#batchPatternStatus').filter({hasText:'검색조건 또는 날짜가 변경'}).waitFor({timeout:5000});
 assert.equal(await p.locator('#fixedCaseRows tr').count(),1);
 await p.locator('#caseCount').evaluate((el,value)=>{el.value=value;},previousCaseCount);
 await p.locator('#batchPattern').click({timeout:5000});
 await p.locator('#batchPatternStatus').filter({hasText:'관측일 4건 추가'}).waitFor({timeout:7000});
 assert.equal(await p.locator('#fixedCaseRows tr').count(),5);
 assert.match(await p.locator('#fixedTrackingStatus').textContent(),/추가 가능 26건/);
 assert.equal(await p.locator('#savedEpisodeRows tr').count(),2);
 assert.match(await p.locator('#patternInputDiff').innerText(),/다른 날짜 0건/);
 await p.locator('details:has(> label > #patternPriorPrices) > summary').click({timeout:4000});await p.locator('#clearPriorPrices').click({timeout:4000});
 assert.equal(await p.locator('#patternInputDiff').textContent(),'');
 const downloadAgain=p.waitForEvent('download');
 await p.locator('#exportPatternArchive').click();
 const updated=JSON.parse(await readFile(await (await downloadAgain).path(),'utf8'));
 assert.deepEqual(updated.baseline,archive.baseline);
 assert.deepEqual(updated.episodeHistory,archive.episodeHistory);
 assert.deepEqual(updated.checkpoints.map(x=>x.queryEnd),rows.slice(1537,1541).map(r=>r.date));
 await p.locator('#batchPattern').click();
 await p.locator('#batchPatternStatus').filter({hasText:'늦은 분석일'}).waitFor({timeout:3000});
 assert.equal(await p.locator('#fixedCaseRows tr').count(),5);
 const sparse=structuredClone(updated);
 for(const key of ['fixedHistory','checkpoints','replayHistory'])sparse[key]=[updated[key][1],updated[key][3]];
 await p.locator('#clearPattern').click();
 await p.locator('#patternSnapshotFile').setInputFiles({name:'sparse.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sparse))});
 await p.waitForFunction(()=>document.querySelectorAll('#fixedCaseRows tr').length===3);
 await p.locator('#patternGapsOnly').check();
 const preview=await p.locator('#patternGapPreview').innerText();
 assert.match(preview,/누락 관측일 2건/);
 assert.ok(preview.includes(rows[1537].date)&&preview.includes(rows[1539].date));
 await p.locator('#batchPattern').click();
 await p.locator('#batchPatternStatus').filter({hasText:'관측일 2건 추가'}).waitFor({timeout:10000});
 const restoredFile=p.waitForEvent('download');
 await p.locator('#exportPatternArchive').click();
 const filled=JSON.parse(await readFile(await (await restoredFile).path(),'utf8'));
 assert.equal(filled.format,'INVESTLAB_PATTERN_PRIVATE_ARCHIVE_V3');
 assert.deepEqual(filled,{...updated,replayHistory:updated.checkpoints.map(({queryEnd},i)=>({queryEnd,mode:i%2?'batch':'gap'}))});
 await p.locator('#clearPattern').click();
 await p.locator('#patternSnapshotFile').setInputFiles({name:'filled.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(filled))});
 await p.locator('#trackingHistoryStatus').filter({hasText:'일괄 계산 2건 · 중간 복원 2건'}).waitFor({state:'attached',timeout:5000});
 assert.match(await p.locator('#fixedTrackingRows tr').first().textContent(),/중간 복원/);
 assert.match(await p.locator('#fixedCaseRows tr').nth(1).textContent(),/중간 복원/);
 assert.match(await p.locator('#trackingHistoryRows tr').last().textContent(),/일괄 계산/);
 const pairedView=p.locator('#gapPathComparison');
 assert.match(await pairedView.textContent(),/복원 전에도 있던 두 날짜/);
 await p.locator('#fixedFrom').selectOption(rows[1536].date);
 assert.match(await pairedView.textContent(),/중간 복원 2건.*공통 사례/);
 const release=rows.findIndex(x=>x.date==='2024-08-14');
 await set(release-40,release-4);
 const outcome=p.locator('#actualOutcomeChart');
 assert.equal(await outcome.locator('[data-policy-date]').count(),0);
 await p.locator('#revealOutcome').evaluate(el=>el.click());
 await outcome.locator('[data-policy-observed="2024-08-14"]').waitFor({state:'attached',timeout:5000});
 assert.match(await outcome.locator('[data-market-dates]').textContent(),/소비자물가.*2024-07/s);
 await set(release-30,release+6);
 const publication=p.locator('#technicalChart [data-policy-observed="2024-08-14"]');
 await publication.waitFor({state:'attached',timeout:5000});
 const normalized=await p.evaluate(async()=>{
  const {drawOhlcv}=await import('./src/ui/phase2-price-chart.mjs');
  const host=document.createElement('div');
  const dates=['2024-08-13','2024-08-14','2024-08-15'];
  const points=dates.map((date,i)=>({date,close:99+i}));
  drawOhlcv(host,points,'상대 가격',[],{indexTicker:'NDX',originalPrices:points.map(x=>({...x,close:x.close*10})),relative:true,researchDates:true});
  const cy=host.querySelector('[data-policy-observed]').getAttribute('cy');
  return [Number(cy),host.querySelector('[data-market-dates]').textContent];
 });
 assert.ok(normalized[0]>15&&normalized[0]<220);
 assert.match(normalized[1],/발표일 입력 지수 1,000/);
 assert.deepEqual(errors,[]);

 }finally{await c.close();}}finally{await b.close();}
});

test('828 committed range auto-requeries opted-in supplied context and previously executed technical conditions; preview and invalidation do not leak',async()=>{
 const browser=await chromium.launch();try{const c=await browser.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(root+'pattern-research.html');await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.waitForFunction(()=>!document.querySelector('#analyze').disabled);
 await p.locator('#researchAllView').click();for(const id of ['advancedControls','advancedFactorResearch'])if(!await p.locator('#'+id).evaluate(n=>n.open))await p.locator('#'+id+' > summary').click();
 const set=async(a,z)=>{await p.locator('#windowStart').fill(rows[a].date);await p.locator('#windowEnd').fill(rows[z].date);await p.locator('#applyWindow').click();await p.locator('#researchAllView').click();};
 await p.locator('#method').selectOption('price');await set(1764,1800);if(!await p.locator('#pfContext').evaluate(n=>n.open))await p.locator('#pfContext > summary').click();
 const pub=rows[1801].date+'T12:00:00Z',st={id:'synthetic',groupId:'fixture',institution:'Synthetic institution',ticker:'NDX',publishedAt:pub,target:rows[2000].date,precision:'day',scenario:'base',unit:'index_points',value:123,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'synthetic'};
 const pc={format:'INVESTLAB_PATTERN_CONTEXT_LOCAL_V1',ticker:'NDX',institution:{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[st]},availability:[{id:st.id,availableAt:pub,evidenceRef:'synthetic'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]}};
 pc.publicPlans=[{statementId:st.id,groupId:st.groupId,ticker:st.ticker,plan:'synthetic plan',sourceUrl:'https://example.org/plan',publishedAt:pub,availableAt:pub}];
 await p.locator('#pcConsent').check();await p.locator('#pcFile').setInputFiles({name:'context.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pc))});await p.waitForFunction(()=>document.querySelector('#pcStatus').textContent.includes('5개 시점 비교'));assert.match(await p.locator('#pcResults > details').nth(4).locator(':scope > summary').textContent(),/선언 가용 발표 0건/);const second=p.locator('#topCases [data-detail-case="2"]');
 await second.click();
 assert.equal(await p.locator('#pcCase').inputValue(),'1');
 const label=await p.locator('#pcCase option:checked').textContent();
 const aligned=p.locator('#pcAligned > details');
 assert.equal(await aligned.count(),2);
 assert.ok((await aligned.first().locator('summary').textContent()).includes(label.split(' ')[1]));
 assert.ok((await aligned.last().locator('summary').textContent()).includes(label.split(' ').at(-1)));
 assert.equal(await aligned.last().locator('tbody tr').count(),40);
 assert.ok((await p.locator('#pcStatus').textContent()).includes(label.split(' ')[1]));
 await p.locator('#pcCase').selectOption('0');
 assert.equal(await second.getAttribute('aria-pressed'),'false');
 assert.equal(await p.locator('#topCases [data-detail-case="1"]').getAttribute('aria-pressed'),'true');
 if(!await p.locator('#partialResearch').evaluate(n=>n.open))await p.locator('#partialResearch > summary').click();
 await p.locator('#partialCases [data-detail-case]').first().click({timeout:6000});
 assert.equal(await p.locator('#pcCase').evaluate(n=>n.selectedIndex),-1);
 assert.equal(await p.locator('#pcResults > details').count(),0);
 await second.click();
 assert.equal(await p.locator('#pcResults > details').nth(4).count(),1);
 await p.locator('#pcReuse').check();
 if(!await p.locator('#advancedFactorResearch').evaluate(n=>n.open))await p.locator('#advancedFactorResearch > summary').click();for(const el of await p.locator('#advancedFactorChoices input').all())await el.setChecked((await el.getAttribute('value'))==='price');await p.locator('#advancedFactorRun').click();assert.match(await p.locator('#advancedFactorStatus').textContent(),new RegExp(rows[1800].date));
 await p.locator('#windowSlider').evaluate(el=>{el.value='1820';el.dispatchEvent(new Event('input',{bubbles:true}));});assert.equal(await p.locator('#pcResults > details').count(),0);assert.equal(await p.locator('[data-advanced-case]').count(),0);
 await p.locator('#windowSlider').evaluate(el=>el.dispatchEvent(new Event('change',{bubbles:true})));await p.locator('#researchAllView').click();assert.match(await p.locator('#pcStatus').textContent(),new RegExp(rows[1820].date));assert.match(await p.locator('#pcResults > details').nth(4).locator(':scope > summary').textContent(),/선언 가용 발표 1건/);assert.match(await p.locator('#advancedFactorStatus').textContent(),new RegExp(rows[1820].date));assert.ok(await p.locator('[data-advanced-case]').count());
 const latestContext=p.locator('#pcResults > details').nth(4);
 assert.match(await latestContext.locator('details > summary').filter({hasText:'공개 투자계획'}).textContent(),/공개 투자계획 1건/);
 assert.match(await latestContext.textContent(),/synthetic plan/);
 assert.equal(await p.locator('#pcCase').inputValue(),'0');
 assert.match(await p.locator('#pcStatus').textContent(),/선택 사례 1번/);
 await set(1764,1800);assert.doesNotMatch(await latestContext.textContent(),/synthetic plan/);assert.match(await p.locator('#pcResults > details').nth(4).locator(':scope > summary').textContent(),/선언 가용 발표 0건/);await p.locator('#pcConsent').uncheck();await set(1784,1820);assert.equal(await p.locator('#pcResults > details').count(),0);assert.equal(await p.locator('#pcReuse').isChecked(),false);await p.locator('#caseCount').selectOption('3');assert.equal(await p.locator('[data-advanced-case]').count(),0);assert.deepEqual(errs,[]);
 }finally{await c.close();}}finally{await browser.close();}
});

test('866 actual pattern page preserves, appends, rejects and locally restores alternative wave counts',async()=>{const b=await chromium.launch();try{for(const width of [1280,390,320]){const c=await b.newContext({viewport:{width,height:850},acceptDownloads:true,serviceWorkers:'block'});try{const requests=[],errors=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const page=await c.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'pattern-research.html#patternClaims');await page.locator('#patternClaims > details > summary').click();
 const date=i=>'2024-01-'+String(i).padStart(2,'0'),url='https://example.org/synthetic',base={id:'wave4',kind:'wave',pattern:null,stage:'4',origin:'external',sourceUrl:url,publishedAt:'2024-01-06T10:00:00Z',availableAt:'2024-01-06T11:00:00Z',interpretation:'synthetic wave 4',counterargument:'other count possible',pivots:[1,2,3,4].map(i=>({date:date(i),label:String(i)})),targetPct:5,invalidatePct:-5},alt={...base,id:'wave5',stage:'5',origin:'researcher',pivots:[1,2,3,4,5].map(i=>({date:date(i),label:String(i)})),targetPct:-5,invalidatePct:5};const initial={format:'INVESTLAB_PATTERN_CLAIMS_LOCAL_V1',ticker:'NDX',cutoff:'2024-01-06T12:00:00Z',anchorDate:date(5),horizon:5,priceSource:url,observations:[99,97,105,99,100,150,106,93,99,100,101].map((close,i)=>({date:date(i+1),close})),claims:[base]},addition={...initial,claims:[alt]};
 const put=async(id,x)=>page.locator(id).setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});await page.locator('#pclConsent').check();await put('#pclFile',initial);await page.waitForFunction(()=>document.querySelector('#pclOutput').textContent.includes('동시 비교 1개'));assert.equal(await page.locator('#pclFile').isDisabled(),true);assert.equal(await page.locator('#pclAppendFile').isEnabled(),true);const first=await page.locator('#pclOutput table').first().locator('tbody tr').first().textContent();await put('#pclAppendFile',addition);await page.waitForFunction(()=>document.querySelector('#pclOutput').textContent.includes('동시 비교 2개'));assert.equal(await page.locator('#pclOutput table').first().locator('tbody tr').count(),2);assert.equal(await page.locator('#pclOutput table').first().locator('tbody tr').first().textContent(),first);assert.match(await page.locator('#pclOutput table').first().innerText(),/목표 먼저 도달.*폐기조건 먼저 도달/s);const original=await page.locator('#pclOutput').textContent();await put('#pclAppendFile',addition);await page.waitForFunction(()=>document.querySelector('#pclStatus').textContent.includes('추가 보류'));assert.equal(await page.locator('#pclOutput').textContent(),original);await put('#pclAppendFile',{...addition,ticker:'SPX'});await page.waitForFunction(()=>document.querySelector('#pclStatus').textContent.includes('같은 지수'));assert.equal(await page.locator('#pclOutput').textContent(),original);
 const downloadP=page.waitForEvent('download');await page.locator('#pclExport').click();const download=await downloadP;const restored=JSON.parse(await readFile(await download.path(),'utf8'));assert.deepEqual(restored,{...initial,claims:[base,alt]});await page.locator('#pclClear').click();assert.equal(await page.locator('#pclOutput').textContent(),'');assert.equal(await page.locator('#pclExport').isDisabled(),true);await page.locator('#pclConsent').check();await put('#pclFile',restored);await page.waitForFunction(()=>document.querySelector('#pclOutput').textContent.includes('동시 비교 2개'));assert.equal(await page.locator('#pclOutput').textContent(),original);
 const pairText=page.locator("#pclWavePairs");
 await pairText.waitFor({state:"visible"});
 assert.match(await pairText.innerText(),/판독일 4개 · 5파 추가 판독/);
 assert.match(await pairText.innerText(),/목표 방향 상반 · 관측 기간 완료/);
 assert.match(await pairText.innerText(),/폐기 2024-01-08/);
await page.locator('#pclClear').click();await page.locator('#pclConsent').check();
 await put('#pclFile',{...restored,observations:restored.observations.slice(0,7)});
 await page.locator('#pclFollowFile:enabled').waitFor({state:'attached'});
 await put('#pclFollowFile',{...restored,claims:[{...base,targetPct:15},alt]});
 await page.waitForFunction(()=>document.querySelector('#pclStatus').textContent.includes('추가 보류'));
 await put('#pclFollowFile',restored);
 await page.waitForFunction(()=>document.querySelector('#pclStatus').textContent.includes('후속 관측 1 → 5 / 5개'));
 assert.match(await pairText.innerText(),/폐기 2024-01-08/);
 await page.locator('#pclConsent').uncheck();assert.equal(await page.locator('#pclOutput').textContent(),'');assert.equal(await page.locator('#pclAppendFile').isDisabled(),true);
 assert.equal(await pairText.count(),0);
 const cohort=(await import('./top-pattern-cohort-fixture.mjs')).packet();
 cohort.signals[1].state=false;
 await page.locator('#pclConsent').check();
 await put('#pclFile',cohort);
 const select=page.locator('#pclPattern');
 await select.waitFor({state:'visible'});
 assert.equal(await select.locator('option').count(),7);
 assert.match(await page.locator('#pclStatus').innerText(),/공통 4건 · 하락 2건/);
 const cohortFirst=page.locator('#pclOutput section tbody tr').first();
 assert.match(await cohortFirst.innerText(),/포착/);
 await select.selectOption('double-top');
 assert.match(await cohortFirst.innerText(),/미탐/);
 assert.equal(await page.locator('#pclExport').isDisabled(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await page.locator('#pclConsent').uncheck();
 assert.equal(await select.count(),0);
 await page.locator('#pclCloseStudy > summary').click();
 await page.locator('#pclCloseConsent').check();
 const closeRows=Array.from({length:100},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:100+i/10}));
 await put('#pclCloseFile',{asOf:closeRows.at(-1).date,series:{NDX:{rows:closeRows},SPX:{rows:closeRows}}});
 await page.locator('#pclCloseRun').click();
 const closeSummary=page.locator('#pclCloseSummary');
 await closeSummary.waitFor({state:'visible'});
 assert.match(await closeSummary.innerText(),/평가 2건 · 하락 0건/);
 assert.equal(await closeSummary.locator('tbody tr').count(),7);
 await page.locator('#pclClosePopulation').selectOption('daily');
 assert.match(await closeSummary.innerText(),/평가 21건 · 하락 0건/);
 assert.match(await closeSummary.innerText(),/산출 불가/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await page.locator('#pclCloseTicker').selectOption('SPX');
 assert.equal(await closeSummary.count(),0);
 await page.locator('#pclCloseConsent').uncheck();
 assert.equal(await page.locator('#pclCloseFile').isDisabled(),true);
 assert.equal(await page.locator('#pclCloseOutput').innerText(),'');
 await page.locator('#pclCloseStudy > summary').click();
 const compound=(await import('./compound-feature-fixture.mjs')).packet();
 compound.evidence=compound.evidence.filter(e=>e.feature!=='R16'||e.anchor!=='2024-01-16');
 await page.locator('#pclConsent').check();
 await put('#pclFile',compound);
 const holdout=page.locator('[data-feature-split="holdout"]');
 await holdout.waitFor({state:'visible'});
 assert.match(await holdout.innerText(),/공통 1 . 계획 2건/);
 assert.match(await holdout.innerText(),/산출 불가/);
 assert.equal(await holdout.locator('table').first().locator('tbody tr').count(),6);
 assert.match(await page.locator('#pclOutput').textContent(),/R16 누락/);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await page.locator('#pclConsent').uncheck();
 assert.equal(await holdout.count(),0);
 assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(root)));
 }finally{await c.close();}}}finally{await b.close();}});

test('867 formation tab separates four evidence categories, exact case time, missing data and reset',async()=>{const b=await chromium.launch();try{for(const width of [1280,390]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{const requests=[],errors=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==new URL(root).origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});const page=await c.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'pattern-research.html');await page.locator('#advancedControls summary').first().click();const d={...data,asOf:rows[1800].date,series:{...data.series,NDX:{...data.series.NDX,rows:rows.slice(0,1801),last:rows[1800].date,count:1801}}};await page.locator('#file').setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.waitForFunction(()=>document.getElementById('source').textContent.includes('로컬 입력자료'));await page.locator('#analyze').click();await page.waitForFunction(()=>document.querySelectorAll('#matches tr').length>0);const before=await page.locator('#matches').textContent();await page.locator('#researchTab-formation').click();await page.locator('#pfEvidence > summary').click();await page.locator('#pfEvidenceConsent').check();const base={id:'plan',category:'management-plan',institution:'synthetic',observedOn:'2000-01-01',publishedAt:'2000-01-02T00:00:00Z',availableAt:'2000-01-02T12:00:00Z',sourceUrl:'https://example.org/synthetic',evidence:'synthetic evidence'},packet={format:'INVESTLAB_PATTERN_FORMATION_EVIDENCE_LOCAL_V1',ticker:'NDX',records:[base,{...base,id:'strategy',category:'investment-strategy'},{...base,id:'review',category:'performance-review'},{...base,id:'future',category:'market-environment',availableAt:'2099-01-01T00:00:00Z'}]};await page.locator('#pfEvidenceFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});await page.waitForFunction(()=>document.querySelectorAll('[data-formation-snapshot]').length===4);assert.equal(await page.locator('[data-formation-snapshot] [data-formation-category="market-environment"]').allTextContents().then(a=>a.every(x=>x==='미확보')),true);assert.equal(await page.locator('[data-formation-record="future"]').count(),0);assert.equal(await page.locator('[data-formation-record="review"]').count(),4);
assert.match(await page.locator('#pfWindowPairs').innerText(),/양쪽에 있는 조합 0건/);
await page.locator('[data-formation-detail="historical-start"] > summary').click();assert.match(await page.locator('[data-formation-detail="historical-start"]').innerText(),/가용 2000-01-02T12:00:00Z/);assert.equal(await page.locator('#matches').textContent(),before);await page.locator('#pfEvidenceConsent').uncheck();assert.equal(await page.locator('#pfEvidenceOutput').textContent(),'');assert.equal(await page.locator('#pfEvidenceFile').isDisabled(),true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);assert.ok(requests.every(x=>x.startsWith(root)));
 }finally{await c.close();}}}finally{await b.close();}});

import './pattern-advanced-factors.browser.test.mjs';
