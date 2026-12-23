import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
import {deriveActualOpening} from '../src/strategy/strategy-tracker-actual-start.mjs';
import {createStrategy} from '../src/strategy/strategy-tracker-document.mjs';
const ROOT='https://whsmac.github.io/investlab-test-pages/',SITE=path.resolve('.'),owner='11111111-1111-4111-8111-111111111111';
const date='2025-01-02',later='2025-01-03';
const stock=(id,date,type,symbol,qty,price,created)=>({id,accountId:'a',date,type,symbol,qty,price,...(type==='OPEN'?{}:{feeUsd:0}),currency:'USD',created});
const cash=(id,date,amount,created)=>({id,accountId:'a',date,type:'DEPOSIT',amount,currency:'USD',created});
const initial={version:1,accounts:[{id:'a',name:'Synthetic A',type:'일반'}],watchlist:[],entries:[stock('open',date,'OPEN','AAA',10,100,1),stock('other',date,'OPEN','BBB',3,50,2),stock('sell',date,'SELL','AAA',10,100,3),stock('buy',date,'BUY','CCC',20,50,4)]};
const origin=deriveActualOpening(initial,'a',date,['sell','buy']);
const strategy={...createStrategy({id:'s',name:'Synthetic strategy',accountId:'a',target:{...origin.target,mode:'direct',value:12},baseline:origin.baseline,assets:origin.assets,ledger:initial,startedAt:date+'T00:00:00Z'}),actualOrigin:origin.origin};
const ledger={...initial,entries:[...initial.entries,cash('fund',later,100,5),stock('exit',later,'SELL','CCC',20,55,6),stock('next',later,'BUY','BBB',10,50,7)]};
// Account has outside-strategy cash, so its ledger is valid even when the
// purchase is manually recorded before the sale. Strategy cash starts at zero.
const manualInitial={...initial,entries:[cash('outside',date,500,0),...initial.entries]};
const manualStrategy={...createStrategy({id:'s',name:'Synthetic strategy',accountId:'a',target:{...origin.target,mode:'direct',value:12},baseline:origin.baseline,assets:origin.assets,ledger:manualInitial,startedAt:date+'T00:00:00Z'}),actualOrigin:origin.origin};
const manualLedger={...ledger,entries:[...manualInitial.entries,...ledger.entries.slice(initial.entries.length).map(e=>e.id==='next'?{...e,created:4}:e)]};

