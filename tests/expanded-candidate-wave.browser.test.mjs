import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import path from 'node:path';import {chromium} from 'playwright';
import {sampleWaveInput,waveView} from '../src/ui/wave-view.mjs';
import {discoverMAStructure} from '../src/analysis/phase2-ma-structure-events.mjs';
import {createCandidateReferences} from '../src/analysis/phase2-event-candidate-references.mjs';
const input=sampleWaveInput('NDX'),views=Object.fromEntries(['DAY','WEEK','MONTH'].map(frame=>[frame,waveView(input,frame,5)]));
const ticker='NDX',through=views.MONTH.visible.filter(r=>r.close!==null).at(-1).date,rows=input.rows.filter(x=>x.date<=through);
const candidates=discoverMAStructure(rows,{ticker,from:views.DAY.visible[0].date,to:through,periods:[5,10],pairs:[[5,10]],kinds:['ma-pair']}).events;
const json=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
function expected(frame){const v=views[frame],dates=new Set(v.visible.filter(x=>x.close!==null).map(x=>x.date)),events=candidates.filter(e=>e.date>=v.visible[0].date&&e.date<=v.visible.at(-1).date).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));return {list:events.map(e=>ticker+'|'+e.id),markers:events.filter(e=>dates.has(e.date)).map(e=>ticker+'|'+e.id)};}
test('expanded candidate wave display independently validates daily prefix and only marks exact completed bars',async()=>{
 assert.ok(candidates.length>0);const packet=await createCandidateReferences([{ticker,through,profile:'synthetic MA discovery',rows,candidates}]);
 const b=await chromium.launch();try{for(const width of [1280,390]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width<=390});try{
 const origin='https://research.invalid',root=path.resolve('.'),errors=[];await c.route('**/*',async q=>{const u=new URL(q.request().url());if(u.origin!==origin||q.request().method()!=='GET')return q.abort();const f=path.resolve(root,u.pathname.slice(1));if(!f.startsWith(root+path.sep))return q.abort();try{return q.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':f.endsWith('.json')?'application/json':'text/javascript; charset=utf-8'});}catch{return q.fulfill({status:404,body:'missing'});}});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/long-risk-research.html');
 await p.locator('#lhExpandedRefs summary').first().click();await p.locator('#lhExpandedConsent').check();await p.locator('#lhExpandedFile').setInputFiles(json('refs.json',packet));await p.waitForFunction(()=>document.querySelector('#lhExpandedStatus').textContent.includes('비교할 지수 자료 미연결'));
 await p.locator('#waveSample').click();assert.equal(await p.locator('#waveExpandedEvents').isHidden(),true);
 await p.locator('#waveClear').click();await p.locator('#waveResearch details').first().locator('summary').click();await p.locator('#waveConsent').check();await p.locator('#waveFile').setInputFiles(json('wave.json',input));await p.waitForFunction(()=>document.getElementById('waveStatus').textContent.includes('로컬 자료'));
 const markers=p.locator('#waveChart [data-wave-expanded-event-layer] [data-history-event-marker]'),list=p.locator('#waveExpandedEventList details');
 const read=()=>markers.evaluateAll(ns=>ns.flatMap(n=>JSON.parse(n.dataset.historyEventKeys)));
 for(const frame of ['DAY','WEEK','MONTH']){await p.locator('#waveFrame').selectOption(frame);await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('일봉 관측 접두부 일치'));assert.deepEqual(await read(),expected(frame).markers);assert.deepEqual(await list.evaluateAll(ns=>ns.map(n=>n.dataset.waveExpandedRef)),expected(frame).list);}
 await p.locator('#waveFrame').selectOption('DAY');await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('일봉 관측 접두부 일치'));assert.ok(await markers.count()>0);
 const range=p.locator('#waveChart .event-range'),d=views.DAY.visible.at(-1).date,keys=expected('DAY').markers.filter(k=>k.endsWith(d)),fullList=expected('DAY').list;
 await range.locator('input[type=date]').first().fill(d);await range.locator('input[type=date]').last().fill(d);await range.getByRole('button',{name:'기간 적용'}).click();await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('일봉 관측 접두부 일치'));assert.deepEqual(await read(),keys);assert.deepEqual(await list.evaluateAll(ns=>ns.map(n=>n.dataset.waveExpandedRef)),fullList);
 await range.getByRole('button',{name:'전체 기간',exact:true}).click();await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('일봉 관측 접두부 일치'));assert.deepEqual(await read(),expected('DAY').markers);
 await p.locator('#lhExpandedShow').uncheck();await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('일봉 관측 접두부 일치'));assert.equal(await markers.count(),0);assert.equal(await list.count(),expected('DAY').list.length);
 await p.locator('#lhExpandedShow').check();await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('일봉 관측 접두부 일치'));assert.deepEqual(await read(),expected('DAY').markers);
 const laterPacket=await createCandidateReferences([{ticker,through:input.asOf,rows:input.rows,profile:'later synthetic',candidates}]);if(input.asOf>views.MONTH.asOf){await p.locator('#lhExpandedFile').setInputFiles(json('later.json',laterPacket));await p.locator('#waveFrame').selectOption('MONTH');await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('참조 종료일이 완료 봉 기준일 이후'));assert.equal(await markers.count(),0);assert.equal(await list.count(),0);}
 await p.locator('#lhExpandedConsent').uncheck();await p.waitForFunction(()=>document.querySelector('#waveExpandedEventStatus').textContent.includes('상단 확장 후보 참조 미연결'));assert.equal(await markers.count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}}}finally{await b.close();}
});
