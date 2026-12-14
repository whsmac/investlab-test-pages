import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {appendDemoShared} from '../src/analysis/shared-knowledge-demo.mjs';
import {sampleOverviewRisk} from '../src/analysis/overview-risk-review.mjs';
const id=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),h=n=>String(n).repeat(64),now='2024-03-01T00:00:00Z',opts={consent:true,asOf:now,entryId:id(2)};
const base={request_id:id(11),entry_kind:'research',title:'synthetic root',body:'fixture',topic:'market',ticker:'NDX',source_module:'13',published_date:null,parent_ids:[]};
let rows=appendDemoShared([],base,{author:'A',id:id(1),now:'2023-12-01T00:00:00Z',consent:true}).records;
rows=appendDemoShared(rows,{...base,request_id:id(12),entry_kind:'derived',parent_ids:[id(1)]},{author:'A',id:id(2),now:'2023-12-02T00:00:00Z',consent:true}).records;
const model={id:'A',version:'v1',parametersHash:h(1),recipeHash:h(2),trainingDataHash:h(3),trainingAvailableThrough:'2023-11-01T00:00:00Z',features:['common']};
function win(baseDate,targetDate,ap,bp,actual=105){
 const cutoff=baseDate+'T21:00:00Z',issued=baseDate+'T22:00:00Z';
 const c=(m,ph,ih,predictedClose)=>({format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:m+'-'+targetDate,version:1,modelId:m,modelVersion:'v1',parametersHash:ph,inputHash:ih,baseDate,targetDate,issuedAt:issued,recordedAt:issued,inputAvailableThrough:cutoff,baseClose:100,predictedClose,observedClose:actual,baseAvailableAt:cutoff,targetAvailableAt:targetDate+'T21:00:00Z',baseSourceRef:'fixture-base',targetSourceRef:'fixture-target'}});
 return {baseDate,targetDate,inputAvailableThrough:cutoff,issuedAt:issued,evidence:{entryId:id(2),availableAt:'2023-12-03T00:00:00Z',evidenceHash:h(4),commonInputHash:h(5),baselineInputHash:h(6),augmentedInputHash:h(7)},baselineCase:c('A',h(1),h(6),ap),augmentedCase:c('B',h(8),h(7),bp)};
}
const packet=()=>({format:'INVESTLAB_HYPOTHESIS_CONTRIBUTION_LOCAL_V1',researchPacket:{format:'INVESTLAB_SHARED_DEMO_LOOKUP_V1',records:rows},hypothesisId:id(2),plan:{ticker:'NDX',mode:'declared-issued',recordedAt:'2023-12-04T00:00:00Z',from:'2024-01-01',to:'2024-02-01',horizonDays:7,minCases:2},baseline:model,augmented:{...model,id:'B',parametersHash:h(8),features:['common','hypothesis-'+id(2)]},windows:[win('2024-01-01','2024-01-08',90,105),win('2024-01-09','2024-01-16',105,115),win('2024-01-17','2024-01-24',110,100)]});

