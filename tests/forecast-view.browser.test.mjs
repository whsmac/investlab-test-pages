import {sampleArchive,day as performanceDay} from './pattern-performance-fixture.mjs';
import './forecast-local-parameters.browser.test.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
const origin='https://research.invalid',root=path.resolve('.');
const h='a'.repeat(64),r={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const packet={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[r,{...r,version:2,revisionOf:1,modelVersion:'v2',issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]},{...r,seriesId:'b',modelId:'B',points:[{date:'2024-01-05',value:98},{date:'2024-01-12',value:103}]},{...r,seriesId:'sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
const file=x=>({name:'forecast.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
test('D7 chart local import, filters, revision, date detail and privacy across four screen widths',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,768,390,320]){
  const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390,serviceWorkers:'block'});try{
   const requests=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html#savedPatternReview');
   const archivePanel=p.locator('#savedPatternReview');
   assert.equal(await archivePanel.evaluate(n=>n.open),true);
   const savedInput=p.locator('#savedPatternFiles'),savedBody=p.locator('#savedPatternResults');
   assert.equal(await savedInput.isDisabled(),true);
   await p.locator('#savedPatternConsent').check();
   const archives=[sampleArchive({n:0}),sampleArchive({start:1,n:2}),sampleArchive({start:2,actual:-3})];
   await savedInput.setInputFiles(archives.map((x,i)=>({...file(x),name:'study'+i+'.json'})));
   await savedBody.filter({hasText:'예측력 근거 부족'}).waitFor({timeout:5000});
   assert.match(await savedBody.innerText(),/유사 사례 없음 1건.*유사 사례 부족.*1건.*비교 포함 1건/);
   await savedBody.locator('summary').last().click();
   assert.match(await savedBody.innerText(),/최초 중앙 수익률 2% · 관측 수익률 -3%/);
   const savedObservation=savedBody.locator('details select').last();
   assert.equal(await savedObservation.inputValue(),'5');
   assert.match(await savedBody.innerText(),/관측 -3% · 차이 -5%p.*하단 이탈/);
   await savedObservation.selectOption('1');
   assert.match(await savedBody.innerText(),/2024-01-04 · 최초 중앙값 2%/);
   assert.match(await savedBody.innerText(),/절대오차 5%p/);
   await p.locator('#savedPatternThrough').fill(performanceDay(6));
   assert.match(await savedBody.innerText(),/예측력 판단 보류/);
   assert.doesNotMatch(await savedBody.textContent(),/관측 수익률 -3%/);
   await p.locator('#savedPatternThrough').fill(performanceDay(20));
   await savedInput.setInputFiles([sampleArchive(),sampleArchive({start:10,median:4})].map((x,i)=>({...file(x),name:'conflict'+i+'.json'})));
   await savedBody.filter({hasText:'개별 오차만 표시'}).waitFor({timeout:5000});
   assert.match(await savedBody.textContent(),/경로 불일치 3건.*2024-01-01 \/ 2024-01-11.*후속 경로/s);
   assert.doesNotMatch(await savedBody.textContent(),/평균 절대오차|보합보다 오차가 작습니다/);
   await p.locator('#savedPatternThrough').fill(performanceDay(12));
   assert.match(await savedBody.textContent(),/평균 절대오차/);
   assert.doesNotMatch(await savedBody.textContent(),/경로 불일치/);
   if(width===390){
    const older=sampleArchive({steps:2,saved:2}),newer=sampleArchive({saved:9});
    newer.episodeHistory.unshift(older.episodeHistory[0]);
    await p.locator('#savedPatternThrough').fill(performanceDay(20));
    await savedInput.setInputFiles([{...file(newer),name:'later.json'},{...file(older),name:'earlier.json'}]);
    await p.locator('#savedPatternStatus').filter({hasText:'파일 2개 / 연구 1건 중 비교 1건'}).waitFor({timeout:5000});
    assert.match(await savedBody.textContent(),/이어쓰기 판본 2개.*연구는 한 건만 집계/);
    await p.locator('#savedPatternThrough').fill(performanceDay(6));
    assert.match(await p.locator('#savedPatternStatus').textContent(),/파일 2개 \/ 연구 1건 중 비교 0건/);
    assert.match(await savedBody.textContent(),/후속 2\/5개 관측/);
    assert.doesNotMatch(await savedBody.textContent(),/평균 절대오차/);
    await p.locator('#savedPatternThrough').fill(performanceDay(20));
    await savedInput.setInputFiles([{...file(older),name:'earlier.json'},{...file(sampleArchive({saved:9})),name:'divergent.json'}]);
    await p.locator('#savedPatternStatus').filter({hasText:'같은 연구 기준일'}).waitFor({timeout:5000});
    assert.equal(await savedBody.textContent(),'');
   }
   await savedInput.setInputFiles([file(archives[0]),{...file(archives[0]),name:'duplicate.json'}]);
   await p.locator('#savedPatternStatus').filter({hasText:'같은 연구 기준일'}).waitFor({timeout:5000});
   assert.equal(await savedBody.textContent(),'');
   await p.locator('#savedPatternClear').click();
   assert.equal(await savedInput.isDisabled(),true);
   assert.equal(await savedInput.evaluate(n=>n.files.length),0);
   await archivePanel.locator(':scope > summary').click();
   assert.equal(await p.locator('#fvControls').isHidden(),true);
   await p.locator('#fvProfileInfo > summary').click();assert.equal(await p.locator('#fvProfileRows [data-research-model]').count(),6);assert.deepEqual(await p.locator('#fvProfileRows article h4').allTextContents(),["기술적 분석 (A)","거시경제 결합 (B)","파동 분석 결합 (C)","종합 분석 (D)","파생상품 수급 결합 (E)","종합 확장 분석 (F)"]);for(const item of await p.locator('#fvProfileRows article').all())assert.match(await item.innerText(),/정의 버전 approved-initial-20261213 · 실제 구현 및 성과 검증 전/);assert.match(await p.locator('[data-research-model="E"]').innerText(),/파생상품 수급 결합 \(E\)/);assert.match(await p.locator('[data-research-model="F"]').innerText(),/파생상품 수급 25%/);assert.match(await p.locator('[data-research-model="E"]').innerText(),/대표 연구대상: 선물 미결제약정/);assert.doesNotMatch(await p.locator('[data-research-model="A"]').innerText(),/대표 연구대상: 선물 미결제약정/);assert.match(await p.locator('[data-research-model="A"]').innerText(),/기술적 분석 100%/);await p.locator('#fvProfileInfo > summary').click();
   assert.equal(await p.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return new Set(ids).size===ids.length;}),true);
   await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();assert.equal(await p.locator('#fvFile').isDisabled(),true);
   if(width===390){
    const sixModels=['A','B','C','D','E','F'].map(modelId=>({...r,modelId,seriesId:'sample'+modelId,
     recordedAt:modelId==='E'?'2024-01-02T23:00:00Z':r.issuedAt,points:[{date:r.targetDate,value:modelId==='E'?105:110}]}));
    await p.locator('#fvConsent').check();
    await p.locator('#fvFile').setInputFiles(file({...packet,forecasts:sixModels}));
    const pairs=p.locator('#fpDerivativePairs');
    await pairs.waitFor({state:'attached',timeout:6000});
    assert.match(await pairs.textContent(),/A → E.*40%.*감소폭 5%p.*D → F.*25%/s);
    await pairs.locator('input').evaluate(el=>el.click());
    assert.match(await pairs.textContent(),/공통 기간 없음/);
    const horizons=p.locator('#fpSixHorizons');
    await horizons.locator('button').evaluate(el=>el.click());
    assert.match(await horizons.textContent(),/10 달력일 · 공통 1.1건.*A → E.*5%p/s);
    await horizons.locator('input').evaluate(el=>el.click());
    assert.match(await horizons.textContent(),/공통 0.1건.*당일 지연 기록 제외.*당일 지연 모델 E/s);
    assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 1.1건/);
    await p.locator('#fvConsent').uncheck();
    assert.equal(await pairs.count(),0);
   }
   await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
   assert.equal(await p.locator('#fvChart [data-fv-observed]').count(),1);
   assert.equal(await p.locator('#fvChart [data-fv-forecast]').count(),1);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),3);
   // 24-4: observations use a thick solid path; model paths use distinct fixed colors and dashes.
   const observedLine=p.locator('#fvChart [data-fv-observed]');
   const bPath=p.locator('#fvChart [data-fv-forecast="b|1"]');
   assert.equal(await observedLine.getAttribute('stroke-width'),'3');
   assert.equal(await observedLine.getAttribute('stroke-dasharray'),null);
   assert.equal(await bPath.getAttribute('stroke-dasharray'),'5 4');
   assert.equal(await bPath.getAttribute('stroke-width'),'1.7');
   const aColor=await p.locator('#fvChart [data-fv-model="A"]').first().getAttribute('fill');
   const bColor=await bPath.getAttribute('stroke');
   assert.notEqual(aColor,bColor);
   assert.equal(await p.locator('#fvChart [data-fv-model="B"]').first().getAttribute('fill'),bColor);
   assert.deepEqual(await p.locator('#fvLegend [data-fv-model-legend]').evaluateAll(a=>a.map(x=>x.getAttribute('data-fv-model-legend')).sort()),['A','B']);
   assert.match(await p.locator('#fvDetail').textContent(),/오차 5 포인트/);
   assert.match(await p.locator('[data-fv-interim="a|1"]').textContent(),/중간 입력점 비교 0\/0건.*평균 절대오차 미확보/);
   assert.match(await p.locator('[data-fv-interim="b|1"]').textContent(),/중간 입력점 비교 1\/1건.*평균 절대오차 1 %p.*목표일 최종성과와 별도/);
   assert.match(await p.locator('[data-fv-comparison="a|1"]').textContent(),/보합 대비 절대오차 동일/);
   await p.locator('#fvTo').fill('2024-01-05');assert.doesNotMatch(await p.locator('[data-fv-comparison="a|1"]').textContent(),/보합 대비/);assert.match(await p.locator('#fvRows').textContent(),/목표일이 조회범위 밖이므로 최종 성과 표시 보류/);assert.match(await p.locator('[data-fv-interim="b|1"]').textContent(),/중간 입력점 비교 1\/1건/);await p.locator('#fvTo').fill('2024-01-12');
   // 24-9: select an existing observed date directly from the plot, and back via the keyboard-accessible select.
   const observedDate=p.locator('#fvChart [data-fv-observation-date="2024-01-05"]');if(width<=390)await observedDate.tap();else await observedDate.click();
   assert.equal(await p.locator('#fvDate').inputValue(),'2024-01-05');
   assert.match(await p.locator('#fvDetail').textContent(),/입력 관측지수 99/);
   assert.match(await p.locator('#fvDetail').textContent(),/예측 미확보/);
   assert.match(await p.locator("#fvDetail").textContent(),/중간 관측일 · 관측값 공개 전 기록/);
   assert.equal(await p.locator('#fvChart [data-fv-date-cursor]').getAttribute('data-selected-date'),'2024-01-05');
   await p.locator('#fvDate').selectOption('2024-01-12');
   assert.match(await p.locator('#fvDetail').textContent(),/오차 5 포인트 \/ 5 %p/);
   const point=p.locator("#fvDetail details").first();await point.locator("summary").click();assert.match(await point.innerText(),/2024-01-02 대비 예상 수익률 10% · 관측 수익률 5%/);await point.locator("summary").click();
   assert.equal(await p.locator('#fvChart [data-fv-date-cursor]').getAttribute('data-selected-date'),'2024-01-12');
   assert.equal(await p.locator('#fvProfileInfo').evaluate(e=>e.open),false);
   assert.equal(await p.locator('#fvRows > details').first().evaluate(e=>e.open),false);
   const caseButton=p.locator('[data-fkc-case="a|1"]');await caseButton.locator('..').locator(':scope > summary').click();assert.match(await caseButton.locator('..').innerText(),/당시 실제 적용 설정과의 일치 미확인/);
   const recordProfile=p.locator('[data-fv-record-profile="a|1"]');await recordProfile.locator(':scope > summary').click();assert.match(await recordProfile.innerText(),/기술적 분석 100% · 대표 연구대상: 과거 주가 유사패턴/);assert.match(await recordProfile.innerText(),/당시 실제 적용 지표 목록·가중치 미확인/);assert.doesNotMatch(await recordProfile.innerText(),/거시경제 25% · 대표 연구대상/);const bProfile=p.locator('[data-fv-record-profile="b|1"]');await bProfile.locator('..').locator(':scope > summary').click();await bProfile.locator(':scope > summary').click();assert.match(await bProfile.innerText(),/기술적 분석 75% · 대표 연구대상/);assert.match(await bProfile.innerText(),/거시경제 25% · 대표 연구대상: 금리/);assert.doesNotMatch(await bProfile.innerText(),/파동 분석.*대표 연구대상/);assert.equal(await p.locator('#fvProfileInfo').evaluate(e=>e.open),false);
   await caseButton.click();assert.match(await p.locator('#fkcStatus').textContent(),/저장 보류/);
   await p.locator('#fkcConsent').check();const caseDownload=p.waitForEvent('download');await caseButton.click();const caseFile=await caseDownload;const caseData=JSON.parse(await readFile(await caseFile.path(),'utf8'));assert.equal(caseData.case.observedClose,105);assert.equal(caseData.case.seriesId,'a');assert.equal(caseData.case.points,undefined);
   await p.locator('#indexContributionLocal > summary').click();
   const iv=(id,features)=>({id,version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-01T00:00:00Z',features});
   const ix={format:'INVESTLAB_INDEX_ABLATION_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',version:'first',horizonDays:10},signal:{id:'vix',label:'VIX',definitionHash:h},baseline:iv('A',['price']),augmented:iv('B',['price','vix']),windows:[{baseDate:r.baseDate,targetDate:r.targetDate,issuedAt:r.issuedAt,inputAvailableThrough:r.inputAvailableThrough,pathDates:['2024-01-05',r.targetDate],evidence:{definitionHash:h,availableAt:r.inputAvailableThrough,evidenceHash:h,sourceRef:'fixture',baselineInputHash:h,augmentedInputHash:h,commonInputHash:h,state:true}}]};
   await p.locator('#ixcFile').setInputFiles(file(ix));
   await p.waitForFunction(()=>document.querySelector('#ixcStatus').textContent.includes('목표일 1/1건'));assert.match(await p.locator('#ixcStatus').innerText(),/나스닥100|S&P500/);
   assert.match(await p.locator('#ixcMetrics').textContent(),/목표일 MAE 5 → 2 %p · 감소 3 %p/);
   assert.match(await p.locator('#ixcAudit').textContent(),/경로 누락/);
   await p.locator('#ixcClear').click();assert.equal(await p.locator('#ixcMetrics').textContent(),'');

   await p.locator('#pfrLocal > summary').click();
   const pr={format:'INVESTLAB_PRICE_REGIME_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',policyId:'endpoint-return-5pct-v1',horizonDays:10,models:[{id:'A',version:'v1',parametersHash:h}]},windows:[{baseDate:r.baseDate,targetDate:r.targetDate,issuedAt:r.issuedAt,inputAvailableThrough:r.inputAvailableThrough,predictions:[{modelId:'A',seriesId:r.seriesId,inputHash:r.inputHash,issuedAt:r.issuedAt,recordedAt:r.recordedAt,regime:'UP'}]}]};
   await p.locator('#pfrFile').setInputFiles(file(pr));
   await p.waitForFunction(()=>document.querySelector('#pfrStatus').textContent.includes('공통 표본 1/1건'));assert.match(await p.locator('#pfrStatus').innerText(),/나스닥100|S&P500/);
   assert.match(await p.locator('#pfrMetrics').textContent(),/적중 1\/1/);
   assert.match(await p.locator('#pfrMetrics').textContent(),/단순 고정 방향 동일표본: 상승 100% · 횡보 0% · 하락 0%/);assert.match(await p.locator('#pfrMetrics').textContent(),/최초 수치 전망의 방향 환산 적중 1\/1 · 100% · 명시 국면\/수치 방향 일치 1\/1/);
   assert.match(await p.locator('#pfrTiming').innerText(),/기술적 분석 \(A\) · 발행시각 일치 표본 적중 1\/1/);
   const audit=p.locator('#pfrAudit');
   await p.locator('#pfrLocal').getByText('표본 및 제외 근거',{exact:true}).click();
   await audit.locator('summary').first().click();
   assert.match(await p.locator('#pfrPaths').textContent(),/중간 종가 확보 1[/]1건.*종료 상승 1건.*양쪽 미관측 1건/s);
   assert.match(await p.locator('#pfrPaths').textContent(),/기술적 분석 \(A\) · 상승 적중 1건 · 중간 기준 도달 0[/]1건 .*중간 종가 미확보 0건/);
   assert.match(await audit.innerText(),/목표일 전 첫 관측 · [＋+]5% 이상 미관측 · −5% 이하 미관측/);
   assert.match(await audit.innerText(),/관측 종가 최대 낙폭 -1.*2024-01-02 → 2024-01-05/);
   await p.locator('#pfrAuditFilter').selectOption('excluded');
   assert.equal(await audit.locator('details').count(),0);
   assert.equal(await p.locator('#pfrPairs').count(),0);
   pr.plan.models.push({...pr.plan.models[0],id:'B'});
   pr.windows[0].predictions.push({...pr.windows[0].predictions[0],modelId:'B',seriesId:'b',regime:'DOWN'});
   await p.locator('#pfrFile').setInputFiles(file(pr));
   await p.locator('#pfrPairs').waitFor({state:'attached',timeout:5000});
   assert.match(await p.locator('#pfrPairs').textContent(),/기술적 분석 \(A\) ↔ 거시경제 결합 \(B\).*전체 · 공통 1건 · 동시 적중 0건 · 기술적 분석 \(A\)만 1건 · 거시경제 결합 \(B\)만 0건 · 모두 불일치 0건 · 차이 100%p.*종료 상승/s);
   const combined=p.locator('#fpCommonPerformance');
   assert.match(await combined.locator('[data-common-model="A"]').textContent(),/가격 국면 적중 1[/]1건/);
   assert.match(await combined.locator('[data-common-model="B"]').textContent(),/가격 국면 적중 0[/]1건/);
   await p.locator('#pfrClear').click();assert.equal(await audit.textContent(),'');assert.equal(await p.locator('#pfrMetrics').textContent(),'');

   await p.locator('#fvInstitution > summary').click();
   const inst={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[{id:'i1',groupId:'g',institution:'Fixture institution',ticker:'NDX',publishedAt:'2024-01-02T21:30:00Z',target:'2024-01-12',precision:'day',scenario:'base',unit:'index_points',value:103,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'}]};
   await p.locator('#fiConsent').check();await p.locator('#fiFile').setInputFiles(file(inst));
   await p.waitForFunction(()=>document.querySelector('#fiStatus').textContent.includes('로컬 대조 2건'));
   assert.match(await p.locator('#fiRows').textContent(),/기관 오차 -2 %p/);
   await p.locator('#fiRows details').first().locator('summary').click();
   assert.match(await p.locator('#fiRows details').first().innerText(),/기관 대비 절대오차 감소 -3 %p/);
   await p.locator('#fiCohort > summary').click();
   assert.match(await p.locator('#fcStatus').textContent(),/공통 표본 1\/1건/);
   assert.match(await p.locator('#fcMetrics').textContent(),/자체 MAE 5 %p · 기관 MAE 2 %p/);
   assert.match(await combined.textContent(),/연결 자료 공통 0[/]1건.*자료 기준 이후 기관 발표/s);
   const priorInst={...inst,records:[{...inst.records[0],publishedAt:'2024-01-02T20:00:00Z'}]};
   await p.locator('#fiFile').setInputFiles(file(priorInst));
   await combined.filter({hasText:'기관 2%p'}).waitFor({state:'attached',timeout:6000});
   assert.match(await combined.locator('[data-common-model="A"]').textContent(),/기관 대비 오차 감소 -3%p.*큼 1건.*보합 대비 오차 감소 0%p/s);
   assert.match(await combined.textContent(),/연결 자료 공통 1[/]1건.*국면 미연결/s);
   await p.locator('#fcFrom').fill('2024-01-13');await p.locator('#fcTo').fill('2024-01-20');
   assert.match(await p.locator('#fcStatus').textContent(),/공통 표본 0\/0건/);
   await p.locator('#fiRevision > summary').click();
   const revised={...inst,records:[{...inst.records[0],publishedAt:'2024-01-02T20:00:00Z'},{...inst.records[0],id:'i2',publishedAt:'2024-01-05T22:00:00Z',value:107}]};
   await p.locator('#fiFile').setInputFiles(file(revised));
   await p.waitForFunction(()=>!document.querySelector('#irvFile').disabled);
   const revision={format:'INVESTLAB_REVISION_LOCAL_V1',plan:{ticker:'NDX',groupId:'g',institution:'Fixture institution',scenario:'base',horizonDays:7,models:[{id:'A',version:'v1',parametersHash:h}],windows:[{id:'w1',referenceId:'i1',issuedAt:r.issuedAt,inputAvailableThrough:r.inputAvailableThrough}]},predictions:[{windowId:'w1',modelId:'A',seriesId:'a',version:1,direction:'up',recordedAt:'2024-01-02T23:00:00Z'}]};
   await p.locator('#irvFile').setInputFiles(file(revision));
   await p.waitForFunction(()=>document.querySelector('#irvStatus').textContent.includes('비교 1/1건'));assert.match(await p.locator('#irvStatus').innerText(),/나스닥100|S&P500/);
   assert.match(await p.locator('#irvMetrics').textContent(),/방향 일치 1\/1건/);
   assert.match(await p.locator('#irvMetrics').textContent(),/기록시각 기준\) 71시간 · 발행 선언 기준 72시간/);
   assert.match(await p.locator('#irvMetrics').textContent(),/유지 가정 일치 0[/]1건 · 일치율 차이 100%p.*발행시각 일치 기간 · 비교 가능 기간 없음/);
   assert.match(await p.locator('#irvAudit').textContent(),/마지막 모델 기록부터 후속 발표까지 71시간/);
   revision.predictions[0].recordedAt=r.issuedAt;
   await p.locator('#irvFile').setInputFiles(file(revision));
   await p.waitForFunction(()=>document.querySelector('#irvMetrics').textContent.includes('발행시각 일치 기간 · 예상 일치 1/1건'),null,{timeout:6000});
   if(width===390){
    const records=Array.from({length:102},(_,i)=>({...inst.records[0],id:'row'+i,groupId:'group'+i,institution:'Research '+i,target:i<51?'2024-01-12':'2024-01-11'}));
    await p.locator('#fiFile').setInputFiles(file({...inst,records}));
    await p.waitForFunction(()=>document.querySelector('#fiStatus').textContent.includes('로컬 대조 102건'),null,{timeout:6000});
    for(const [title,name] of [['기관별 대조','research 50'],['제외 내역','research 101']]){
     if(title==='제외 내역')await p.locator('#fiAudit').evaluate(el=>{el.closest('details').open=true;});
     const list=p.locator('[data-audit-list="'+title+'"]');
     const last=list.getByRole('button',{name:'마지막'}),search=list.locator('input');
     await last.focus();await last.press('Enter');
     assert.match(await list.innerText(),/101~102 \/ 102건/);
     assert.equal(await last.isDisabled(),true);
     assert.equal(await list.locator(':scope > [role=status]').evaluate(el=>el===document.activeElement),true);
     assert.ok(await search.evaluate(el=>el.getBoundingClientRect().height>=48&&parseFloat(getComputedStyle(el).fontSize)>=17));
     await search.fill('   ');
     assert.match(await list.innerText(),/1~20 \/ 102건/);
     assert.doesNotMatch(await list.locator(':scope > [role=status]').textContent(),/중 표시/);
     await search.fill(name);
     assert.match(await list.innerText(),/1~2 \/ 2건.*전체 102건.*집계 유지/s);
     await list.locator('input').fill('absent');
     assert.match(await list.innerText(),/해당 기관명 없음/);
     const clear=list.getByRole('button',{name:'검색 해제'});
     await clear.focus();await clear.press('Enter');
     assert.match(await list.innerText(),/1~20 \/ 102건/);
     assert.equal(await search.evaluate(el=>document.activeElement===el),true);
    }
    assert.match(await p.locator('#fiStatus').innerText(),/로컬 대조 102건/);
   }
   await p.locator('#fiClear').click();assert.equal(await p.locator('#fiRows details').count(),0);assert.equal(await p.locator('#fcMetrics article').count(),0);assert.equal(await p.locator('#irvMetrics article').count(),0);assert.equal(await p.locator('#irvFile').isDisabled(),true);

   assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 1\/1건/);
   assert.match(await p.locator('#fpScope').textContent(),/나스닥100.*최초 버전.*2024-01-02 ~ 2024-01-12.*10 달력일.*평가 목표일 2024-01-12 ~ 2024-01-12/);
   assert.match(await p.locator('#fpRecordingScope').textContent(),/발행시각 일치 1건.*당일 지연 포함 0건.*모의 0건/);
   assert.deepEqual(await p.locator('#fpMetrics [data-fp-metric-model]').evaluateAll(a=>a.map(e=>[e.dataset.fpMetricModel,e.dataset.fpSampleCount])),[['A','1'],['B','1']]);
   if(!await p.locator('#fvPaired').evaluate(e=>e.open))await p.locator('#fvPaired > summary').click();
   const cyc=p.locator('#fpCycle'),cycText=p.locator('#fpCycleInput');
   await cyc.locator('summary').click();await cyc.getByText('첫 비교 기간의 빈 양식').click();
   const eco=JSON.parse(await cycText.inputValue()),w=eco.windows[0];
   eco.policy='연구 가정';Object.assign(w,{actual:'성장',availableAt:'2024-01-13T00:00:00Z',source:'합성'});
   for(const x of w.predictions){x.recordedAt=r.issuedAt;x.cycle=x.modelId==='A'?'과열':'성장';}
   await cycText.fill(JSON.stringify(eco));await cyc.getByText('국면 연결',{exact:true}).click();
   assert.match(await combined.locator('[data-common-model="B"]').textContent(),/경제 국면 일치 1[/]1건/);
   await cycText.fill('{');assert.match(await combined.textContent(),/종합 성과 보류/);
   await cyc.getByText('연결 해제',{exact:true}).click();assert.equal(await cycText.inputValue(),'');
   const signs=p.locator('#fpDirectionSummary');
   await signs.locator('summary').click();
   assert.equal(await signs.locator('[data-direction-scope=atIssue]').count(),2);
   assert.match(await signs.innerText(),/상승 1.1건 · 보합 표본 없음 · 하락 표본 없음/);
   assert.doesNotMatch(await signs.innerText(),/가상 연간 상승률 가정 적중/);
   await p.locator('#fpFrom').fill('2024-01-13');
   assert.match(await p.locator('#fpStatus').textContent(),/비교 보류/);
   assert.equal(await p.locator('#fpMetrics [data-fp-metric-model]').count(),0);
   assert.equal(await p.locator('#fpTrend svg').count(),0);
   await p.locator('#fpTo').fill('2024-01-15');
   assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 0\/0건/);
   assert.deepEqual(await p.locator('#fpMetrics [data-fp-sample-count]').evaluateAll(a=>a.map(e=>e.dataset.fpSampleCount)),['0','0']);
   assert.equal(await p.locator('#fpTrend svg').count(),0);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),3);
   await p.locator('#fpFrom').fill('2024-01-12');await p.locator('#fpTo').fill('2024-01-12');
   assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 1\/1건/);
   assert.match(await p.locator('#fpMetrics').textContent(),/평균 절대오차 5 %p/);assert.match(await p.locator('#fpMetrics').textContent(),/자료 누락 시 겹치는 후속 기간으로 대체하지 않습니다/);
   assert.equal(await p.locator('#fpRegimeReview [data-fp-regime]').count(),7);await p.locator('#fpRegimeReview > summary').click();assert.match(await p.locator('#fpRegimeReview [data-fp-regime="UNKNOWN"]').innerText(),/미확인 · 1건/);assert.match(await p.locator('#fpRegimeReview').innerText(),/실제 국면 예측 적중률과 별개/);await p.locator('#fpRegimeReview > summary').click();

   assert.equal(await p.locator('#fpGrowthResult').count(),0);await p.locator('#fpGrowth').fill('10');assert.match(await signs.textContent(),/가상 연간 상승률 가정 적중 1.1건/);assert.match(await p.locator('#fpGrowthResult').textContent(),/가상 연간 상승률 10%.*동일 표본 1건/);assert.equal(await p.locator('#fpGrowthResult [data-fp-growth-model]').count(),2);assert.deepEqual(await p.locator('#fpMetrics [data-fp-sample-count]').evaluateAll(a=>a.map(e=>e.dataset.fpSampleCount)),['1','1']);await p.locator('#fpGrowth').fill('101');assert.match(await p.locator('#fpStatus').textContent(),/비교 보류/);assert.equal(await p.locator('#fpGrowthResult').count(),0);await p.locator('#fpGrowth').fill('');assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 1\/1건/);assert.equal(await p.locator('#fpGrowthResult').count(),0);

   assert.equal(await p.locator('#fpTrend [data-fp-model="A"]').getAttribute('fill'),aColor);
   assert.equal(await p.locator('#fpTrend [data-fp-model="B"]').getAttribute('fill'),bColor);
   assert.match(await p.locator('#fvPaired > summary').textContent(),/평균오차 추이/);
   assert.deepEqual(await p.locator('#fpTrend [data-fp-model-legend]').evaluateAll(a=>a.map(x=>x.getAttribute('data-fp-model-legend')).sort()),['A','B']);
   assert.equal(await p.locator('#fpTrend [data-fp-point]').count(),2);assert.deepEqual(await p.locator('#fpTrend [data-fp-date-tick]').allTextContents(),['2024-01-12']);
   await p.locator('#fvEvents > summary').click();
   const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2024-01-05',observation_date:'2024-01-05',context_cutoff_date:'2024-01-05',kind:'decline'}]};
   await p.locator('#feImportance').selectOption('all');await p.locator('#feFile').setInputFiles(file(anchor));await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 1건'));
   assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);
   assert.equal(await p.locator('#fvChart [data-fe-marker]').getAttribute('data-marker-family'),'move-down');assert.match(await p.locator('#fvChart [data-fe-marker]').textContent(),/↓/);assert.match(await p.locator('[data-error-link-summary]').innerText(),/시작일·종료일 기준 고유 구간/);
   const sessionContext=p.locator('#feSessionContext');
   assert.ok(await sessionContext.isHidden());
   await p.locator('#fvSessions > summary').click();
   await p.locator('#fvSessionsConsent').check();
   const declaration={format:'INVESTLAB_EXCHANGE_SESSIONS_LOCAL_V1',exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2024-01-15T00:00:00Z',coverage:'complete-declared',from:'2024-01-02',through:'2024-01-15',sessions:['2024-01-02','2024-01-08','2024-01-12']};
   await p.locator('#fvSessionsFile').setInputFiles(file(declaration));
   await sessionContext.waitFor({state:'visible',timeout:5000});
   assert.match(await sessionContext.innerText(),/사건일 2024-01-05 · 선언 비거래일에 관측 있음.*직전 거래일 2024-01-02.*다음 거래일 2024-01-08/);
   assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-05');
   await p.locator('#fvSessionsClear').click();
   assert.equal(await sessionContext.textContent(),'');
   assert.ok(await sessionContext.isHidden());
   await p.locator('#fvSessions > summary').click();
   const selectedEvent=await p.locator('#feSelected').inputValue(),selectedDetail=await p.locator('#feDetail').textContent(),errorText=await p.locator('#feErrors').textContent(),periodFrom=await p.locator('#fvFrom').inputValue(),periodTo=await p.locator('#fvTo').inputValue(),points=await p.locator('#fvChart [data-fv-observation-date]').count();await p.locator('#fvEvents [data-marker-type="move-down"]').uncheck();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);assert.equal(await p.locator('#feSelected').inputValue(),selectedEvent);assert.equal(await p.locator('#feDetail').textContent(),selectedDetail);assert.equal(await p.locator('#feErrors').textContent(),errorText);assert.equal(await p.locator('#fvChart [data-fv-observation-date]').count(),points);await p.locator('#fvEvents [data-marker-type="move-down"]').check();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);await p.locator('#feShowMarkers').uncheck();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);assert.equal(await p.locator('#feSelected').inputValue(),selectedEvent);assert.equal(await p.locator('#feDetail').textContent(),selectedDetail);assert.equal(await p.locator('#feErrors').textContent(),errorText);assert.equal(await p.locator('#fvFrom').inputValue(),periodFrom);assert.equal(await p.locator('#fvTo').inputValue(),periodTo);assert.equal(await p.locator('#fvChart [data-fv-observation-date]').count(),points);await p.locator('#feShowMarkers').check();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);
   assert.match(await p.locator('#feDetail').textContent(),/DD-2024-01-05/);
   assert.match(await p.locator('#feDetail').textContent(),/직전 표시 관측일 2024-01-02 · 지수 100 · 해당일 변화율 -1%/);
   assert.match(await p.locator('#feDetail').textContent(),/자료 기준일 2024-01-15/);
   assert.match(await p.locator('#feDetail').textContent(),/인과효과가 아닙니다/);
   assert.equal(await p.locator('#feDetail a[href^="market-inflection-research.html"]').getAttribute('href'),'market-inflection-research.html#ticker=NDX&mode=decline&event=DD-2024-01-05&number=EVR%2FNDX%2F2024-01-05%2FDD-2024-01-05');
   const forecastPopup=c.waitForEvent('page');await p.locator('#feDetail a[href^="market-inflection-research.html"]').click();const eventPage=await forecastPopup;await eventPage.locator('#linkedEventStatus').waitFor();assert.match(await eventPage.locator('#linkedEventStatus').textContent(),/DD-2024-01-05.*직접 불러오세요/);const eventRows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2023,11,20+i)).toISOString().slice(0,10),close:i===16?85:100}));const history={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:eventRows.at(-1).date,requestedFrom:eventRows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:eventRows.length,first:eventRows[0].date,last:eventRows.at(-1).date,rows:eventRows},SPX:{status:'unavailable'}}};await eventPage.locator('#file').setInputFiles(file(history));await eventPage.locator('#results').waitFor({state:'visible'});await eventPage.waitForFunction(()=>document.querySelector('#linkedEventStatus').textContent.includes('동일 식별자 후보 표시'));assert.match(await eventPage.locator('#title').textContent(),/2024-01-05/);assert.match(await p.locator('#feDetail').textContent(),/NDX\|DD-2024-01-05/);assert.match(await eventPage.locator('#linkedEventStatus').textContent(),/NDX\|DD-2024-01-05/);await eventPage.close();

   assert.equal(await p.locator('#feDetail details').evaluate(e=>e.open),false);
   await p.locator('#fvCompose > summary').click();assert.equal(await p.locator('#fvComposeLink').isHidden(),true);await p.locator('#fvComposeConsent').check();const contextURL=await p.locator('#fvComposeLink').getAttribute('href');assert.match(contextURL,/compose=12&ticker=NDX&mode=declared-issued/);assert.match(contextURL,/models=A%2CB/);assert.match(contextURL,/event=DD-2024-01-05/);assert.doesNotMatch(contextURL,/hash|close|seriesId/);await p.locator('#fvComposeConsent').uncheck();assert.equal(await p.locator('#fvComposeLink').getAttribute('href'),null);await p.locator('#fvCompose > summary').click();
   // 24-12/13: narrow-screen main chart, controls and selected date are readable without horizontal scrolling.
   if(width<=390){assert.ok(await p.locator('#fvDetail p').first().evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=18);for(const id of ['fvTicker','fvDate','fvFrom','fvTo','feSelected']){const e=p.locator('#'+id);assert.ok(await e.evaluate(n=>parseFloat(getComputedStyle(n).fontSize))>=17);assert.ok((await e.boundingBox()).height>=44);}assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.ok(await p.locator('#fvChart svg').isVisible());}
   // 24-23: numbered marker opens detail, dense dates group; list selection highlights the matching marker.
   const nearby={...anchor,events:[...anchor.events,{id:'DD-2024-01-06',observation_date:'2024-01-06',context_cutoff_date:'2024-01-06',kind:'decline'},{id:'DD-2024-01-12',observation_date:'2024-01-12',context_cutoff_date:'2024-01-12',kind:'decline'}]};
   await p.locator('#feFile').setInputFiles(file(nearby));await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 3건'));
   assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),2);
   assert.match(await p.locator('#fvChart [data-fe-marker="2024-01-05"]').textContent(),/1\+/);
   await p.locator('#feSelected').selectOption('NDX|DD-2024-01-06');
   assert.equal(await p.locator("#fvDate").inputValue(),"");assert.equal(await p.locator("#fvDetail").textContent(),"");assert.match(await p.locator("#feDetail").textContent(),/해당 날짜의 지수·예측 입력 없음/);
   assert.match(await p.locator('#feDetail').textContent(),/DD-2024-01-06/);
   assert.match(await p.locator('#feDetail').textContent(),/직전 표시 관측값 미확보 · 변화율 산출 보류/);
   assert.equal(await p.locator('#fvChart [data-fe-marker="2024-01-05"]').getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('[data-event-point]').count(),0);
   assert.match(await p.locator('[data-event-point-note]').textContent(),/2024-01-06.*날짜만 표시/);
   const near=p.locator('#fvChart [data-fe-marker="2024-01-05"]');
   await near.press('Enter');
   const popup=p.locator('#linkedEventPopup');
   assert.equal(await popup.locator('[data-choose-event]').count(),2);
   const choose=popup.locator('[data-choose-event="NDX|DD-2024-01-05"]');
   assert.ok((await choose.boundingBox()).height>=44);
   if(width<=390)await choose.tap();else await choose.click();
   assert.equal(await popup.count(),0);
   assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-05');
   assert.equal(await p.locator('#fvDate').inputValue(),'2024-01-05');
   assert.equal(await p.locator('#fvChart [data-fv-date-cursor]').getAttribute('data-selected-date'),'2024-01-05');
   await near.press('Space');
   await popup.locator('[data-choose-event="NDX|DD-2024-01-06"]').click();
   assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-06');
   assert.equal(await p.locator('#fvDate').inputValue(),'');
   assert.equal(await p.locator('#fvChart [data-fv-date-cursor]').getAttribute('visibility'),'hidden');
   await p.locator('#fvEvents > summary').click();
   const far=p.locator('#fvChart [data-fe-marker="2024-01-12"]');
   if(width<=390)await far.tap();else await far.click();{const pop=p.locator('#linkedEventPopup');assert.equal(await pop.isVisible(),true);assert.equal(await pop.locator('[data-popup-event-key="NDX|DD-2024-01-12"]').count(),1);const lineage=pop.locator('[data-popup-lineage-key]').first();await p.waitForFunction(()=>document.querySelector('#linkedEventPopup [data-popup-lineage-key]')?.dataset.lineageState==='available');assert.match(await lineage.getAttribute('data-packet-hash'),/^[0-9a-f]{64}$/);assert.match(await lineage.getAttribute('data-event-hash'),/^[0-9a-f]{64}$/);assert.match(await pop.locator('[data-popup-event-link="NDX|DD-2024-01-12"]').getAttribute('href'),/event=DD-2024-01-12/);await pop.getByRole('button',{name:'닫기',exact:true}).click();assert.equal(await pop.count(),0);}
   assert.equal(await p.locator('#fvEvents').evaluate(e=>e.open),true);
   assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-12');
   assert.equal(await p.locator("#fvDate").inputValue(),"2024-01-12");assert.match(await p.locator("#fvDetail").textContent(),/입력 관측지수 105/);
   assert.match(await p.locator('#feDetail').textContent(),/DD-2024-01-12/);
   assert.equal(await far.getAttribute('aria-pressed'),'true');
   const pin=p.locator('[data-event-point="observed"]');
   const eventObservedPoint=p.locator('[data-fv-observation-date="2024-01-12"]');
   assert.equal(await pin.getAttribute('data-event-date'),'2024-01-12');
   for(const attr of ['cx','cy'])assert.equal(await pin.getAttribute(attr),await eventObservedPoint.getAttribute(attr));
   assert.equal(await p.locator('[data-event-point="forecast"]').count(),await p.locator('[data-fv-point="2024-01-12"]').count());
   assert.equal(await p.locator('#fvChart [data-fe-marker="2024-01-05"]').getAttribute('aria-pressed'),'false');
   // 24-17: automatically update all event views when the visible interval changes; preserve event's original date.
   await p.locator('#fvFrom').fill('2024-01-06');assert.equal(await p.locator('#feSelected option').count(),2);assert.doesNotMatch(await p.locator('#feSelected').textContent(),/2024-01-05/);assert.match(await p.locator('#feSelected').textContent(),/2024-01-06/);
   await p.locator('#fvTo').fill('2024-01-08');assert.equal(await p.locator('#feSelected option').count(),1);assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);assert.equal(await p.locator('#fvChart [data-fe-marker]').getAttribute('data-fe-marker'),'2024-01-06');assert.match(await p.locator('#fvChart').textContent(),/지수·예측값 미확보 · 사건 날짜만 표시/);assert.equal(await p.locator('#fvChart [data-fv-point],#fvChart [data-fv-observation-date],#fvChart [data-fv-observed],#fvChart [data-fv-forecast]').count(),0);assert.match(await p.locator('#feDetail').textContent(),/DD-2024-01-06/);
   await p.locator('#fvFrom').fill('2024-01-02');await p.locator('#fvTo').fill('2024-01-12');assert.equal(await p.locator('#feSelected option').count(),3);
   await p.locator("#feConfirmation").selectOption("snapshot");assert.equal(await p.locator("#feSelected option").count(),0);assert.equal(await p.locator("#fvChart [data-fe-marker]").count(),0);assert.match(await p.locator("#feStatus").textContent(),/자료 기준일 초과 3건/);
   await p.locator("#feConfirmation").selectOption("confirmed");assert.equal(await p.locator("#feSelected option").count(),3);await p.locator("#feConfirmation").selectOption("retrospective");
   await p.locator('#feImportance').selectOption('all');await p.locator('#feFile').setInputFiles(file(anchor));await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 1건'));
   await p.locator('#feRelatedOnly').check();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);assert.equal(await p.locator('#feSelected').isDisabled(),true);assert.match(await p.locator('#feStatus').textContent(),/오차 관련만/);
   await p.locator('#feRelatedOnly').uncheck();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);
   await p.locator('#feKind').selectOption('none');assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);
   await p.locator('#feKind').selectOption('all');assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);
   await p.locator('#feClear').click();assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);

   await p.locator('#fvDate').selectOption('2024-01-05');
   assert.match(await p.locator('#fvDetail').textContent(),/예측 미확보/);
   await p.locator('#fvVersion').selectOption('latest');
   assert.match(await p.locator('[data-fv-comparison="a|2"]').textContent(),/최초 전망 대비 절대오차 4 포인트 감소/);await p.locator('#fvDate').selectOption('2024-01-12');
   assert.match(await p.locator('#fvDetail').textContent(),/v2 · 예측 106 · 오차 1 포인트/);
   assert.match(await p.locator('#fpStatus').textContent(),/동일 표본 0\/1건/);
   await p.locator('#fvVersion').selectOption('all');
   assert.match(await p.locator('#fpStatus').textContent(),/최초 또는 최신/);
   assert.match(await p.locator('#fpScope').textContent(),/전체 버전/);
   assert.equal(await p.locator('#fpMetrics [data-fp-metric-model]').count(),0);
   assert.equal(await p.locator('#fpTrend svg').count(),0);
   assert.equal(await p.locator('#fvRows > details').count(),3);
   // 24-8: individual, all-off and restored multi-model display; observations and selected range remain unchanged.
   const modelLabels=p.locator('#fvModels label');
   assert.equal(await modelLabels.count(),2);
   for(const label of await modelLabels.all()){const rect=await label.boundingBox();assert.ok(rect&&rect.height>=44&&rect.width>=44);}
   const aModel=modelLabels.nth(0).locator('input'),bModel=modelLabels.nth(1).locator('input');
   assert.equal(await aModel.isChecked(),true);assert.equal(await bModel.isChecked(),true);
   const originalDates=await p.locator('#fvChart [data-fv-observation-date]').evaluateAll(a=>a.map(x=>x.dataset.fvObservationDate));
   assert.deepEqual(originalDates,['2024-01-02','2024-01-05','2024-01-12']);
   const selectionIds=['fvTicker','fvMode','fvBase','fvTarget','fvFrom','fvTo','fvVersion','fvDate'];
   const selections=()=>p.evaluate(ids=>ids.map(id=>document.getElementById(id).value),selectionIds);
   const originalSelection=await selections();
   await modelLabels.nth(0).click();
   assert.equal(await aModel.isChecked(),false);
   assert.equal(await p.locator('#fvRows > details').count(),1);
   assert.equal(await p.locator('#fvChart [data-fv-observed]').count(),1);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),2);
   assert.equal(await bPath.getAttribute('stroke'),bColor);
   assert.deepEqual(await p.locator('#fvLegend [data-fv-model-legend]').evaluateAll(a=>a.map(x=>x.getAttribute('data-fv-model-legend'))),['B']);
   await modelLabels.nth(1).click();
   assert.equal(await bModel.isChecked(),false);
   assert.equal(await p.locator('#fvRows > details').count(),0);
   assert.equal(await p.locator('#fvChart [data-fv-forecast], #fvChart [data-fv-point]').count(),0);
   assert.equal(await p.locator('#fvChart [data-fv-observed]').count(),1);
   assert.deepEqual(await p.locator('#fvChart [data-fv-observation-date]').evaluateAll(a=>a.map(x=>x.dataset.fvObservationDate)),originalDates);
   assert.deepEqual(await selections(),originalSelection);
   assert.match(await p.locator('#fvDetail').textContent(),/2024-01-12 · 입력 관측지수 105/);
   assert.doesNotMatch(await p.locator('#fvDetail').textContent(),/ · 예측 /);
   await modelLabels.nth(0).click();await modelLabels.nth(1).click();
   assert.equal(await aModel.isChecked(),true);assert.equal(await bModel.isChecked(),true);
   assert.equal(await p.locator('#fvRows > details').count(),3);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),4);
   assert.equal(await bPath.getAttribute('stroke'),bColor);
   assert.deepEqual(await p.locator('#fvChart [data-fv-model="A"]').evaluateAll(a=>a.map(x=>x.getAttribute('fill'))),[aColor,aColor]);
   assert.deepEqual(await selections(),originalSelection);
   await modelLabels.nth(0).click();
   assert.equal(await p.locator('#fvRows > details').count(),1);
   await p.locator('#fvTo').fill('2024-01-05');
   assert.match(await p.locator('#fvRows').textContent(),/목표일이 조회범위 밖/);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),1);
   await p.locator('#fvMode').selectOption('historical-simulation');
   assert.equal(await p.locator('#fvRows > details').count(),1);
   assert.match(await p.locator('#fvLegend').textContent(),/sim/);
   await p.locator('#fvTicker').selectOption('SPX');
   assert.equal(await p.locator('#fvChart svg').count(),0);
   assert.match(await p.locator('#fvStatus').textContent(),/입력 예측 없음/);
   await p.locator('#fvTicker').selectOption('NDX');await p.locator('#fvMode').selectOption('declared-issued');
   assert.equal(await p.locator('#fvRows > details').count(),3);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   await p.locator('#fvFile').setInputFiles(file({...packet,forecasts:[{...r,baseClose:0}]}));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('등록 보류'));
   assert.equal(await p.locator('#fvChart svg').count(),0);
   await p.locator('#fvFile').setInputFiles(file(packet));
   await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('개 버전'));
   await p.locator('#fvFile').setInputFiles(file({...packet,observations:[...packet.observations,{ticker:'NDX',date:'2024-01-07',close:102,availableAt:'2024-01-07T21:00:00Z',sourceRef:'fixture'}].sort((a,b)=>a.date.localeCompare(b.date))}));await p.waitForFunction(()=>document.querySelector('#fvChart [data-fv-date-tick="2024-01-07"]'));assert.deepEqual(await p.locator('#fvChart [data-fv-date-tick]').allTextContents(),['2024-01-02','2024-01-07','2024-01-12']);await p.locator('#fvFrom').fill('2024-01-05');await p.locator('#fvTo').fill('2024-01-07');assert.deepEqual(await p.locator('#fvChart [data-fv-date-tick]').allTextContents(),['2024-01-05','2024-01-07']);
   // 24-5 and 24-6: supplied dates across year boundary and distinct stored forecast bases.
   const oldBase={...r,seriesId:'old-base',baseDate:'2023-12-29',baseClose:90,issuedAt:'2023-12-29T22:00:00Z',recordedAt:'2023-12-29T22:00:00Z',inputAvailableThrough:'2023-12-29T21:00:00Z',points:[{date:'2024-01-12',value:101}]};
   const oldRevision={...oldBase,version:2,revisionOf:1,modelVersion:'v2',issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:104}]};
   const crossYear={...packet,forecasts:[...packet.forecasts,oldBase,oldRevision],observations:[{ticker:'NDX',date:'2023-12-29',close:90,availableAt:'2023-12-29T21:00:00Z',sourceRef:'fixture'},...packet.observations]};
   await p.locator('#fvFile').setInputFiles(file(crossYear));
   await p.waitForFunction(()=>Array.from(document.querySelector('#fvBase').options).some(o=>o.value==='2023-12-29'));
   assert.deepEqual(await p.locator('#fvBase option').evaluateAll(a=>a.map(x=>x.value)),['2024-01-02','2023-12-29']);
   if(!await p.locator('#fvPaired').evaluate(e=>e.open))await p.locator('#fvPaired > summary').click();
   await p.locator('#fpFrom').fill('2024-01-10');await p.locator('#fpTo').fill('2024-01-15');
   await p.locator('#fvBase').selectOption('2023-12-29');
   assert.equal(await p.locator('#fpFrom').inputValue(),'2024-01-10');
   assert.equal(await p.locator('#fpTo').inputValue(),'2024-01-15');
   assert.match(await p.locator('#fvHorizonInfo').textContent(),/14 달력일 \(공식 거래일 미검증\)/);
   await p.locator('#fvVersion').selectOption('first');
   assert.equal(await p.locator('#fvFrom').inputValue(),'2023-12-29');
   assert.equal(await p.locator('#fvTo').inputValue(),'2024-01-12');
   assert.equal(await p.locator('#fvRows > details').count(),1);
   assert.match(await p.locator('#fvLegend').textContent(),/old-base · v1/);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),1);
   const yearTicks=await p.locator('#fvChart [data-fv-date-tick]').allTextContents();
   assert.equal(yearTicks[0],'2023-12-29');assert.equal(yearTicks.at(-1),'2024-01-12');
   assert.ok(yearTicks.every(t=>crossYear.observations.some(o=>o.date===t)));
   await p.locator('#fvDate').selectOption('2024-01-12');
   assert.match(await p.locator('#fvDetail').textContent(),/예측 101 · 오차 -4 포인트/);
   await p.locator('#fvVersion').selectOption('latest');
   assert.match(await p.locator('#fvDetail').textContent(),/예측 104 · 오차 -1 포인트/);
   await p.locator('#fvVersion').selectOption('all');assert.equal(await p.locator('#fvRows > details').count(),2);
   await p.locator('#fvFrom').fill('2024-01-02');await p.locator('#fvTo').fill('2024-01-05');
   assert.deepEqual(await p.locator('#fvChart [data-fv-date-tick]').allTextContents(),['2024-01-02','2024-01-05']);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),0);
   await p.locator('#fvBase').selectOption('2024-01-02');
   assert.equal(await p.locator('#fpFrom').inputValue(),'2024-01-10');
   assert.equal(await p.locator('#fpTo').inputValue(),'2024-01-15');
   assert.match(await p.locator('#fvHorizonInfo').textContent(),/10 달력일/);
   assert.equal(await p.locator('#fvFrom').inputValue(),'2024-01-02');
   assert.equal(await p.locator('#fvTo').inputValue(),'2024-01-12');
   assert.equal(await p.locator('#fvRows > details').count(),3);
   assert.doesNotMatch(await p.locator('#fvLegend').textContent(),/old-base/);
   await p.locator('#fvMode').selectOption('historical-simulation');
   assert.deepEqual(await p.locator('#fvBase option').evaluateAll(a=>a.map(x=>x.value)),['2024-01-02']);
   assert.equal(await p.locator('#fvRows > details').count(),1);
   assert.match(await p.locator('#fvLegend').textContent(),/sim/);
   await p.locator('#fvTicker').selectOption('SPX');
   assert.equal(await p.locator('#fvBase').isDisabled(),true);
   assert.equal(await p.locator('#fvChart svg').count(),0);
   assert.match(await p.locator('#fvStatus').textContent(),/입력 예측 없음/);
   // 24-3: both index selections with different index units, target-only and absent observed outcomes.
   const sp={...r,seriesId:'spx-only',ticker:'SPX',baseClose:4000,points:[{date:'2024-01-12',value:4120}]};
   const longer={...r,seriesId:'ndx-longer',targetDate:'2024-01-19',points:[{date:'2024-01-19',value:115}]};
   const both={...packet,forecasts:[...packet.forecasts,sp,longer],observations:[...packet.observations,{ticker:'SPX',date:'2024-01-02',close:4000,availableAt:'2024-01-02T21:00:00Z',sourceRef:'fixture'},{ticker:'SPX',date:'2024-01-05',close:4050,availableAt:'2024-01-05T21:00:00Z',sourceRef:'fixture'}]};
   await p.locator('#fvFile').setInputFiles(file(both));
   // Import completes even when the retained SPX/simulation selection has no matching record.
   await p.locator('#fvControls').waitFor({state:'visible'});
   assert.match(await p.locator('#fvStatus').textContent(),/입력 예측 없음/);
   await p.locator('#fvTicker').selectOption('NDX');await p.locator('#fvMode').selectOption('declared-issued');
   await p.locator('#fvTarget').selectOption('2024-01-12');await p.locator('#fvVersion').selectOption('first');
   await p.locator('#fpFrom').fill('2024-01-10');await p.locator('#fpTo').fill('2024-01-20');
   await p.locator('#fvTarget').selectOption('2024-01-19');
   assert.equal(await p.locator('#fpFrom').inputValue(),'2024-01-10');assert.equal(await p.locator('#fpTo').inputValue(),'2024-01-20');
   assert.match(await p.locator('#fvHorizonInfo').textContent(),/17 달력일/);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),1);
   await p.locator('#fvDate').selectOption('2024-01-19');
   assert.match(await p.locator('#fvDetail').textContent(),/입력 관측지수 미확보/);
   assert.match(await p.locator('#fvDetail').textContent(),/예측 115 · 오차 미확보/);
   assert.match(await p.locator("#fvDetail").textContent(),/공개 시점 미확인/);
   await p.locator('#fvTicker').selectOption('SPX');
   assert.equal(await p.locator('#fvTarget').inputValue(),'2024-01-12');
   assert.deepEqual(await p.locator('#fvChart [data-fv-observation-date]').evaluateAll(a=>a.map(x=>x.getAttribute('data-fv-observation-date'))),['2024-01-02','2024-01-05']);
   assert.equal(await p.locator('#fvChart [data-fv-forecast]').count(),0);
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),1);
   assert.match(await p.locator('#fvLegend').textContent(),/spx-only/);
   assert.doesNotMatch(await p.locator('#fvLegend').textContent(),/ndx-longer/);
   await p.locator('#fvDate').selectOption('2024-01-05');assert.match(await p.locator('#fvDetail').textContent(),/입력 관측지수 4,050/);
   await p.locator('#fvDate').selectOption('2024-01-12');assert.match(await p.locator('#fvDetail').textContent(),/예측 4,120 · 오차 미확보/);
   assert.match(await p.locator('#fvRows').textContent(),/목표일 관측 미확보/);
   await p.locator('#fvTicker').selectOption('NDX');await p.locator('#fvTarget').selectOption('2024-01-12');
   assert.equal(await p.locator('#fvChart [data-fv-point]').count(),3);
   assert.doesNotMatch(await p.locator('#fvLegend').textContent(),/spx-only/);
   await p.locator('#fvConsent').uncheck();
   assert.equal(await p.locator('#fvControls').isHidden(),true);
   assert.equal(await p.locator('#fvChart svg').count(),0);
   assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
   assert.ok(requests.every(u=>u.startsWith(origin+'/')));assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});

