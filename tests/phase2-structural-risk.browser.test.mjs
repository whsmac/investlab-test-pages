import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {discoverStructuralRisk} from '../src/analysis/phase2-structural-risk-discovery.mjs';
import {structuralResearchIdentity} from '../src/analysis/phase2-structural-research-identity.mjs';
const root='https://research.invalid/',site=path.resolve('.');
const rows=[];for(let i=0;rows.length<300;i++){const d=new Date(Date.UTC(2024,0,1+i));if(d.getUTCDay()===0||d.getUTCDay()===6)continue;const n=rows.length;rows.push({date:d.toISOString().slice(0,10),close:n<250?100:80-(n-250)*0.1});}
// Synthetic prices in the existing public-history schema; not actual Yahoo data.
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:rows.at(-1).date,rows},SPX:{status:'unavailable'}}};
test('structural risk read-only lookup, qualification-date outcome and reset on mobile/desktop',async()=>{
 const expected=discoverStructuralRisk(rows,{ticker:'NDX',from:'2022-02-21',to:rows.at(-1).date}).candidates.sort((a,b)=>b.qualificationDate.localeCompare(a.qualificationDate)||a.id.localeCompare(b.id));
 assert.ok(expected.length>0);
 const identity=await structuralResearchIdentity(rows,expected[0],{sourceMode:'public-history',source:data.source,calendar:data.calendar,priceBasis:'index_close'});
 const b=await chromium.launch();try{for(const width of [390,1280]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 const external=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==new URL(root).origin){external.push(u.origin);return r.abort();}const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root+'market-inflection-research.html');
 await page.locator('#structRiskStudy summary').click();assert.equal(await page.locator('#structRiskRun').isDisabled(),true);
 await page.locator('#file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await page.waitForFunction(()=>!document.getElementById('structRiskRun').disabled, null, {timeout:10000}).catch(async e=>{throw Error('Fixture rejected: '+await page.locator('#status').textContent()+' / '+e.message);});assert.equal(await page.locator('#results').isVisible(),true);
 assert.match(await page.locator('#structRiskStatus').innerText(),/자동 발굴/);
 assert.match(await page.locator('#structRiskStatus').innerText(),/S&P500 자료 미확보/);
 assert.match(await page.locator('#structRiskStatus').innerText(),/실제 경보 아님/);
 const first=page.locator('#structRiskOutput button').first();assert.equal(await first.innerText(),expected[0].qualificationDate);
 await first.click();const detail=await page.locator('#structRiskDetail').innerText();
 await page.locator('#structRiskPrior > summary').click();
 assert.match(await page.locator('#structRiskPrior').innerText(),/같은 지수.*5회 후.*20회 후.*60회 후/s);
 await page.locator('#structRiskCommon > summary').click();
 assert.match(await page.locator('#structRiskCommon').innerText(),/동일 사례.*결과 미확인.*중복 제외/s);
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
 assert.equal(await page.locator('#erConsent').isChecked(),false);
 await page.locator('#evtTab1').click();
 await page.locator('#structRiskIndex').selectOption('SPX');assert.equal(await page.locator('#structRiskDetail').innerText(),'');
 assert.match(await page.locator('#structRiskStatus').innerText(),/자동 발굴.*자료 미확보/);
 assert.equal(await page.locator('#structRiskOutput button').count(),0);
 await page.locator('#structRiskIndex').selectOption('NDX');assert.match(await page.locator('#structRiskStatus').innerText(),/자동 발굴/);assert.ok(await page.locator('#structRiskOutput button').count());
 await page.locator('#structRiskMonths').selectOption('12');assert.match(await page.locator('#structRiskStatus').innerText(),/자동 발굴/);
 await page.locator('#structRiskMonths').selectOption('36');assert.equal(await page.locator('#structRiskOutput button').first().innerText(),expected[0].qualificationDate);
 await page.locator('#structRiskClear').click();assert.equal(await page.locator('#structRiskOutput').innerText(),'');
 assert.equal(await page.locator('#structRiskDetail').innerText(),'');assert.equal(await page.locator('#structRiskOpenResearch').count(),0);
 await page.locator('#structRiskStudy summary').click();await page.locator('#structRiskStudy summary').click();assert.equal(await page.locator('#structRiskOutput button').count(),0);
 await page.locator('#structRiskStudy summary').click();
 // Replacement invalidates old candidate and prior selected research context.
 await page.locator('#file').setInputFiles({name:'replacement.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...data,series:{...data.series,NDX:{...data.series.NDX,rows:rows.map(x=>({...x,close:100}))}}}))});
 await page.waitForFunction(()=>document.getElementById('structRiskStatus').textContent.includes('자동 발굴 대기'));
 assert.equal(await page.locator('#structRiskOutput button').count(),0);
 await page.locator('#structRiskStudy summary').click();
 await page.waitForFunction(()=>document.getElementById('structRiskStatus').textContent.includes('자동 발굴 ·'));
 assert.equal(await page.locator('#edDetail').isHidden(),true);assert.equal(await page.locator('#epConsent').isDisabled(),true);
 assert.equal(await page.locator('#structRiskOutput button').count(),0);assert.deepEqual(errors,[]);
 await page.locator('#structRiskRun').click();assert.match(await page.locator('#structRiskStatus').innerText(),/직접 조회/);
 }finally{await c.close();}}}finally{await b.close();}
});
