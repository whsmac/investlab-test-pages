import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const origin='https://research.invalid',site=path.resolve('.');
const rows=[];let price=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<1900;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);price*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:price,open:price*.99,high:price*1.01,low:price*.98});d.setUTCDate(d.getUTCDate()+1);}
const source='Yahoo Finance unofficial chart endpoint',calendar='XNYS exchange_calendars 4.11.1 (US session proxy)',asOf=rows.at(-1).date;
const data={format:'INVESTLAB_PATTERN_RESEARCH_V1',source,calendar,asOf,requestedFrom:rows[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:rows.length,first:rows[0].date,last:asOf,rows},BITU:{status:'unavailable'}}};
const json=(name,obj)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});
test('822 advanced factor research on the actual screen changes search weights, withholds missing data and leaves existing analysis intact',async()=>{
 const b=await chromium.launch();try{for(const width of [1280,320]){
 const c=await b.newContext({viewport:{width,height:850},hasTouch:width===320});try{
 const requests=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());requests.push(u.href);if(u.origin!==origin)return r.abort();const f=path.resolve(site,u.pathname.slice(1));if(!f.startsWith(site+path.sep))return r.abort();try{return r.fulfill({body:await readFile(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});}catch{return r.fulfill({status:404,body:'not found'});}});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin+'/pattern-research.html');
 await p.locator('#advancedControls > summary').click();await p.locator('#file').setInputFiles(json('synthetic.json',data));await p.waitForFunction(()=>!document.querySelector('#analyze').disabled);
 await p.locator('#analyze').click();await p.locator('#result').waitFor({state:'attached'});const main=await p.locator('#topCases').textContent();
 await p.locator('#advancedFactorResearch > summary').click();const factors=p.locator('#advancedFactorChoices input');assert.equal(await factors.count(),8);
 const choose=async wanted=>{for(const el of await factors.all()){const k=await el.getAttribute('value');await el.setChecked(wanted.includes(k));}};
 const run=()=>p.locator('#advancedFactorRun').click();const keys=()=>p.locator('[data-advanced-weight]').evaluateAll(es=>es.map(e=>e.dataset.advancedWeight));
 await choose(['price']);await run();assert.deepEqual(await keys(),['price']);assert.ok(await p.locator('[data-advanced-case]').count());
 await choose(['moving-average']);assert.equal(await p.locator('[data-advanced-case]').count(),0);await run();assert.deepEqual(await keys(),['gap','slope','order']);
 await choose(['price','volume']);await run();assert.match(await p.locator('#advancedFactorStatus').innerText(),/지수 거래량 미제공/);assert.deepEqual(await keys(),[]);
 await choose(['price','institution-flow']);await run();assert.match(await p.locator('#advancedFactorStatus').innerText(),/기관 투자동향/);assert.deepEqual(await keys(),[]);
 assert.equal(await p.locator('#topCases').textContent(),main);
 await choose(['institution-cycle']);await run();assert.deepEqual(await keys(),[]);
 assert.match(await p.locator('[data-advanced-cycle]').innerText(),/기관 성과평가·실제 매매는 미확인/);
 await p.locator('#researchAllView').click();
 for(const id of ['advancedControls','advancedFactorResearch','pfContext','deStudy']){
  const section=p.locator('#'+id);
  await section.evaluate(el=>{for(let x=el.querySelector('details')||el;x;x=x.parentElement)if(x.tagName==='DETAILS')x.open=true;});
 }
 const releases=rows.filter((_,i)=>i%5===0).map(({date},i)=>({observationDate:date,publishedAt:date+'T10:00:00Z',availableAt:date+'T11:00:00Z',firstAvailableVerified:true,evidenceRef:'fixture'+i}));
 const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId:'macro',unit:'points',maxAgeDays:12}],records:releases.map((r,i)=>({...r,sourceId:'macro',seriesId:'I13',versionId:'v'+i,value:i}))};
 const pc={format:'INVESTLAB_PATTERN_CONTEXT_LOCAL_V1',ticker:'NDX',institution:{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[]},availability:[],risk};
 await p.locator('#pcConsent').check({timeout:5000});
 await p.locator('#pcFile').setInputFiles(json('pc.json',pc));
 await p.waitForFunction(()=>document.querySelector('#pcStatus').textContent.includes('5개 시점 비교'),null,{timeout:5000});
 const positions=releases.flatMap((r,i)=>['ES','NQ'].map(root=>({...r,root,sourceId:'CFTC',category:'asset-manager',scope:'futures-only',long:100+i,short:30})));
 await p.locator('#deConsent').check({timeout:5000});
 await p.locator('#deFile').setInputFiles(json('de.json',{format:'INVESTLAB_DERIVATIVES_LOCAL_V1',futures:[],positions,volatility:[]}));
 await p.waitForFunction(()=>document.querySelector('#deStatus').textContent.includes('포지션'),null,{timeout:5000});
 await choose(['macro','derivatives','price']);await run();
 const evidence=p.locator('[data-pattern-evidence]');
 assert.ok(await evidence.count()>1,await p.locator('#advancedFactorStatus').innerText());
 assert.match(await evidence.first().textContent(),/하이일드.*ES.*NQ/);
 await p.locator('#pcReuse').check();
 await p.locator('#windowSlider').evaluate(el=>{el.value='1840';el.dispatchEvent(new Event('change',{bubbles:true}));});
 assert.ok((await p.locator('#advancedFactorStatus').innerText()).includes(rows[1840].date));
 await p.locator('#deConsent').uncheck();assert.equal(await evidence.count(),0);
 await choose(['macro']);await run();assert.ok(await evidence.count());
 assert.match(await evidence.first().textContent(),/버전 v.*공표 .*10:00:00Z · 가용 .*11:00:00Z/);
 const unknown={...pc,risk:{...risk,records:risk.records.map(x=>({...x,firstAvailableVerified:false}))}};
 await p.locator('#pcFile').setInputFiles(json('unknown.json',unknown));
 await p.waitForFunction(()=>!document.querySelector('#pcReuse').disabled,null,{timeout:5000});
 assert.equal(await evidence.count(),0);
 await run();
 assert.match(await p.locator('#advancedFactorStatus').innerText(),/하이일드.*시작.*최초 가용 시각 미확인/);
 await p.locator('#pcConsent').uncheck();assert.equal(await evidence.count(),0);
 await run();assert.match(await p.locator('#advancedFactorStatus').innerText(),/같은 지수의 자료 연결 필요/);
 await choose(['wave']);await run();assert.deepEqual(await keys(),[]);
 assert.match(await p.locator('#advancedFactorResults').innerText(),/같은 구조 중 최근 순/);
 await choose(['price','wave','institution-cycle']);await run();assert.deepEqual(await keys(),['price']);
 await p.locator('#windowSlider').evaluate(el=>{el.value='1800';el.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await p.locator('[data-advanced-wave]').count(),0);
 await p.locator('#windowSlider').evaluate(el=>el.dispatchEvent(new Event('change',{bubbles:true})));
 assert.equal(await p.locator('[data-advanced-wave]').count(),1);
 assert.equal(await p.locator('[data-advanced-cycle]').count(),1);
 assert.ok((await p.locator('#advancedFactorStatus').innerText()).includes(rows[1800].date));
 await p.locator('#windowEnd').fill(rows[1799].date);await run();
 assert.match(await p.locator('#advancedFactorStatus').innerText(),/날짜 편집 중/);
 assert.equal(await p.locator('[data-advanced-case]').count(),0);
 await p.locator('#windowEnd').fill(rows[1800].date);
 await choose(['price']);await run();assert.ok(await p.locator('[data-advanced-case]').count());await p.locator('#caseCount').selectOption('3');assert.equal(await p.locator('[data-advanced-case]').count(),0);
 assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(origin)));
 }finally{await c.close();}}}finally{await b.close();}
});