test('745 paired cumulative error chart preserves fixed evaluation and exact cumulative values after display crop',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');
 const samples=[['2024-01-02','2024-01-12',105,110,103],['2024-02-02','2024-02-12',110,120,110],['2024-03-02','2024-03-12',100,95,110]],forecasts=[],observations=[];
 for(const [j,[base,target,actual,av,bv]] of samples.entries()){for(const [id,v] of [['A',av],['B',bv]])forecasts.push({...r,seriesId:id.toLowerCase()+j,modelId:id,baseDate:base,targetDate:target,issuedAt:base+'T22:00:00Z',recordedAt:base+'T22:00:00Z',inputAvailableThrough:base+'T21:00:00Z',points:[{date:target,value:v}]});for(const [date,close] of [[base,100],[target,actual]])observations.push({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'synthetic'});}
 await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations}));await p.waitForFunction(()=>document.getElementById('fpStatus').textContent.includes('동일 표본 3/3건'));await p.locator('#fvPaired > summary').click();
 const sensitivity=p.locator('#fpSensitivity');
 assert.equal(await sensitivity.locator('[data-fp-benchmark="flat"]').count(),4);
 const fixedSensitivity=await sensitivity.textContent();
 assert.match(fixedSensitivity,/제외한 기간에 따라 우열이 바뀝니다/);
 assert.match(fixedSensitivity,/하한은 2024-02-12 종료분 제외 · 상한은 2024-03-12 종료분 제외/);
 const graph=p.locator('#fpTrend .event-range'),bounds=graph.locator('input[type=date]'),info=graph.locator('[data-fp-visible-samples]'),points=graph.locator('[data-fp-point]');assert.equal(await points.count(),6);if(width<=390){const sizes=await graph.locator('.event-range-controls label,.event-range-controls input,.event-range-controls select,:scope > .buttons > button,:scope > label > input').evaluateAll(nodes=>nodes.map(n=>({tag:n.tagName,font:parseFloat(getComputedStyle(n).fontSize),h:n.getBoundingClientRect().height,visible:n.getBoundingClientRect().width>0})));assert.ok(sizes.length>=9);for(const s of sizes){assert.ok(s.visible);assert.ok(s.font>=17,JSON.stringify(s));if(s.tag!=='LABEL')assert.ok(s.h>=48,JSON.stringify(s));}}
 const value=async(model,date)=>Number(await graph.locator('[data-fp-model="'+model+'"][data-fp-point="'+date+'"]').getAttribute('data-fp-cumulative-mae'));const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
 near(await value('A','2024-01-12'),5);near(await value('A','2024-02-12'),7.5);near(await value('A','2024-03-12'),20/3);near(await value('B','2024-03-12'),4);
 const metric=await p.locator('#fpMetrics').textContent(),audit=await p.locator('#fpAudit').textContent(),status=await p.locator('#fpStatus').textContent();await p.evaluate(()=>{window.__pairedMetric=document.querySelector('#fpMetrics article');});
 const crop=async(a,z)=>{await bounds.first().fill(a);await bounds.last().fill(z);await graph.getByRole('button',{name:'기간 적용'}).click();assert.equal(await info.getAttribute('data-fp-display-from'),a);assert.equal(await info.getAttribute('data-fp-display-to'),z);assert.equal(await p.locator('#fpMetrics').textContent(),metric);assert.equal(await p.locator('#fpAudit').textContent(),audit);assert.equal(await p.locator('#fpStatus').textContent(),status);assert.equal(await p.evaluate(()=>window.__pairedMetric===document.querySelector('#fpMetrics article')),true);};
 await crop('2024-03-12','2024-03-12');assert.equal(await points.count(),2);near(await value('A','2024-03-12'),20/3);assert.equal(await graph.locator('[data-fp-model="A"][data-fp-point="2024-03-12"]').getAttribute('data-fp-cumulative-samples'),'3');near(Number(await graph.locator('[data-fp-axis-value]').last().getAttribute('data-fp-axis-value')),20/3);
 await crop('2024-01-13','2024-02-11');assert.equal(await points.count(),0);assert.match(await graph.innerText(),/표시기간 내 공통 표본 없음/);
 await crop('2024-02-12','2024-03-12');assert.equal(await sensitivity.textContent(),fixedSensitivity);assert.equal(await points.count(),4);near(await value('A','2024-02-12'),7.5);near(await value('A','2024-03-12'),20/3);
 await graph.getByRole('button',{name:'초기 기간'}).click();assert.equal(await points.count(),6);assert.equal(await p.locator('#fpFrom').inputValue(),'2024-01-12');assert.equal(await p.locator('#fpTo').inputValue(),'2024-03-12');assert.deepEqual(errors,[]);
 await p.locator('#fpGrowth').fill('10');
 const joint=p.locator('#fpJointBenchmarks');
 await joint.locator(':scope > summary').click();
 assert.match(await joint.locator('[data-joint-model="B"] > summary').innerText(),/3건 · 양쪽 개선 2건 · 양쪽 악화 1건/);
 await joint.locator('[data-joint-model="A"] > summary').click();
 assert.match(await joint.innerText(),/보합 대비 동일 · 상승 대비 악화 · 2건/);
 const overlap=joint.locator('[data-loss-overlap]');
 await overlap.locator('summary').click();
 assert.match(await overlap.innerText(),/전체 모델 1건.*한 모델 0건 · 없음 2건.*2024-03-12 · 2\/2개/s);
 const loss=joint.locator('[data-joint-loss="A"]');
 await loss.locator('summary').click();
 assert.match(await loss.innerText(),/실제 보합 1건.*2024-03-12 · 실제 보합 · 예측 -5(?:\.0+)?% · 실제 0(?:\.0+)?%/s);
 assert.equal(await points.count(),6);
 await p.locator('#fpGrowth').fill('');
 assert.equal(await joint.count(),0);
 const selected=p.locator('#fpSelectedPeriod');
 await p.locator('#fpPeriodChoice').selectOption('1');
 await p.locator('#fpPeriodGo').click();
 assert.equal(await p.locator('#fvBase').inputValue(),'2024-02-02');
 assert.equal(await p.locator('#fvTarget').inputValue(),'2024-02-12');
 assert.equal(await p.locator('#fpFrom').inputValue(),'2024-01-12');
 assert.equal(await p.locator('#fpTo').inputValue(),'2024-03-12');
 assert.match(await selected.locator('[data-selected-model="A"]').textContent(),/누적 평균 절대오차 7.5%p.*2건 평균 5%p/);
 const bridge=p.locator('#fpWarningBridge');
 await bridge.locator(':scope > summary').click();
 await bridge.locator('input[type=checkbox]').check();
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h}));
 const windows=forecasts.filter(f=>f.modelId==='A').map(f=>({anchor:f.baseDate,issuedAt:f.issuedAt,inputAvailableThrough:f.inputAvailableThrough,
  sessions:[2,4,6,8,10].map(n=>new Date(Date.parse(f.baseDate)+n*86400000).toISOString().slice(0,10))}));
 const closes=observations.map(({ticker,...o})=>o);
 for(const w of windows)for(const date of w.sessions.slice(0,-1))closes.push({date,close:date==='2024-02-04'?89:100,availableAt:date+'T21:00:00Z',sourceRef:'synthetic'});
 const issues=forecasts.map(({baseDate:anchor,modelId,modelVersion,issuedAt,recordedAt,inputAvailableThrough})=>({anchor,modelId,modelVersion,issuedAt,recordedAt,inputAvailableThrough,referenceClose:100,parametersHash:h,inputHash:h,probability:modelId==='A'?.8:.2}));
 const warning={format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,dropPct:10,decisionThreshold:.5,models,windows},observations:closes,issues};
 await bridge.locator('input[type=file]').setInputFiles(file(warning));
 const warnings=bridge.locator('[data-warning-model="A"]');
 await warnings.waitFor({state:'attached',timeout:6500});
 assert.match(await p.locator('#fpCommonPerformance [data-common-model="A"]').textContent(),/발령 경보 중 적중 1[/]3건.*발령 경보 중 오경보 2[/]3건/s);
 assert.match(await p.locator('#fpCommonPerformance [data-common-model="A"]').textContent(),/급락 포착 1[/]1건.*비급락 중 오경보 2[/]2건/s);
 assert.match(await warnings.textContent(),/급락 포착 1건.*오경보 2건/s);
 await p.locator('#fpFrom').fill('2024-03-12');
 await p.locator('#fpFrom').blur();
 assert.match(await selected.textContent(),/평가 목표일 범위 밖/);
 assert.match(await warnings.textContent(),/급락 포착 0건.*분모 없음.*오경보 1건/s);
 await bridge.locator('input[type=checkbox]').uncheck();
 assert.equal(await warnings.count(),0);
 assert.equal(await points.count(),0); // single-window plot no longer uses range controls
 assert.equal(await p.locator('#fpTrend [data-fp-point]').count(),2);
 assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});