test('synthetic shared workspace register search reply copy combine and privacy at four widths',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,768,390,320]){
 const c=await b.newContext({viewport:{width,height:850},serviceWorkers:'block'});try{
 const requests=[],errors=[],origin='https://research.invalid',root=path.resolve('.');
 await c.route('**/*',async q=>{const u=new URL(q.request().url());requests.push(u.href);if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/knowledge-center.html');await p.locator('#skStart').click();assert.equal(await p.locator('#skResults article').count(),2);
 await p.locator('#skPriorityReview summary').click();await p.locator('#skPrAsOf').fill('2024-04-03');await p.locator('#skPrRiskFile').setInputFiles({name:'risk-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sampleOverviewRisk()))});await p.locator('#skPrConsent').check();await p.locator('#skPrLoad').click();await p.waitForFunction(()=>document.getElementById('skPrStatus').textContent.includes('합성 시장 분석자료 확인 완료'));
 await p.locator('#skPrEntry').selectOption({label:'금리와 주가 연구 (합성)'});await p.locator('#skPrDomain').selectOption('R02');await p.locator('#skPrQuality').selectOption('high');await p.locator('#skPrRationale').fill('합성 반대 근거 연결');await p.locator('#skPrAdd').click();assert.match(await p.locator('#skPrResults').innerText(),/우선 검토/);assert.match(await p.locator('#skPrResults').innerText(),/반대: 가상 금리 변화 비교/);assert.match(await p.locator('#skPrResults').innerText(),/인기도 미확인/);
 await p.locator('#skPrResults button').first().click();assert.match(await p.locator('#skDetailTitle').innerText(),/금리와 주가 연구/);
 await p.locator('#skPrEntry').selectOption({label:'기업부채 연구 (합성)'});await p.locator('#skPrRationale').fill('다른 지수');await p.locator('#skPrAdd').click();assert.match(await p.locator('#skPrStatus').innerText(),/동일 지수/);assert.equal(await p.locator('#skPrResults article').count(),1);
 await p.locator('#skPrConsent').uncheck();assert.equal(await p.locator('#skPrResults article').count(),0);assert.equal(await p.locator('#skPrAdd').isDisabled(),true);await p.locator('#skPriorityReview summary').click();
 await p.locator('#skBody').fill('합성 연구 <img src=x onerror=alert(1)>');await p.locator('#skPreview').click();assert.equal(await p.locator('#skPublish').isDisabled(),true);await p.locator('#skConsent').check();await p.locator('#skBody').fill('새 합성 연구');assert.equal(await p.locator('#skPublish').isDisabled(),true);await p.locator('#skPreview').click();await p.locator('#skConsent').check();await p.locator('#skPublish').click();assert.match(await p.locator('#skDetailBody').innerText(),/새 합성 연구/);assert.equal(await p.locator('#skResults article').count(),3);
 await p.locator('#skAuthor').selectOption('B');await p.locator('#skReply').click();await p.locator('#skBody').fill('합성 반론');await p.locator('#skPreview').click();await p.locator('#skConsent').check();await p.locator('#skPublish').click();assert.match(await p.locator('#skDetailMeta').innerText(),/작성자 B/);assert.match(await p.locator('#skLinks').innerText(),/새 합성 연구/);
 await p.locator('#skCopy').click();assert.equal(await p.locator('#skBody').inputValue(),'합성 반론');await p.locator('#skBody').fill('복사 후 보완');await p.locator('#skPreview').click();await p.locator('#skConsent').check();await p.locator('#skPublish').click();
 await p.locator('#skQuery').fill('합성 반론');assert.equal(await p.locator('#skResults article').count(),1);await p.locator('#skQuery').fill('');await p.locator('#skResults article input').nth(0).check();await p.locator('#skResults article input').nth(1).check();await p.locator('#skCombine').click();assert.match(await p.locator('#skSynthesisSummary').innerText(),/선택 자료 2건.*독립 증거 미확인/);assert.equal(await p.locator('#skSynthesisSources article').count(),2);await p.locator('#skSynHypothesis').fill('종합 가설');await p.locator('#skSynApply').click();assert.match(await p.locator('#skSynStatus').innerText(),/가설과 검증 계획/);await p.locator('#skSynPlan').fill('합성 지표와 반증 기준 확인');await p.locator('#skSynDifferences').fill('상반된 근거 검토');await p.locator('#skSynApply').click();assert.match(await p.locator('#skBody').inputValue(),/미검증 연구가설/);await p.locator('#skPreview').click();await p.locator('#skConsent').check();await p.locator('#skSynPlan').fill('수정된 합성 검증 계획');assert.equal(await p.locator('#skPublish').isDisabled(),true);await p.locator('#skPreview').click();assert.match(await p.locator('#skStatus').innerText(),/본문에 반영/);await p.locator('#skSynApply').click();await p.locator('#skPreview').click();await p.locator('#skConsent').check();await p.locator('#skPublish').click();assert.match(await p.locator('#skLinks').innerText(),/직접 원본 2건/);


 await p.locator('#skHypothesisReview summary').click();
 await p.locator('#skHvText').fill('종합 가설 검증');
 await p.locator('#skHvModel').fill('A');await p.locator('#skHvVersion').fill('v1');
 await p.locator('#skHvFrom').fill('2024-01-10');await p.locator('#skHvTo').fill('2024-01-20');await p.locator('#skHvMin').fill('2');
 await p.locator('#skHvRegister').click();assert.match(await p.locator('#skHvStatus').innerText(),/확인 필요/);
 await p.locator('#skHvConsent').check();await p.locator('#skHvRegister').click();assert.equal(await p.locator('#skHvPlans option').count(),1);
 const caseFile=(date,observedClose)=>({name:date+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(((targetDate='2024-01-12',observedClose=105)=>({format:'INVESTLAB_FORECAST_CASE_LOCAL_V1',case:{ticker:'NDX',mode:'declared-issued',seriesId:'case-'+targetDate,version:1,modelId:'A',modelVersion:'v1',parametersHash:'a'.repeat(64),inputHash:'b'.repeat(64),baseDate:'2024-01-02',targetDate,issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',baseClose:100,predictedClose:110,observedClose,baseAvailableAt:'2024-01-02T21:00:00Z',targetAvailableAt:targetDate+'T21:00:00Z',baseSourceRef:'synthetic-base',targetSourceRef:'synthetic-target'}}))(date,observedClose)))});
 await p.locator('#skHvFiles').setInputFiles([caseFile('2024-01-12',105)]);await p.locator('#skHvConsent').check();await p.locator('#skHvEvaluate').click();await p.waitForFunction(()=>document.getElementById('skHvStatus').textContent.includes('평가 v1 현재 탭 보존'));
 assert.match(await p.locator('#skHvHistory').innerText(),/검증자료 또는 기간 부족/);
 await p.locator('#skHvFiles').setInputFiles([caseFile('2024-01-12',105),caseFile('2024-01-15',106)]);await p.locator('#skHvConsent').check();await p.locator('#skHvEvaluate').click();await p.waitForFunction(()=>document.getElementById('skHvStatus').textContent.includes('평가 v2 현재 탭 보존'));
 assert.match(await p.locator('#skHvHistory').innerText(),/평가 v1/);assert.match(await p.locator('#skHvHistory').innerText(),/평가 v2/);assert.match(await p.locator('#skHvHistory').innerText(),/모델 반영 불가/);
 await p.locator('#skReply').click();await p.locator('#skBody').fill('첨부 근거 합성 의견');
 await p.locator('#skEvidence summary').click();
 await p.locator('#skEvidenceUrl').fill('https://youtu.be/abcdefghijk?si=synthetic');
 await p.locator('#skEvidenceAddUrl').click();
 await p.locator('#skEvidenceQuestion').fill('합성 질문');await p.locator('#skEvidenceAnswer').fill('합성 AI 답변');
 await p.locator('#skEvidenceAddAI').click();
 await p.locator('#skEvidenceFile').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7 synthetic fixture')});
 await p.locator('#skEvidenceList p').nth(2).waitFor();
 await p.locator('#skPreview').click();assert.match(await p.locator('#skPreviewText').innerText(),/추가 근거 3건 · 미저장/);assert.match(await p.locator('#skPreviewText').innerText(),/https:\/\/www.youtube.com\/watch\?v=abcdefghijk/);
 await p.locator('#skConsent').check();
 await p.locator('#skEvidenceList button').nth(2).click();assert.equal(await p.locator('#skPublish').isDisabled(),true);
 await p.locator('#skPreview').click();assert.match(await p.locator('#skPreviewText').innerText(),/추가 근거 2건/);
 await p.locator('#skConsent').check();await p.locator('#skPublish').click();
 assert.match(await p.locator('#skLinks').innerText(),/추가 근거 2건 · 현재 탭 메타데이터만 · 실제 파일 없음/);assert.match(await p.locator('#skLinks').innerText(),/합성 AI 답변/);
 assert.equal(await p.locator('#skEvidenceList p').count(),0);
 assert.equal(await p.locator('#results article').count(),0);assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);await p.locator('#skClose').click();assert.equal(await p.locator('#skDetailBody').innerText(),'');await p.locator('#skStart').click();assert.equal(await p.locator('#skResults article').count(),2);await p.locator('#skClose').click();
 const cp=packet(),restore={format:'INVESTLAB_SHARED_CONTEXT_REVIEW_LOCAL_V1',researchPacket:cp.researchPacket,reviews:[{entryId:id(2),recordedAt:'2023-12-05T00:00:00Z',validThrough:null,counterIds:[],note:'synthetic review'}]};
 const jsonFile=(name,obj)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
 await p.locator('#skCrRestorePanel > summary').click();await p.locator('#skCrRestoreConsent').check();await p.locator('#skCrRestoreFile').setInputFiles(jsonFile('restore.json',restore));
 await p.waitForFunction(()=>document.querySelector('#skStatus').textContent.includes('검토 이력 1건 복원'));
 await p.locator('#skResults article').filter({hasText:'파생 연구'}).getByRole('button',{name:'상세 열람'}).click();
 await p.locator('#skHcTracking > summary').click();assert.equal(await p.locator('#skHcTrackingRows [data-review-state="unreviewed"]').count(),1);
 await p.locator('#skContributionReview > summary').click();assert.equal(await p.locator('#skHcFile').isDisabled(),true);
 await p.locator('#skHcConsent').check();await p.locator('#skHcFile').setInputFiles(jsonFile('compare.json',cp));
 await p.waitForFunction(()=>document.querySelector('#skHcStatus').textContent.includes('기여도 검토 v1'));
 assert.match(await p.locator('#skHcHistory').innerText(),/동일 표본 3\/3건/);assert.match(await p.locator('#skHcHistory').innerText(),/1\.67%p 감소량|감소량 1\.67%p/);assert.match(await p.locator('#skHcHistory').innerText(),/개선 1건 · 악화 1건 · 동일 1건/);
 assert.equal(await p.locator('#skHcHistory meter').count(),4);
 assert.equal(await p.locator('#skHcTrackingRows [data-review-state="follow-up"]').count(),1);
 const second=structuredClone(cp);second.windows[0].augmentedCase=null;
 await p.locator('#skHcConsent').check();await p.locator('#skHcFile').setInputFiles(jsonFile('missing.json',second));await p.waitForFunction(()=>document.querySelector('#skHcStatus').textContent.includes('기여도 검토 v2'));
 assert.equal(await p.locator('#skHcTrackingRows [data-review-state="insufficient"]').count(),1);
 await p.locator('#skHcTrackingFilter').selectOption('follow-up');assert.equal(await p.locator('#skHcTrackingRows article').count(),0);await p.locator('#skHcTrackingFilter').selectOption('insufficient');assert.equal(await p.locator('#skHcTrackingRows article').count(),1);await p.locator('#skHcTrackingFilter').selectOption('');
 assert.equal(await p.locator('#skHcHistory article').count(),2);await p.locator('#skHcHistory article').first().locator('summary').click();assert.match(await p.locator('#skHcHistory article').first().innerText(),/제외: 비교 모델 자료 누락/);
 const wrong=structuredClone(cp);wrong.researchPacket.records[0].body='changed';
 await p.locator('#skHcConsent').check();await p.locator('#skHcFile').setInputFiles(jsonFile('conflict.json',wrong));await p.waitForFunction(()=>document.querySelector('#skHcStatus').textContent.includes('비교 보류'));assert.equal(await p.locator('#skHcHistory article').count(),2);
 await p.locator('#skResults article').filter({hasText:'연구자료 · 작성자'}).getByRole('button',{name:'상세 열람'}).click();assert.equal(await p.locator('#skContributionReview').isHidden(),true);
 await p.locator('#skResults article').filter({hasText:'파생 연구'}).getByRole('button',{name:'상세 열람'}).click();assert.equal(await p.locator('#skHcHistory article').count(),2);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.locator('#skContributionReview > summary').click();
 assert.match(await p.locator('#skHcSummary').innerText(),/반복 검토 2회.*부족 1회/);
 await p.locator('#skContributionReview details').filter({has:p.getByText('기여도 검토이력 파일 관리',{exact:true})}).locator('summary').click();
 await p.locator('#skHcArchiveConsent').check();assert.equal(await p.locator('#skHcRestore').isDisabled(),true);
 const hd=p.waitForEvent('download');await p.locator('#skHcExport').click();const hf=await hd;const historyBytes=await readFile(await hf.path());assert.equal(JSON.parse(historyBytes.toString()).runs.length,2);
 await p.locator('#skClose').click();assert.equal(await p.locator('#skHcHistory article').count(),0);assert.equal(await p.locator('#skHcTrackingRows article').count(),0);
 await p.locator('#skCrRestorePanel > summary').click();await p.locator('#skCrRestoreConsent').check();await p.locator('#skCrRestoreFile').setInputFiles(jsonFile('restore.json',restore));
 await p.waitForFunction(()=>document.querySelector('#skStatus').textContent.includes('검토 이력 1건 복원'));
 await p.locator('#skResults article').filter({hasText:'파생 연구'}).getByRole('button',{name:'상세 열람'}).click();await p.locator('#skContributionReview > summary').click();
 const arch=p.locator('#skContributionReview details').filter({has:p.getByText('기여도 검토이력 파일 관리',{exact:true})});if(!await arch.evaluate(e=>e.open))await arch.locator('summary').click();
 await p.locator('#skHcArchiveConsent').check();await p.locator('#skHcRestore').setInputFiles({name:'history.json',mimeType:'application/json',buffer:historyBytes});
 await p.waitForFunction(()=>document.querySelector('#skHcStatus').textContent.includes('기여도 검토 2건 복원'));
 assert.equal(await p.locator('#skHcHistory article').count(),2);assert.match(await p.locator('#skHcSummary').innerText(),/반복 검토 2회/);
 await p.locator('#skHcConsent').check();await p.locator('#skHcFile').setInputFiles(jsonFile('again.json',cp));await p.waitForFunction(()=>document.querySelector('#skHcStatus').textContent.includes('기여도 검토 v3'));
 await p.locator('#skClose').click();assert.equal(await p.locator('#skHcHistory article').count(),0);
 assert.equal(await p.evaluate(()=>localStorage.length+sessionStorage.length),0);assert.ok(requests.every(u=>u.startsWith(origin+'/')));assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
