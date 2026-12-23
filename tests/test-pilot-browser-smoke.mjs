// Browser-based TEST Pilot smoke check. The entire whsmac.github.io origin
// is intercepted and served from a local validated bundle. All other network
// requests are blocked; no remote Supabase authentication or DB operations.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {companyPeriodStart} from '../src/market/company-period-range.mjs';

const ROOT='https://whsmac.github.io/investlab-test-pages/';
const BASE=new URL(ROOT);
const SITE=path.resolve(process.env.INVESTLAB_TEST_SITE||'');
if(!process.env.INVESTLAB_TEST_SITE)throw Error('Set INVESTLAB_TEST_SITE to an offline assembled TEST website');
const CONTENT_TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8',
 '.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png',
 '.jpg':'image/jpeg','.woff2':'font/woff2'};
const MENUS=[
 ['내 투자현황','my-portfolio.html'],
 ['투자성과 분석','investment-performance.html'],
 ['가상매매 시뮬레이터','virtual-trade-simulator.html'],
 ['실시간 투자전략 추적','investment-strategy-tracker.html'],
 ['기업 투자분석','company-investment-analysis.html'],
 ['시장 동향','market-trends.html'],
 ['계좌·매매 기록 관리','pilot-ledger.html'],
 ['AI 주가 예측 및 사전경보 (연구 전용)','pattern-research.html'],
];
async function localRoute(route){
 const url=new URL(route.request().url());
 if(url.origin!==BASE.origin||!url.pathname.startsWith(BASE.pathname)){
  await route.abort('blockedbyclient');return;
 }
 let relative=decodeURIComponent(url.pathname.slice(BASE.pathname.length));
 if(!relative||relative.endsWith('/'))relative+='index.html';
 const dest=path.resolve(SITE,relative);
 if(dest!==SITE&&!dest.startsWith(SITE+path.sep)){
  await route.fulfill({status:403,body:'forbidden'});return;
 }
 try{
  if(!(await stat(dest)).isFile())throw Error('Not a file');
  await route.fulfill({status:200,body:await readFile(dest),
   contentType:CONTENT_TYPES[path.extname(dest)]||'application/octet-stream'});
 }catch{
  await route.fulfill({status:404,body:'not found',contentType:'text/plain'});
 }
}
const setup=async(browser,viewport)=>{
 const context=await browser.newContext({viewport,serviceWorkers:'block'});
 await context.route('**/*',localRoute);
 const page=await context.newPage();
 // Keep the offline fixture date deterministic even when the CI is rerun later.
 await page.clock.setFixedTime(new Date('2026-11-24T09:00:00+09:00'));
 return {context,page};
};
const waitForQuotes=page=>page.waitForFunction(()=>{
 const status=document.querySelector('#status')?.textContent||'';
 return status.includes('6/6개 기업')&&document.querySelector('#lastDate')?.textContent!=='—';
},null,{timeout:15000});