test('752 forecast event selection recalls consented notebook references without changing forecast errors or model values; 840 domain filter',async()=>{
 const browser=await chromium.launch();try{for(const width of [1280,390,320]){const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const requests=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push([u.origin,q.request().method()]);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));await p.locator('#fvEvents > summary').click();
 const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:['2024-01-05','2024-01-12'].map(date=>({id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'}))};
 await p.locator('#feImportance').selectOption('all');await p.locator('#feFile').setInputFiles(file(anchor));await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 2건'));await p.locator('#feSelected').selectOption('NDX|DD-2024-01-05');const before=await p.locator('#fvRows').textContent(),errorsBefore=await p.locator('#feErrors').textContent();
 const make=(id,ticker,date,eid,kind,text)=>({researchId:id,version:1,action:'create',recordedAt:'2024-04-01T00:00:00Z',event:{id:eid,ticker,date},title:id,reason:'synthetic',evidence:[],relatedId:null,noteRef:{kind,text,domainId:'R04'}});
 const notebook={format:'INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1',entries:[make('past','NDX','2020-01-01','old','counter-evidence-claim','earlier contrary'),make('exact','NDX','2024-01-05','DD-2024-01-05','hypothesis','current hypothesis'),make('same-date','NDX','2024-01-05','other','hypothesis','wrong identity'),make('other-index','SPX','2024-01-05','DD-2024-01-05','hypothesis','wrong index')]};
 await p.locator('#feNotebookReferences > summary').click();await p.locator('#feNoteConsent').check();await p.locator('#feNoteFile').setInputFiles(file(notebook));await p.waitForFunction(()=>document.querySelector('#feNoteStatus').textContent.includes('동일 1건'));
 assert.equal(await p.locator('#feNoteRows [data-notebook-reference-relation="domain"]').count(),1);assert.match(await p.locator('#feNoteRows').textContent(),/EVR\/NDX\/2024-01-05\/DD-2024-01-05/);
 await p.locator('#feResearchLookup summary').click();await p.locator('#feResearchNumber').fill('EVR/NDX/2024-01-12/DD-2024-01-12');await p.locator('#feResearchFind').click();assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-12');
 await p.locator('#feResearchNumber').fill('EVR/SPX/2024-01-05/DD-2024-01-05');await p.locator('#feResearchFind').click();assert.match(await p.locator('#feResearchStatus').textContent(),/미확보/);assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-12');
 await p.locator('#feResearchNumber').fill('EVR/NDX/2024-01-05/DD-2024-01-05');await p.locator('#feResearchFind').click();assert.equal(await p.locator('#feSelected').inputValue(),'NDX|DD-2024-01-05');assert.match(await p.locator('#feNoteRows').textContent(),/current hypothesis/);assert.doesNotMatch(await p.locator('#feNoteRows').textContent(),/wrong identity|wrong index/);assert.equal(await p.locator('#fvRows').textContent(),before);assert.equal(await p.locator('#feErrors').textContent(),errorsBefore);
 assert.equal(await p.locator('#feDomain option').count(),17);await p.locator('#feDomain').selectOption('R04');assert.match(await p.locator('#feStatus').textContent(),/선언 분야 R04 1\/2건/);assert.deepEqual(await p.locator('#feSelected option').evaluateAll(xs=>xs.map(x=>x.value)),['NDX|DD-2024-01-05']);assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),1);assert.equal(await p.locator('#fvRows').textContent(),before);await p.locator('#feDomain').selectOption('R02');assert.equal(await p.locator('#feSelected option').count(),0);assert.equal(await p.locator('#fvChart [data-fe-marker]').count(),0);await p.locator('#feDomain').selectOption('all');assert.equal(await p.locator('#feSelected option').count(),2);assert.equal(await p.locator('#feErrors').textContent(),errorsBefore);
 await p.locator('#feSelected').selectOption('NDX|DD-2024-01-12');assert.match(await p.locator('#feNoteStatus').textContent(),/동일 후보.*없음/);assert.equal(await p.locator('#feNoteRows').textContent(),'');
 await p.locator('#feSelected').selectOption('NDX|DD-2024-01-05');
 const repeated=structuredClone(notebook);
 for(const researchId of ['past','exact'])repeated.entries.push({researchId,version:2,action:'append',recordedAt:'2024-04-02T00:00:00Z',event:null,title:null,reason:'synthetic',relatedId:null,evidence:[{id:'source',domainId:'R04',claim:'same source',sourceUrl:'https://example.org/study',sourceVersion:'v1',publishedAt:'2024-01-01T00:00:00Z',availableAt:null,stance:'contradicts'}]});
 const direct=p.locator('#feDirectSources');
 assert.match(await direct.textContent(),/current hypothesis/);
 assert.doesNotMatch(await direct.textContent(),/earlier contrary|wrong identity/);
 repeated.entries.at(-1).evidence.push({...repeated.entries.at(-1).evidence[0],id:'background',claim:'separate context',stance:'context',claimType:'fact-claim'});
 await p.locator('#feNoteFile').setInputFiles(file(repeated));
 await p.locator('[data-reference-sources]').waitFor({state:'attached',timeout:6000});
 assert.match(await p.locator('#feNoteRows').textContent(),/반복 기록 1건/);
 assert.equal(await direct.locator('a').count(),2);
 assert.equal(await direct.locator('a').first().getAttribute('href'),'https://example.org/study');
 assert.match(await direct.textContent(),/사실 주장 · 배경.*separate context.*자료 가용 미확인/s);
 await p.locator('#feSelected').selectOption('NDX|DD-2024-01-12');
 assert.equal(await direct.textContent(),'');
 await p.locator('#feSelected').selectOption('NDX|DD-2024-01-05');
 assert.match(await p.locator('#feNoteRows').textContent(),/2개 사건에서 2회 인용 · 반대/);
 assert.equal(await p.locator('#fvRows').textContent(),before);
 await p.locator('#feNoteFile').setInputFiles(file(notebook));
 await p.waitForFunction(()=>document.querySelector('#feNoteStatus').textContent.includes('동일 1건'));
 assert.equal(await p.locator('[data-reference-sources]').count(),0);
 assert.match(await p.locator('#feNoteStatus').textContent(),/동일 1건/);await p.locator('#feDomain').selectOption('R04');await p.locator('#feNoteConsent').uncheck();assert.equal(await p.locator('#feDomain').inputValue(),'all');assert.equal(await p.locator('#feDomain').isDisabled(),true);assert.equal(await p.locator('#feSelected option').count(),2);assert.equal(await p.locator('#feNoteRows').textContent(),'');assert.equal(await direct.textContent(),'');assert.deepEqual(errors,[]);assert.ok(requests.every(([o,m])=>o===origin&&m==='GET'));assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await c.close();}}}finally{await browser.close();}
});

