import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {createDirectionalTracking} from '../src/analysis/shared-directional-tracking.mjs';
const origin='https://research.invalid',root=path.resolve('.'),h='a'.repeat(64);
const anchor='2024-01-02',issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=['2024-01-03','2024-01-04','2024-01-05','2024-01-08','2024-01-09'];
const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h}));
const fixture={format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,dropPct:10,decisionThreshold:.5,models,windows:[{anchor,issuedAt,inputAvailableThrough,sessions}]},observations:[anchor,...sessions].map((date,i)=>({date,close:i===2?89:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'})),issues:models.map((m,i)=>({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:i?.1:.7}))};
const file=x=>({name:'warning.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(x))});
test('warning cohort UI, missing data, simulation, clear and privacy',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,768,390,320]){
 const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const requests=[],errors=[];
 await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/model-review.html');
 await p.locator('#warningLocalReview > summary').click();assert.equal(await p.locator('#wrFile').isDisabled(),true);
 await p.locator('#wrConsent').check();await p.locator('#wrFile').setInputFiles(file(fixture));
 await p.waitForFunction(()=>document.querySelector('#wrStatus').textContent.includes('공통 1/1건'));
 assert.match(await p.locator('#wrStatus').textContent(),/실제 평가 0건/);assert.match(await p.locator('#wrStatus').textContent(),/1주 \(5 관측일\)/);assert.match(await p.locator('#wrMetrics article').first().textContent(),/기술적 분석 \(A\)/);assert.match(await p.locator('#wrMetrics article').last().textContent(),/거시경제 결합 \(B\)/);
 await p.locator('#wrUtility > summary').click();
 await p.locator('#wuRun').click();assert.match(await p.locator('#wuStatus').innerText(),/계산 보류/);
 for(const [key,value] of Object.entries({cashPct:50,delaySessions:1,feeBps:100,adverseFillBps:100}))await p.locator('#wu-'+key).fill(String(value));
 await p.locator('#wuRun').click();assert.match(await p.locator('#wuStatus').innerText(),/공통 1\/1건.*실제 평가 0건/);
 assert.match(await p.locator('#wuResult article').first().innerText(),/급락 기준 충족 전 1건/);assert.match(await p.locator('#wuResult article').first().innerText(),/평균 비용 1.00 %p/);
 await p.locator('#wu-delaySessions').fill('2');assert.equal(await p.locator('#wuResult').textContent(),'');
 await p.locator('#wuRun').click();assert.match(await p.locator('#wuResult article').first().innerText(),/급락 기준 충족 전 0건 \/ 동시·이후 1건/);
 await p.locator('#signalContributionLocal > summary').click();
 const v=(id,features)=>({id,version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-01T00:00:00Z',features});
 const ablation={format:'INVESTLAB_SIGNAL_ABLATION_LOCAL_V1',signal:{id:'vix',label:'VIX',definitionHash:h},baseline:v('A',['price']),augmented:v('B',['price','vix']),evidence:[{anchor,definitionHash:h,availableAt:inputAvailableThrough,evidenceHash:h,sourceRef:'fixture',baselineInputHash:h,augmentedInputHash:h,commonInputHash:h,state:true}]};
 await p.locator('#scLocalFile').setInputFiles(file(ablation));
 await p.waitForFunction(()=>document.querySelector('#scLocalStatus').textContent.includes('공통 1/1건'));
 assert.match(await p.locator('#scLocalMetrics').textContent(),/Brier 감소 -0.72/);assert.match(await p.locator('#scLocalMetrics').textContent(),/기술적 분석 \(A\)/);assert.match(await p.locator('#scLocalMetrics').textContent(),/거시경제 결합 \(B\)/);assert.match(await p.locator('#scLocalStatus').textContent(),/나스닥100 \(NDX\)/);
 const evidenceAudit=p.locator('#scLocalAudit > details');
 assert.equal(await evidenceAudit.count(),1);
 assert.match(await evidenceAudit.textContent(),/발행 입력시점 2024-01-02T22:00:00Z · 자료 마감 2024-01-02T21:00:00Z/);
 assert.match(await evidenceAudit.textContent(),/지표 확보 입력시점 2024-01-02T21:00:00Z · 출처 식별자 fixture/);
 assert.match(await evidenceAudit.textContent(),/추가 전 70.0% · 후보 경보/);
 assert.match(await evidenceAudit.textContent(),/추가 후 10.0% · 후보 미경보/);
 assert.match(await evidenceAudit.textContent(),/사후 입력 결과 급락 조건 충족 · 최초 2024-01-04/);
 const late={...ablation,evidence:[{...ablation.evidence[0],availableAt:'2024-01-03T21:00:00Z'}]};
 await p.locator('#scLocalFile').setInputFiles(file(late));await p.waitForFunction(()=>document.querySelector('#scLocalStatus').textContent.includes('공통 0/1건'));
 assert.match(await evidenceAudit.textContent(),/지표 사후 확보/);
 assert.match(await evidenceAudit.textContent(),/공통 평가 제외/);
 assert.doesNotMatch(await evidenceAudit.textContent(),/추가 전 70.0%/);

 await p.locator('#scLocalClear').click();
 assert.equal(await p.locator('#scLocalMetrics').textContent(),'');

 assert.match(await p.locator('#wrMetrics article').first().textContent(),/포착 1 \/ 미탐 0/);
 assert.match(await p.locator('#wrMetrics article').first().textContent(),/평균 선행 관측일 2.00/);
 assert.match(await p.locator('#wrMetrics article').last().textContent(),/포착 0 \/ 미탐 1/);
 assert.match(await p.locator('#wrAudit').textContent(),/2024-01-04 \(제2 관측일\)/);
 assert.match(await p.locator('#rgStatus').textContent(),/환경 분류 0건 \/ 미확인 1건/);
 assert.equal(await p.locator('#rgSegments tr').count(),7);
 assert.match(await p.locator('#rgSegments tr[data-bucket="UNKNOWN"]').textContent(),/환경 미확인/);
 const timing=p.locator('#wrTiming');
 await timing.locator('summary').click();
 assert.match(await timing.innerText(),/발행시각 일치 1건/);
 const firstAlert=p.locator('#wrMetrics article').first();
 assert.match(await firstAlert.innerText(),/급락 포착률 100.0% · 1[/]1건/);
 assert.match(await firstAlert.innerText(),/비급락 표본 없음/);
 assert.match(await firstAlert.innerText(),/평균 47.00시간/);
 assert.match(await p.locator('#wrMetrics article').last().innerText(),/경보 적중률 미확인 · 경보 없음/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 const periods=p.locator('#wrPeriods'),extra=periods.locator('input'),results=p.locator('#wrPeriodsResult');
 await periods.locator('summary').click();
 const more=['2024-01-10','2024-01-11','2024-01-12','2024-01-15','2024-01-16'];
 const longWarning={...fixture,plan:{...fixture.plan,horizon:10,windows:[{...fixture.plan.windows[0],sessions:[...sessions,...more]}]},
 observations:[...fixture.observations,...more.map((date,i)=>({date,close:i===0?120:96,sourceRef:'fixture',availableAt:date+'T21:00:00Z'}))]};
 await extra.setInputFiles(file(longWarning));
 await results.locator('[data-horizon="10"]').waitFor({state:'visible',timeout:7000});
 assert.match(await periods.innerText(),/공통 기준일 1[/]1건/);
 assert.match(await results.locator('[data-horizon="10"]').innerText(),/20% 이상 · 기준일 대비 0[/]1건 · 고점 대비 1[/]1건/);
 assert.match(await results.locator('[data-horizon="5"]').innerText(),/10% 이상 · 기준일 대비 1[/]1건/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await periods.getByRole('button',{name:'추가 기간 지우기'}).click();
 assert.equal(await results.textContent(),'');
 await extra.setInputFiles(file(fixture));
 await p.waitForFunction(()=>document.querySelector('#wrPeriods [role=status]').textContent.includes('기간 비교 보류'),null,{timeout:6000});
 assert.equal(await results.textContent(),'');assert.match(await firstAlert.textContent(),/포착 1/);
 const history=Array.from({length:60},(_,i)=>{const date=new Date(Date.parse(anchor)-(60-i)*86400000).toISOString().slice(0,10);return {date,close:90+i/6,availableAt:date+'T21:00:00Z',sourceRef:'fixture'};});
 await p.locator('#wrFile').setInputFiles(file({...fixture,observations:[...history,...fixture.observations]}));
 await p.waitForFunction(()=>document.querySelector('#rgStatus').textContent.includes('환경 분류 1건 / 미확인 0건'));
 await p.locator('#regimeLocalReview > summary').click();
 assert.match(await p.locator('#rgSegments tr[data-bucket="UP_LOWER"]').textContent(),/상승 · 상대적 저변동성/);
 await p.locator('#rgSegments tr[data-bucket="UP_LOWER"] summary').click();
 assert.match(await p.locator('#rgSegments tr[data-bucket="UP_LOWER"]').innerText(),/포착 100.0%/);assert.match(await p.locator('#rgSegments tr[data-bucket="UP_LOWER"]').innerText(),/기술적 분석 \(A\)/);

 await p.locator('#wrFile').setInputFiles(file({...fixture,issues:[{...fixture.issues[0],recordedAt:anchor+'T23:00:00Z'},fixture.issues[1]]}));
 await p.waitForFunction(()=>document.querySelector('#wrTiming')?.textContent.includes('지연 기록 포함 1건'));
 assert.match(await firstAlert.textContent(),/평균 46.00시간/);
 assert.match(await timing.textContent(),/발행시각 일치 표본 없음/);
 await p.locator('#wrFile').setInputFiles(file({...fixture,issues:fixture.issues.slice(0,1)}));
 await p.waitForFunction(()=>document.querySelector('#wrStatus').textContent.includes('공통 0/1건'));
 assert.match(await p.locator('#wrAudit').textContent(),/예측 누락/);
 assert.match(await p.locator('#wrMetrics').textContent(),/미탐률 미확인/);
 assert.match(await timing.textContent(),/계획 중 제외 1건 · 예측 누락 1건/);
 await p.locator('#wrFile').setInputFiles(file({...fixture,plan:{...fixture.plan,mode:'historical-simulation'}}));
 await p.waitForFunction(()=>document.querySelector('#wrStatus').textContent.includes('과거 모의예측'));
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.doesNotMatch(await firstAlert.textContent(),/종가 가용까지 평균/);
 assert.match(await timing.textContent(),/모의 1건/);
 await p.locator('#wrFile').setInputFiles(file({...fixture,issues:[...fixture.issues,fixture.issues[0]]}));
 await p.waitForFunction(()=>document.querySelector('#wrStatus').textContent.includes('등록 보류'));
 assert.equal(await p.locator('#wrMetrics article').count(),0);
 await p.locator('#wrConsent').uncheck();assert.equal(await p.locator('#wrFile').isDisabled(),true);
 assert.equal(await p.locator('#wrAudit').textContent(),'');assert.equal(await p.locator('#wuRun').isDisabled(),true);assert.equal(await p.locator('#wuResult').textContent(),'');assert.equal(await p.locator('#wu-cashPct').inputValue(),'');assert.equal(await p.locator('#rgSegments tr').count(),0);assert.equal(await p.locator('#scLocalFile').isDisabled(),true);
 await p.locator('#directionalLocalReview > summary').click();await p.locator('#dwConsent').check();
 const {dropPct,...directionPlan}=fixture.plan;const upward={...fixture,format:'INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1',plan:{...directionPlan,direction:'up',movePct:dropPct},observations:fixture.observations.map(o=>({...o,close:o.close===89?111:o.close}))};await p.locator('#dwFile').setInputFiles(file(upward));await p.waitForFunction(()=>document.querySelector('#dwStatus').textContent.includes('공통 1/1건'));assert.match(await p.locator('#dwStatus').innerText(),/나스닥100 \(NDX\).*급등.*1주 \(5 관측일\).*실제 평가 0건/);assert.match(await p.locator('#dwMetrics article').first().innerText(),/기술적 분석 \(A\)/);assert.match(await p.locator('#dwMetrics article').last().innerText(),/거시경제 결합 \(B\)/);assert.match(await p.locator('#dwMetrics article').first().innerText(),/포착 1 \/ 미탐 0/);assert.match(await p.locator('#dwMetrics article').last().innerText(),/포착 0 \/ 미탐 1/);
 await p.locator('#dwAnchor').locator('xpath=ancestor::details[1]/summary').click();await p.locator('#dwRationale').fill('합성 지지');await p.locator('#dwCounter').fill('합성 반대');await p.locator('#dwInvalidation').fill('별도 확인');await p.locator('#dwPreview').click();assert.match(await p.locator('#dwCandidate').innerText(),/검토 보류/);assert.match(await p.locator('#dwCandidate').innerText(),/팝업·이메일·모델 반영 없음/);await p.locator('#directionalRuleReview > summary').click();const rule={format:'INVESTLAB_DIRECTIONAL_RULE_REVIEW_LOCAL_V1',ticker:'NDX',direction:'up',horizon:5,movePct:10,recordedAt:'2024-01-01T00:00:00Z',evaluationFrom:anchor,evaluationTo:sessions.at(-1),proposedThreshold:.8,rationale:'합성 기준 검토'};await p.locator('#drFile').setInputFiles(file(rule));await p.locator('#drRun').click();await p.waitForFunction(()=>document.querySelector('#drStatus').textContent.includes('기존 기준 50.0% 유지'));assert.match(await p.locator('#drResults').innerText(),/포착률 100.0% → 0.0%/);assert.match(await p.locator('#drResults').innerText(),/승인 미확인/);
 const vd=i=>new Date(Date.UTC(2024,1,1+i)).toISOString().slice(0,10),vm=[{id:'A',version:'v1',parametersHash:'a'.repeat(64)},{id:'B',version:'v2',parametersHash:'b'.repeat(64)}],vp={format:'INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,direction:'up',movePct:10,decisionThreshold:.5,models:vm,windows:[]},observations:[],issues:[]};
 for(const [j,i] of [0,12,18].entries()){const anchor=vd(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=Array.from({length:5},(_,k)=>vd(i+k+1));vp.plan.windows.push({anchor,issuedAt,inputAvailableThrough,sessions});vp.observations.push({date:anchor,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'});for(const [k,date] of sessions.entries())vp.observations.push({date,close:j===1&&k===1?111:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'});for(const m of vm)vp.issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:m.parametersHash,inputHash:'a'.repeat(64),issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:m.id==='A'||j===1?.8:.3});}
 const vplan={format:'INVESTLAB_WARNING_MODEL_VERSION_REVIEW_LOCAL_V1',researchId:'synthetic-browser',ticker:'NDX',direction:'up',horizon:5,movePct:10,baseline:vm[0],candidate:vm[1],developmentFrom:vd(0),developmentThrough:vd(5),frozenAt:vd(6)+'T00:00:00Z',evaluationFrom:vd(7),evaluationTo:vd(24),developmentAnchors:[vd(0)],evaluationAnchors:[vd(12),vd(18)],rationale:'synthetic'};
 await p.locator('#dwFile').setInputFiles(file(vp));await p.waitForFunction(()=>document.querySelector('#dwStatus').textContent.includes('공통 3/3건'));await p.locator('#drFile').setInputFiles(file(vplan));await p.locator('#drRun').click();await p.waitForFunction(()=>document.querySelector('#drStatus').textContent.includes('검증 공통 2/2건'));assert.match(await p.locator('#drResults').innerText(),/원본 기술적 분석 \(A\) v1 → 후보 거시경제 결합 \(B\) v2/);assert.match(await p.locator('#drReadiness').innerText(),/판단: 기존 모델 유지/);assert.match(await p.locator('#drReadiness').innerText(),/최소 표본 .*추가 확인 필요/);assert.match(await p.locator('#drReadiness').innerText(),/권한 있는 변경 승인 · 외부 검증 필요/);await p.getByRole('button',{name:'현재 검토 이력 추가',exact:true}).click();assert.match(await p.locator('#drHistory').innerText(),/보존 1건/);assert.match(await p.locator('#drReadiness').innerText(),/현재 원본과 일치한 연구이력 · 로컬 조건 충족 · 1/);const vhDownload=p.waitForEvent('download');await p.getByRole('button',{name:'연구이력 JSON 저장',exact:true}).click();const vh=JSON.parse(await readFile(await (await vhDownload).path(),'utf8'));assert.equal(vh.runs.length,1);assert.equal(Object.hasOwn(vh.runs[0],'result'),false);
 await p.locator('#dwConsent').uncheck();await p.locator('#dwConsent').check();await p.locator('#dwFile').setInputFiles(file(vp));await p.waitForFunction(()=>document.querySelector('#dwStatus').textContent.includes('공통 3/3건'));await p.locator('#drFile').setInputFiles(file(vh));await p.locator('#drRun').click();await p.waitForFunction(()=>document.querySelector('#drStatus').textContent.includes('연구이력 1건 복원'));assert.match(await p.locator('#drHistory').innerText(),/보존 1건/);assert.match(await p.locator('#drReadiness').innerText(),/현재 원본과 일치한 연구이력 · 로컬 조건 충족 · 1/);

 const snapshot=createDirectionalTracking({...upward,observations:upward.observations.slice(0,1)},{anchor,recordedAt:issuedAt,context:{rationale:'합성 근거',counterEvidence:'합성 반론',invalidation:'별도 확인'},consent:true});
 const observations={format:'INVESTLAB_TRACKING_OBSERVATIONS_LOCAL_V1',ticker:'NDX',anchor,horizon:5,observations:upward.observations.slice(1)};await p.locator('#directionalTracking > summary').click();await p.locator('#dtConsent').check();await p.locator('#dtSnapshot').setInputFiles(file(snapshot));await p.locator('#dtObservations').setInputFiles(file(observations));await p.locator('#dtRun').click();await p.waitForFunction(()=>document.querySelector('#dtStatus').textContent.includes('기준 2024-01-02'));assert.match(await p.locator('#dtResults').innerText(),/최고 11.00%/);assert.match(await p.locator('#dtResults').innerText(),/최초 기준 충족 2024-01-04/);await p.locator('#dtObservations').setInputFiles(file({...observations,ticker:'SPX'}));await p.locator('#dtRun').click();await p.waitForFunction(()=>document.querySelector('#dtStatus').textContent.includes('불일치'));assert.equal(await p.locator('#dtResults article').count(),0);const longDays=Array.from({length:63},(_,i)=>new Date(Date.parse(anchor+'T00:00:00Z')+(i+1)*86400000).toISOString().slice(0,10)),longPacket={...upward,plan:{...upward.plan,ticker:'SPX',horizon:63,windows:[{...upward.plan.windows[0],sessions:longDays}]},observations:upward.observations.slice(0,1)};const longSnapshot=createDirectionalTracking(longPacket,{anchor,recordedAt:anchor+'T23:00:00Z',context:{rationale:'합성 지지',counterEvidence:'합성 반대',invalidation:'별도 확인'},consent:true});const longObservations={format:'INVESTLAB_TRACKING_OBSERVATIONS_LOCAL_V1',ticker:'SPX',anchor,horizon:63,observations:longDays.slice(0,62).map(date=>({date,close:110,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))};await p.locator('#dtSnapshot').setInputFiles(file(longSnapshot));await p.locator('#dtObservations').setInputFiles(file(longObservations));await p.locator('#dtRun').click();await p.waitForFunction(()=>document.querySelector('#dtStatus').textContent.includes('S&P500 (SPX)'));const checkpointHeadings=await p.locator('#dtResults article h4').allTextContents();assert.equal(checkpointHeadings.length,5);assert.ok(checkpointHeadings[3].includes('3개월 (60관측일) · '+anchor+' ~ '+longDays[59]+' · 관측 비교 후보'));assert.ok(checkpointHeadings[4].includes('기존 연구기간 (63관측일) · '+anchor+' ~ '+longDays[62]+' · 관측 누락'));await p.locator('#dtClear').click();assert.equal(await p.locator('#dtRun').isDisabled(),true);
 const current=new Date().toISOString(),today=current.slice(0,10),future=Array.from({length:5},(_,i)=>new Date(Date.parse(today+'T00:00:00Z')+(i+1)*86400000).toISOString().slice(0,10));const pre={...upward,plan:{...upward.plan,windows:[{anchor:today,issuedAt:current,inputAvailableThrough:current,sessions:future}]},observations:[{date:today,close:100,availableAt:current,sourceRef:'fixture'}],issues:upward.issues.map(i=>({...i,anchor:today,issuedAt:current,recordedAt:current,inputAvailableThrough:current}))};await p.locator('#dwFile').setInputFiles(file(pre));await p.waitForFunction(()=>document.querySelector('#dwStatus').textContent.includes('공통 0/1건'));await p.locator('#dwRationale').fill('합성 지지');await p.locator('#dwCounter').fill('합성 반대');await p.locator('#dwInvalidation').fill('별도 확인');await p.locator('#dwPreview').click();assert.equal(await p.locator('#dwTrackSave').isDisabled(),false);const dl=p.waitForEvent('download');await p.locator('#dwTrackSave').click();const saved=JSON.parse(await readFile(await (await dl).path(),'utf8'));assert.equal(saved.anchor,today);assert.equal(saved.packet.plan.ticker,'NDX');assert.equal(saved.packet.observations.length,1);await p.locator('#dwRationale').fill('근거 변경');assert.equal(await p.locator('#dwTrackSave').isDisabled(),true);
 await p.locator('#dwClear').click();assert.equal(await p.locator('#dwMetrics article').count(),0);assert.equal(await p.locator('#dwFile').isDisabled(),true);
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);
 assert.ok(requests.every(u=>u.startsWith(origin+'/')));assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});

