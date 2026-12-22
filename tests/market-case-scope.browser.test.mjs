import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const root='https://research.invalid/',site=path.resolve('.');
const rows=Array.from({length:120},(_,i)=>({date:new Date(Date.UTC(2000,0,i+1)).toISOString().slice(0,10),close:i<20?100+i:i===20?100:i===21?90:i===22?80:i===23?119:i<100?120:i===100?100:90}));
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('911-913 local case scope and uncertain overlap on desktop and narrow mobile',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width===320});try{
 await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#evtTab3').click();await p.locator('#mcStudy summary').click();
 // Inject a deliberate interrupted local price segment; the comparison still enters through its upload control.
 await p.evaluate(async data=>{(await import('/src/ui/phase2-market-case-compare-panel.mjs')).setMarketCaseData(data);},{series:{NDX:{status:'ok',rows:rows.map((r,i)=>i===3?{...r,close:null}:r)}}});
 await p.locator('#mcConsent').check();
 const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic',unit:'points',maxAgeDays:100}],records:[]};
 const mc={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:rows[25].date,horizon:5,thresholdPct:10,anchors:[{id:'floor',date:rows[0].date},{id:'near',date:rows[4].date},{id:'later',date:rows[15].date}],rules:[{indicatorId:'I10',direction:'increasing'}],risk};
 await p.locator('#mcFile').setInputFiles({name:'synthetic-comparison.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(mc))});
 const floor=p.locator('[data-mc-priority-case="floor"]');const detail=p.locator('[data-mc-case-detail="floor"]');await detail.waitFor();
 const review=p.locator("#mcSensitivity");await review.locator("summary").click();assert.match(await review.innerText(),/near · 중첩 미확인 제외/);assert.match(await review.innerText(),/분류 보류/);assert.match(await review.innerText(),/대조군 일치 여부 미확인/);
 if(width===320){await floor.waitFor();assert.match(await floor.innerText(),/후속 관측 부족/);assert.match(await p.locator('[data-mc-priority-case="near"]').innerText(),/중첩 미확인/);assert.match(await p.locator('[data-mc-priority-case="later"]').innerText(),/제공 관측창 중첩 없음/);await floor.getByRole('button').click();}
 else{assert.equal(await floor.isHidden(),true);const summaryRow=(id,state)=>p.locator('#mcOutput tr').filter({has:p.getByRole('cell',{name:id,exact:true})}).filter({hasText:state});for(const [id,state] of [['floor','후속 관측 부족'],['near','중첩 미확인'],['later','제공 관측창 중첩 없음']]){const row=summaryRow(id,state);await row.waitFor();assert.match(await row.innerText(),new RegExp(state));}await detail.locator('summary').click();}
 assert.equal(await detail.getAttribute('open'),'');assert.equal(await detail.getByText('범위 밖',{exact:true}).count(),6);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await p.locator('#mcConsent').uncheck();assert.equal(await p.locator('#mcMobileSummary').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});

const date=i=>new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10);
const cohortRows=Array.from({length:40},(_,i)=>({date:date(i),close:[6,16].includes(i)?80:i===30?50:100}));
const cohortData={series:{NDX:{status:'ok',rows:cohortRows}}};
const record=(i,v,changes={})=>({seriesId:'I10',sourceId:'synthetic',versionId:'v'+i,value:v,observationDate:date(i),publishedAt:date(i)+'T12:00:00Z',availableAt:date(i)+'T13:00:00Z',evidenceRef:'synthetic-'+i,firstAvailableVerified:true,...changes});
const packet={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:date(30),horizon:5,thresholdPct:10,anchors:[{id:'drop1',date:date(5)},{id:'drop2',date:date(15)},{id:'control',date:date(22)},{id:'partial',date:date(28)}],rules:[{indicatorId:'I10',direction:'increasing'},{indicatorId:'I13',direction:'increasing'}],risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I10',sourceId:'synthetic',unit:'points',maxAgeDays:100}],records:[record(1,10),record(2,20),record(12,25),record(20,30),record(29,40),record(30,999)]}};
function cohortFixture(){const p=structuredClone(packet),d=i=>new Date(Date.UTC(2023,6,1+i)).toISOString().slice(0,10);p.risk.records=Array.from({length:215},(_,i)=>({seriesId:'I10',sourceId:'synthetic',versionId:'v1',value:i+1,observationDate:d(i),publishedAt:d(i)+'T12:00:00Z',availableAt:d(i)+'T13:00:00Z',evidenceRef:'synthetic-'+i,firstAvailableVerified:true}));p.directionCohort={format:'INVESTLAB_DIRECTION_COHORT_LOCAL_V1',ticker:p.ticker,horizon:p.horizon,thresholdPct:p.thresholdPct,developmentThrough:'2023-08-01',evaluationFrom:'2024-01-01',evaluationTo:'2024-01-30',anchors:structuredClone(p.anchors),directionPlan:{format:'INVESTLAB_INDICATOR_DIRECTION_REVIEW_V1',ticker:p.ticker,recordedAt:'2023-08-02T00:00:00Z',rules:[{indicatorId:'I10',sourceId:'synthetic',unit:'points',orientation:'high',baseline:'pooled',enterPercentile:90,exitPercentile:70,minObservations:2,maxGapDays:40,rationale:'synthetic only'}]}};return p;}
function compoundFixture({shared=false,missing=false}={}){
 const p=cohortFixture(),sourceId='synthetic-credit';
 p.risk.bindings.push({seriesId:'I13',sourceId,unit:'points',maxAgeDays:100});
 p.risk.records.push(...p.risk.records.map(r=>({...r,seriesId:'I13',sourceId,evidenceRef:shared?r.evidenceRef:'credit-'+r.evidenceRef,value:r.observationDate===date(21)?(missing?null:0):r.value})));
 const d=p.directionCohort;d.directionPlan.rules.push({...d.directionPlan.rules[0],indicatorId:'I13',sourceId});
 d.compound={baselineId:'I10',indicatorIds:['I10','I13'],mode:'all-active',recordedAt:d.directionPlan.recordedAt};return p;
}

test('914-915 cohort status counts and both false-alarm denominators are displayed',async()=>{
 const browser=await chromium.launch();try{for(const width of [1280,320]){const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width===320});try{
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin||r.request().method()!=='GET')return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(root+'market-inflection-research.html');
 await p.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await p.locator('#results').waitFor({state:'visible'});await p.locator('#evtTab3').click();await p.locator('#mcStudy summary').click();
 await p.evaluate(async data=>{(await import('/src/ui/phase2-market-case-compare-panel.mjs')).setMarketCaseData(data);},cohortData);await p.locator('#mcConsent').check();
 await p.locator('#mcFile').setInputFiles({name:'synthetic-cohort.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(compoundFixture()))});
 const cohort=p.locator('#mcDirectionCohort');await cohort.waitFor();assert.match(await cohort.innerText(),/비교 가능 3건 · 결과 미확인 1건 · 검증기간 밖 0건 · 중첩 제외 0건 · 중첩 미확인 제외 0건/);
 const audit=p.locator('#mcAudit');await audit.locator('summary').click();
 assert.match(await audit.innerText(),/1 \/ 1건 · 100%/);
 await audit.locator('select').nth(1).selectOption('fdr');
 assert.match(await audit.innerText(),/1 \/ 3건 · 33.33%/);
 await audit.locator('select').first().selectOption('compound');
 assert.match(await audit.innerText(),/0 \/ 2건 · 0%/);
 const replay=p.locator('#mcReplay');await replay.locator('summary').click();
 const view=replay.locator('div').first();assert.match(await view.innerText(),/D-90 ·/);
 await replay.locator('select').nth(1).selectOption('5');assert.match(await view.innerText(),/D-1 ·/);
 await replay.locator('select').first().selectOption('2');assert.match(await view.innerText(),/복합 조건 · 비활성/);
 assert.doesNotMatch(await view.innerText(),/적중|오경보|미탐|undefined/);
 const cp=p.locator('#mcCompoundCohort');await cp.locator('summary').click();const rows2=cp.locator('table').first().locator('tbody tr');assert.equal(await rows2.count(),2);
 const a=await rows2.nth(0).locator('td').allTextContents(),b=await rows2.nth(1).locator('td').allTextContents();assert.deepEqual(a.slice(-4),['100%','3','66.67%','33.33%']);assert.deepEqual(b.slice(-4),['0%','2','100%','0%']);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.deepEqual(errors,[]);
 }finally{await ctx.close();}}}finally{await browser.close();}
});