test('860 performance page auxiliary panels readable/touchable and preserve local input across viewport changes',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:1280,height:850},hasTouch:true,serviceWorkers:'block'});try{
 const requests=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
 const chart=await p.locator('#fvChart [data-fv-point]').count();const from=await p.locator('#fvFrom').inputValue();
 // Open the actual auxiliary forms; no submit, model activation or external access.
 await p.locator('#dwAnchor').evaluate(e=>{for(let n=e.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;});await p.locator('#wrConsent').evaluate(e=>{for(let n=e.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;});
 await p.locator('#frConsent').check();await p.locator('#dwRationale').fill('합성 검토 입력 보존');
 for(const width of [768,390,320,1280]){await p.setViewportSize({width,height:850});const mobile=width<=850;
  for(const id of ['forecastView','factorialReview','regimeReview','signalUtilityReview','macroSignalDefinitions']){const panel=p.locator('#'+id);assert.ok(await panel.isVisible());if(mobile)assert.ok(await panel.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=17,id);}
  for(const id of ['frRun','frProfile','frFile','wrClear','wrFile','dwAnchor','dwRationale']){const control=p.locator('#'+id);assert.ok(await control.isVisible(),id);const rect=await control.boundingBox();assert.ok(rect&&rect.height>=44,id+': '+JSON.stringify(rect));if(mobile)assert.ok(await control.evaluate(e=>parseFloat(getComputedStyle(e).fontSize))>=17,id);}
  for(const id of ['frConsent','wrConsent']){const label=p.locator('#'+id).locator('..');if(mobile){const rect=await label.boundingBox();assert.ok(rect&&rect.height>=44&&rect.width>=44,id);}}
  assert.equal(await p.locator('#frConsent').isChecked(),true);assert.equal(await p.locator('#dwRationale').inputValue(),'합성 검토 입력 보존');assert.equal(await p.locator('#fvFrom').inputValue(),from);assert.equal(await p.locator('#fvChart [data-fv-point]').count(),chart);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false,'viewport '+width);
 }
 await p.locator('#fvConsent').uncheck();assert.equal(await p.locator('#fvControls').isHidden(),true);assert.deepEqual(errors,[]);assert.ok(requests.every(x=>x.startsWith(origin)));
 }finally{await c.close();}}finally{await b.close();}
});

