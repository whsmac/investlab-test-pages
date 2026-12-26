// Optional local browser check. Uses existing installed Playwright + Chromium; no live provider data.
// Run with node tests/phase15-browser-fixture.cjs; CHROMIUM_PATH may override browser binary.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const origin='https://whsmac.github.io/investlab-test-pages/';
const today=new Date().toISOString().slice(0,10);
const date=n=>new Date(Date.parse(today+'T00:00:00Z')-n*86400000).toISOString().slice(0,10);
const series=Array.from({length:1150},(_,i)=>({date:date(1150-i),close:100+i/10}));
const rows=(symbol,count,base)=>series.slice(-count).map((r,i)=>({ticker:symbol,source_symbol:symbol,trading_date:r.date,close_price:String(base+i/100),currency:'USD',price_basis:'unadjusted_close'}));
const observations=[...rows('^TNX',1150,4),...rows('CL=F',1150,70),...rows('GC=F',1150,2500),...rows('XLK',380,100)];
const trend={mode:'MARKET_TRENDS_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,generated_on:today,observations,row_count:observations.length};
const indexRows=['SPX','NDX'].flatMap(ticker=>series.map(r=>({ticker,source_symbol:ticker==='SPX'?'^GSPC':'^NDX',date:r.date,close:String(r.close),unit:'index_points',currency:'USD',price_basis:'index_close'})));
const indices={mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,observations:indexRows,row_count:indexRows.length};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
   const url=route.request().url();if(!url.startsWith(origin))return route.abort();
   if(route.request().method()!=='GET')throw Error('Unexpected write');
   const rel=url.slice(origin.length);requests.push(rel);
   if(rel==='data/market-trends-public-review.json')return route.fulfill({json:trend});
   if(rel==='data/market-index-benchmarks.json')return route.fulfill({json:indices});
   if(rel==='data/portfolio-public-history.json')return route.fulfill({json:{format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / Federal Reserve H.10 DEXKOUS',database_writes:0,rows:[{ticker:'USDKRW',date:date(2),close:1400}]}});
   if(rel==='data/recent-usdkrw-history.json')return route.fulfill({json:{format:'PILOT_RECENT_FX_V1',source:'Yahoo Finance KRW=X',database_writes:0,rows:[{ticker:'USDKRW',date:date(1),close:1401}]}});
   const file=path.join(root,rel);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({path:file,contentType:rel.endsWith('.mjs')?'application/javascript':rel.endsWith('.css')?'text/css':rel.endsWith('.json')?'application/json':'text/html'});
  });
  await page.goto(origin+'market-trends.html');
  await page.waitForFunction(()=>document.querySelector('[data-indicator-id="sp500"]')?.textContent.includes('정상'));
  assert.equal(await page.locator('[data-indicator-id]').count(),48);
  assert.equal(await page.locator('[data-section-id]').count(),11);
  assert.equal(await page.locator('#phase15Updates [data-item-id]').count(),60);
  assert.match(await page.locator('#phase15Updates [data-item-id="fed_target_range"]').textContent(),/Hansuk 결정 대기/);
  assert.match(await page.locator('#phase15Updates [data-item-id="sp500"]').textContent(),/수집 기록 미확인/);
  assert.equal(await page.locator('#indicatorPeriod button').count(),6);
  assert.equal(await page.locator('#phase15GroupChanges .phase15-direction-tile').count(),48);
  assert.match(await page.locator('#market_summary').textContent(),/두 지수 상승/);
  for(const id of ['spy','qqq','dia','soxx'])assert.match(await page.locator('#heatmap_'+id).textContent(),/실제 비중/);
  for(const id of ['fed_briefing','inventory','glossary'])assert.match(await page.locator('#'+id).textContent(),/원문·이용조건/);
  assert.match(await page.locator('#watchlist').textContent(),/본인 인증/);
  assert.match(await page.locator('#m2PrivateStatus').textContent(),/미연결/);
  assert.equal(await page.locator('[data-indicator-id="m2"] .latest').textContent(),'—');
  // No existing auth fixture: explicit read must fail closed, with no SDK/data calls.
  await page.getByRole('button',{name:'본인 저장 지표 5개 열기',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('m2PrivateStatus').textContent.includes('실패'));
  assert.equal(await page.locator('[data-indicator-id="m2"] .latest').textContent(),'—');
  assert.equal(await page.locator('[data-indicator-id="vix"] .latest').textContent(),'—');
  assert.match(await page.locator('[data-indicator-id="us10y"] .phase15-change').textContent(),/bp/);
  await page.getByRole('button',{name:'3년',exact:true}).click();
  assert.match(await page.locator('[data-indicator-id="sp500"] .phase15-change').textContent(),/3년 변화 \+/);
  await page.locator('[data-indicator-id="sp500"] summary').click();
  assert.equal(await page.locator('[data-indicator-id="sp500"] details[open] svg').count(),1);
  const detail=page.locator('[data-indicator-id="sp500"] .phase15-detail');
  await detail.locator('svg').focus();await page.keyboard.press('Home');
  const firstDetail=await detail.locator('.chart-detail').textContent();
  await page.keyboard.press('End');assert.notEqual(await detail.locator('.chart-detail').textContent(),firstDetail);
  await page.getByRole('button',{name:'1일',exact:true}).click();
  assert.equal(await page.locator('[data-indicator-id="sp500"] .phase15-detail[open]').count(),1);
  assert.match(await page.locator('[data-indicator-id="m2"]').textContent(),/주기상 선택 불가/);
  await page.getByText('기존 11개 업종 ETF·대표기업 (보조)',{exact:true}).click();
  assert.equal(await page.locator('#sectorGrid .sector').count(),11);
  assert.equal(await page.locator('#sectorComparison .phase15-sector-compare-row').count(),11);
  for(const id of ['spy','qqq','dia','soxx'])assert.match(await page.locator('#heatmap_'+id+' .phase15-breadth').textContent(),/과거 구성 판본/);
  for(const width of [390,1280]){
   await page.setViewportSize({width,height:850});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow '+width);
  }
  assert.deepEqual(errors,[]);
  assert.equal(requests.filter(x=>x==='data/market-trends-public-review.json').length,1);
  assert.equal(requests.filter(x=>x==='data/market-index-benchmarks.json').length,1);
  assert.equal(requests.filter(x=>x==='data/portfolio-public-history.json').length,1);
  assert.equal(requests.filter(x=>x==='data/recent-usdkrw-history.json').length,1);
  assert.equal(requests.filter(x=>x==='docs/phase2/fomc-source-samples-20261215.json').length,1);
  assert.match(await page.locator('[data-indicator-id="fed_target_range"]').textContent(),/선별 FOMC 발표 표본/);
  assert.equal(await page.locator('#contracts_table tbody tr').count(),6);
  assert.match(await page.locator('#contracts_table').textContent(),/발표된 범위 없음/);
  console.log('PASS: mobile/desktop fixture, 47+1 cards, 12 section/status slots, 6 periods, charts, reference holds, legacy 11 sectors, one read per source; no live data.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