function mock(f){
 window.__fixture=f;f.writes=0;
 window.supabase={createClient:()=>({auth:{getUser:async()=>({data:{user:{id:f.owner}}})},from:table=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:table==='investlab_pilot_ledger_documents'?{payload:f.ledger,updated_at:'2025-01-04T00:00:00Z'}:table==='investlab_strategy_tracker_documents'?{revision:f.revision,payload:f.doc,updated_at:'2025-01-04T00:00:00Z'}:null})})})}),rpc:async(name,args)=>{
 if(name==='claim_investlab_personal_quotes_v1')return {error:{message:'offline fixture'}};
 if(name!=='save_investlab_tracker_v1'||args.expected_revision!==f.revision||args.expected_ledger_stamp!=='2025-01-04T00:00:00Z')return {error:{message:'conflict'}};
 f.writes++;f.revision++;f.doc=structuredClone(args.new_payload);return {data:{revision:f.revision,payload:f.doc,updated_at:'2025-01-05T00:00:00Z'}};
 }})};
}
async function route(context,fixture){
 await context.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:'('+mock.toString()+')('+JSON.stringify(fixture)+')'});
 if(!u.href.startsWith(ROOT))return r.abort();
 const dest=path.resolve(SITE,decodeURIComponent(u.pathname.slice(new URL(ROOT).pathname.length)));
 if(!dest.startsWith(SITE+path.sep))return r.abort();
 try{return await r.fulfill({body:await readFile(dest),contentType:({'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'})[path.extname(dest)]||'text/plain'});}catch{return r.fulfill({status:404,body:'not found'});}
 });
}
test('actual tracker page: bulk selection, stale pre-sale position, review, mock save, no duplicates on desktop/mobile',async()=>{
 const browser=await chromium.launch();
 try{for(const width of [1280,390]){
 const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
 try{
 await context.addInitScript(()=>localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_synthetic'})));
 await route(context,{owner,ledger:manualLedger,doc:{version:1,strategies:[manualStrategy]},revision:1});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(ROOT+'investment-strategy-tracker.html');await page.locator('#status').getByText(/서버 거래 기록 확인 완료/).waitFor({timeout:20000});
 assert.match(await page.locator('#unallocatedCount').innerText(),/3건/);
 assert.equal(await page.locator('#tradeDetails').evaluate(e=>e.open),true);assert.equal(await page.locator('#tradeActions').isHidden(),true);assert.match(await page.locator('#tradeMismatch').innerText(),/보유량 초과: CCC/);await page.locator('#batchAll').check();assert.match(await page.locator('#saveAllocations').innerText(),/선택 3건/);assert.match(await page.locator('#unallocatedCount').innerText(),/3건/);
 await page.locator('#batchChanges').waitFor({state:'visible'});assert.equal(await page.locator('#tradeActions').isVisible(),true);
 assert.match(await page.locator('#batchChangeRows').innerText(),/CCC 주식\s+20\s+0/);
 assert.match(await page.locator('#batchChangeRows').innerText(),/BBB 주식\s+0\s+10/);
 assert.match(await page.locator('#batchChangeRows').innerText(),/USD 현금\s+0\s+700/);
 assert.equal(await page.locator('#executionRows tr').count(),2);
  assert.equal(await page.locator('#executionDetails').evaluate(e=>e.open),false);assert.equal(await page.locator('#executionRows').isHidden(),true);assert.equal(await page.locator('#executionCount').innerText(),'2건');
  await page.locator('#executionDetails > summary').click();assert.equal(await page.locator('#executionRows').isVisible(),true);
  await page.locator('#executionDetails > summary').click();assert.equal(await page.locator('#executionRows').isHidden(),true);
 assert.equal(await page.evaluate(()=>window.__fixture.writes),0);
 await page.locator('#saveAllocations').click();await page.locator('#saveStatus').getByText(/서버 저장 완료/).waitFor();
 assert.equal(await page.evaluate(()=>window.__fixture.writes),1);
 assert.deepEqual(await page.evaluate(()=>window.__fixture.ledger),manualLedger);
 assert.equal(await page.evaluate(()=>window.__fixture.doc.strategies[0].allocations.length),3);
 assert.match(await page.locator('#unallocatedCount').innerText(),/0건/);
 assert.equal(await page.locator('#executionCount').innerText(),'5건');
  await page.locator('#executionDetails > summary').click();assert.equal(await page.locator('#executionRows').isVisible(),true);
  assert.match(await page.locator('#executionNote').innerText(),/후속 3건 \(미저장 0건\)/);
 assert.equal(await page.locator('#executionRows input[data-exclude-id]').count(),3);
 await page.locator('[data-exclude-id="exit"]').check();await page.locator('#excludeTrades').click();assert.match(await page.locator('#excludeStatus').innerText(),/제외할 수 없습니다/);assert.equal(await page.evaluate(()=>window.__fixture.writes),1);await page.locator('[data-exclude-id="exit"]').uncheck();
 await page.locator('[data-exclude-id="fund"]').check();await page.locator('#excludeTrades').click();await page.locator('#excludeStatus').getByText(/1건 제외 완료/).waitFor();assert.equal(await page.evaluate(()=>window.__fixture.writes),2);assert.deepEqual(await page.evaluate(()=>window.__fixture.ledger),manualLedger);assert.equal(await page.evaluate(()=>window.__fixture.doc.strategies[0].allocations.length),2);assert.match(await page.locator('#unallocatedCount').innerText(),/1건/);
 await page.locator('#batchAll').check();await page.locator('#saveAllocations').click();await page.locator('#batchStatus').getByText(/1건 전략에 반영 완료/).waitFor();assert.equal(await page.evaluate(()=>window.__fixture.writes),3);assert.equal(await page.evaluate(()=>window.__fixture.doc.strategies[0].allocations.length),3);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 assert.deepEqual(errors,[]);
 }finally{await context.close();}
 }}finally{await browser.close();}
});
test('actual allocation markup with synthetic quantities at mobile widths',async()=>{
 const html=await readFile('my-portfolio.html','utf8'),start=html.lastIndexOf('<section',html.indexOf('id="allocationChart"')),end=html.indexOf('</section>',html.indexOf('id="allocationChart"'))+10;
 assert.ok(start>=0&&end>start);
 const browser=await chromium.launch();
 try{for(const width of [390,320]){
 const ctx=await browser.newContext({viewport:{width,height:844}});try{
 await route(ctx,{});
 const p=await ctx.newPage();
 const script='import {buildPortfolioAllocation,renderPortfolioAllocation} from "./src/ui/pilot-portfolio-allocation.mjs";const data='+JSON.stringify(ledger)+';const prices=new Map([["BBB",{close:50,currency:"USD"}]]);const go=()=>renderPortfolioAllocation(buildPortfolioAllocation({data,prices,fx:1300,selected:"ALL"}),{chart:document.querySelector("#allocationChart"),legend:document.querySelector("#allocationLegend"),status:document.querySelector("#allocationStatus"),title:document.querySelector("#allocationAccount")});go();';
 await ctx.route(ROOT+'allocation-fixture.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+html.slice(html.indexOf('<style>'),html.indexOf('</head>'))+'<main class="wrap">'+html.slice(start,end)+'</main><script type="module">'+script+'</script>'}));
 await p.goto(ROOT+'allocation-fixture.html');await p.locator('#allocationLegend .allocation-quantity').getByText('13주').waitFor();
 assert.equal(await p.locator('#allocationLegend .allocation-item').first().evaluate(e=>{const a=e.querySelector('.allocation-name').getBoundingClientRect(),b=e.querySelector('.allocation-quantity').getBoundingClientRect();return Math.abs(a.top-b.top)<6&&b.left>=a.right-1;}),true);
 assert.match(await p.locator('#allocationLegend').innerText(),/USD 700/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }finally{await ctx.close();}
 }}finally{await browser.close();}
});

test('both charts use available width and nonoverlapping date labels at desktop/mobile and after resize',async()=>{
 const browser=await chromium.launch();try{
 const ctx=await browser.newContext({viewport:{width:1280,height:850}});
 try{await route(ctx,{});
 const p=await ctx.newPage();
 const script='import {drawTrackerChart} from "./src/ui/pilot-tracker-chart.mjs";const rows=[{date:"실제 체결",v:37152},{date:"2026-11-27",v:38000},...Array.from({length:9},(_,i)=>({date:"2026-12-"+String(i+1).padStart(2,"0"),v:39000+i*100})),{date:"현재(종가)",v:40000}];for(const id of ["cashChart","symbolChart"])drawTrackerChart(document.getElementById(id),rows,[{key:"v",label:"fixture"}]);';
 await ctx.route(ROOT+'chart-fixture.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:10px}main{max-width:1150px;margin:auto}section{padding:12px}</style><main><section id="cashChart"></section><section id="symbolChart"></section></main><script type="module">'+script+'</script>'}));
 await p.goto(ROOT+'chart-fixture.html');
 for(const width of [1280,390,320,1024]){
  await p.setViewportSize({width,height:850});
  await p.waitForFunction(()=>['cashChart','symbolChart'].every(id=>{const e=document.getElementById(id),s=e.querySelector('svg');return s&&Math.abs(s.viewBox.baseVal.width-e.clientWidth)<3;}));
  for(const id of ['cashChart','symbolChart']){
   const result=await p.locator('#'+id).evaluate(root=>{const svg=root.querySelector('svg'),labels=[...svg.querySelectorAll('[data-axis-label="x"]')],rects=labels.map(n=>n.getBoundingClientRect());return {width:svg.getBoundingClientRect().width,root:root.clientWidth,labels:labels.map(n=>n.textContent),noOverlap:rects.every((r,i)=>i===0||rects[i-1].right+2<=r.left)};});
   assert.ok(result.width>=result.root-25);assert.equal(result.labels.at(-1),'현재');assert.equal(result.noOverlap,true);
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 }
 }finally{await ctx.close();}
 }finally{await browser.close();}
});

test('actual portfolio research panel joins only local holdings and clears historical or empty scope',async()=>{
 const html=await readFile('my-portfolio.html','utf8'),start=html.lastIndexOf('<section',html.indexOf('id="portfolioResearch"')),end=html.indexOf('</section>',start)+10;
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await route(c,{});
 const script='import {renderPortfolioResearch} from "./src/ui/pilot-portfolio-research.mjs";const input={allocation:{complete:true,total:300,rows:[{kind:"security",ticker:"USD",percentage:66.6667},{kind:"cash",percentage:33.3333}]},holdings:[{symbol:"USD"}]};window.draw=(opts={})=>renderPortfolioResearch({...input,...opts,redraw:()=>window.draw(opts)});window.draw();';
 await c.route(ROOT+'portfolio-research-fixture.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+html.slice(html.indexOf('<style>'),html.indexOf('</head>'))+'<main class="wrap">'+html.slice(start,end)+'</main><script type="module">'+script+'</script>'}));
 const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));await p.goto(ROOT+'portfolio-research-fixture.html');await p.locator('#portfolioResearchRows tr').waitFor();
 assert.equal(await p.locator('#portfolioResearchRows tr').count(),1);assert.match(await p.locator('#portfolioResearchRows').innerText(),/USD/);assert.match(await p.locator('#portfolioResearchCoverage').innerText(),/66.7%/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.evaluate(()=>window.draw({asOf:'2025-01-01'}));assert.equal(await p.locator('#portfolioResearch').isHidden(),true);assert.equal(await p.locator('#portfolioResearchRows tr').count(),0);
 await p.evaluate(()=>window.draw({holdings:[]}));assert.equal(await p.locator('#portfolioResearchRows tr').count(),0);
 }finally{await c.close();}
 }}finally{await b.close();}
});