test('861 paired date axis adapts calendar cadence to irregular supplied dates and display range without changing cumulative values',async()=>{
 const b=await chromium.launch();try{const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});try{
 const requests=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');
 const dates=['2023-12-01','2023-12-14','2023-12-27','2024-02-08','2024-03-12','2024-05-13','2024-11-27'],forecasts=[],observations=[];
 for(const [i,target] of dates.entries()){const base=new Date(Date.parse(target)-10*86400000).toISOString().slice(0,10);for(const [modelId,value] of [['A',110+i],['B',105-i]])forecasts.push({...r,seriesId:modelId.toLowerCase()+i,modelId,baseDate:base,targetDate:target,issuedAt:base+'T22:00:00Z',recordedAt:base+'T22:00:00Z',inputAvailableThrough:base+'T21:00:00Z',points:[{date:target,value}]});for(const [date,close] of [[base,100],[target,105]])observations.push({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'synthetic'});}
 await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations}));await p.waitForFunction(()=>document.getElementById('fpStatus').textContent.includes('동일 표본 7/7건'));await p.locator('#fvPaired > summary').click();
 const graph=p.locator('#fpTrend .event-range'),ticks=graph.locator('[data-fp-date-tick]'),values=()=>ticks.evaluateAll(ns=>ns.map(n=>n.dataset.fpDateTick)),bounds=graph.locator('input[type=date]');const full=await values();assert.deepEqual(full,['2023-12-01','2024-05-13','2024-11-27']);assert.ok(full.every(d=>dates.includes(d)));const metric=await p.locator('#fpMetrics').textContent(),audit=await p.locator('#fpAudit').textContent(),may=await graph.locator('[data-fp-model="A"][data-fp-point="2024-05-13"]').getAttribute('data-fp-cumulative-mae');
 await bounds.first().fill('2024-02-08');await bounds.last().fill('2024-05-13');await graph.getByRole('button',{name:'기간 적용'}).click();const crop=await values();assert.equal(crop[0],'2024-02-08');assert.equal(crop.at(-1),'2024-05-13');assert.ok(crop.every(d=>dates.includes(d)&&d>='2024-02-08'&&d<='2024-05-13'));assert.equal(await graph.locator('[data-fp-model="A"][data-fp-point="2024-05-13"]').getAttribute('data-fp-cumulative-mae'),may);assert.equal(await p.locator('#fpMetrics').textContent(),metric);assert.equal(await p.locator('#fpAudit').textContent(),audit);
 await graph.getByRole('button',{name:'초기 기간'}).click();assert.deepEqual(await values(),full);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.ok(requests.every(x=>x.startsWith(origin)));assert.deepEqual(errors,[]);
 }finally{await c.close();}}finally{await b.close();}
});

