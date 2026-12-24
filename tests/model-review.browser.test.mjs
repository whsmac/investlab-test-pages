import './macro-research.browser.test.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
test('comparison selector, unsupported index, forward sample block, responsive',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,390,320]){const c=await b.newContext({viewport:{width,height:850}});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://research.invalid'||r.request().method()!=='GET')return r.abort();const root=path.resolve('.'),f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();try{return await r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('https://research.invalid/model-review.html');await p.locator('#metrics tr').last().waitFor();assert.equal(await p.locator('#ticker option[value=NDX]').textContent(),'나스닥100 (NDX)');assert.match(await p.locator('#factorialReview h2').textContent(),/기술적 분석·거시경제 결합·파동 분석 결합·종합 분석/);assert.match(await p.locator('#frProfile option[value=long]').textContent(),/3개월 \(60관측일\) \/ 63관측일/);await p.locator('#ticker').selectOption('NDX');
 await p.locator('#pair').selectOption('V3_V4');
 const change=p.locator('#historicalChanges');
 assert.match(await change.innerText(),/공통 평가 87회 중 급락 8회/);
 assert.match(await change.innerText(),/감소 0.002576 · 미탐 0건 · 오경보 -2건/);
 assert.match(await change.innerText(),/확률 오차는 줄었지만/);
 await p.locator('#pair').selectOption('V2_V3');
 await p.locator('#ticker').selectOption('TSLA');assert.match(await p.locator('#pairInfo').innerText(),/82\//);await p.locator('#pair').selectOption('V1_V2');assert.match(await p.locator('#pairInfo').innerText(),/53\//);await p.locator('#pair').selectOption('V3_V5');await p.locator('#ticker').selectOption('NDX');assert.match(await p.locator('#pairInfo').innerText(),/지원 대상 아님/);assert.equal(await change.textContent(),'');await p.waitForFunction(()=>document.querySelector('#forwardStatus').textContent.includes('미게시')||document.querySelector('#forwardRows tr'));assert.match(await p.locator('#forwardStatus').innerText(),/미게시|전체 관측/);if(await p.locator('#forwardRows tr').count())assert.match(await p.locator('#forwardRows tr').first().innerText(),/표본 부족/);assert.match(await p.locator('main').innerText(),/실제 예측 발행 및 자동 저장은 비활성/);assert.match(await p.locator('#regimeStatus').innerText(),/미연결/);assert.equal(await p.locator('#regimeRows tr').count(),7);for(const tr of await p.locator('#regimeRows tr').all()){assert.equal(await tr.locator('td').nth(2).innerText(),'미연결');assert.equal(await tr.locator('td').nth(3).innerText(),'미확인');}assert.match(await p.locator('#signalUtilityStatus').innerText(),/미연결/);assert.equal(await p.locator('#signalUtilityRows tr').count(),2);for(const tr of await p.locator('#signalUtilityRows tr').all())for(let i=1;i<=3;i++)assert.equal(await tr.locator('td').nth(i).innerText(),'미연결');assert.match(await p.locator('#macroSignalStatus').innerText(),/모델 입력 금지/);assert.equal(await p.locator('#macroSignalRows tr').count(),9);for(const tr of await p.locator('#macroSignalRows tr').all())assert.equal(await tr.locator('td').last().innerText(),'미확인');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});

test('synthetic forward summary renders sample block without inventing published file',async()=>{const b=await chromium.launch();try{const p=await b.newPage();const z={tp:0,fp:0,tn:0,fn:0,recall:null,precision:null,falsePositiveRate:null,brier:null};const fixture={format:'INVESTLAB_FORWARD_REVIEW_V1',notificationsEnabled:false,nonoverlapping:true,recordCount:0,latestSession:null,series:Object.fromEntries(['NDX','SPX','TSLA','TQQQ','QLD','USD','BITU'].map(t=>[t,{n:0,eligibleRecords:0,pending:false,v2:z,v3:z}]))};await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://research.invalid')return r.abort();if(u.pathname==='/research/forward-review.json')return r.fulfill({contentType:'application/json',body:JSON.stringify(fixture)});const root=path.resolve('.'),f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css':'text/javascript'});}catch{return r.fulfill({status:404,body:'missing'});}});await p.goto('https://research.invalid/model-review.html');await p.locator('#forwardRows tr').last().waitFor();assert.match(await p.locator('#forwardRows tr').first().innerText(),/표본 부족/);assert.match(await p.locator('#forwardStatus').innerText(),/전체 관측 0회/);}finally{await b.close();}});

// Synthetic bridge UI: invalid plan cannot export; valid plan requires explicit local export consent.
test('hypothesis bridge is reset with source and requires explicit plan and export consent',async()=>{
 const b=await chromium.launch();try{const p=await b.newPage({viewport:{width:390,height:850}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://research.invalid'||r.request().method()!=='GET')return r.abort();const root=path.resolve('.'),f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'missing'});}});
 await p.goto('https://research.invalid/model-review.html');
 const upload=(id,obj)=>p.locator(id).setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
 const h='a'.repeat(64),baseDate='2024-01-02',targetDate='2024-01-09';
 const f={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,targetDate,baseClose:100,issuedAt:baseDate+'T22:00:00Z',recordedAt:baseDate+'T22:00:00Z',inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value:102}]};
 await p.locator('#forecastView summary').filter({hasText:'연구 JSON 불러오기'}).click();
 await p.locator('#fvConsent').check();await upload('#fvFile',{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f,{...f,seriesId:'b',modelId:'B',parametersHash:'b'.repeat(64),inputHash:'c'.repeat(64)}],observations:[{ticker:'NDX',date:baseDate,close:100,availableAt:baseDate+'T21:00:00Z',sourceRef:'fixture'},{ticker:'NDX',date:targetDate,close:105,availableAt:targetDate+'T21:00:00Z',sourceRef:'fixture'}]});
 await p.locator('#fvControls').waitFor();await p.locator('#hcbBridge > summary').click();assert.equal(await p.locator('#hcbFile').isDisabled(),true);
 await p.locator('#hcbConsent').check();await upload('#hcbFile',{format:'invalid'});await p.waitForFunction(()=>document.querySelector('#hcbStatus').textContent.includes('생성 보류'));
 assert.equal(await p.locator('#hcbExport').isDisabled(),true);
 const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
 const root={request_id:id(11),entry_kind:'research',title:'synthetic root',body:'fixture',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]};
 let rows=appendDemoShared([],root,{author:'A',id:id(1),now:'2023-12-01T00:00:00Z',consent:true}).records;
 rows=appendDemoShared(rows,{...root,request_id:id(12),entry_kind:'derived',parent_ids:[id(1)]},{author:'A',id:id(2),now:'2023-12-02T00:00:00Z',consent:true}).records;
 const model={id:'A',version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-11-01T00:00:00Z',features:['common']};
 const template={format:'INVESTLAB_HYPOTHESIS_CONTRIBUTION_PLAN_LOCAL_V1',researchPacket:{format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:rows},hypothesisId:id(2),plan:{ticker:'NDX',mode:'declared-issued',recordedAt:'2023-12-04T00:00:00Z',from:'2024-01-01',to:'2024-02-01',horizonDays:7,minCases:2},baseline:model,augmented:{...model,id:'B',parametersHash:'b'.repeat(64),features:['common','hypothesis-'+id(2)]},windows:[{baseDate,targetDate,inputAvailableThrough:f.inputAvailableThrough,issuedAt:f.issuedAt,evidence:{entryId:id(2),availableAt:'2023-12-03T00:00:00Z',evidenceHash:h,commonInputHash:h,baselineInputHash:h,augmentedInputHash:'c'.repeat(64)},baselineRef:{seriesId:'a',version:1},augmentedRef:{seriesId:'b',version:1}}]};
 await upload('#hcbFile',template);await p.waitForFunction(()=>document.querySelector('#hcbStatus').textContent.includes('동일 표본 1/1건'));
 assert.equal(await p.locator('#hcbExport').isDisabled(),true);await p.locator('#hcbExportConsent').check();
 const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#hcbExport').click()]);
 const output=JSON.parse(await readFile(await download.path(),'utf8'));assert.equal(output.format,'INVESTLAB_HYPOTHESIS_CONTRIBUTION_LOCAL_V1');assert.equal(output.windows[0].baselineCase.case.predictedClose,102);assert.equal(output.windows[0].augmentedCase.case.seriesId,'b');assert.equal(output.result,undefined);
 assert.equal(await p.locator('#hcbExport').isDisabled(),true);
 await p.locator('#hcbBridge summary').filter({hasText:'원본 사례 직접 선택'}).click();
 const draft=structuredClone(template);draft.windows[0].baselineRef=null;draft.windows[0].augmentedRef=null;
 await upload('#hcbDraftFile',draft);await p.waitForFunction(()=>document.querySelector('#hcbStatus').textContent.includes('참조 직접 선택'));
 const base=p.locator('[data-hcb-ref="baselineRef"]'),aug=p.locator('[data-hcb-ref="augmentedRef"]');
 assert.equal(await base.inputValue(),'');assert.equal(await aug.inputValue(),'');assert.equal(await p.locator('#hcbExport').isDisabled(),true);
 await base.selectOption({label:'a · v1'});await aug.selectOption({label:'b · v1'});await p.locator('#hcbDraftBuild').click();
 assert.match(await p.locator('#hcbStatus').innerText(),/동일 표본 1\/1건/);
 await p.locator('#hcbExportConsent').check();assert.equal(await p.locator('#hcbExport').isDisabled(),false);
 await aug.selectOption('');assert.equal(await p.locator('#hcbExport').isDisabled(),true);assert.equal(await p.locator('#hcbExportConsent').isChecked(),false);
 await p.locator('#fvClear').click();assert.equal(await p.locator('#hcbFile').isDisabled(),true);assert.equal(await p.locator('#hcbConsent').isChecked(),false);assert.deepEqual(errors,[]);
 }finally{await b.close();}
});

test('15 failed report retry preserves the selected comparison and never reads source prices',async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({viewport:{width:320,height:800}});
  const root=path.resolve('.'),origin='https://research.invalid',calls=[],errors=[];
  const model='/research/model-review.json',macro='/research/macro-research-summary.json',forward='/research/forward-review.json';
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url()),file=path.resolve(root,u.pathname.slice(1));
   if(u.origin!==origin||!file.startsWith(root+path.sep))return r.abort();
   if(u.pathname.startsWith('/research/')){
    calls.push(u.pathname);
    const n=calls.filter(x=>x===u.pathname).length;
    if(u.pathname===forward||n===1)return r.fulfill({status:404,body:'missing'});
    if(u.pathname===macro&&n===2){
     const d=JSON.parse(await readFile(file,'utf8'));d.sourceRun++;
     return r.fulfill({json:d});
    }
   }
   try{return await r.fulfill({body:await readFile(file),contentType:file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css':file.endsWith('.json')?'application/json':'text/javascript'});}
   catch{return r.fulfill({status:404,body:'missing'});}
  });
  await p.goto(origin+'/model-review.html');
  const retry=p.getByRole('button',{name:'과거 성능 자료 다시 확인'});
  await retry.waitFor({timeout:6000});
  assert.equal(calls.includes(macro),false);
  await retry.click();
  const hist=p.getByRole('button',{name:'고정 연구 자료 다시 확인'});
  await hist.waitFor({timeout:6000});
  await p.locator('#pair').selectOption('V3_V4');
  const before=await p.locator('#metrics').innerText();
  await hist.click();
  await p.locator('#historicalStatus').filter({hasText:'불일치'}).waitFor({timeout:6000});
  assert.equal(await p.locator('#historyRows tr').count(),0);
  await hist.evaluate(el=>{el.click();el.click();});
  await p.locator('#historyRows tr').last().waitFor({timeout:6000});
  assert.equal(await p.locator('#historyRows tr').count(),2);
  assert.equal(await p.locator('#pair').inputValue(),'V3_V4');
  assert.equal(await p.locator('#metrics').innerText(),before);
  assert.deepEqual(calls.sort(),[model,model,macro,macro,macro,forward].sort());
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
  assert.deepEqual(errors,[]);
 }finally{await b.close();}
});
