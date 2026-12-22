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
  const matrix=page.locator('#lsGroundsMatrix');
  assert.equal(await matrix.locator('tr[data-months]').count(),5);
  assert.equal(await matrix.locator('table').count(),2);
  assert.match(await matrix.locator('tr[data-months="24"]').textContent(),/sample-24/);
  assert.doesNotMatch(await matrix.textContent(),/sample-99|위험점수 95/);
  await grounds.locator('textarea').first().evaluate(e=>{e.value='sample-99';e.dispatchEvent(new Event('input'));});
  assert.equal(await matrix.locator('tr[data-months]').count(),4);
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
  await set('lsCash',0);
  assert.equal(await page.locator('#lsBalances').textContent(),'');
 }finally{await browser.close();}
});