test('862 per-version folded historical notes and retrospective error hypotheses, consent and selection isolation',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390]){const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const requests=[],errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(packet));await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
 const ref=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!['revisionOf','baseClose','points'].includes(k)));
 const n={id:'source',reference:ref(r),kind:'input-source',sourceRef:'synthetic fixture',availableAt:r.inputAvailableThrough,recordedAt:r.issuedAt,text:'literal <img src="no"> source'},basis={...n,id:'basis',kind:'decision-basis',text:'당시 가상 근거'},post={...n,id:'post',kind:'error-hypothesis',availableAt:'2024-01-12T21:00:00Z',recordedAt:'2024-01-13T00:00:00Z',text:'사후 오차 가설'},rev={...n,id:'revision-note',reference:ref(packet.forecasts[1]),availableAt:packet.forecasts[1].inputAvailableThrough,recordedAt:packet.forecasts[1].issuedAt,text:'수정본 독립 자료'};
 const notePacket={format:'INVESTLAB_FORECAST_DETAIL_NOTES_LOCAL_V1',notes:[n,basis,post,rev,{...n,id:'hindsight',recordedAt:'2024-01-03T00:00:00Z',text:'금지 근거'},{...n,id:'wrong',reference:{...ref(r),inputHash:'b'.repeat(64)},text:'불일치 자료'}]};
 const before=await p.locator('#fvChart [data-fv-point]').count(),metric=await p.locator('#fpMetrics').textContent();
 await p.locator('#fvDetailNotes > summary').click();assert.equal(await p.locator('#fvDetailNotesFile').isDisabled(),true);await p.locator('#fvDetailNotesConsent').check();await p.locator('#fvDetailNotesFile').setInputFiles(file(notePacket));await p.waitForFunction(()=>document.querySelector('#fvDetailNotesStatus').textContent.includes('입력 연결 4건'));
 const record=p.locator('[data-fv-record-key="a|1"]'),notes=record.locator('[data-fv-detail-note-record] > details');assert.equal(await record.evaluate(e=>e.open),false);await record.locator(':scope > summary').click();assert.equal(await notes.evaluate(e=>e.open),false);await notes.locator(':scope > summary').click();assert.equal(await notes.locator('[data-fv-detail-note]').count(),3);assert.match(await notes.locator('[data-fv-detail-note="post"]').innerText(),/인과관계 미검증/);assert.equal(await notes.locator('img').count(),0);assert.match(await notes.locator('[data-fv-detail-note="source"]').innerText(),/literal <img/);assert.equal(await p.locator('[data-fv-detail-note="hindsight"],[data-fv-detail-note="wrong"]').count(),0);assert.equal(await p.locator('[data-fv-detail-note-record="b|1"] [data-fv-detail-note]').count(),0);
 assert.equal(await p.locator('#fvChart [data-fv-point]').count(),before);assert.equal(await p.locator('#fpMetrics').textContent(),metric);
 await p.locator('#fvTo').fill('2024-01-05');assert.equal(await p.locator('[data-fv-detail-note="post"]').count(),0);assert.equal(await p.locator('[data-fv-detail-note="source"]').count(),1);await p.locator('#fvTo').fill('2024-01-12');await p.locator('#fvVersion').selectOption('all');assert.equal(await p.locator('[data-fv-detail-note-record="a|2"] [data-fv-detail-note="revision-note"]').count(),1);assert.equal(await p.locator('[data-fv-detail-note-record="a|2"] [data-fv-detail-note="source"]').count(),0);
 await p.locator('#fvDetailNotesConsent').uncheck();assert.equal(await p.locator('[data-fv-detail-note]').count(),0);await p.locator('#fvDetailNotesConsent').check();await p.locator('#fvDetailNotesFile').setInputFiles(file(notePacket));await p.waitForFunction(()=>document.querySelector('#fvDetailNotesStatus').textContent.includes('입력 연결 4건'));await p.locator('#fvConsent').uncheck();assert.equal(await p.locator('[data-fv-detail-note]').count(),0);assert.equal(await p.locator('#fvDetailNotesConsent').isChecked(),false);assert.equal(await p.locator('#fvDetailNotesFile').isDisabled(),true);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);assert.ok(requests.every(x=>x.startsWith(origin)));
 }finally{await c.close();}}}finally{await b.close();}
});