test('Offline Pilot browser navigation and 3y/5y charts work on desktop and mobile',async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const viewport of [{width:1280,height:850},{width:390,height:844}]){
   const {context,page}=await setup(browser,viewport);
   const device=viewport.width<500?'mobile':'desktop';
   try{
    await page.goto(ROOT,{waitUntil:'domcontentloaded'});
    assert.deepEqual(await page.locator('a.card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),MENUS.map(([,target])=>'./'+target),device+': seven Pilot modules and one research entry, in expected order');
    assert.equal(await page.locator('a.pilot-nav-settings[href="./data-management.html"]').count(),1,device+': backup accessible in settings');
    assert.deepEqual(await page.locator('#phase2PilotEntry a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),['./market-research-overview.html','./pattern-research.html','./long-risk-research.html','./market-inflection-research.html','./model-review.html','./knowledge-center.html','./institution-outlook.html'],device+': final seven phase-two routes');
    const homeMenu=page.locator('.home-menu'),homeContent=page.locator('.home-content');
    assert.deepEqual(await homeMenu.locator('.home-menu-title').allTextContents(),['투자관리','시장예측']);
    assert.deepEqual(await homeMenu.locator('.home-market-nav a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),await page.locator('#phase2PilotEntry a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))));
    const mb=await homeMenu.boundingBox(),cb=await homeContent.boundingBox();assert.ok(mb&&cb);
    if(device==='desktop')assert.ok(mb.x+mb.width<=cb.x+1,'desktop left navigation');
    else assert.ok(mb.y+mb.height<=cb.y+1,'mobile menu above content');
    assert.ok(await homeMenu.locator('nav a').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)));
    assert.ok(await homeMenu.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'home menu horizontal overflow');
    await homeMenu.locator('.home-market-nav a[href="./institution-outlook.html"]').click();await page.waitForURL(ROOT+'institution-outlook.html');
    assert.equal(await page.locator('#institutionTab option').count(),5);assert.equal(await page.locator('#institutionFile').isDisabled(),true);assert.match(await page.locator('#institutionReviewStatus').innerText(),/자료 미연결/);assert.match(await page.locator('#institutionPanel').innerText(),/미확보/);
    await page.locator('#institutionTab').selectOption('performance');assert.match(await page.locator('#institutionPanel').innerText(),/독립 검증된 기관 전망 및 실제 결과 비교자료 없음/);assert.equal(await page.locator('#institutionPerformanceSummary').count(),0);assert.equal(await page.locator('#institutionEvidenceReadiness').count(),0);
    const stmt={id:'fixture-a',groupId:'fixture-group',institution:'가상 검증용 기관',ticker:'SPX',publishedAt:'2026-10-01T00:00:00Z',target:'2027',precision:'year',scenario:'base',unit:'return_pct',value:7,baseDate:'2026-09-30',baseValue:100,sourceUrl:'https://example.org/fixture',sourceTitle:'synthetic test only'};
    const packet={format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[stmt,{...stmt,id:'fixture-b',publishedAt:'2026-11-01T00:00:00Z',value:10}]};
    await page.locator('#institutionConsent').check();await page.locator('#institutionUnit').selectOption('return_pct');await page.locator('#institutionFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
    await page.locator('#institutionOriginalDetails > summary').click();
    await page.locator('#institutionReviewRows article').waitFor();assert.match(await page.locator('#institutionReviewRows').innerText(),/3%p/);assert.match(await page.locator('#institutionReviewStatus').innerText(),/독립 원문 검증 0개/);
    await page.locator('#institutionConsent').uncheck();assert.equal(await page.locator('#institutionReviewRows article').count(),0);assert.equal(await page.locator('#institutionFile').isDisabled(),true);
    assert.equal(await page.locator('.phase2-nav a').count(),7);assert.equal(await page.locator('.phase2-nav a[href="news-briefing.html"]').count(),0);
    await page.goto(ROOT,{waitUntil:'domcontentloaded'});
    await page.locator('#phase2PilotEntry a[href="./market-research-overview.html"]').click();
    await page.waitForURL(ROOT+'market-research-overview.html');
    assert.equal(await page.locator('#moSample').count(),1);
    for(const [label,target] of MENUS){
     await page.goto(ROOT,{waitUntil:'domcontentloaded'});
     const link=page.locator('a.card[href="./'+target+'"]');
     assert.equal(await link.count(),1,device+': '+label+' has one home link');
     await link.click();
     await page.waitForURL(ROOT+target,{timeout:10000});
     assert.ok((await page.locator('body').innerText()).length>20,device+': '+label+' visible');
     if(["my-portfolio.html","investment-performance.html","virtual-trade-simulator.html","investment-strategy-tracker.html","company-investment-analysis.html","market-trends.html","pilot-ledger.html","data-management.html"].includes(target)){
      const group=page.locator('.pilot-navigation-groups'),market=group.locator('.pilot-market-navigation');
      const layout=page.locator('.pilot-layout'),content=layout.locator(':scope > .pilot-content');
      assert.equal(await layout.count(),1);assert.equal(await content.count(),1);
      const menuBox=await group.boundingBox(),contentBox=await content.boundingBox();assert.ok(menuBox&&contentBox);
      if(device==='desktop')assert.ok(menuBox.x+menuBox.width<=contentBox.x+1,'investment desktop left menu '+page.url());
      else assert.ok(menuBox.y+menuBox.height<=contentBox.y+1,'investment mobile above content '+page.url());
      assert.ok(await group.locator('.pilot-nav a').evaluateAll(ns=>ns.every(n=>n.getBoundingClientRect().height>=44)));
      assert.ok(await group.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'investment menu overflow '+page.url());
      assert.equal(await group.locator('.pilot-navigation-heading').innerText(),'투자관리');
      assert.equal(await market.locator('summary').innerText(),'시장예측');
      assert.equal(await market.getAttribute('open'),null);
      await market.locator('summary').click();
      assert.deepEqual(await market.locator('nav a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),["./market-research-overview.html","./pattern-research.html","./long-risk-research.html","./market-inflection-research.html","./model-review.html","./knowledge-center.html","./institution-outlook.html"]);
      assert.ok(await market.locator('nav a').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)));
      assert.ok(await market.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'market navigation overflow '+target);
      await market.locator('nav a[href="./market-research-overview.html"]').click();await page.waitForURL(ROOT+'market-research-overview.html');
     }
     console.log('PASS',device,'menu',label);
    }

    await page.goto(ROOT+'virtual-trade-simulator.html',{waitUntil:'domcontentloaded'});
    await page.locator('#addPrice').click();
    const added=page.locator('#priceEditor .forecast-price-row').last();
    await added.locator('input[aria-label="예상 주가 종목코드"]').fill('TSLA');
    await added.locator('input[aria-label="예상 주가 종목코드"]').blur();
    await added.locator('[data-forecast="bull"]').fill('100');
    await page.locator('#researchScenarioHandoff summary').click();
    const reference={format:'INVESTLAB_RESEARCH_SCENARIO_REFERENCE_V1',ticker:'NDX',asOf:'2024-01-05',horizon:20,model:'A',historicalMedianPct:-10,matchCount:25,sample:true};
    assert.equal(await page.locator('#rsFile').isDisabled(),true);
    await page.locator('#rsConsent').check();
    await page.locator('#rsFile').setInputFiles({name:'sample-reference.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(reference))});
    await page.waitForFunction(()=>document.getElementById('rsReference').textContent.includes('가상 예제'));
    assert.equal(await page.locator('#rsReturn').inputValue(),'');
    await page.selectOption('#rsTicker','TSLA');await page.locator('#rsBase').fill('100');await page.locator('#rsReturn').fill('7');
    await page.locator('#rsPreviewButton').click();assert.match(await page.locator('#rsPreview').textContent(),/107\.00 USD/);
    page.once('dialog',d=>d.accept());await page.locator('#rsApply').click();
    await page.waitForFunction(()=>document.getElementById('rsStatus').textContent.includes('반영했습니다'));
    assert.equal(await page.locator('#strategyEditor input[aria-label="TSLA 전략별 최종 가정 주가"]').first().inputValue(),'107');
    assert.equal(await added.locator('[data-forecast="bull"]').inputValue(),'100');
    console.log('PASS',device,'research reference explicit strategy-only manual assumption');

    await page.goto(ROOT+'company-investment-analysis.html',{waitUntil:'domcontentloaded'});
    await page.locator('#period').selectOption('5y');
    await waitForQuotes(page);
    assert.ok((await page.locator('#historyCoverageStatus').innerText()).includes('2021-11-24'));
    assert.ok((await page.locator('#priceChart').textContent()).includes('2021-11-24'));
    assert.match(await page.locator('#lastDate').innerText(),/^20\d{2}-\d{2}-\d{2}$/);
    const tslaOnly=await page.locator('#priceChart path').count();
    assert.ok(tslaOnly>=1,device+': TSLA 5y SVG path');
    await page.waitForFunction(()=>document.querySelector('#financeStatus')?.textContent.includes('확보한 SEC 검토 자료'),null,{timeout:15000});
    assert.equal(await page.locator('#financeRows tr').count(),19,device+': 19 actual TSLA quarters in five-year window as of 2026-11-24');
    assert.match(await page.locator('#priceChart').textContent(),/영업이익률/);
    console.log('PASS',device,'five-year price and actual SEC chart',tslaOnly);

    await page.locator('#tickerButtons button[aria-label^="SPCX"]').click();
    // With no market index selected, multiple companies remain in raw USD mode.
    // Late listing coverage is stated separately, not in the base-100 note.
    await page.waitForFunction(()=>document.querySelector('#historyCoverageStatus')?.textContent.includes('SPCX 2026-06-12부터'),null,{timeout:15000});
    assert.match(await page.locator('#priceChartNote').innerText(),/실제 USD 종가/);
    assert.match(await page.locator('#legend').innerText(),/TSLA/);
    assert.match(await page.locator('#legend').innerText(),/SPCX/);
    assert.match(await page.locator('#historyCoverageStatus').innerText(),/SPCX 2026-06-12부터/);
    assert.ok((await page.locator('#priceChart').textContent()).includes('2021-11-24'));
    console.log('PASS',device,'TSLA five-year history retained with SPCX selected');

    await page.locator('#period').selectOption('3y');
    await waitForQuotes(page);
    await page.waitForFunction(()=>document.querySelector('#historyCoverageStatus')?.textContent.includes('2023-11-24'),null,{timeout:15000});
    assert.ok((await page.locator('#historyCoverageStatus').innerText()).includes('2023-11-24'));
    assert.ok((await page.locator('#priceChart').textContent()).includes('2023-11-24'));
    assert.equal(await page.locator('#financialTicker').inputValue(),'SPCX');
    await page.waitForFunction(()=>document.querySelector('#financeStatus')?.textContent.startsWith('SPCX · 확보한 SEC 검토 자료'),null,{timeout:15000});
    assert.equal(await page.locator('#financeRows tr').count(),4);
    assert.match(await page.locator('#financeRows').textContent(),/미확보/);
    await page.locator('#tickerButtons button[aria-label^="MSFT"]').click();
    await page.waitForFunction(()=>document.querySelector('#financeStatus')?.textContent.startsWith('MSFT · 확보한 SEC 검토 자료'),null,{timeout:15000});
    assert.equal(await page.locator('#financeRows tr').count(),12);
    assert.match(await page.locator('#financeRows').textContent(),/92\.28/);
    console.log('PASS',device,'three-year finance including SPCX gaps and MSFT');
    if(device==='mobile'){
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4);
     assert.equal(overflow,false,'mobile horizontal overflow is confined to chart/table scroll containers');
    }
   }finally{await context.close();}
  }
 }finally{await browser.close();}
});

// 493: settings is not a dashboard card; explicitly cover it and the narrow mobile menu.
test('all eight investment and settings menus at 320/390/1280px retain readable controls and market routes',async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const width of [320,390,1280]){
  const {context,page}=await setup(browser,{width,height:850});
  try{
   const pages=['my-portfolio.html','investment-performance.html','virtual-trade-simulator.html','investment-strategy-tracker.html','company-investment-analysis.html','market-trends.html','pilot-ledger.html','data-management.html'];
   for(const file of pages){
    await page.goto(ROOT+file,{waitUntil:'domcontentloaded'});
    const group=page.locator('.pilot-navigation-groups'),market=group.locator('.pilot-market-navigation');
      const layout=page.locator('.pilot-layout'),content=layout.locator(':scope > .pilot-content');
      assert.equal(await layout.count(),1);assert.equal(await content.count(),1);
      const menuBox=await group.boundingBox(),contentBox=await content.boundingBox();assert.ok(menuBox&&contentBox);
      if(width>=1100)assert.ok(menuBox.x+menuBox.width<=contentBox.x+1,'investment desktop left menu '+page.url());
      else assert.ok(menuBox.y+menuBox.height<=contentBox.y+1,'investment mobile above content '+page.url());
      assert.ok(await group.locator('.pilot-nav a').evaluateAll(ns=>ns.every(n=>n.getBoundingClientRect().height>=44)));
      assert.ok(await group.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'investment menu overflow '+page.url());
    assert.equal(await group.locator('.pilot-navigation-heading').innerText(),'투자관리');
    assert.equal(await group.locator('.pilot-nav a[aria-current="page"]').getAttribute('href'),'./'+file);
    const links=group.locator('.pilot-nav a');
    assert.equal(await links.count(),9);
    assert.ok(await links.evaluateAll((nodes,minFont)=>nodes.every(n=>{const b=n.getBoundingClientRect();return b.height>=48&&parseFloat(getComputedStyle(n).fontSize)>=minFont;}),width<=720?17:16),'investment nav touch/readability '+file+' '+width);
    assert.ok(await group.locator('.pilot-nav').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'investment nav overflow '+file+' '+width);
    assert.equal(await market.locator('summary').innerText(),'시장예측');
    assert.equal(await market.getAttribute('open'),null);
    await market.locator('summary').click();
    assert.deepEqual(await market.locator('nav a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),['./market-research-overview.html','./pattern-research.html','./long-risk-research.html','./market-inflection-research.html','./model-review.html','./knowledge-center.html','./institution-outlook.html']);
    assert.ok(await market.locator('nav a').evaluateAll(nodes=>nodes.every(n=>n.getBoundingClientRect().height>=44)));
    assert.ok(await group.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'navigation overflow '+file+' '+width);
    await market.locator('a[href="./market-research-overview.html"]').click();await page.waitForURL(ROOT+'market-research-overview.html');
   }
  }finally{await context.close();}
 }}finally{await browser.close();}
});


test('Offline regime release trail, interval filters, matched recovery and historical selection',async()=>{
 const browser=await chromium.launch({headless:true});
 const day=i=>new Date(Date.UTC(2024,0,i)).toISOString().slice(0,10);
 const at=i=>day(i)+'T12:00:00Z';
 const records=[1,2,3,5].map(i=>({
  id:'fixture-'+i,asOf:at(i),ticker:'NDX',methodVersion:'fixture',
  candidate:i===5?'slowing':'growth',riskScore:25,
  evidence:[{ground:'credit',source:'synthetic',note:'fixture',direction:'improving',
   publishedAt:at(Math.min(2,i)),availableAt:at(Math.min(2,i))}]
 }));
 const rows=Array.from({length:75},(_,i)=>({date:day(i+1),close:i===3?80:100}));
 try{
  for(const width of [390,1280]){
   const {page,context}=await setup(browser,{width,height:844});
   try{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8000);
    await page.goto(ROOT+'long-risk-research.html');
    await page.evaluate(async rows=>{
     const {updateLongResearchPriceContext}=await import('./src/ui/phase2-long-price-context.mjs');
     updateLongResearchPriceContext({rows,baseDate:rows.at(-1).date,ticker:'NDX',source:'fixture'});
    },rows);
    await page.locator('#regimeReview details:has(#rgConsent) > summary').click();
    await page.locator('#rgConsent').check();
    await page.locator('#rgFile').setInputFiles({name:'fixture.json',mimeType:'application/json',
     buffer:Buffer.from(JSON.stringify({format:'INVESTLAB_REGIME_LOCAL_V1',records}))});
    await page.locator('#rgGapReview > summary').click();
    await page.locator('#rgGapDays').fill('3');
    await page.locator('#rgGapApply').click();
    const comparison=page.locator('#rgGapUpdates details').filter({has:page.getByText('새 발표와 기존 근거 유지 후 후보 변화',{exact:true})});
    await comparison.locator(':scope > summary').click();
    assert.match(await comparison.innerText(),/비교 가능 1개 조합/);
    await comparison.getByRole('checkbox').check();
    assert.match(await comparison.innerText(),/비교 가능 0개 조합/);
    await page.locator('#rgCheckpoints > summary').click();
    await page.getByText(/^같은 발표를 다시 사용한 이력/).click();
    assert.match(await page.locator('#rgCheckpointBasis').innerText(),/총 3회/);
    await page.locator('#rgAfterGroups > summary').click();
    await page.locator('#rgMatchedOutcomes > summary').click();
    await page.getByText('5·20·60관측 방향별 사례와 고점 회복',{exact:true}).click();
    await page.getByText('보합 → 보합 → 보합 · 1건',{exact:true}).click();
    await page.getByRole('button',{name:'이 판단의 당시 근거 보기'}).waitFor();
    assert.match(await page.locator('#rgMatchedOutcomes').innerText(),/2024-01-05 고점 회복/);
    await page.getByRole('button',{name:'이 판단의 당시 근거 보기'}).click();
    assert.equal(await page.locator('#rgCheckpointSelect').inputValue(),'0');
    assert.match(await page.locator('#rgCheckpointBasis').innerText(),/2024-01-01T12:00:00Z/);
    assert.doesNotMatch(await page.locator('#rgCheckpointBasis').textContent(),/총 3회/);
    const omitted=page.locator('[data-outcome-horizon="60"]').getByText('60관측 집계에서 제외된 판단 3건',{exact:true});
    await omitted.click();
    await page.getByRole('combobox',{name:'60관측 제외 사유',exact:true}).selectOption('overlap');
    const excluded=page.getByRole('button',{name:'제외된 판단 보기'});
    await excluded.first().waitFor();
    assert.equal(await excluded.count(),3);
    await excluded.last().click();
    assert.equal(await page.locator('#rgCheckpointSelect').inputValue(),'3');
    await page.getByRole('button',{name:'먼저 포함된 판단 보기'}).last().click();
    assert.equal(await page.locator('#rgCheckpointSelect').inputValue(),'0');
    await page.locator('#rgConsent').uncheck();
    assert.equal(await page.locator('#rgResult').textContent(),'');
    assert.deepEqual(errors,[]);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
});
