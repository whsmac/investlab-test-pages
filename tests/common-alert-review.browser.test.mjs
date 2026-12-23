import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';import {assembleSharedReport} from '../src/analysis/shared-report-demo.mjs';
const pages=["index.html","my-portfolio.html","investment-performance.html","virtual-trade-simulator.html","investment-strategy-tracker.html","company-investment-analysis.html","market-trends.html","pilot-ledger.html","market-research-overview.html","pattern-research.html","long-risk-research.html","market-inflection-research.html","model-review.html","knowledge-center.html","institution-outlook.html"];
test('all 14 modules plus home use one alert entry, no live activation',async()=>{for(const page of pages){const h=await readFile(page,'utf8');assert.equal((h.match(/id="commonAlertOpen"/g)||[]).length,1);assert.match(h,/src\/ui\/common-alert-review-panel\.mjs/);}});
test('opt-in fixture popups, same day changes, next day, weekly reservation and clear at three widths',async()=>{const b=await chromium.launch();try{for(const width of [1280,390,320]){const c=await b.newContext({viewport:{width,height:850}});try{const root=path.resolve('.'),origin='https://research.invalid';await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/knowledge-center.html');await p.locator('#commonAlertOpen').click();await p.locator('#caStart').click();await p.waitForFunction(()=>document.querySelector('#caInfo').textContent.includes('미확인 0건'));assert.equal(await p.locator('#caDailyPopup').count(),0);await p.locator('#caEventReview > summary').click();await p.locator('#ceConsent').check();const end=new Date(Date.now()+9*3600000-86400000).toISOString().slice(0,10),obs=new Date(Date.parse(end)-3*86400000).toISOString().slice(0,10);const event={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'weekly',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:end,first_observation:'2020-01-01',last_observation:end,observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'MA-'+obs,observation_date:obs,context_cutoff_date:end,kind:'weekly_above'}]};await p.locator('#ceFiles').setInputFiles({name:'event.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(event))});await p.locator('#ceRun').click();await p.waitForFunction(()=>document.querySelector('#ceStatus').textContent.includes('연구 후보 1건'));assert.match(await p.locator('#ceResults').innerText(),/주봉 상향 교차 후보/);assert.equal(await p.locator('#caDailyPopup').count(),0);assert.match(await p.locator('#caInfo').innerText(),/미확인 0건/);await p.locator('#ceResearch > summary').click();const research={format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:[{request_id:'00000000-0000-0000-0000-000000000011',id:'00000000-0000-0000-0000-000000000001',author_id:'A',created_at:obs+'T00:00:00Z',entry_kind:'research',title:'합성 주봉 연구',body:'이동평균 반론 검토',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]}]};await p.locator('#ceResearchFile').setInputFiles({name:'research.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(research))});await p.locator('#ceResearchRun').click();await p.waitForFunction(()=>document.querySelector('#ceResearchStatus').textContent.includes('관련 연구 후보 1건'));await p.locator('#ceResearchResults details > summary').click();assert.match(await p.locator('#ceResearchResults').innerText(),/이동평균 반론 검토/);assert.match(await p.locator('#ceResearchResults').innerText(),/원인·지지\/반대 분류 미확인/);assert.equal(await p.locator('#caDailyPopup').count(),0);await p.locator('#ceClear').click();assert.equal(await p.locator('#ceResults article').count(),0);assert.equal(await p.locator('#ceResearchResults details').count(),0);await p.locator('#caEventReview > summary').click();await p.locator('#caRegimeContext > summary').click();await p.locator('#rgConsent').check();const regime={format:'INVESTLAB_REGIME_CONTEXT_LOCAL_V1',events:[event],references:[{module:'09',reference:{format:'INVESTLAB_RESEARCH_SCENARIO_REFERENCE_V1',ticker:'NDX',asOf:obs,horizon:20,model:'A',historicalMedianPct:5,matchCount:20,sample:true}}],cases:[]};await p.locator('#rgFile').setInputFiles({name:'regime.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(regime))});await p.locator('#rgRun').click();await p.waitForFunction(()=>document.querySelector('#rgStatus').textContent.includes('시장 이벤트 1건'));assert.match(await p.locator('#rgResults').innerText(),/관측 전 0건 · 관측일부터 확인일까지 1건 · 확인 후 0건/);
 assert.match(await p.locator('#rgResults').innerText(),/사례 20개 · 중앙값 5.00%/);assert.match(await p.locator('#rgResults').innerText(),/미래 확률이 아님/);assert.equal(await p.locator('#rgResults a').count(),4);assert.equal(await p.locator('#caDailyPopup').count(),0);
 regime.references.push({module:'10',reference:{...regime.references[0].reference,historicalMedianPct:-2,matchCount:23}});
 const priorSession=new Date(Date.parse(obs)-86400000).toISOString().slice(0,10);
 regime.cases=['A','B'].map(id=>({format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:'sample-'+id,version:1,modelId:id,modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),baseDate:priorSession,targetDate:obs,issuedAt:priorSession+'T22:00:00Z',recordedAt:priorSession+'T22:00:00Z',inputAvailableThrough:priorSession+'T21:00:00Z',baseClose:100,predictedClose:id==='A'?110:99,observedClose:105,baseAvailableAt:priorSession+'T21:00:00Z',targetAvailableAt:obs+'T21:00:00Z',baseSourceRef:'fixture',targetSourceRef:'fixture'}}));
 regime.cases[1].case.recordedAt=priorSession+'T22:01:00Z';
 await p.locator('#rgFile').setInputFiles({name:'common.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(regime))});
 await p.locator('#rgRun').click();
 const pairs=p.locator('.rgReferencePairs');
 await pairs.locator('summary').click();
 assert.match(await pairs.innerText(),/동일 조건 대조 1건 · 불일치 1건.*09번 20개 .*10번 23개 .*사례 수·중앙값 불일치 · 결합 판단 보류/s);
 const comparison=p.locator('.rgCommonResults');
 await comparison.locator('summary').click();
 assert.match(await comparison.innerText(),/오차 -6.00%p · 방향 불일치/);
 assert.match(await comparison.innerText(),/발행 후 60초 뒤 기록/);
 await comparison.locator('input[type=checkbox]').check();
 assert.match(await comparison.innerText(),/2개 미만/);
 assert.doesNotMatch(await comparison.innerText(),/오차 -6/);
 await comparison.locator('input[type=checkbox]').uncheck();
 assert.match(await comparison.innerText(),/오차 -6/);
 assert.equal(await p.locator('.rgForecastCase').count(),2);
 await p.locator('#rgClear').click();assert.equal(await p.locator('#rgResults article').count(),0);await p.locator('#caRegimeContext > summary').click();await p.locator('#caForecastChanges > summary').click();await p.locator('#cfConsent').check();const priorDay=new Date(Date.now()-3*86400000).toISOString().slice(0,10),newDay=new Date(Date.now()-86400000).toISOString().slice(0,10),target=new Date(Date.now()+30*86400000).toISOString().slice(0,10),h='a'.repeat(64);const a={seriesId:'s1',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:priorDay,baseClose:100,targetDate:target,issuedAt:priorDay+'T22:00:00Z',recordedAt:priorDay+'T22:00:00Z',inputAvailableThrough:priorDay+'T21:00:00Z',points:[{date:target,value:110}]};const q={format:'INVESTLAB_FORECAST_LOCAL_V1',observations:[],forecasts:[a,{...a,version:2,revisionOf:1,issuedAt:newDay+'T00:00:00Z',recordedAt:newDay+'T00:00:00Z',inputAvailableThrough:newDay+'T00:00:00Z',points:[{date:target,value:105}]}]};await p.locator('#cfFile').setInputFiles({name:'forecast.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(q))});await p.locator('#cfRun').click();await p.waitForFunction(()=>document.querySelector('#cfStatus').textContent.includes('변경 후보 1건'));assert.match(await p.locator('#cfResults').innerText(),/변화 -5.00%p/);
 await p.locator('#cfResults details > summary').click();
 assert.match(await p.locator('#cfResults').innerText(),/공통 경로 1일 중 수정 1일 · 방향 반전 0일.*최대 수정 .* -5.00%p/s);
 const annotated={format:'INVESTLAB_CHANGE_REVIEW_LOCAL_V1',forecast:q,notes:[{seriesId:'s1',version:2,recordedAt:q.forecasts[1].recordedAt,inputHash:h,notedAt:q.forecasts[1].recordedAt,importance:'important',reason:'가상 가정 수정'}]};
 await p.locator('#cfFile').setInputFiles({name:'change.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(annotated))});
 await p.locator('#cfRun').click();await p.locator('#cfResults strong').waitFor({timeout:5000});
 assert.match(await p.locator('#cfResults').innerText(),/중요 변경 · 입력자 선언.*110.00 → 105.00.*변경 이유 · 가상 가정 수정.*설명 작성/s);
 assert.equal(await p.locator('#caDailyPopup').count(),0);assert.match(await p.locator('#caInfo').innerText(),/미확인 0건/);await p.locator('#cfClear').click();assert.equal(await p.locator('#cfResults').innerText(),'');await p.locator('#caForecastChanges > summary').click();await p.locator('#caScheduledEvents > summary').click();await p.locator('#csConsent').check();const now=new Date().toISOString(),kstDay=new Date(Date.parse(now)+9*3600000).toISOString().slice(0,10),tomorrow=new Date(Date.parse(kstDay)+86400000).toISOString().slice(0,10);const calendar={format:'INVESTLAB_SCHEDULED_EVENTS_LOCAL_V1',records:[{id:'fixture-schedule',version:1,title:'합성 경제 일정',category:'economic-release',scheduledDate:tomorrow,scheduledAt:null,recordedAt:now,status:'scheduled',sourceUrl:'https://example.com/calendar'}]};const upload=(name,v)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});await p.locator('#csFile').setInputFiles(upload('schedule.json',calendar));await p.locator('#csRun').click();await p.waitForFunction(()=>document.querySelector('#csStatus').textContent.includes('예정 후보 1건'));assert.match(await p.locator('#csResults').innerText(),/시각 미확인/);assert.equal(await p.locator('#caDailyPopup').count(),0);const scheduled=calendar.records[0];
 const historic={...scheduled,scheduledDate:obs,scheduledAt:obs+'T14:00:00Z',recordedAt:obs+'T11:00:00Z'};
 await p.locator('#csFile').setInputFiles(upload('history.json',{...calendar,records:[historic]}));
 await p.locator('#csRun').click();
 await p.waitForFunction(()=>document.querySelector('#csStatus').textContent.includes('예정 후보 0건'));
 await p.locator('#caEventReview > summary').click();
 await p.locator('#ceConsent').check();
 await p.locator('#ceFiles').setInputFiles(upload('event.json',event));
 await p.locator('#ceRun').click();
 await p.locator('#ceCompareDates').click({timeout:5000});
 assert.match(await p.locator('#ceDateResults').innerText(),/뉴욕 날짜 일치 1쌍.*관측일.*합성 경제 일정/s);
 assert.equal(await p.locator('#caDailyPopup').count(),0);
 const dateResults=p.locator('#ceDateResults');
 const manyDates=Array.from({length:31},(_,i)=>({...historic,id:'schedule-'+String(i+1).padStart(2,'0')}));
 await p.locator('#csFile').setInputFiles(upload('many.json',{...calendar,records:manyDates}));
 await p.locator('#csRun').click();
 await p.locator('#ceCompareDates').click({timeout:5000});
 assert.match(await dateResults.innerText(),/일치 일정 31건 · 시장 후보 1건/);
 assert.equal(await dateResults.locator('article').count(),30);
 const laterDates=dateResults.getByRole('button',{name:'다음 30쌍'});
 await laterDates.click();
 assert.equal(await laterDates.isDisabled(),true);
 assert.equal(await dateResults.locator('article').count(),1);
 assert.match(await dateResults.innerText(),/31~31쌍.*schedule-31.*한국 예정일/s);
 await dateResults.getByRole('button',{name:'이전 30쌍'}).click();
 assert.match(await dateResults.innerText(),/1~30쌍.*schedule-01/s);
 assert.equal(await p.locator('#caDailyPopup').count(),0);
 await p.locator('#csDays').selectOption('30');
 assert.equal(await p.locator('#ceDateResults').textContent(),'');
 assert.equal(await p.locator('#ceCompareDates').isDisabled(),true);
 await p.locator('#csDays').selectOption('7');
 await p.locator('#ceClear').click();
 await p.locator('#caEventReview > summary').click();
 const prior={...scheduled,recordedAt:new Date(Date.parse(now)-60000).toISOString()};
 const revised={...scheduled,version:2,status:'cancelled'};
 await p.locator('#csFile').setInputFiles(upload('revised.json',{...calendar,records:[revised,prior]}));
 await p.locator('#csRun').click();
 await p.locator('#csChanges > summary').click({timeout:5000});
 assert.match(await p.locator('#csStatus').innerText(),/예정 후보 0건 · 취소 기록 1건/);
 assert.match(await p.locator('#csChanges').innerText(),/취소.*합성 경제 일정.*v1.*v2/s);
 assert.equal(await p.locator('#csResults > article').count(),0);
 await p.locator('#csDays').selectOption('30');
 assert.equal(await p.locator('#csChanges').count(),0);
 await p.locator('#csClear').click();await p.locator('#caScheduledEvents > summary').click();
await p.locator('#caWeeklyPreparation > summary').click();await p.locator('#wpConsent').check();const report=assembleSharedReport({records:[],kind:'weekly',end:kstDay,asOf:now,id:'fixture-weekly',selectedIds:[],agenda:'합성 주간 검토'},{consent:true});await p.locator('#wpReport').setInputFiles(upload('weekly.json',report));await p.locator('#wpSchedule').fill(kstDay+'T00:00');await p.locator('#wpNDX').fill('검증 자료 부족');await p.locator('#wpSPX').fill('출처 미확인');await p.locator('#wpEvents').setInputFiles(upload('schedule.json',calendar));await p.locator('#wpRun').click();await p.waitForFunction(()=>document.querySelector('#wpStatus').textContent.includes('검토 원본 확인'));assert.match(await p.locator('#wpText').textContent(),/합성 경제 일정/);assert.match(await p.locator('#wpText').textContent(),/나스닥100 \(NDX\) · 급등·급락 자료 부족[\s\S]*S&P500 \(SPX\) · 급등·급락 자료 부족/);const dl=p.waitForEvent('download');await p.locator('#wpSave').click();const prepared=JSON.parse(await readFile(await (await dl).path(),'utf8'));assert.equal(prepared.actualDelivery,false);assert.match(prepared.contentHash,/^[0-9a-f]{64}$/);assert.equal(prepared.report.id,'fixture-weekly');await p.locator('#wpNDX').fill('검토 사유 수정');assert.equal(await p.locator('#wpSave').isDisabled(),true);await p.locator('#wpConsent').uncheck();assert.equal(await p.locator('#wpText').textContent(),'');await p.locator('#caWeeklyPreparation > summary').click();assert.equal(await p.locator('#caDailyPopup').count(),0);assert.match(await p.locator('#caInfo').innerText(),/미확인 0건/);await p.locator('#caWorsen').click();await p.locator('#caDailyPopup').waitFor();await p.locator('#caAck').click();await p.locator('#caDailyPopup').waitFor({state:'detached'});await p.locator('#caWorsen').click();await p.waitForFunction(()=>document.querySelector('#caList').textContent.includes('v2'));assert.equal(await p.locator('#caDailyPopup').count(),0);await p.locator('#caReload').click();await p.waitForFunction(()=>document.querySelector('#caInfo').textContent.includes('미확인 1건'));await p.locator('#caNext').click();await p.locator('#caDailyPopup').waitFor();await p.locator('#caAck').click();await p.locator('#caDailyPopup').waitFor({state:'detached'});await p.locator('#caResolve').click();await p.waitForFunction(()=>document.querySelector('#caInfo').textContent.includes('활성 중요·경고 0건'));await p.getByText('주간 이메일 예약 체험 (실제 미발송)',{exact:true}).click();await p.locator('#caReserve').click();assert.match(await p.locator('#caMailInfo').innerText(),/미동의/);await p.locator('#caOptIn').check();await p.locator('#caReserve').click();assert.match(await p.locator('#caMailInfo').innerText(),/예약 기록 생성/);await p.locator('#caReserve').click();assert.match(await p.locator('#caMailInfo').innerText(),/중복 예약 차단/);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);await p.locator('#commonAlertDialog').getByRole('button',{name:'닫기',exact:true}).click();await p.locator('#commonAlertDialog').waitFor({state:'detached'});assert.equal(await p.locator('#commonAlertOpen').innerText(),'알림 · 미연결');assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.deepEqual(errors,[]);}finally{await c.close();}}}finally{await b.close();}});

test('D9 home host remains hidden by default; isolated panel at desktop/mobile widths clears on sign-out',async()=>{
 const h=await readFile('index.html','utf8'),auth=await readFile('src/ui/pilot-home-auth.mjs','utf8');
 assert.match(h,/<section id="homeCommonServerReview"[^>]*\bhidden\b/);
 assert.match(auth,/const COMMON_SERVER_REVIEW_ENABLED=false;/);
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
  const c=await b.newContext({viewport:{width,height:850}});try{
   const root=path.resolve('.'),origin='https://review.invalid';
   await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();
    if(u.pathname==='/fixture.html')return q.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+h.match(/\.home-common-server-review\{[^<]+/)[0].split('</style>')[0]+'</style><main id="host" class="home-common-server-review"></main>'});
    const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404});}
   });
   const p=await c.newPage();await p.goto(origin+'/fixture.html');
   await p.evaluate(async()=>{const {mountCommonServerReview}=await import('/src/ui/common-server-review-panel.mjs');const id='00000000-0000-0000-0000-000000000001';let event,read=false;
    const client={auth:{getUser:async()=>({data:{user:{id}}}),onAuthStateChange:f=>{event=f;return {data:{subscription:{unsubscribe(){}}}};}},rpc:async(n)=>{if(n.includes('gate'))return {data:true};if(n==='investlab_notice_read_review'){read=true;return {data:true};}
    if(n==='investlab_notice_snapshot_review')return {data:{userId:id,now:'2026-12-14T03:00:00Z',notices:[{id,title:'합성 경고',body:'확인해도 유지',version:1,publishedAt:'2026-12-14T02:00:00Z',priority:'important',status:'active',module:'11'}],readVersions:read?[{userId:id,id,version:1}]:[],receipt:{userId:id,day:'2026-12-14',state:'acknowledged'},researchOnly:true}};
    if(n.includes('report_search'))return {data:{userId:id,now:'2026-12-14T03:00:00Z',reports:[{id,version:1,kind:'daily',period_start:'2026-12-14',period_end:'2026-12-14',reviewed_at:'2026-12-14T03:00:00Z',title:'합성 보고서',body:'검토 '+('X'.repeat(300)),latest_market_review:'insufficient',research_only:true}],researchOnly:true}};throw Error('unexpected RPC');}};
    mountCommonServerReview(document.querySelector('#host'),{client,enabled:true,expectedUserId:id,isCurrent:()=>true});window.fixtureLogout=()=>event('SIGNED_OUT',null);
   });
   await p.getByRole('button',{name:'알림 조회'}).click();
   await p.getByText('미확인 1건 · 자동 팝업 비활성',{exact:true}).waitFor({timeout:5000});
   await p.getByRole('button',{name:'개별 열람 확인'}).click();
   await p.getByText('미확인 0건 · 자동 팝업 비활성',{exact:true}).waitFor({timeout:5000});
   assert.equal(await p.locator('#host details a[href="market-inflection-research.html"]').count(),1);
   assert.equal(await p.locator('dialog').count(),0);
   await p.getByRole('button',{name:'보고서 조회'}).click();await p.getByRole('heading',{name:'합성 보고서'}).waitFor();
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   assert.ok((await p.locator('#host').textContent()).includes('확인해도 유지'));
   await p.evaluate(()=>window.fixtureLogout());
   assert.ok(!(await p.locator('#host').textContent()).includes('확인해도 유지'));assert.equal(await p.getByRole('heading',{name:'합성 보고서'}).count(),0);assert.match(await p.locator('#host').innerText(),/표시 자료 삭제/);
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
  }finally{await c.close();}
 }}finally{await b.close();}
});