test('common interim chart dates, signed error and range reset',async()=>{
 const b=await chromium.launch();
 try{for(const width of [1280,768,390,320]){
  const c=await b.newContext({viewport:{width,height:850},hasTouch:true,serviceWorkers:'block'});
  try{
   const requests=[],errors=[];
   await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');
   await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();assert.equal(await p.locator('#fvFile').isDisabled(),true);
   const input={...packet,forecasts:[{...r,points:[{date:'2024-01-05',value:101},...r.points]},packet.forecasts[2]]};
   await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file(input));
   const box=p.locator('[data-fv-common-dates]');
   await box.locator('summary').click({timeout:8000});
   assert.match(await box.innerText(),/공통 중간 관측일 1건/);
   assert.match(await p.locator('[data-fv-common-error="b|1"]').textContent(),/평균 절대오차 1 %p · 평균 오차 -1 %p/);
   const flat=p.locator('[data-fv-common-flat="b|1"]');assert.match(await flat.textContent(),/동일 1건/);assert.match(await flat.textContent(),/방향 일치 1[/]1건/);
   assert.match(await p.locator('[data-fv-common-flat="a|1"]').textContent(),/증가 1건/);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   await box.locator('button').tap();
   assert.equal(await p.locator('#fvDate').inputValue(),'2024-01-05');
   assert.match(await p.locator('#fvDetail').textContent(),/예측 101 · 오차 2 포인트/);
   const jump=p.locator('[data-fv-open-record="b|1"]');
   await jump.locator('..').locator('summary').tap();
   assert.ok((await jump.boundingBox()).height>=44);
   await jump.tap();
   const record=p.locator('[data-fv-record-key="b|1"]');
   assert.ok(await record.evaluate(el=>el.open&&document.activeElement===el.querySelector('summary')));
   assert.equal(await p.locator('[data-fv-record-key="a|1"]').evaluate(el=>el.open),false);
   const back=record.locator('[data-fv-back-to-date]');
   assert.ok((await back.boundingBox()).height>=44);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
   await back.tap();
   assert.ok(await jump.evaluate(el=>document.activeElement===el));
   assert.equal(await p.locator('#fvDate').inputValue(),'2024-01-05');
   await p.locator('#fvFrom').fill('2024-01-06');
   assert.match(await box.textContent(),/비교를 보류/);
   assert.equal(await p.locator('[data-fv-common-error]').count(),0);
   assert.equal(await flat.count(),0);
   await p.locator('#fvFile').setInputFiles(file({...packet,forecasts:[{...r,recordedAt:packet.observations.at(-1).availableAt}]}));
   const late=p.locator('[data-fv-record-key="a|1"]');
   await late.locator('summary').filter({hasText:'최종 성과 제외'}).waitFor({state:'attached',timeout:8000});
   assert.doesNotMatch(await late.textContent(),/목표 오차 [0-9]/);
   assert.equal(await late.locator('[data-fkc-case]').count(),0);
   await p.locator('#fvConsent').uncheck();
   assert.equal(await box.count(),0);
   assert.ok(requests.every(u=>u.startsWith(origin+'/')));assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});

test('forecast display shortcuts and same-interval model links preserve performance',async()=>{
 const b=await chromium.launch();
 try{for(const width of [390,1280]){
  const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  try{
   await c.route('**/*',async q=>{
    const u=new URL(q.request().url()),f=path.resolve(root,u.pathname.slice(1));
    if(u.origin!==origin||q.request().method()!=='GET'||!f.startsWith(root+path.sep))return q.abort();
    try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}
    catch{return q.fulfill({status:404,body:'missing'});}
   });
   const p=await c.newPage(),errors=[];
   p.setDefaultTimeout(8000);
   p.on('pageerror',e=>errors.push(e.message));
   const el=id=>p.locator('#'+id),mode=k=>p.locator('[data-display-mode="'+k+'"]');
   await p.goto(origin+'/model-review.html');
   await p.locator('#forecastView > details').filter({has:el('fvFile')}).locator('summary').click();
   await el('fvConsent').check();
   const sample=structuredClone(packet);
   sample.forecasts[0].points.unshift({date:'2024-01-05',value:99});
   sample.observations.splice(2,0,{ticker:'NDX',date:'2024-01-11',close:110,availableAt:'2024-01-11T21:00:00Z',sourceRef:'fixture'});
   await el('fvFile').setInputFiles(file(sample));
   await el('fvStatus').filter({hasText:'2개 버전'}).waitFor();
   await p.locator('#fvEvents > summary').click();
   const anchors={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-15',first_observation:'2020-01-01',last_observation:'2024-01-15',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:['2024-01-05','2024-01-12'].map(date=>({id:'DD-'+date,observation_date:date,context_cutoff_date:date,kind:'decline'}))};
   await el('feFile').setInputFiles(file(anchors));
   await el('feStatus').filter({hasText:'연결 후보 1건'}).waitFor();
   const before=await el('fvRows').textContent();
   async function visible(days){
    const keys=days.map(d=>'NDX|DD-2024-01-'+d);
    assert.deepEqual(await p.locator('#feSelected option').evaluateAll(a=>a.map(x=>x.value)),keys);
    assert.deepEqual(await p.locator('#fvChart [data-fe-keys]').evaluateAll(a=>a.flatMap(x=>JSON.parse(x.dataset.feKeys))),keys);
    assert.equal(await el('fvRows').textContent(),before);
   }
   await visible(['12']);
   await mode('all').click();await visible(['05','12']);
   await mode('related').click();await visible(['12']);
   await p.locator('#feSharedIntervals summary').click();
   assert.match(await el('feSharedIntervals').innerText(),/2개 모델 · 2개 예측 버전 · 관련 후보 1건/);
   await p.locator('#feSharedIntervals [data-shared-event]').click();
   assert.equal(await el('fvDate').inputValue(),'2024-01-12');
   await mode('none').click();await visible([]);
   assert.equal(await el('feDetail').textContent(),'');
   await mode('major').click();await visible(['12']);
   await el('fvConsent').uncheck();assert.equal(await el('feSharedIntervals').count(),0);
   assert.deepEqual(errors,[]);
  }finally{await c.close();}
 }}finally{await b.close();}
});

{
const forecast=(id,modelId,baseDate,targetDate)=>({seriesId:id,version:1,revisionOf:null,ticker:'NDX',modelId,modelVersion:'fixture',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt:baseDate+'T22:00:00Z',recordedAt:baseDate+'T22:00:00Z',inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value:110}]});
const raw={format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[forecast('a1','A','2025-01-07','2025-01-15'),forecast('b1','B','2025-01-07','2025-01-15'),forecast('a2','A','2025-01-07','2025-01-24'),forecast('b2','B','2025-01-07','2025-01-24')],observations:['2025-01-07','2025-01-15','2025-01-16','2025-01-24'].map(date=>({ticker:'NDX',date,close:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};
const calendar={format:'INVESTLAB_EXCHANGE_SESSIONS_LOCAL_V1',exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2025-02-01T21:00:00Z',coverage:'complete-declared',from:'2025-01-07',through:'2025-01-24',sessions:['2025-01-07','2025-01-08','2025-01-10','2025-01-13','2025-01-14','2025-01-15','2025-01-16','2025-01-17','2025-01-21','2025-01-23','2025-01-24']};
const file=(name,obj)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
for(const width of [1280,390,320])test('24-7 explicit horizon navigation at '+width,async()=>{const browser=await chromium.launch();try{
 const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width<400});
 await ctx.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').click();await p.locator('#fvConsent').check();await p.locator('#fvFile').setInputFiles(file('forecast.json',raw));await p.waitForFunction(()=>document.querySelector('#fvStatus').textContent.includes('2개 버전'));
 const at=id=>p.locator('#'+id);
 await at('fvTarget').selectOption('2025-01-15');
 await at('fpFrom').evaluate(e=>{e.value='2025-01-16';e.dispatchEvent(new Event('change'));});
 await p.locator('#fvSessions > summary').click();
 await at('fvSessionsConsent').check();
 await at('fvSessionsFile').setInputFiles(file('calendar.json',calendar));
 await p.locator('#fvSessionDurations > summary').click();
 const go=date=>p.locator('[data-horizon-target="'+date+'"]');
 assert.equal(await go('2025-01-15').isDisabled(),true);
 assert.match(await go('2025-01-24').innerText(),/2주/);
 await go('2025-01-24').click();
 assert.equal(await at('fvBase').inputValue(),'2025-01-07');
 assert.equal(await at('fvTarget').inputValue(),'2025-01-24');
 assert.equal(await at('fvTo').inputValue(),'2025-01-24');
 assert.equal(await at('fpFrom').inputValue(),'2025-01-16');
 assert.equal(await at('fpTo').inputValue(),'2025-01-24');
 assert.match(await p.locator('[data-session-duration=horizon]').innerText(),/10일 · 2주/);
 await at('fvSessionsClear').click();
 assert.equal(await p.locator('[data-horizon-target]').count(),0);
 assert.deepEqual(errors,[]);
 await ctx.close();
 }finally{await browser.close();}});
}

test('24-16/17 archived rate statement is separate from uploaded events and price interpolation',async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({viewport:{width:320,height:840},serviceWorkers:'block'});
  p.setDefaultTimeout(7000);
  const errors=[],remote=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async q=>{
   const u=new URL(q.request().url());
   if(u.origin!==origin||q.request().method()!=='GET'){remote.push(u.origin);return q.abort();}
   const f=path.resolve(root,u.pathname.slice(1));
   if(!f.startsWith(root+path.sep))return q.abort();
   try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript'});}
   catch{return q.fulfill({status:404,body:'missing'});}
  });
  await p.goto(origin+'/model-review.html');
  await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').first().click();
  await p.locator('#fvConsent').check();
  const historical=JSON.parse(JSON.stringify(packet).replaceAll('2024-01-02','2023-09-11').replaceAll('2024-01-05','2023-09-15')
   .replaceAll('2024-01-12','2023-09-20').replaceAll('2024-01-20','2023-09-28'));
  await p.locator('#fvFile').setInputFiles(file(historical));
  const chart=p.locator('#fvChart'),marker=chart.locator('[data-policy-date="2023-09-20"]');
  await marker.waitFor({state:'attached'});
  const dot=chart.locator('[data-policy-observed="2023-09-20"]');
  const observation=chart.locator('[data-fv-observation-date="2023-09-20"]');
  for(const attr of ['cx','cy'])assert.equal(await dot.getAttribute(attr),await observation.getAttribute(attr));
  assert.equal(await chart.locator('[data-fe-marker]').count(),0);
  const panel=chart.locator('[data-policy-dates]');
  await panel.locator('summary').click();
  await panel.locator('button').press('Enter');
  assert.match(await panel.innerText(),/동결.*발표일 입력 지수 105.*입력 전망 103/s);
  assert.match(await panel.locator('a').getAttribute('href'),/monetary20230920a.htm$/);
  const squares=chart.locator('[data-policy-forecast="2023-09-20"]');
  const targets=chart.locator('[data-fv-point="2023-09-20"]');
  assert.ok(await targets.count()>1);
  assert.equal(await squares.count(),await targets.count());
  for(let i=0;i<await targets.count();i++){
   for(const axis of ['x','y'])assert.ok(Math.abs(Number(await squares.nth(i).getAttribute(axis))+6-Number(await targets.nth(i).getAttribute('c'+axis)))<1e-6);
  }
  const session=panel.locator('[data-policy-session]');
  assert.ok(await session.isHidden());
  await p.locator('#fvSessions > summary').click();
  await p.locator('#fvSessionsConsent').check();
  const declaration={format:'INVESTLAB_EXCHANGE_SESSIONS_LOCAL_V1',exchange:'NASDAQ',sourceRef:'synthetic',capturedAt:'2023-09-25T00:00:00Z',coverage:'complete-declared',from:'2023-09-11',through:'2023-09-20',sessions:['2023-09-11','2023-09-15']};
  await p.locator('#fvSessionsFile').setInputFiles(file(declaration));
  await session.filter({hasText:'선언 비거래일에 관측 있음'}).waitFor();
  assert.match(await session.textContent(),/직전 거래일 2023-09-15/);
  assert.equal(await dot.getAttribute('cx'),await observation.getAttribute('cx'));
  await p.locator('#fvSessionsClear').click();
  assert.equal(await session.textContent(),'');
  assert.ok(await session.isHidden());
  await p.locator('#feShowMarkers').evaluate(n=>n.click());
  assert.equal(await marker.count(),0);
  assert.equal(await panel.count(),1);
  assert.equal(await squares.count(),0);
  await p.locator('#feShowMarkers').evaluate(n=>n.click());
  assert.equal(await marker.count(),1);
  await p.locator('#fvTo').fill('2023-09-19');
  assert.equal(await panel.count(),0);
  assert.equal(await marker.count(),0);
  const oct=JSON.parse(JSON.stringify(packet).replaceAll('2024-01-02','2012-10-25').replaceAll('2024-01-05','2012-10-26')
   .replaceAll('2024-01-12','2012-10-31').replaceAll('2024-01-20','2012-11-08'));
  await p.locator('#fvFile').setInputFiles(file(oct));
  const closed=chart.locator('[data-market-dates]');
  await closed.locator('summary').click();
  assert.equal(await closed.locator('button').count(),2);
  await closed.locator('button').first().click();
  assert.match(await closed.innerText(),/2012-10-29.*직전 입력일 2012-10-26.*다음 입력일 2012-10-31/s);
  assert.equal(await chart.locator('[data-policy-observed]').count(),0);
  assert.equal(await chart.locator('[data-policy-date]').count(),2);
  assert.match(await closed.locator('a').first().getAttribute('href'),/ETA2012-44$/);
  if(!await p.locator('#fvSessions').evaluate(n=>n.open))await p.locator('#fvSessions > summary').click();
  await p.locator('#fvSessionsConsent').check();
  await p.locator('#fvSessionsFile').setInputFiles(file({...declaration,from:'2012-10-25',through:'2012-10-31',sessions:['2012-10-25','2012-10-26','2012-10-31']}));
  await closed.locator('[data-policy-session]').first().filter({hasText:'선언 비거래일'}).waitFor({state:'attached'});
  if(!await p.locator('#fvEvents').evaluate(n=>n.open))await p.locator('#fvEvents > summary').click();
   const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2012-10-31',first_observation:'2008-01-01',last_observation:'2012-10-31',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2012-10-28',observation_date:'2012-10-28',context_cutoff_date:'2012-10-28',kind:'decline'}]};
  await p.locator('#feImportance').selectOption('all');
  await p.locator('#feFile').setInputFiles(file(anchor));
  await p.locator('#feSessionContext').filter({hasText:'사건일 2012-10-28'}).waitFor({state:'attached'});
  assert.match(await p.locator('#feSessionContext').textContent(),/선언 비거래일.*직전 거래일 2012-10-26.*다음 거래일 2012-10-31/);
  await p.locator('#fvFrom').fill('2012-10-30');
  assert.equal(await chart.locator('[data-policy-date="2012-10-29"]').count(),0);
  assert.equal(await chart.locator('[data-policy-date="2012-10-30"]').count(),1);
  assert.equal(await p.locator('#feSessionContext').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 }finally{await b.close();}
});

