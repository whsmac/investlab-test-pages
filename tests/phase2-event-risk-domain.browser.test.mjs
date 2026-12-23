import {scoredEvent} from './fixtures/event-domain-scores.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {discoverStructuralRisk} from '../src/analysis/phase2-structural-risk-discovery.mjs';
import {structuralResearchIdentity} from '../src/analysis/phase2-structural-research-identity.mjs';
const root='https://research.invalid/',site=path.resolve('.');
const rows=[];for(let i=0;rows.length<300;i++){const d=new Date(Date.UTC(2024,0,1+i));if(d.getUTCDay()===0||d.getUTCDay()===6)continue;const n=rows.length;rows.push({date:d.toISOString().slice(0,10),close:n<250?100:80-(n-250)*0.1});}
// Synthetic prices in the existing public-history schema; not actual Yahoo data.
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('344 event risk-domain detail for selected structural case',async()=>{
 const expected=discoverStructuralRisk(rows,{ticker:'NDX',from:'2022-02-21',to:rows.at(-1).date}).candidates.sort((a,b)=>b.qualificationDate.localeCompare(a.qualificationDate)||a.id.localeCompare(b.id));
 assert.ok(expected.length>0);
 const identity=await structuralResearchIdentity(rows,expected[0],{sourceMode:'public-history',source:data.source,calendar:data.calendar,priceBasis:'index_close'});
 const b=await chromium.launch();try{for(const width of [390,1280]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 const external=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin){external.push(u.origin);return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 await page.locator('#structRiskStudy summary').click();assert.equal(await page.locator('#structRiskRun').isDisabled(),true);
 await page.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.waitForFunction(()=>!document.getElementById('structRiskRun').disabled, null, {timeout:10000}).catch(async e=>{throw Error('Fixture rejected: '+await page.locator('#status').textContent()+' / '+e.message);});assert.equal(await page.locator('#results').isVisible(),true);await page.locator('#structRiskRun').click();
 assert.match(await page.locator('#structRiskStatus').innerText(),/S&P500 자료 미확보/);
 assert.match(await page.locator('#structRiskStatus').innerText(),/실제 경보 아님/);
 const first=page.locator('#structRiskOutput button').first();assert.equal(await first.innerText(),expected[0].qualificationDate);
 await first.click();const detail=await page.locator('#structRiskDetail').innerText();
 assert.ok(detail.includes(expected[0].firstObservationDate));assert.match(detail,/충족일 이후 수익률 및 최대낙폭/);
 assert.equal(await page.locator('#structRiskDetail tbody tr').count(),6);assert.equal(await page.locator('#edDetail').isHidden(),true);
 assert.equal(await page.locator('#evtTab1').getAttribute('aria-selected'),'true');
 // Explicit handoff only; exact qualification-date identity and no automatic records.
 await page.locator('#structRiskOpenResearch').click();
 await page.locator('#edDetail').waitFor({state:'visible'});
 assert.equal(await page.locator('#evtTab2').getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#edDetailTitle').innerText(),identity.id+' · 나스닥100 · '+expected[0].qualificationDate);
 assert.ok((await page.locator('#edDetailNote').innerText()).includes(identity.sha256));
 assert.match(await page.locator('#edDetailNote').innerText(),/실제 경보 아님/);
 assert.ok((await page.locator('#edDetailNote').innerText()).includes(expected[0].firstObservationDate));
 assert.equal(await page.locator('#edFollow tr').count(),6);
 assert.equal(await page.locator('#epConsent').isChecked(),false);assert.equal(await page.locator('#epFile').isDisabled(),true);
 assert.ok((await page.locator('#epStatus').textContent()).includes(identity.id));
 assert.ok((await page.locator('#nbEvent').textContent()).includes(expected[0].qualificationDate));
 assert.equal(await page.locator('#erConsent').isChecked(),false);assert.match(await page.locator('#erStatus').textContent(),new RegExp(identity.id));await page.locator('#erStudy > summary').click();await page.locator('#erConsent').check();await page.locator('#erFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]}))});await page.waitForFunction(()=>!document.querySelector('#erDomain').disabled);assert.equal(await page.locator('#erMatrix tr').count(),16);assert.equal(await page.locator('#erDomain option').count(),17);assert.equal(await page.locator('#erIndicators tr').count(),40);await page.locator('#erDomain').selectOption('R01');assert.equal(await page.locator('#erIndicators tr').count(),5);assert.equal(await page.locator('#erIndicators tr[data-risk-domain="R01"]').count(),5);assert.equal(await page.locator('#erMatrix tr').count(),16);assert.match(await page.locator('#erStatus').textContent(),/위험점수 없음/);
 const date=n=>new Date(Date.parse(expected[0].qualificationDate+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
 const rr=(seriesId,n,value,delay=0)=>({seriesId,sourceId:'synthetic-risk',versionId:'v1',value,observationDate:date(n),publishedAt:date(n-delay)+'T12:00:00Z',availableAt:date(n-delay)+'T12:00:00Z',evidenceRef:'synthetic-fixture',firstAvailableVerified:true});
 const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:['I10','I11'].map(seriesId=>({seriesId,sourceId:'synthetic-risk',unit:'points',maxAgeDays:100})),records:[rr('I10',100,1),rr('I10',40,2),rr('I10',20,5),rr('I11',20,3),{...rr('I10',6,4),versionId:'pre',publishedAt:date(6)+'T08:00:00Z',availableAt:date(6)+'T08:00:00Z'},rr('I10',6,7),rr('I11',6,8,1)]};
 await page.locator('#erFile').setInputFiles({name:'synthetic-risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(risk))});await page.waitForFunction(()=>!document.querySelector('#erDomain').disabled);
 await page.locator('#erDomain').selectOption('R03');assert.match(await page.locator('#erDetail').textContent(),/동일 날짜 묶음 1개.*동시성 미검증/);assert.match(await page.locator('#erIndicators tr').first().textContent(),/새 관측일/);assert.match(await page.locator('#erMatrix tr[data-risk-domain="R03"] td').last().textContent(),/새 2/);assert.equal(await page.locator('#erIndicators tr').first().locator('td').count(),14);const evidence=page.locator('#erIndicators tr').first().locator('details');await evidence.locator('summary').click();assert.match(await evidence.innerText(),/선택 관측.*판 v1/);assert.match(await evidence.innerText(),/직전 비교 관측.*판 v1/);assert.ok((await evidence.innerText()).includes(date(6)+'T12:00:00Z'));assert.ok((await evidence.innerText()).includes(date(20)+'T12:00:00Z'));assert.match(await evidence.innerText(),/독립 미검증/);await page.locator('#erCheckpoint').selectOption('D-7');const earlier=page.locator('#erIndicators tr').first().locator('details');await earlier.locator('summary').click();assert.ok((await earlier.innerText()).includes(date(20)+'T12:00:00Z'));assert.ok(!(await earlier.innerText()).includes(date(6)+'T12:00:00Z'));
 assert.equal(await page.locator('[data-vintage-history]').count(),0);
 const heat=page.locator('#erMatrix tr[data-risk-domain="R03"]');
 await heat.locator('button[data-checkpoint="D-1"]').click();
 assert.equal(await page.locator('#erCheckpoint').inputValue(),'D-1');
 const history=page.locator('[data-vintage-history="I10"]').first();
 assert.match(await history.textContent(),/조회 판본 pre · 값 4.*차이.*3$/);
 await history.locator('..').locator('summary').click();
 await history.locator('..').locator('select').first().selectOption('1');
 assert.match(await history.textContent(),/조회 판본 v1 · 값 7.*차이.*0$/);
 assert.equal(await page.locator('#erDomain').inputValue(),'R03');
 assert.equal(await page.locator('#erMatrix [aria-pressed=true]').count(),1);
 assert.match(await page.locator('[data-checkpoint-pair="I10"]').textContent(),/D-7 → D-1 · 5 → 7 · 차이 2/);
 assert.match(await page.locator('#erCohorts summary').textContent(),/신규 관측 2개.*공표시각 일치 0묶음.*가용시각 일치 0묶음/);
 assert.match(await page.locator('[data-first-risk-change="I10"]').innerText(),/D-30.*상승/);
 assert.match(await page.locator('[data-direction-pairs="D-1"]').textContent(),/비교 가능 1개.*상승 → 상승 · 새 관측/s);
 await heat.locator('button[data-checkpoint="D-90"]').click();
 assert.equal(await page.locator('[data-direction-pairs]').count(),0);
 assert.equal(await page.locator('[data-first-risk-change]').count(),0);
 assert.equal(await page.locator('[data-checkpoint-pair]').count(),0);
 assert.match(await page.locator('#erDetail').textContent(),/첫 기준시점/);
 const uploadScore=packet=>page.locator('#erFile').setInputFiles({name:'scores.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
 await uploadScore(scoredEvent(expected[0].qualificationDate));
 const scores=page.locator('#erHeatmap');
 await scores.waitFor({timeout:5000});
 assert.equal(await scores.locator('tbody tr').count(),16);
 assert.equal(await scores.locator('button').count(),12);
 await scores.locator('button').last().click();
 assert.equal(await page.locator('#erDomain').inputValue(),'R16');
 assert.match(await page.locator('#erScoreDetail').textContent(),/100점.*13일.*가상 반대/);
 await page.locator('#erCheckpoint').selectOption('D-7');
 assert.equal(await page.locator('#erScoreDetail').textContent(),'');
 await page.locator('#erConsent').uncheck();
 assert.equal(await scores.count(),0);
 await page.locator('#erConsent').check();
 await uploadScore(risk);
 await page.waitForFunction(()=>!document.querySelector('#erDomain').disabled);
 await page.evaluate(async()=>{const m=await import('/src/ui/phase2-event-risk-study-panel.mjs');m.setRiskStudyEvent({date:'2000-01-03',ticker:'NDX',id:'synthetic-boundary'});});
 assert.equal(await page.locator('#erMatrix button').count(),16);assert.equal(await page.locator('#erCheckpoint option').count(),1);assert.equal(await page.locator('#erMatrix td[data-scope="outside-research-period"]').count(),80);
 assert.match(await page.locator('#erStatus').textContent(),/2000년 이전 기준시점 제외/);
 await page.locator('#erConsent').uncheck();assert.equal(await page.locator('#erIndicators tr').count(),0);assert.equal(await page.locator('#erDomain').isDisabled(),true);
 
 assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