test('authenticated full portfolio: chart selection follows account scope; retired risk UI absent; logout clears view',async()=>{
 const b=await chromium.launch();try{
 const c=await b.newContext({viewport:{width:390,height:850},serviceWorkers:'block'});
 try{
 const scoped={version:1,accounts:[{id:'a',name:'Synthetic A',type:'일반'},{id:'b',name:'Synthetic B',type:'일반'}],watchlist:[],entries:[stock('a-open',date,'OPEN','USD',2,100,1),{...stock('b-open',date,'OPEN','ZZZ',3,50,2),accountId:'b'},cash('cash',date,100,3)]};
 await c.addInitScript(()=>localStorage.setItem('investlab_shared_data_connection_v1',JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_synthetic'})));
 await route(c,{owner,ledger:scoped,doc:{version:1,strategies:[]},revision:1});
 const p=await c.newPage(),researchRequests=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(r.url().includes('/research/research-summary.json'))researchRequests.push({url:r.url(),method:r.method(),authorization:r.headers().authorization});});
 await p.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
 await p.goto(ROOT+'my-portfolio.html');
 await p.locator('#portfolioPrivate').waitFor({state:'visible'});
 await p.locator('#holdingChartTicker option').last().waitFor({state:'attached',timeout:20000});
 assert.equal(await p.locator('#holdingChartTicker option').count(),2);
 assert.equal(await p.locator('#riskWorkspace').count(),0);
 await p.locator('#account').selectOption('b');assert.equal(await p.locator('#holdingChartTicker').inputValue(),'ZZZ');
 await p.locator('#account').selectOption('a');assert.equal(await p.locator('#holdingChartTicker').inputValue(),'USD');
 assert.equal(await p.evaluate(()=>window.__fixture.writes),0);
 assert.equal(researchRequests.length,0);
 await p.evaluate(()=>{window.__fixture.owner=null;window.dispatchEvent(new StorageEvent('storage',{key:'investlab_shared_data_auth_v1'}));});
 await p.locator('#portfolioPrivate').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }finally{await b.close();}
});

test('portfolio stress panel: scenarios, per-ticker override, cash, account reset and mobile layout',async()=>{
 const html=await readFile('my-portfolio.html','utf8'),start=html.lastIndexOf('<section',html.indexOf('id="portfolioStress"')),end=html.indexOf('</section>',start)+10;
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await route(c,{});
 const script='import {renderPortfolioStress} from "./src/ui/pilot-portfolio-stress.mjs";const input={allocation:{complete:true,mode:"USD",total:1000,rows:[{kind:"security",ticker:"USD",amount:400},{kind:"security",ticker:"TSLA",amount:300},{kind:"cash",amount:300}]},holdings:[{symbol:"USD"},{symbol:"TSLA"}],selected:"ALL"};window.draw=(opts={})=>renderPortfolioStress({...input,...opts});window.draw();';
 await c.route(ROOT+'stress-fixture.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+html.slice(html.indexOf('<style>'),html.indexOf('</head>'))+'<main class="wrap">'+html.slice(start,end)+'</main><script type="module">'+script+'</script>'}));
 const p=await c.newPage();await p.goto(ROOT+'stress-fixture.html');await p.locator('#stressRows tr').last().waitFor();
 assert.equal(await p.locator('#stressAfter').innerText(),'USD 930');
 assert.equal(await p.locator('#stressPresets tr').count(),4);
 await p.locator('#stressCommon').fill('-20');await p.locator('#stressCommon').press('Tab');assert.equal(await p.locator('#stressAfter').innerText(),'USD 860');
 await p.locator('[data-ticker="USD"]').fill('-50');await p.locator('[data-ticker="USD"]').press('Tab');assert.equal(await p.locator('#stressAfter').innerText(),'USD 740');
 await p.locator('#stressLossLimit').fill('20');await p.locator('#stressLossLimit').press('Tab');assert.match(await p.locator('#stressBudgetStatus').innerText(),/한도 초과 USD 60/);assert.equal(await p.locator('#stressContributors tr').count(),2);
 await p.locator('#stressLossLimit').fill('26');await p.locator('#stressLossLimit').press('Tab');assert.match(await p.locator('#stressBudgetStatus').innerText(),/한도 잔여 USD 0/);
 assert.match(await p.locator('#stressRows tr').last().innerText(),/현금.*USD 300.*0.0%.*USD 300/s);
 await p.evaluate(()=>window.draw({selected:'a'}));assert.equal(await p.locator('#stressAfter').innerText(),'USD 930');assert.equal(await p.locator('#stressLossLimit').inputValue(),'');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.evaluate(()=>window.draw({asOf:'2025-01-01'}));assert.equal(await p.locator('#portfolioStress').isHidden(),true);assert.equal(await p.locator('#stressRows tr').count(),0);
 }finally{await c.close();}
 }}finally{await b.close();}
});