test('25-83/84/85 isolated common entry from every host, inactive days and same-day changes',async()=>{
 const b=await chromium.launch();
 try{
  const root=path.resolve('.'),origin='https://alerts.invalid';
  const c=await b.newContext({viewport:{width:320,height:840},hasTouch:true});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await c.route('**/*',async q=>{
   const u=new URL(q.request().url()),f=path.resolve(root,u.pathname.slice(1));
   if(u.origin!==origin||!f.startsWith(root+path.sep)||q.request().method()!=='GET')return q.abort();
   const source=await readFile(f,'utf8');
   if(f.endsWith('.html')){
    const doc=source.match(/<div class="common-alert-entry">[\s\S]*?<\/div>/)?.[0];
    return q.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="assets/common-alert-review.css">'+doc+'<script type="module" src="src/ui/common-alert-review-panel.mjs"></script>'});
   }
   return q.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body:source});
  });
  p.setDefaultTimeout(5000);
  for(const page of pages){
   await p.goto(origin+'/'+page);
   const tap=id=>p.locator('#'+id).tap();
   await tap('commonAlertOpen');await tap('caStart');
   const active=p.locator('#caActiveWarnings'),popup=p.locator('#caDailyPopup');
   assert.equal(await popup.count(),0,page);
   await tap('caNews');
   assert.equal(await popup.count(),0,page);
   assert.equal(await active.isVisible(),false,page);
   assert.equal(await p.locator('#caHeadlines a').getAttribute('href'),'institution-outlook.html');
   await tap('caWarning');
   assert.equal(await popup.count(),0,page);
   assert.equal(await active.locator('a').getAttribute('href'),'market-inflection-research.html');
   await tap('caWorsen');await popup.waitFor();
   await tap('caAck');await popup.waitFor({state:'detached'});
   assert.equal(await active.locator('details').count(),2,page);
   await tap('caWorsen');await tap('caNewRisk');await tap('caReload');
   assert.equal(await popup.count(),0,page);
   assert.equal(await active.locator('details').count(),3,page);
   assert.match(await active.innerText(),/시장정보 v2/);
   assert.equal(await p.locator('#commonAlertOpen').textContent(),'알림 · 체험 4건');
   await tap('caLate');
   assert.match(await p.locator('#caInfo').innerText(),/2026-12-14 23:59:59/);
   assert.equal(await popup.count(),0,page);
   await tap('caResolve');
   assert.equal(await active.locator('details').count(),2,page);
   assert.match(await p.locator('#caList').innerText(),/위험 해소/);
   await tap('caNext');await popup.waitFor();
   assert.match(await p.locator('#caInfo').textContent(),/2026-12-15 00:00:00/);
   assert.match(await popup.innerText(),/신규 중요정보/);
   assert.doesNotMatch(await popup.innerText(),/위험 해소|시장 이벤트 경고/);
   await tap('caAck');await popup.waitFor({state:'detached'});
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
  }
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
