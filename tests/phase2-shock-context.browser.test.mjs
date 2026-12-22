import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

for(const width of [320,1280])test('1000 shock case and prior checkpoints '+width,async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const page=await browser.newPage({viewport:{width,height:900}});
  page.setDefaultTimeout(7000);
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.origin!=='http://offline.test')return route.abort();
   if(p==='/')return route.fulfill({contentType:'text/html',body:await readFile('long-risk-research.html')});
   if(/^\/(src|assets)\/[a-zA-Z0-9._/-]+\.(mjs|js|css)$/.test(p)){
    try{return await route.fulfill({contentType:p.endsWith('.css')?'text/css':'application/javascript',body:await readFile('.'+p)});}catch{}
   }
   return route.abort();
  });
  await page.goto('http://offline.test/');
  await page.waitForSelector('#lsBalances',{state:'attached'});
  const set=(id,v)=>page.evaluate(([id,v])=>{
   const x=document.getElementById(id);x.value=String(v);
   for(const name of ['input','change'])x.dispatchEvent(new Event(name,{bubbles:true}));
  },[id,v]);
  const click=id=>page.locator('#'+id).evaluate(x=>x.click());

  await set('lsDate','2024-01-01');
  await set('lhSource','example');
  await click('lhConsent');
  const rows=Array.from({length:731},(_,i)=>new Date(Date.UTC(2022,0,1+i)).toISOString().slice(0,10)+','+(100+i/50));
  await page.locator('#lhFile').setInputFiles({name:'index.csv',mimeType:'text/csv',buffer:Buffer.from(['Date,Close',...rows].join('\n'))});
  await page.waitForFunction(()=>!document.getElementById('lhCaseConsent').disabled);
  await click('lhCaseConsent');
  await page.waitForFunction(()=>!document.getElementById('lhCaseFile').disabled);
  const records=['2022-09-30','2022-12-31','2023-09-30','2023-12-31'].map((d,i)=>({
   seriesId:'I13',sourceId:'example',observationDate:d,value:[2,5,8,6][i],versionId:d,publishedAt:d+'T12:00:00Z',availableAt:d+'T12:00:00Z',evidenceRef:'example',firstAvailableVerified:true
  }));
  const packet={format:'INVESTLAB_CASE_COMPARE_LOCAL_V1',ticker:'NDX',comparisonDate:'2024-01-01',horizon:5,thresholdPct:5,
   anchors:[{id:'a',date:'2023-01-01'},{id:'b',date:'2023-12-28'}],rules:[{indicatorId:'I13',direction:'increasing'}],
   risk:{format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[{seriesId:'I13',sourceId:'example',unit:'bp',maxAgeDays:10}],records}};
  await page.locator('#lhCaseFile').setInputFiles({name:'cases.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
  const near=page.locator("#lhShockAnalogues");
  await near.evaluate(el=>{for(let p=el;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;});
  assert.match(await near.innerText(),/20개 관측 · 비교 1건.*1위 · a.*60개 관측/s);
  assert.doesNotMatch(await near.innerText(),/하락 기준 도달/);
  await near.locator("[data-analog-audit='20'] > summary").click();
  assert.match(await near.innerText(),/포함 1건 · 하락 기준 도달 0건/);
  assert.equal(await near.evaluate(el=>el.scrollWidth<=el.clientWidth+2),true);
  const a=await page.locator('[data-shock-id="a"]').textContent();
  const spans=page.locator('[data-shock-persistence="a"]');
  await spans.evaluate(el=>{for(let p=el;p;p=p.parentElement)if(p.tagName==="DETAILS")p.open=true;});
  assert.match(await spans.innerText(),/양쪽 조건 일치 0 .*비교 가능 1개.*증가 92일.*감소 92일/s);
  assert.equal(await spans.evaluate(el=>el.scrollWidth<=el.clientWidth+2),true);
  assert.match(a,/방향 다름/);
  assert.match(a,/60개 관측일 · 수익률/);
  assert.match(await page.locator('[data-shock-id="b"]').textContent(),/기간 중첩/);
  const timing=page.locator('#lhShockTiming');
  await timing.evaluate(el=>{for(let p=el;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
  assert.match(await timing.locator('[data-shock-timing="a"]').innerText(),/기간 내 미도달/);
  assert.match(await timing.locator('[data-shock-timing="b"]').innerText(),/후속 기간 부족/);
  assert.match(await timing.locator('[data-shock-exposure="a"]').innerText(),/하락 기준 해당 0회.*재진입 0회/);
  assert.equal(await timing.locator('[data-shock-exposure="b"]').count(),0);
  assert.equal(await timing.evaluate(el=>el.scrollWidth<=el.clientWidth+2),true);
  const release=page.locator('#lhReleaseTiming');
  await release.locator(':scope > summary').click();
  const card=release.locator('[data-release-series="I13"]');
  await card.locator('summary').click();
  assert.match(await card.innerText(),/전체 최초 일치 D-1/);
  assert.match(await card.locator('[data-checkpoint="D0"]').innerText(),/같은 자료 유지/);
  await release.locator('select').selectOption('2023-12-28');
  assert.doesNotMatch(await card.textContent(),/2022-12-31T12:00:00Z/);
  assert.match(await card.textContent(),/판단 보류/);
  assert.equal(await release.evaluate(el=>el.scrollWidth<=el.clientWidth+2),true);
  await click('lhConsent');
  assert.equal(await release.count(),0);
  assert.equal(await timing.count(),0);
  assert.equal(await near.count(),0);
  assert.equal(await page.locator('#lhShockContext').count(),0);
 }finally{await browser.close();}
});