test('historical risk page: complete source, correlations, missing data and account reset on desktop/mobile',async()=>{
 const html=await readFile('my-portfolio.html','utf8'),start=html.lastIndexOf('<section',html.indexOf('id="historicalRisk"')),end=html.indexOf('</section>',start)+10;
 const dates=[];let d=new Date('2026-08-24T00:00:00Z');
 while(d.toISOString().slice(0,10)<='2026-12-04'){if(![0,6].includes(d.getUTCDay()))dates.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+1);}
 const levels=dates.map((date,i)=>({date,close:100*Math.exp(.003*i+.04*Math.sin(i/3))}));
 const observations=['NDX','SPX'].flatMap(k=>levels.map(r=>({ticker:k,source_symbol:k==='NDX'?'^NDX':'^GSPC',date:r.date,close:String(r.close),unit:'index_points',currency:'USD',price_basis:'index_close'})));
 const index={mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,row_count:observations.length,observations};
 const feed={format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / Federal Reserve H.10 DEXKOUS',database_writes:0,rows:['TSLA','TQQQ'].flatMap(k=>levels.map(r=>({ticker:k,...r,as_traded_close:r.close,split_factor:1})))};
 const b=await chromium.launch();try{for(const width of [1280,390,320]){
 const c=await b.newContext({viewport:{width,height:850}});try{
 await route(c,{});
 await c.route(ROOT+'data/market-index-benchmarks.json',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(index)}));
 await c.route(ROOT+'data/portfolio-public-history.json',r=>r.fulfill({contentType:'application/json',body:JSON.stringify(feed)}));
 const script='import {renderHistoricalPortfolioRisk} from "./src/ui/pilot-historical-portfolio-risk.mjs";const input={allocation:{complete:true,mode:"USD",total:1000,rows:[{kind:"security",ticker:"TSLA",amount:400},{kind:"security",ticker:"TQQQ",amount:300},{kind:"cash",amount:300}]},holdings:[{symbol:"TSLA",qty:4},{symbol:"TQQQ",qty:3}],selected:"ALL"};window.draw=(opts={})=>renderHistoricalPortfolioRisk({...input,...opts});window.draw();';
 await c.route(ROOT+'historical-risk-fixture.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+html.slice(html.indexOf('<style>'),html.indexOf('</head>'))+'<main class="wrap">'+html.slice(start,end)+'</main><script type="module">'+script+'</script>'}));
 const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));await p.goto(ROOT+'historical-risk-fixture.html');await p.locator('#historicalRiskPeriod').selectOption('60');await p.locator('#historicalRiskRun').click();
 await p.locator('#historicalRiskResult').waitFor({state:'visible'});assert.equal(await p.locator('#historicalRiskInitial').innerText(),'USD 1,000');assert.match(await p.locator('#historicalRiskInfo').innerText(),/60거래일/);assert.equal(await p.locator('#historicalRiskCorrRows tr').count(),2);assert.match(await p.locator('#historicalRiskCorrRows').innerText(),/1.00/);assert.equal(await p.locator('#historicalRiskChart svg').count(),1);
 await p.evaluate(()=>window.draw({allocation:{complete:true,mode:'USD',total:1100,rows:[{kind:'security',ticker:'TSLA',amount:500},{kind:'security',ticker:'TQQQ',amount:300},{kind:'cash',amount:300}]}}));
 assert.equal(await p.locator('#historicalRiskResult').isHidden(),true);assert.match(await p.locator('#historicalRiskStatus').innerText(),/기준 평가액 변경/);
 await p.locator('#historicalRiskRun').click();await p.locator('#historicalRiskResult').waitFor({state:'visible'});assert.equal(await p.locator('#historicalRiskInitial').innerText(),'USD 1,100');
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+4),false);
 await p.evaluate(()=>window.draw({selected:'a',allocation:{complete:true,mode:'USD',total:1000,rows:[{kind:'security',ticker:'ZZZ',amount:1000}]},holdings:[{symbol:'ZZZ',qty:10}]}));assert.equal(await p.locator('#historicalRiskResult').isHidden(),true);
 await p.locator('#historicalRiskRun').click();await p.locator('#historicalRiskStatus').getByText(/확인 불가: ZZZ/).waitFor();
 assert.equal(await p.locator('#historicalRiskResult').isHidden(),true);
 await p.evaluate(()=>window.draw({asOf:'2025-01-01'}));assert.equal(await p.locator('#historicalRisk').isHidden(),true);assert.equal(await p.locator('#historicalRiskChart svg').count(),0);assert.deepEqual(errors,[]);
 }finally{await c.close();}
 }}finally{await b.close();}
});