test('24-17 open chart advances at KST midnight and release instant without changing the forecast',async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({viewport:{width:320,height:840},serviceWorkers:'block'});
  p.setDefaultTimeout(7000);
  const errors=[],remote=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async q=>{
   const u=new URL(q.request().url());
   if(u.origin!==origin||q.request().method()!=='GET'){remote.push(u.origin);return q.abort();}
   const f=path.resolve(root,u.pathname.slice(1));
   if(!f.startsWith(root+path.sep))return q.abort();
   try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css':f.endsWith('.json')?'application/json':'text/javascript'});}
   catch{return q.fulfill({status:404,body:'missing'});}
  });
  await p.clock.install({time:new Date('2023-09-20T14:59:00Z')});
  await p.goto(origin+'/model-review.html');
  await p.locator('#forecastView > details').filter({has:p.locator('#fvFile')}).locator('summary').first().click();
  await p.locator('#fvConsent').check();
  const input=JSON.parse(JSON.stringify(packet).replaceAll('2024-01-02','2023-09-11').replaceAll('2024-01-05','2023-09-15').replaceAll('2024-01-12','2023-09-20'));
  input.forecasts.pop();
  input.observations.pop();
  await p.locator('#fvFile').setInputFiles(file(input));
  const marker=p.locator('#fvChart [data-policy-date="2023-09-20"]');
  await p.locator('#fvChart [data-fv-forecast]').first().waitFor({state:'attached'});
  const scores=await p.locator('#fvRows').textContent();
   const anchor={format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2023-09-20',first_observation:'2020-01-01',last_observation:'2023-09-20',observation_count:1000,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:[{id:'DD-2023-09-20',observation_date:'2023-09-20',context_cutoff_date:'2023-09-20',kind:'decline'}]};
  await p.locator('#fvEvents > summary').click();await p.locator('#feImportance').selectOption('all');
  await p.locator('#feFile').setInputFiles(file(anchor));
  await p.waitForFunction(()=>document.querySelector('#feStatus').textContent.includes('연결 후보 0건'));
  assert.equal(await marker.count(),0);
  await p.clock.fastForward(120000);
  assert.match(await p.locator('#feStatus').textContent(),/연결 후보 1건/);
  assert.equal(await marker.count(),0);
  await p.clock.fastForward(3*3600000);
  await marker.waitFor({state:'attached'});
  assert.equal(await p.locator('#fvRows').textContent(),scores);
  assert.equal(await p.locator('#fvChart [data-policy-observed]').count(),0);
  await p.locator('#fvConsent').uncheck();
  await p.clock.fastForward(86400000);
  assert.equal(await marker.count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 }finally{await b.close();}
});
