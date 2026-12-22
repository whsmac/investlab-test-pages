import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

for(const width of [320,1280])test('993 same baseline, independent cumulative periods '+width,async()=>{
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
  await set('lsDate','2024-02-29');await set('lsTotal',100000);await set('lsCash',20000);await set('lsTarget',50);
  const past={id:'prior',ticker:'NDX',asOf:'2024-02-28T15:00:00Z',methodVersion:'test',candidate:'growth',riskScore:0,evidence:[]};
  const packet={format:'INVESTLAB_REGIME_LOCAL_V1',records:[past,{...past,id:'later',asOf:'2024-02-28T15:00:01Z',riskScore:95}]};
  await click('rgConsent');
  await page.locator('#rgFile').setInputFiles({name:'records.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
  await page.waitForFunction(()=>document.querySelector('#rgMethod').value==='test');
  const grounds=page.locator('#lsGrounds');
  await grounds.evaluate(x=>x.open=true);
  for(const [i,m] of [3,6,12,24,36].entries()){
   await set('lsHorizon',m);
   for(const [s,n] of [['optimistic',10],['base',0],['pessimistic',-20]]){
    await set('ls-'+s+'-asset',n);await set('ls-'+s+'-index',n);
   }
   if(m===24){
    await set('ls-optimistic-index',32);
    await set('ls-optimistic-asset',20);
   }
   const first=grounds.locator('textarea').first();
   assert.equal(await first.inputValue(),'');
   assert.match(await grounds.textContent(),m>=24?/산업구조 변화 가정/:/위험수준과 근거/);
   assert.match(await grounds.textContent(),/위험점수 0 ·/);
   assert.doesNotMatch(await grounds.textContent(),/위험점수 95/);
   await first.evaluate((e,m)=>{e.value='sample-'+m;e.dispatchEvent(new Event('input'));},m);
   await click('lsRun');
   assert.ok((await page.locator('#lsGroundsReport').textContent()).includes('sample-'+m));
   assert.equal(await page.locator('#lsBalances tr[data-months]').count(),3*(i+1),await page.locator('#lsStatus').textContent());
  }
  const distances=page.locator('#lsScenarioDistances');
  assert.equal(await distances.locator('article').count(),5);
  const twoYear=await distances.locator('[data-term="24"]').textContent();
  assert.match(twoYear,/낙관 쪽 추가 금액 · 지수 차이 32%p · 현재 16,000원 → 변경 10,000원 · 6,000원 축소/);
  assert.match(twoYear,/비관 쪽 감소 금액 · 지수 차이 20%p · 현재 16,000원 → 변경 10,000원 · 6,000원 축소/);
  const matrix=page.locator('#lsGroundsMatrix');
  assert.equal(await matrix.locator('tr[data-months]').count(),5);
  assert.equal(await matrix.locator('table').count(),2);
  assert.equal(await page.locator('#lsIndexIntervals article').count(),4);
  const middle=page.locator('#lsIndexIntervals [data-interval="12-24"]');
  assert.match(await middle.textContent(),/낙관 · 20%.*위험 근거 · sample-12.*산업구조 · sample-24/s);
  assert.match(await page.locator('#lsAssetIntervals [data-interval="12-24"]').textContent(),/현재 구성 8,000원.*변경 구성 5,000원.*변화액 차이 -3,000원/s);
  assert.match(await matrix.locator('tr[data-months="24"]').textContent(),/sample-24/);
  assert.doesNotMatch(await matrix.textContent(),/sample-99|위험점수 95/);
  await grounds.locator('textarea').first().evaluate(e=>{e.value='sample-99';e.dispatchEvent(new Event('input'));});
  assert.equal(await matrix.locator('tr[data-months]').count(),4);
  assert.equal(await page.locator('#lsIndexIntervals article').count(),3);
  assert.equal(await page.locator('#lsAssetIntervals article').count(),4);
  assert.equal(await matrix.locator('tr[data-months="36"]').count(),0);
  await click('lsRun');
  assert.match(await matrix.textContent(),/sample-99/);
  const records=['2023-08-29','2023-11-29','2024-02-29'].map((d,i)=>({
   seriesId:'I13',sourceId:'example',observationDate:d,value:[11,13,10][i],versionId:'v1',publishedAt:d+'T12:00:00Z',availableAt:d+'T12:00:00Z',evidenceRef:'example',firstAvailableVerified:true
  }));
  const history={format:'INVESTLAB_LONG_RISK_LOCAL_V1',kind:'synthetic',ticker:'NDX',asOf:'2024-02-29T18:00:00Z',bindings:[{seriesId:'I13',sourceId:'example',unit:'bp',maxAgeDays:10}],records};
  await click('lsRiskConsent');
  await page.locator('#lsRiskFile').setInputFiles({name:'risk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(history))});
  const domains=page.locator('#lsPairedDomains article');
  await domains.first().waitFor({state:'attached'});
  assert.equal(await domains.count(),9);
  assert.equal(await domains.filter({hasText:'방향 전환'}).count(),1);
  const pace=page.locator('#lsPace [data-pace="I13"]');
  assert.match(await pace.textContent(),/방향 전환/);
  assert.match(await pace.textContent(),/2023-11-29 → 2024-02-29/);
  await click('lsRiskConsent');
  assert.equal(await pace.count(),0);assert.equal(await domains.count(),0);
  await click('rgClear');
  assert.equal(await matrix.textContent(),'');
  assert.doesNotMatch(await grounds.textContent(),/위험점수 0 ·/);
  assert.equal(await page.locator('#lsGroundsReport').textContent(),'');
  const result=await page.locator('#lsBalances').textContent();
  assert.match(result,/2025-02-28/);assert.match(result,/2027-02-28/);
  assert.match(result,/108,000원 · 8%105,000원 · 5%/);
  assert.match(result,/84,000원 · -16%90,000원 · -10%/);
  await set('ls-base-asset','');
  assert.equal(await page.locator('#lsBalances tr[data-months]').count(),12);
  assert.equal(await page.locator('#lsAssetIntervals article').count(),3);
  assert.equal(await distances.locator('[data-term="36"]').count(),0);
  await set('lsCash',0);
  assert.equal(await page.locator('#lsBalances').textContent(),'');
  const evidence=['earnings','credit'].map((ground,i)=>({ground,direction:i?'worsening':'improving',publishedAt:"2024-02-25T00:00:00Z",availableAt:past.asOf,source:'fixture',note:'fixture'}));
  await click('rgConsent');
  const earlier={...past,id:'earlier',asOf:'2024-02-26T00:00:00Z',
   evidence:[{...evidence[0],direction:'worsening',availableAt:'2024-02-25T10:00:00Z'}]};
  await page.locator('#rgFile').setInputFiles({name:'conflict.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...packet,records:[earlier,{...past,riskScore:null,evidence}]}))});
  await page.waitForFunction(()=>document.querySelector('#lsGrounds').textContent.includes('위험점수 미확인 · 이전 대비 미확인 · 근거 상충'));
  for(const m of [3,24]){
   await set('lsHorizon',m);await set('ls-base-index',0);await click('lsRun');
   assert.match(await matrix.locator('tr[data-months="'+m+'"]').textContent(),/미확인 · 근거 상충/);
  }
  const audit=page.locator('#lsGroundsAudit');
  assert.equal(await audit.count(),1);
  assert.equal(await audit.locator('details').count(),1);
  assert.match(await audit.textContent(),/입력 출처명 1개 · 이전 판단에서 재사용 1개/);
  assert.match(await audit.locator('details').textContent(),/fixture · 발표 조합 1개.*발표 2024-02-25T00:00:00Z.*이용 가능 2024-02-28T15:00:00Z/s);
  assert.match(await audit.textContent(),/전체 근거는 상충으로 불확실 · 직전 판단 이후 근거는 비교할 근거 없음.*재사용 1개/s);
  assert.match(await audit.textContent(),/해석 방향 변경.*악화 → 개선.*이용 가능 시각이 이전 입력과 다릅니다.*해당 분야에 처음 사용/s);
  assert.match(await grounds.textContent(),/지표 관측일은 이 기록에 없습니다/);
  assert.match(await audit.textContent(),/입력 2\/8개 · 출처와 발표시각 조합 1개.*악화 · 기업신용·부채.*개선 · 기업실적 성장성.*미확인 · 경기·소비/s);
  await click('rgClear');assert.equal(await audit.count(),0);
 }finally{await browser.close();}
});

for(const width of [320,1280])test('1110 pair market and allocation periods '+width,async()=>{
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
  await set('lsDate','2024-02-29');
  const root=page.locator('#ppMarketPeriods');
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.evaluate(()=>document.querySelector('#portfolioPaths>details').open=true);
  for(const [id,v] of Object.entries({ppGrowth:600,ppDefensive:100,ppLeveraged:100,ppCash:200,ppFloor:100,ppGoal:5,ppLimit:30,ppFeePct:0}))await set(id,v);
  for(const m of [12,3]){
   await set('lsHorizon',m);
   await set('ls-optimistic-index',10);await set('ls-base-index',0);
   if(m===12)await click('lsRun');
   await page.evaluate(()=>{
    const inputs=document.querySelectorAll('#ppPaths input');
    for(const x of inputs){
     x.value=x.id==='ppPlan0'||x.id==='ppPlan1'?'50':x.id==='pp-base-0-growth'?'-20':x.id==='pp-base-1-growth'?'-50':'0';
     x.dispatchEvent(new Event('input',{bubbles:true}));
    }
   });
   await click('ppRun');
   if(m===3)await click('lsRun');
   assert.equal(await root.locator('tbody tr').count(),m===12?9:18);
  }
  assert.match(await root.locator(':scope > details > summary').first().textContent(),/3개월 · 2024-05-29/);
  assert.match(await root.locator(':scope > details > summary').last().textContent(),/12개월 · 2025-02-28/);
  const margins=root.locator('[data-margin-strategy="staged"]');
  assert.equal(await margins.count(),2);
  assert.match(await margins.first().textContent(),/동시 충족 0\/3.*5%p 부족 \(낙관·비관\).*1.88%p 부족 \(기준\)/);
  const base=root.locator('tbody tr').nth(5);
  assert.deepEqual(await base.locator('td').allTextContents(),['0%','분할','6.25%','63','100','-31.88%','예','2개월']);
  assert.match(await root.locator('tbody tr').nth(6).textContent(),/미입력/);
  assert.ok(await root.evaluate(x=>x.getBoundingClientRect().right<=innerWidth+1));
  const pair=root.locator('[data-market-pair="3"]');
  assert.match(await pair.innerText(),/비교 2\/3경로 · 지수 미입력 제외 비관/);
  const exact=pair.locator('[data-pair-scenario="base"]');
  assert.match(await exact.innerText(),/지수 0%.*평가액 차이 62.5원/);
  const lots=pair.locator('[data-pair-lots="base"]');
  await lots.locator('summary').click();
  assert.match(await lots.innerText(),/1개월 매수분 · 기여 차이 12.5원.*2개월 매수분 · 기여 차이 50원/s);
  assert.equal(await pair.locator('[data-pair-lots="pessimistic"]').count(),0);
  const conditions=pair.locator('[data-pair-conditions="base"]');
  assert.match(await conditions.innerText(),/수익 목표 달성 · 낙폭 한도 첫 초과 2개월.*수익 목표 미달 · 낙폭 한도 이내/s);
  await pair.locator('button').click();
  assert.match(await conditions.innerText(),/수익 목표 미달 · 낙폭 한도 이내.*수익 목표 달성 · 낙폭 한도 첫 초과 2개월/s);
  assert.match(await exact.innerText(),/평가액 차이 -62.5원/);
  await lots.locator('summary').click();
  assert.match(await lots.innerText(),/1개월 매수분 · 기여 차이 -12.5원.*2개월 매수분 · 기여 차이 -50원/s);
  await pair.locator('select').first().selectOption('staged');
  assert.equal(await exact.count(),0);
  const purchases=page.locator('#ppPurchases');
  await purchases.evaluate(x=>x.open=true);
  const staged=purchases.locator('[data-purchase-path="base-staged"]');
  assert.match(await staged.innerText(),/목표 달성 · 허용 낙폭 초과/);
  assert.deepEqual(await staged.locator('tr td:last-child').allTextContents(),['12.5','50']);
  assert.match(await staged.innerText(),/유지 대비 합계 62.5원/);
  assert.ok(await purchases.evaluate(x=>x.getBoundingClientRect().right<=innerWidth+1));
  await set('ls-base-index',1);assert.equal(await root.locator('tbody tr').count(),9);
  await click('lsRun');assert.equal(await root.locator('tbody tr').count(),18);
  await set('ppPlan0',40);assert.equal(await purchases.count(),0);assert.equal(await root.locator('tbody tr').count(),9);
  await click('ppRun');assert.equal(await root.locator('tbody tr').count(),18);
  assert.equal(await root.locator('#ppCommonMonths').count(),0);
  await set('lsHorizon',6);await set('ls-base-index',0);await click('lsRun');
  await page.evaluate(()=>{
   for(const x of document.querySelectorAll('#ppPaths input')){
    x.value=x.id==='pp-base-0-growth'?'-40':'0';
    x.dispatchEvent(new Event('input',{bubbles:true}));
   }
  });
  await click('ppRun');
  assert.match(await root.locator('#ppCommonMonths').innerText(),/2개월 경과 · 3개월 전망 → 6개월 전망 · 가정 차이 1\/3경로.*기준 · 성장 -50% → -40% \(10%p\)/s);
  await set('pp-base-0-growth',-50);
  assert.equal(await root.locator('#ppCommonMonths').count(),0);
  await set('ppFeePct','');assert.equal(await root.textContent(),'');
  await click('ppRun');assert.equal(await root.locator('tbody tr').count(),9);
  await click('lsClear');assert.equal(await root.textContent(),'');assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
