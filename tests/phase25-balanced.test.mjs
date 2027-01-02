import {trackerReference} from '../src/phase25/tracker-references.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {inputRoutes,routeCsv,routeComparison} from '../src/phase25/input-routes.mjs';
import {weigh,trackerDefinitions,yieldPairReader} from '../src/phase25/tracker-model.mjs';
import {forecast,readForecast} from '../src/analysis/phase25-market-forecast.mjs';

const date=i=>new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10);
const matches=Array.from({length:20},(_,i)=>({end:date(i+1)}));
function series(id,flip=false){
 const def=trackerDefinitions.find(d=>d.id===id);
 return {...def,status:'정상',estimated:false,rows:Array.from({length:30},(_,i)=>({
  date:date(i),value:flip&&i===29?100:200+i,source:id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':'test'
 }))};
}
test('v2 counts an axis once even when multiple series align',()=>{
 const items=new Map([['sp500',series('sp500')],['nasdaq100',series('nasdaq100')],['us10y',series('us10y',true)]]);
 const coverage=weigh(items,matches,date(29),true);
 assert.equal(coverage.groups,2);
 assert.ok(coverage.weights.every(w=>w===1));
 assert.ok(weigh(items,matches,date(29)).weights.every(w=>w>1));
 assert.equal(coverage.used.length+coverage.excluded.length,47);
});
test('v2 uses only same-source H.10, never relabels Yahoo or extends past age limit',()=>{
 const fx=series('usdkrw');
 fx.rows.push({date:date(30),value:1,source:'Yahoo Finance KRW=X'});
 const items=new Map([[fx.id,fx]]);
 assert.equal(weigh(items,matches,date(30)).used.length,0);
 const {used}=weigh(items,matches,date(30),true);
 assert.equal(used[0].date,date(29));
 assert.equal(used[0].previousDate,date(28));
 assert.equal(used[0].source,'Federal Reserve H.10 DEXKOUS');
 assert.equal(weigh(items,matches,date(35),true).used.length,0);
 assert.equal(fx.rows.length,31);
});
test('v2 defers on single-axis inputs even when there are many matches',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:date(i),close:100+i/100}));
 const items=new Map(['sp500','nasdaq100'].map(id=>[id,{...series(id),rows:rows.map(r=>({date:r.date,value:r.close}))}]));
 const result=forecast(rows,'balanced',items);
 assert.equal(result.coverage.used.length,2);
 assert.equal(result.estimates.length,0);
 const held=forecast(rows,'consensus',items);
 assert.match(held.coverage.hold,/최소 2개 축/);
 assert.equal(held.estimates.length,0);
 const routes=inputRoutes(held.coverage,false,{inputIssues:{wti:'시세 파일 미게시'}},date(1249));
 assert.equal(routes.length,47);
 assert.ok(routes.every(r=>!r.input&&r.role==='미사용'&&r.reason.includes(held.coverage.hold)));
 assert.match(routes.find(r=>r.route.id==='wti').reason,/시세 파일 미게시/);
 assert.match(forecast(rows.slice(0,30),'consensus',items).coverage.hold,/지수 거래 이력 부족/);
 assert.throws(()=>forecast(rows,'invalid'));
});
test('withholds multiple unconfirmed futures rows while resolving one response per file',async()=>{
 const observations=['NDX','SPX'].flatMap(ticker=>Array.from({length:30},(_,i)=>({
  date:date(i),close:100+i,ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',unit:'index_points',currency:'USD',price_basis:'index_close'
 })));
 const base={source:'Yahoo Finance',database_writes:0,writes_performed:0};
 const urls=[];
 const fetcher=async url=>{
  urls.push(url);
  if(url.endsWith('benchmarks.json'))return Response.json({...base,observations,row_count:60,mode:'BENCHMARK_REVIEW_ONLY'});
  if(url.endsWith('public-review.json'))return Response.json({...base,mode:'MARKET_TRENDS_REVIEW_ONLY',row_count:3,generated_on:date(28),
   observations:[27,28,29].map(i=>({trading_date:date(i),ticker:'CL=F',source_symbol:'CL=F',currency:'USD',price_basis:'unadjusted_close',close_price:80,provisional:i>=28}))});
  throw Error('missing');
 };
 const {items,inputIssues}=await readForecast({context:true,today:new Date(date(30)),origin:'http://127.0.0.1:8765/market-forecast.html',fetcher});
 assert.match(inputIssues.usdkrw,/H.10/);
 assert.match(inputIssues.us10y,/관측 없음/);
 assert.equal(inputIssues.wti,undefined);
 assert.deepEqual(items.get('wti').rows.map(r=>r.date),[date(27)]);
 assert.equal(urls.length,4);assert.equal(new Set(urls).size,4);
});

test('H.10 keeps its observation while the same-day Yahoo quote remains visible only as a reference',async()=>{
 const {loadExistingFx}=await import('../src/market/load-published-portfolio-history.mjs');
 const {publicInputIssues}=await import('../src/phase25/public-inputs.mjs');
 const source='Federal Reserve H.10 DEXKOUS';
 const input={date:date(1),source,fields:[1300]};
 const opts={origin:'https://whsmac.github.io/investlab-test-pages/',today:new Date(date(5))};
 const row=(i,close)=>({ticker:'USDKRW',date:date(i),close});
 const {reportedClose}=await import('../src/phase25/public-inputs.mjs');
 const read=(rows,primary=row(1,1300))=>loadExistingFx({...opts,acceptClose:reportedClose,fetcher:async url=>Response.json(url.endsWith('recent-usdkrw-history.json')?
  {format:'PILOT_RECENT_FX_V1',source:'Yahoo Finance KRW=X',database_writes:0,rows}:
  {format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / '+source,database_writes:0,rows:[primary]})});
 const fx=await read([row(3,1320),row(1,1305),row(2,1310)]);
 assert.equal(fx.rows[0].close,1300);
 const ref=trackerReference('usdkrw',input,fx,date(2));
 assert.equal(ref.display,'1310.00 KRW/USD');
 assert.match(ref.note,/1300.00 .*1305.00/);
 assert.equal(trackerReference('usdkrw',input,fx,date(1)).date,date(1));
 const tagged=await read([{...row(2,1310),source_symbol:'KRW=X'}],{...row(1,1300),source_symbol:'DEXKOUS'});
 assert.deepEqual(tagged.rows.map(r=>r.close),[1300,1310]);
 const wrongPrimary=await read([row(2,1310)],{...row(1,1300),source_symbol:'KRW=X'});
 assert.equal(wrongPrimary.unconfirmed,true);
 assert.deepEqual(wrongPrimary.rows.map(r=>r.close),[1310]);
 const wrongFallback=await read([{...row(2,1310),source_symbol:'DEXKOUS'}]);
 assert.equal(wrongFallback.fallbackFailed,true);
 assert.deepEqual(wrongFallback.rows.map(r=>r.close),[1300]);
 const mixed=await read([row(2,1310)],{...row(1,1300),source:'other'});
 assert.equal(mixed.unconfirmed,true);
 assert.deepEqual(mixed.rows.map(r=>r.source),['Yahoo Finance KRW=X']);
 const mislabeled=await read([{...row(2,1310),source}]);
 assert.equal(mislabeled.fallbackFailed,true);
 assert.deepEqual(mislabeled.rows.map(r=>r.source),[source]);
 const bad=await read([row(1,1305),row(1,1306)]);
 assert.equal(trackerReference('usdkrw',input,bad,date(2)),null);
 assert.match(publicInputIssues(null,bad).usdkrw,/보조 환율/);
});

test('v3 raw window check retains missing pairs as neutral and detects shifted weights',async()=>{
 const {verifyConsensusWindows}=await import('../scripts/phase25-tracker-audit.mjs');
 const observations=[1,2,10].map(i=>({ticker:'NDX',date:date(i),close:100+i}));
 const files=new Map([['market-index-benchmarks',{observations}]]);
 const used=[{id:'nasdaq100',group:'index',signs:[1],comparable:1}];
 const check=weights=>verifyConsensusWindows({cases:[2,10].map(i=>({end:date(i)})),
  coverage:{weights,used,groups:1}},files);
 assert.equal(check([1.5,1]),2);
 assert.throws(()=>check([1,1.5]),/가중치/);
 used[0].windows={total:2,short:1,discontinuous:0,stale:0};
 assert.throws(()=>check([1.5,1]),/제외 사유/);
 used[0].windows={total:2,short:0,discontinuous:1,stale:0};
 assert.equal(check([1.5,1]),2);
 observations[0].close=' ';
 assert.throws(()=>check([1.5,1]),/원행/);
 observations[0].close=101;
 observations.push(observations[1]);
 assert.throws(()=>check([1.5,1]),/중복/);
});

test('the v3 audit rejects skipped, duplicate or mismatched source observations',async()=>{
 const {verifyPublishedPair}=await import('../scripts/phase25-tracker-audit.mjs');
 const observations=[1,2].map(i=>({ticker:'NDX',date:date(i),close:String(100+i)}));
 const files=new Map([['market-index-benchmarks',{observations}]]);
 const row={id:'nasdaq100',date:date(2),previousDate:date(1),source:trackerDefinitions.find(d=>d.id==='nasdaq100').binding.source,estimated:false,fields:[102],signs:[1]};
 const check=changes=>verifyPublishedPair({...row,...changes},files,date(3));
 assert.equal(check().previousValue,101);
 assert.throws(()=>verifyPublishedPair(row,files,date(8)),/불일치/);
 assert.throws(()=>check({previousValue:100}),/불일치/);
 assert.throws(()=>check({fields:[103]}),/불일치/);
 assert.throws(()=>check({signs:[-1]}),/불일치/);
 assert.throws(()=>check({source:'Other'}),/불일치/);
 observations.push({ticker:'NDX',date:date(3),close:'103'});
 assert.throws(()=>check(),/불일치/);
 assert.equal(verifyPublishedPair(row,files,date(2)).previousValue,101);
 assert.throws(()=>check({date:date(3),fields:[103]}),/불일치/);
 observations.push(observations[0]);
 assert.throws(()=>check(),/원행/);
});

test('index outage leaves public references exportable without issuing a dated forecast',()=>{
 const coverage={used:[],excluded:[],hold:'게시 지수 확인 불가 · 전망 보류'};
 const routes=inputRoutes(coverage,false);
 const csv=routeCsv(routes,'','','');
 const rows=csv.trimEnd().split('\r\n').slice(1);
 assert.equal(rows.length,47);
 assert.ok(rows.every(line=>line.startsWith('"","","","')&&line.includes('게시 지수 확인 불가')&&line.split('","')[18]===''));
 const cpi=routes.find(r=>r.route.id==='cpi_headline');
 assert.equal(cpi.reference.date,'2026-11');
 assert.equal(cpi.reference.kind,'보고');
 assert.equal(routes.find(r=>r.route.id==='usdkrw').reference,null);
});

test('FX evidence compares only the two public H.10 dates and ignores later moves',()=>{
 const input={id:'usdkrw',source:'Federal Reserve H.10 DEXKOUS',unit:'KRW/USD',estimated:false,
  previousDate:date(1),previousValue:1339.2,date:date(2),fields:[1333.06],signs:[-1]};
 const quote=(day,value)=>({source:'Yahoo Finance KRW=X',date:date(day),value});
 const evidence=[quote(3,1400),quote(2,1336.25),quote(1,1336.33),quote(4,1500)];
 const read=(yahooEvidence,used=input)=>inputRoutes({used:[used],excluded:[]},true,{fx:{yahooEvidence}},date(3))
  .find(r=>r.route.id==='usdkrw').reference;
 const r=read(evidence);
 assert.equal(r.display,'1400.00 KRW/USD');
 assert.match(r.note,/1339[.]20 .*1336[.]33 .*1333[.]06 .*1336[.]25 .*H.10 하락 .*KRW=X 하락.*방향 계산 제외/);
 assert.match(read([...evidence.slice(0,2),quote(1,1300)]).note,/H.10 하락 .*KRW=X 상승/);
 assert.doesNotMatch(read(evidence.slice(0,2)).note,/반올림 전/);
 assert.doesNotMatch(read([...evidence,quote(1,1300)]).note,/반올림 전/);
 assert.doesNotMatch(read(evidence,{...input,private:true}).note,/1339|1333/);
 assert.equal(read([...evidence,quote(3,1401)]),null);
});

test('public direction uses the issued observation pair, not the later display quote',()=>{
 const original=Object.freeze({id:'usdkrw',source:'Federal Reserve H.10 DEXKOUS',
  previousDate:date(1),date:date(2),fields:[1300],signs:[-1],estimated:false,comparable:18,unit:'KRW/USD'});
 const fx={yahooEvidence:[{source:'Yahoo Finance KRW=X',date:date(3),value:1350}]};
 const rows=inputRoutes({used:[original],excluded:[]},true,{fx},date(3));
 const {input,reference}=rows.find(r=>r.route.id==='usdkrw');
 assert.match(input.description,/2026-01-02 → 2026-01-03 · 하락 · 과거 비교 가능 18건/);
 assert.equal(reference.display,'1350.00 KRW/USD');
 const csv=routeCsv(rows,'NDX',date(3),'v3');
 assert.ok(csv.includes(input.description)&&csv.includes(input.publicSourceUrl));
 const fxRow=csv.split('\r\n').find(line=>line.includes('"usdkrw"')).split('","');
 const hold=routeComparison({input,reference}).hold;
 assert.ok(hold&&fxRow[10].includes(hold)&&!fxRow[25].includes(hold));
 const pair=inputRoutes({used:[{...original,previousValue:1310}],excluded:[]},true,{fx},date(3));
 const line=routeCsv(pair,'NDX',date(3),'v3').split('\r\n').find(r=>r.includes('"usdkrw"')).split('","');
 assert.ok(line[10].includes('2026-01-02 대비 -10 KRW/USD'));
 assert.ok(!line[25].includes('2026-01-02 대비 -10 KRW/USD'));
 assert.equal(original.url,undefined);
 const other=inputRoutes({used:[{...original,source:'other'}],excluded:[]},true);
 assert.equal(other.find(r=>r.route.id==='usdkrw').input.publicSourceUrl,undefined);
});

test('public previous value stays on the same pair and FRED only checks the matching day',()=>{
 const id='nasdaq100',source=series(id).binding.source;
 const input={id,source,previousDate:'2026-12-28',previousValue:27924.630859375,date:'2026-12-29',
  fields:[27755.76953125],signs:[-1],estimated:false,unit:'지수 포인트'};
 const route=changes=>inputRoutes({used:[{...input,...changes}],excluded:[]},true,{},input.date).find(r=>r.route.id===id);
 const ref=route({});
 assert.equal(ref.input.changeLabel,'2026-12-28 대비 -168.86 지수 포인트');
 assert.equal(route({private:true}).input.changeLabel,undefined);
 assert.equal(route({previousValue:1}).input.changeLabel,undefined);
 assert.match(ref.input.description,/직전 보고값 27,924\.63 지수 포인트/);
 assert.match(ref.reference.comparisons.at(-1).detail,/모델 직전 보고값과 소수 둘째 자리 일치/);
 assert.equal(route({previousValue:27924.64}).reference.conflict,true);
 assert.doesNotMatch(route({previousDate:'2026-12-24'}).reference.comparisons.at(-1).detail,/모델 직전/);
 assert.equal(route({private:true}).input.description,undefined);
 assert.match(route({previousValue:27755.77}).input.description,/반올림 전 수치/);
});

test('ETF diagnostics stay empty without usable same-period prices',async()=>{
 const {etfCoverage,etfLines}=await import('../scripts/phase25-etf-coverage.mjs');
 assert.deepEqual(etfCoverage(null,null,new Date('2026-12-30')),[]);
 const trends={source:'Yahoo Finance',generatedOn:'2026-12-30',stale:new Set(),
  series:new Map([['AAPL',[{date:'2026-12-29',close:101}]]])};
 assert.deepEqual(etfLines(etfCoverage(trends,null,new Date('2026-12-30'))),[]);
});

test('v3 counts only historical pairs of the current source and report type',()=>{
 for(const change of [{source:'separate closing feed'},{estimated:true}]){
  const item=series('sp500'),items=new Map([[item.id,item]]);
  for(const row of item.rows.slice(0,5))Object.assign(row,change);
  const result=weigh(items,matches,date(29),true);
  assert.equal(result.used[0].comparable,15);
  assert.deepEqual(result.weights.slice(0,5),Array(5).fill(1));
  for(const row of item.rows.slice(5,11))Object.assign(row,change);
  assert.match(weigh(items,matches,date(29),true).excluded.find(v=>v.id===item.id).reason,/동일 출처/);
 }
});

test('a release later than the assumed availability day cannot enter historical matches',()=>{
 const item=series('sp500'),items=new Map([[item.id,item]]);
 for(const key of ['sourcePublishedOn','releaseDate','published','publishedOn']){
  item.rows[0][key]=date(1);
  assert.equal(weigh(items,matches,date(29),true).used.length,0);
  item.rows[0].availableOn=date(1);
  assert.equal(weigh(items,matches,date(29),true).used.length,1);
  delete item.rows[0][key];
  delete item.rows[0].availableOn;
 }
});

test('aae925fe joins exact ETF listings including the SKHY ADR without filling missing quotes',async()=>{
 const {secFilingView}=await import('../src/market/phase15-sec-annual.mjs');
 const {referenceSecPrices}=await import('../src/market/phase15-sec-price-reference.mjs');
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2026-12-31');
 const tiles=id=>supplementFilingPrices({...referenceSecPrices(secFilingView(id,{now}),null,'1m',{now}),
  baseline:'2026-11-27',priceDate:'2026-12-29'}).tiles;
 const qqq=tiles('QQQ'),soxx=tiles('SOXX');
 const asml=qqq.find(t=>t.ticker==='ASML');
 assert.ok(asml.mappingSourceUrl&&asml.baselinePriceSourceUrl&&Number.isFinite(asml.change));
 assert.equal(asml.change,soxx.find(t=>t.ticker==='ASML').change);
 assert.equal(qqq.find(t=>t.ticker==='SPCX').priceClose,154.50);
 const sk=soxx.find(t=>t.securityId==='CUSIP:78392B206');
 assert.deepEqual([sk.ticker,sk.baselineClose,sk.priceClose],['SKHY',119.50,117.32]);
 assert.equal(new URL(sk.mappingSourceUrl).hostname,'depositaryreceipts.citi.com');
 const partial={series:new Map([['SKHY',[{date:'2026-12-29',close:118}]]]),stale:new Set()};
 const base={...referenceSecPrices(secFilingView('SOXX',{now}),null,'1m',{now}),
  baseline:'2026-11-27',priceDate:'2026-12-29'};
 assert.equal(supplementFilingPrices(base,partial).tiles.find(t=>t.ticker==='SKHY').change,null);
 const preEvent=supplementFilingPrices({...referenceSecPrices(secFilingView('SPY',{now}),null,'1m',{now}),
  baseline:'2026-09-30',priceDate:'2026-12-29'}).tiles.find(t=>t.ticker==='SKYD');
 assert.equal(preEvent.change,null);
 const spy=tiles('SPY');
 for(const [before,after] of [['SATS','ECHO'],['PSKY','SKYD']]){
  const t=spy.find(t=>t.ticker===after);
  assert.equal(t.formerTicker,before);
  assert.ok(t.mappingSourceUrl&&Number.isFinite(t.change));
 }
 for(const [ticker,base,close] of [['RJF',165.15,152.78],['PHM',134.49,113.43]]){
  const row=spy.find(t=>t.ticker===ticker);
  assert.deepEqual([row.baselineClose,row.priceClose],[base,close]);
 }
 const excluded=spy.filter(t=>t.priceUnavailableReason);
 assert.equal(excluded.length,6);
 assert.ok(excluded.every(t=>t.priceUnavailableSourceUrl&&!Number.isFinite(t.change)));
 assert.equal(excluded.find(t=>t.line===596).priceUnavailableLabel,'공시 근거');
 const kvue=spy.find(t=>t.ticker==='KVUE');
 assert.match(kvue.priceUnavailableReason,/KMB/);
 assert.equal(kvue.change,null);
 const bny=spy.find(t=>t.ticker==='BNY');
 assert.deepEqual([bny.baselineClose,bny.priceClose],[149.66,141.84]);
 for(const fund of [spy,qqq]){
  const ended=fund.find(t=>t.priceUnavailableSourceUrl?.includes('ECA2026-710'));
  assert.match(ended.priceUnavailableSourceUrl,/ECA2026-710/);
  assert.equal(ended.change,null);
 }
 assert.equal(spy.find(t=>t.ticker==='PGR').priceClose,232.33);
 for(const ticker of ['MAR','CEG','APP','LITE','CSX','SNPS','MNST','CTAS','INTU','AEP','FAST','ABNB','HONA','PYPL','ADSK','EXC']){
  const close=spy.find(t=>t.ticker===ticker).priceClose;
  assert.ok(close>0);
  assert.equal(qqq.find(t=>t.ticker===ticker).priceClose,close);
 }
 for(const [fund,ticker,a,b] of [[soxx,'TSM',353.34,342.59],[spy,'HOOD',67.92,72.07],[spy,'UPS',112.63,115.86],[spy,'MRSH',218.04,215.53],[spy,'GM',85.20,90.62],
  [spy,'COIN',107.04,96.40],[spy,'WAT',460.88,485.47],[spy,'PCG',14.43,14.95],[qqq,'RKLB',50.88,53.67]]){
  const t=fund.find(t=>t.ticker===ticker);
  assert.deepEqual([t.baselineClose,t.priceClose],[a,b]);
 }
});

test('v3 retains verified H.10 history if only the optional Yahoo overlap is unavailable',async()=>{
 const {forecastFx,publicInputIssues}=await import('../src/phase25/public-inputs.mjs');
 const {adaptPhase1}=await import('../src/market/phase15-model.mjs');
 const rows=series('usdkrw').rows.map(({date,source,value})=>({date,source,close:1000+value}));
 const fx={rows,fallbackFailed:true,primaryFailed:false};
 const input=forecastFx(fx,date(30));
 const items=adaptPhase1({today:new Date(date(30)),fx:input});
 const used=weigh(items,matches,date(30),true).used;
 assert.equal(used.length,1);
 assert.equal(used[0].source,'Federal Reserve H.10 DEXKOUS');
 assert.equal(fx.fallbackFailed,true);
 assert.match(publicInputIssues(null,fx,input).usdkrw,/별도 판정/);
 assert.equal(weigh(items,matches,date(35),true).used.length,0);
 assert.equal(forecastFx({...fx,primaryFailed:true},date(30)),null);
 assert.equal(forecastFx({...fx,rows:[{...rows[0],source:'Yahoo Finance KRW=X'}]},date(30)),null);
 for(const patch of [{date:date(28)},{date:date(31)},{close:null},{close:0},{close:Infinity}]){
  const invalid={...fx,rows:[...rows.slice(0,-1),{...rows.at(-1),...patch}]};
  assert.equal(forecastFx(invalid,date(30)),null);
 }
});

test('Nasdaq NTM editions stay separate from daily model inputs and third-party estimates',()=>{
 const routes=inputRoutes({used:[],excluded:[]},false);
 for(const [id,count,jan] of [['sox_forward_pe',13,'25.53'],['nasdaq100_forward_pe',12,'24.65']]){
  const row=routes.find(r=>r.route.id===id);
  assert.ok(!row.input);
  const editions=row.reference.comparisons.filter(c=>c.url.startsWith('https://www.nasdaq.com/docs/'));
  assert.equal(editions.length,count);
  const sox=id==='sox_forward_pe';
  assert.ok(editions.every(c=>c.detail.includes(sox?'5년 평균':'10년 평균')));
  const feb=editions.find(c=>c.detail.startsWith('2026-02-04'));
  assert.ok(feb.detail.includes(sox?'24.18배':'24.16배'));
  if(!sox){
   const start=row.reference.comparisons.find(c=>c.detail.startsWith('2026-01-01'));
   assert.match(start.detail,/2026-08-28 발표.*거래일 종가 아님.*추정 25.60배/);
   const july=row.reference.comparisons.find(c=>c.detail.startsWith('2026-07-10'));
   assert.match(july.source,/Biweekly/);
   assert.match(july.detail,/발표일 미확인 .*24.70배 .*평균 미확인/);
  }
  const march=editions.find(c=>c.detail.startsWith('2026-03-05'));
  assert.ok(march.detail.includes('발표일 미확인')&&march.detail.includes(sox?'24.19배':'24.46배'));
  const june=editions.find(c=>c.detail.startsWith('2026-06-02'));
  assert.ok(june.detail.includes('발표일 미확인')&&june.detail.includes(sox?'28.13배':'24.96배'));
  assert.match(editions.at(-1).detail,/2026-01-20 기준 · 발표일 미확인/);
  assert.ok(editions.at(-1).detail.includes('추정 '+jan+'배'));
  if(id==='sox_forward_pe')assert.equal(editions.filter(c=>c.detail.includes('21.89배')).length,6);
 }
});

test('an eligibility flag cannot assign another published security to a tracker series',()=>{
 const item=series('sp500');
 item.modelEligible=true;
 item.rows.forEach(r=>r.availableOn=r.date);
 const items=new Map([[item.id,item]]);
 assert.equal(weigh(items,matches,date(29),true).used.length,1);
 for(const binding of [{symbol:'NDX'},{route:'market-trends'}]){
  items.set(item.id,{...item,binding:{...item.binding,...binding}});
  const result=weigh(items,matches,date(29),true);
  assert.equal(result.used.length,0);
  assert.equal(result.excluded.find(x=>x.id===item.id).reason,'게시 경로·종목 불일치');
 }
});

test('published input restrictions survive close projection and raw pair verification',async()=>{
 const {verifyPublishedPair}=await import('../scripts/phase25-tracker-audit.mjs');
 const {reportedClose}=await import('../src/phase25/public-inputs.mjs');
 const row={id:'sp500',source:series('sp500').binding.source,previousDate:date(1),date:date(2),
  estimated:false,fields:[102],signs:[1]};
 const observations=[1,2].map(i=>({ticker:'SPX',date:date(i),close:100+i}));
 const verify=data=>verifyPublishedPair(row,new Map([['market-index-benchmarks',data]]),date(2));
 assert.equal(verify({observations}).previousValue,101);
 assert.throws(()=>verify({observations,sourceUrl:'https://fred.stlouisfed.org/data/DGS2'}),/입력 제한/);
 for(const flag of [{private:true},{scope:'private-descriptive-only'},{alternativeDefinition:true},{curatedReport:true},{trackerFact:true},
   {historicalPointInTimeEligible:false},{modelEligible:false},{estimated:true},{provisional:true}]){
  assert.equal(reportedClose({...observations[0],...flag}),false);
  assert.throws(()=>verify({observations,...flag}),/입력 제한/);
  for(const n of [0,1])assert.throws(()=>verify({observations:observations.map((r,i)=>i===n?{...r,...flag}:r)}),/입력 제한/);
 }
});

test('explicit delayed close dates are not flattened into same-day public observations',async()=>{
 const {reportedClose}=await import('../src/phase25/public-inputs.mjs');
 const day='2026-12-29',next='2026-12-30';
 assert.equal(reportedClose({generated_on:next,observations:[]}),true);
 for(const quote of [{date:day},{trading_date:day}]){
  assert.equal(reportedClose({...quote,availableOn:day,publishedAt:day+'T16:00:00-05:00'}),true);
  assert.ok(reportedClose({...quote,publishedOn:day,published:day}));
  for(const boundary of [{publishedOn:'2026-12-28',releaseDate:day},{publishedAt:'2026-12-28T16:00:00Z'},
    {sourcePublishedOn:day,verifiedAvailableAt:'2026-12-28T15:00:00Z'},{availableOn:next},{sourcePublishedOn:next},{releaseDate:next},
    {publishedOn:next},{published:next},{publishedOn:'unknown'},{published:'2026-02-30'},
    {publishedOn:day,published:next},{sourcePublishedOn:day,publishedOn:next},
    {publishedAt:day+'T16:01:00-05:00'},{verifiedAvailableAt:day+'T21:30:00Z'},
    {publishedAt:day+'T20:30:00-05:00'},{verifiedAvailableAt:next+'T01:00:00Z'},
    {verifiedAvailableAt:'invalid'},{availableOn:'unknown'},{sourcePublishedOn:day,releaseDate:next}]){
   assert.equal(reportedClose({...quote,...boundary}),false);
  }
 }
});

test('an unknown or future market edition cannot confirm futures or suppress valid yields',async()=>{
 const {verifyPublishedPair}=await import('../scripts/phase25-tracker-audit.mjs');
 const today=new Date(date(30));
 const base={source:'Yahoo Finance',database_writes:0,writes_performed:0};
 const indices=['NDX','SPX'].flatMap(ticker=>Array.from({length:30},(_,i)=>({
  date:date(i),close:100+i,ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',unit:'index_points',currency:'USD',price_basis:'index_close'
 })));
 const observations=['CL=F','GC=F','^TNX'].flatMap(ticker=>[27,28,29].map(i=>({
  ticker,source_symbol:ticker,trading_date:date(i),close_price:i,currency:'USD',price_basis:'unadjusted_close'
 })));
 for(const generated_on of [undefined,'2026-02-30','invalid',date(31)]){
  const data={...base,mode:'MARKET_TRENDS_REVIEW_ONLY',row_count:observations.length,observations,generated_on};
  const fetcher=async url=>{
   if(url.endsWith('benchmarks.json'))return Response.json({...base,mode:'BENCHMARK_REVIEW_ONLY',row_count:indices.length,observations:indices});
   if(url.endsWith('public-review.json'))return Response.json(data);
   throw Error('missing');
  };
  const m=await readForecast({context:true,today,origin:'http://127.0.0.1:8765/market-forecast.html',fetcher});
  assert.equal(m.publication.marketDay,null);
  assert.equal(m.items.get('us10y').rows.length,3);
  assert.equal(m.items.get('wti').rows.length,0);
  assert.deepEqual(m.quotes.series.get('GC=F'),[]);
  assert.match(m.inputIssues.wti,/게시일 확인 불가/);
  assert.throws(()=>verifyPublishedPair({id:'wti'},new Map([['market-trends-public-review',data]]),date(29),today),/게시일/);
 }
});

test('v3 compares consistent units and methods without leaking contract metadata or looking ahead',()=>{
 const item=series('us10y');
 const run=()=>weigh(new Map([[item.id,item]]),matches,date(28),true);
 item.rows[29].basis='future version';
 assert.equal(run().used[0].comparable,matches.length);
 item.rows[28].unit='bp';
 assert.equal(run().used.length,0);
 delete item.rows[28].unit;
 item.rows[28].expiration='2030-12-31';
 assert.equal(run().used.length,0);
 item.rows[27].expiration=item.rows[28].expiration;
 assert.equal(run().used.length,1);
 assert.ok(!JSON.stringify(run()).includes('2030-12-31'));
 for(const row of item.rows.slice(0,15))row.basis='older method';
 assert.equal(run().used.length,0);
});

test('1.5 secondary close reports and unfinished GPU quotes stay separate',async()=>{
 assert.match(trackerReference('cnn_fear_greed').comparisons.at(-1).detail,/12-29 49점 .*공식 종가 미확인/);
 assert.match(trackerReference('gpu_price').comparisons.at(-1).detail,/월중 호가 추정 .*42,324 USD .*체결가 및 완결 월과 분리/);
});

test('direct monthly and weekly pairs cannot skip a period inside the age limit',()=>{
 for(const [id,step] of [['m2',0],['tga',7]]){
  const item=series(id);
  item.modelEligible=true;
  for(const [i,row] of item.rows.entries()){
   row.date=step?date(step*i):new Date(Date.UTC(2024,i,1)).toISOString().slice(0,10);
   row.availableOn=row.date;
  }
  const cases=item.rows.slice(1,21).map(r=>({end:r.date}));
  const run=()=>weigh(new Map([[id,item]]),cases,item.rows.at(-1).date,true).used;
  assert.equal(run().length,1);
  item.rows.splice(9,1);
  assert.equal(run()[0].comparable,19);
  item.rows.splice(-2,1);
  assert.equal(run().length,0);
 }
});

test('v3 never reads inflation index levels as percentage rates',()=>{
 const item={...series('cpi_core'),modelEligible:true};
 const reason=()=>weigh(new Map([[item.id,item]]),matches,date(28),true).excluded.find(r=>r.id===item.id)?.reason;
 item.valueBasis='monthly-index-level';
 assert.match(reason(),/지수 수준/);
 delete item.valueBasis;
 item.rows[0].valueBasis='monthly-index-level';
 assert.match(reason(),/지수 수준/);
});

test('sector review separates incomplete prices and excludes classifications dated after close',async()=>{
 const {sectorReview}=await import('../scripts/phase25-etf-coverage.mjs');
 const view={compositionScope:'sec-filing',priceMode:'latest-common',date:'2026-09-30',
  baseline:'2026-11-27',priceDate:'2026-12-29',tiles:[{ticker:'MSTR',category:'equity',
   weight:3,change:10,baselineClose:100,priceClose:110}]};
 const tech=()=>sectorReview('QQQ',null,'1m',view).rows.find(r=>r.code==='기술');
 assert.equal(tech().basis,'filing-estimate');
 assert.equal(tech().change,10);
 view.tiles.push({ticker:'AAPL',category:'equity',weight:1,change:null});
 assert.equal(tech().change,null);
 assert.equal(sectorReview('QQQ',null,'1m',{...view,priceDate:'2026-11-29'}),null);
});

test('CNN corroboration uses the report day separately without duplicating a close',()=>{
 const row=inputRoutes({used:[],excluded:[]},false).find(r=>r.route.id==='cnn_fear_greed');
 assert.ok(!row.input);
 const reports=row.reference.comparisons.filter(r=>r.source.startsWith('Benzinga'));
 assert.equal(reports.length,143);
 assert.equal(new Set(reports.map(r=>r.detail.slice(0,10))).size,143);
 assert.match(row.reference.note,/정수 반올림 일치 38\/141.*결합 제외/);
 assert.match(reports.at(-1).detail,/2026-06-03 마감 54점/);
 assert.ok(!reports.some(r=>/^2026-(06-04|06-19|08-14)/.test(r.detail)));
 assert.ok(reports.some(r=>/06-05 마감.*직전 마감과 연결 제외/.test(r.detail)));
 assert.ok(row.reference.comparisons.some(r=>r.detail.includes('08-14 마감 제외')&&r.url.includes('benzinga.com')));
 assert.match(reports.find(r=>r.detail.startsWith('2026-09-11')).detail,/2026-09-11 마감 33점 · 2026-09-14 보도.*9\/15 수정.*미대조/);
 assert.ok(reports.some(r=>/11-10 마감 33점.*23:37 ET 장 마감 후/.test(r.detail)));
 assert.match(reports[1].detail,/12-28 마감 52점.*후속 보도 전일값 51점과 불일치.*The Stock Check 51점/);
 assert.match(reports[0].detail,/2026-12-29 마감 49점 · 전일 51점 · 2026-12-30 보도/);
});

test('aggregate overnight awards cannot be relabelled as direct balance or facility inputs',()=>{
 for(const id of ['on_rrp','srf']){
  const item={...series(id),modelEligible:true,rows:series(id).rows.map(r=>({...r,availableOn:r.date}))};
  const run=()=>weigh(new Map([[id,item]]),matches,date(28),true);
  assert.equal(run().used.length,1);
  item.rows[0].sourceUrl='https://markets.newyorkfed.org/api/rp/results/search.json?term=overnight';
  assert.equal(run().used.length,0);
  delete item.rows[0].sourceUrl;
  item.binding={...item.binding,source:'뉴욕연준 / FRED '+(id==='srf'?'RPONTSYD':'RRPONTSYD')};
  assert.match(run().excluded.find(x=>x.id===id).reason,/낙찰 합계/);
 }
});

test('H.10 input shows the age of the actual observation even without a Yahoo reference',()=>{
 const fx=series('usdkrw');
 const coverage=weigh(new Map([[fx.id,fx]]),matches,date(34),true);
 const routes=inputRoutes(coverage,true,{},date(34));
 const input=routes.find(r=>r.route.id==='usdkrw').input;
 assert.match(input.description,/5일 전 관측 .*H.10 관측일 기준 .*최초 공개 시각 미확인/);
 assert.equal(input.previousValue,228);
 assert.match(input.description,/직전 보고값 228\.00/);
 assert.equal(coverage.used[0].description,undefined);
});

test('issuer counts and Nasdaq additions stay separate from the historical filing',async()=>{
 const {compositionReview}=await import('../scripts/phase25-etf-coverage.mjs');
 const filing={date:'2026-09-30',baseline:'2026-11-27',priceDate:'2026-12-29'};
 const read=(date,trends)=>compositionReview('QQQ',trends,{...filing,priceDate:date});
 assert.equal(read('2026-12-20').additions,null);
 assert.equal(read('2026-12-21').issuer,null);
 const r=read(filing.priceDate);
 assert.equal(r.issuer.count,102);
 assert.equal(r.october.prices[0].ticker,'MRNA');
 assert.ok(Number.isFinite(r.october.prices[0].change));
 assert.equal(r.additions.prices.filter(p=>Number.isFinite(p.change)).length,5);
 const partial=read(filing.priceDate,{series:new Map([['ANT',[{date:filing.priceDate,close:151}]]])});
 assert.equal(partial.additions.prices.find(p=>p.ticker==='ANT').change,null);
});

test('Alternative.me API and later website observations remain separate without a model vote',()=>{
 const row=inputRoutes({used:[],excluded:[]},false,{},'2026-12-29').find(r=>r.route.id==='fear_greed');
 assert.equal(row.role,'미사용');
 assert.match(row.reference.comparisons[0].detail,/2026-12-28 13점 → 2026-12-29 12점 .*UTC 관측일/);
 assert.match(row.reference.comparisons[1].detail,/00:42:00Z.*12-30 10점 → 2026-12-31 19점.*전망 기준일 이후 확인/);
 assert.doesNotMatch(row.reference.comparisons[0].detail,/기준일 이후/);
 const early=inputRoutes({used:[],excluded:[]},false,{},'2026-12-28').find(r=>r.route.id==='fear_greed').reference;
 for(const c of early.comparisons){
  assert.match(c.detail,/전망 기준일 이후 확인/);
  assert.doesNotMatch(c.detail,/기준일 이후 공개/);
 }
 assert.equal(row.reference.changeLabel,'직전 UTC 관측 대비 +9점');
 assert.match(row.reference.note,/전망 기준일보다 늦음/);
});

test('verified target range cannot move the active rate on announcement day',()=>{
 const item={...series('fed_target_range'),modelEligible:true};
 item.rows=Array.from({length:14},(_,i)=>{
  const date=new Date(Date.UTC(2026,11,10-7*(13-i))).toISOString().slice(0,10);
  return {date,effectiveDate:date,source:'Federal Reserve Board',availableOn:date,value:{lower:i,upper:i+0.25}};
 });
 const latest=item.rows.at(-1);
 latest.availableOn=latest.sourcePublishedOn='2026-12-09';
 const cases=item.rows.slice(1,11).map(r=>({end:r.date}));
 const run=end=>weigh(new Map([[item.id,item]]),cases,end,true);
 assert.equal(run('2026-12-09').used[0].date,'2026-12-03');
 assert.equal(run('2026-12-10').used[0].date,'2026-12-10');
 latest.sourcePublishedOn='2026-12-08';
 assert.equal(run('2026-12-10').used.length,0);
});

test('1.5 fund reports, futures and credit aggregates cannot become direct observations by flag alone',()=>{
 for(const [id,source] of [['institutional_buying','LSEG Lipper / Reuters'],['institutional_buying','CFTC TFF'],
   ['cdx_ig','https://terminalfin.com/derivatives/credit/indices?hl=ja'],['cdx_hy','https://irates.today/cds_series.json'],
   ['cnn_fear_greed','Benzinga · CNN 장 마감 2차 보도'],['hbm_price','https://memoryindex.io/chart/hbm3e-36'],
   ['margin_debt','FL153167005.Q'],['nand_price','ECOS/404Y016/FLASH_MEMORY']]){
  const item={...series(id),modelEligible:true};
  item.rows[0].source=source;
  const result=weigh(new Map([[id,item]]),matches,date(29),true);
  assert.match(result.excluded.find(r=>r.id===id).reason,/대안 통계/);
 }
});

test('quarterly alternatives preserve publication boundaries and verify annualized flow conversion',async()=>{
 const {alternativeEditions}=await import('../src/phase25/alternative-editions.mjs');
 const {Z1_MARGIN_SOURCE}=await import('../src/market/phase15-z1-margin-policy.mjs');
 const rows=['2025-12-31','2026-03-31','2026-06-30','2026-09-30'].map(date=>({
  date,value:-2,rawSaar:-8,source:'Federal Reserve Board',sourceUrl:Z1_MARGIN_SOURCE,sourcePublishedOn:'2026-12-10'
 }));
 const item={id:'pension_buying',private:true,modelEligible:false,unit:'USD 백만·분기(계절조정)',estimated:true,rows};
 assert.equal(alternativeEditions(item).pairs,3);
 delete rows[0].sourcePublishedOn;
 rows[3].provisional=true;
 const a=alternativeEditions(item);
 assert.deepEqual([a.editions,a.undated,a.pairs],[1,1,1]);
 rows[2].rawSaar=-2;
 assert.equal(alternativeEditions(item),null);
});

test('separate fund vintages, NDX mixed earnings and CDX samples remain reference-only',()=>{
 const routes=inputRoutes({used:[],excluded:[]},true);
 const refs=id=>routes.find(r=>r.route.id===id).reference.comparisons;
 const funds=refs('institutional_buying').filter(r=>r.source.includes('Lipper'));
 assert.equal(funds.filter(r=>r.detail.includes('후속 보도')).length,22);
 assert.equal(funds.filter(r=>!r.detail.includes('후속 보도')).length,51);
 assert.equal(funds.filter(r=>r.detail.includes('34.45')).length,1);
 assert.ok(funds.some(r=>/07-29 종료 주간.*08-07 후속 보도.*11\.77 .*07-31 보도 11\.83/.test(r.detail)));
 assert.ok(funds.some(r=>/08-05 종료 주간.*08-14 후속 보도.*-1\.36 .*08-07 보도 -1\.58/.test(r.detail)));
 assert.ok(refs('nasdaq100_growth_margin').some(r=>/2026-11-30.*실적\+추정 혼합.*매출 미확인/.test(r.detail)));
 assert.ok(refs('nasdaq100_growth_margin').some(r=>/기준일 미확인.*08-12 공개.*추정.*75.1%.*28.9%/.test(r.detail)));
 assert.ok(refs('nasdaq100_growth_margin').some(r=>/08-31 기준.*09-10 공개.*보고.*78%/.test(r.detail)));
 assert.ok(refs('nasdaq100_growth_margin').some(r=>/12-03 공개.*53%.*적자 구성사 비율 4%.*순이익률 아님/.test(r.detail)));
 assert.ok(refs('retail_buying').some(r=>/34.06.*주식 -78.11 .*ETF 44.06.*주간 합산 제외/.test(r.detail)));
 assert.ok(refs('gpu_price').some(r=>/12-07 보도.*재인용.*신규 집계/.test(r.detail)));
 assert.ok(refs('cdx_ig').some(r=>/5Y 명목금액 가중.*55\.9bp.*151건/.test(r.detail)));
 assert.ok(refs('gpu_price').some(r=>/12-23 기준.*호가 53,500.*28,500.*개별 신규 체결 아님/.test(r.detail)));
 assert.ok(refs('gpu_price').some(r=>/12-27 기준.*호가 52,000.*10건/.test(r.detail)));
 assert.ok(refs('pension_buying').some(r=>/12-15 전망 추정 내역.*월말 매수 21.*분기말 매수 42/.test(r.detail)));
 assert.ok(refs('pension_buying').some(r=>/12-31 대상.*월말 매도·분기말 매수.*각 금액 미확인/.test(r.detail)));
 assert.ok(!refs('cdx_hy').some(r=>r.detail.includes('55.9bp')));
});

test('00d7461 preserves both weeks in one Lipper article and keeps later quotes separate',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-09-30');
 const refs=rows.find(r=>r.route.id==='institutional_buying').reference.comparisons;
 const weeks=refs.filter(r=>r.url.includes('4929516'));
 assert.equal(weeks.length,2);
 assert.match(weeks[0].detail,/09-23 종료 주간.*10-02 보도.*37\.49.*직전 주 값.*전망 기준일 이후 공개/);
 assert.match(weeks[1].detail,/09-30 종료 주간.*10-02 보도.*20\.6 .*전망 기준일 이후 공개/);
 assert.ok(refs.some(r=>/09-09 종료 주간.*후속 보도.*약 -32 .*09-11 보도 -32\.27/.test(r.detail)));
 const csv=routeCsv(rows,'NDX','2026-09-30','v3');
 for(const r of weeks)assert.ok(csv.includes(r.detail));
});

test('published valuation editions cannot stand in for a daily series even when reflagged',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-08-18');
 for(const [id,value] of [['nasdaq100_forward_pe','22.21'],['sox_forward_pe','21.89']]){
  const refs=rows.find(r=>r.route.id===id).reference.comparisons;
  const august=refs.find(r=>r.detail.startsWith('2026-08-17'));
  assert.match(august.detail,/08-20 기사 공개.*PDF 발표시각 미확인.*전망 기준일 이후 공개/);
  assert.ok(august.detail.includes('추정 '+value+'배'));
  const item={...series(id),modelEligible:true};
  item.rows[0].sourceUrl=august.url;
  const result=weigh(new Map([[id,item]]),matches,date(29),true);
  assert.match(result.excluded.find(r=>r.id===id).reason,/대안 통계/);
 }
});

test('CTA and pension reports remain separate by horizon, release and target in the 47 inputs',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 const refs=id=>rows.find(r=>r.route.id===id).reference.comparisons;
 const cta=refs('algo_buying'),pension=refs('pension_buying');
 assert.equal(cta.length,15);
 assert.equal(cta.filter(r=>r.detail.includes('추정 재인용')&&r.detail.includes('방향 입력 제외')).length,2);
 assert.ok(cta.some(r=>/04-14 보도.*04-13 모델 기준.*1주 43[.]5.*1개월 61/.test(r.detail)));
 assert.ok(cta.some(r=>/04-21 보도.*1주 약 20.*미국 1개월 값 미확인/.test(r.detail)));
 assert.ok(cta.some(r=>/05-27 보도.*불일치.*1주 0[.]9.*1개월 2[.]4/.test(r.detail)));
 assert.ok(cta.some(r=>/06-30 보도.*1주 -5[.]19.*미국 1개월 값 미확인/.test(r.detail)));
 assert.ok(!cta.some(r=>/1개월 (null|0 )/.test(r.detail)));
 assert.ok(refs('nasdaq100_growth_margin').some(r=>/05-31 기준.*추정.*23[.]18%.*13[.]50%.*순이익률과 구분/.test(r.detail)));
 assert.ok(refs('gpu_price').some(r=>/12-31 판매 페이지.*20,117[.]67 USD.*호가.*체결 미확인.*기준일 이후/.test(r.detail)));
 assert.equal(cta.filter(r=>r.detail.includes('추가 관측 제외')).length,2);
 assert.ok(cta.some(r=>r.detail.includes('12-18 모델 기준일 확인')));
 assert.ok(pension.some(r=>/12-17 종가 기준.*83 십억 USD.*합산 제외/.test(r.detail)));
 assert.ok(cta.some(r=>/09-29 보도.*1주 5.68.*1개월 3.9/.test(r.detail)));
 assert.ok(pension.some(r=>/11-26 보도.*11-30 월말 대상.*매수 예상 약 15.5/.test(r.detail)));
 assert.match(cta.find(r=>r.detail.startsWith('2026-12-01')).detail,/12-01 보도.*11-30 종가 참조.*기준일 미확인.*1주 -3.54.*1개월 4.63/);
 assert.match(cta.find(r=>r.detail.startsWith('2026-12-09')).detail,/12-09 보도.*12-04 종가 참조.*1주 3.4.*1개월 값 미확인/);
 assert.equal(pension.filter(r=>r.detail.includes('약 33 십억 USD')).length,1);
 assert.ok(pension.some(r=>/10-01 보도.*동일 전망 재인용/.test(r.detail)));
 assert.ok(pension.some(r=>/05-31 월말 대상.*매도 예상 약 14/.test(r.detail)));
 assert.ok(pension.some(r=>/12-30 보도.*전망 기준일 이후 공개/.test(r.detail)));
 const csv=routeCsv(rows,'SPX','2026-12-29','v3');
 for(const id of ['algo_buying','pension_buying']){
  for(const r of refs(id)){
   assert.ok(csv.includes(r.detail)&&csv.includes(r.url));
   const item={...series(id),modelEligible:true};
   item.rows[0].sourceUrl=r.url+'#report';
   const result=weigh(new Map([[id,item]]),matches,date(29),true);
   assert.match(result.excluded.find(e=>e.id===id).reason,/대안 통계/);
  }
 }
});

test('f4904472 keeps prior sessions and revisions until their publication day',()=>{
 const ref=(id,day)=>trackerReference(id,null,null,'2026-12-'+day);
 assert.equal(ref('algo_buying',26).date,'2026-12-22');
 assert.equal(ref('algo_buying',27).date,'2026-12-18');
 assert.equal(ref('pension_buying',29).display,'32 십억 USD');
 assert.equal(ref('pension_buying',30).display,'12 십억 USD');
 assert.equal(ref('pension_buying',30).date,'2026-12-28');
 const prior=ref('dram_price',29),latest=ref('dram_price',30);
 assert.equal(prior.date,'2026-12-29T18:10:00+08:00');
 assert.ok(prior.comparisons.some(r=>/18:10 GMT.*48[.]398.*기준일 이후/.test(r.detail)));
 assert.equal(latest.date,'2026-12-30T18:10:00+08:00');
 assert.match(latest.display,/48[.]398 USD/);
 const nand=trackerReference('nand_price',null,null,'2026-09-22').comparisons;
 assert.equal(new Set(nand.filter(r=>r.source==='TrendForce · 주간 현물 호가').map(r=>r.detail.slice(0,10))).size,10);
 assert.ok(nand.some(r=>/09-21 기준.*19[.]883.*09-23 발표.*기준일 이후 공개/.test(r.detail)));
});

test('chip reports retain their own units, sessions and price definitions through CSV',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 const csv=routeCsv(rows,'NDX','2026-12-29','v3');
 for(const [id,pattern] of [
  ['dram_price',/12-30 11:00 GMT\+8.*49\.141 USD.*별도 세션.*기준일 이후/],
  ['nand_price',/12-14 기준.*9\.375 USD\/wafer/],
  ['hbm_price',/장기 계약가 추정.*10-02 432.*계약일.*미확인/],
  ['gpu_price',/12-22 참고.*호가 추정 39,247.*재보도/]
 ]){
  const row=rows.find(r=>r.route.id===id);
  const ref=row.reference.comparisons.find(r=>pattern.test(r.detail));
  assert.ok(!row.input&&ref&&csv.includes(ref.detail)&&csv.includes(ref.url),id);
 }
});

test('secondary headlines stay separate when imported without their display notes',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 for(const id of ['cnn_fear_greed','sox_forward_pe','nasdaq100_growth_margin','gpu_price','hbm_price']){
  const {url}=rows.find(r=>r.route.id===id).reference;
  assert.ok(alternativeInput({id,rows:[{sourceUrl:url}]}),id);
 }
 const note=id=>rows.find(r=>r.route.id===id).reference.note;
 assert.match(note('vix'),/12-29 종가 15\.55점.*\+1\.27점/);
 assert.match(note('margin_debt'),/2026-10 1448360.*-6\.05%/);
});

test('display-only comparison links cannot return as direct observations after CSV metadata loss',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const routes=['2026-12-28','2026-12-29','2026-12-30'].flatMap(day=>inputRoutes({used:[],excluded:[]},true,{},day));
 for(const {route:{id},reference} of routes){
  const urls=(reference?.comparisons??[]).flatMap(c=>[c.url,c.comparisonUrl].filter(Boolean));
  for(const url of new Set(urls)){
   // The provider API is an original observation, unlike its web display.
   if(id==='fear_greed'&&url==='https://api.alternative.me/fng/')continue;
   const link=new URL(url);
   link.searchParams.delete('ampMode');
   link.searchParams.set('utm_source','tracker');
   link.hash='page=2';
   for(const sourceUrl of [link.href,' '+link.href.replace(/^https:/,'HTTPS:')+' ']){
    assert.ok(alternativeInput({id,rows:[{sourceUrl}]}),id+' '+url);
   }
  }
 }
});

test('dated estimates and secondary reports retain their source through CSV and reimport',()=>{
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-04');
 const csv=routeCsv(rows,'NDX','2026-12-04','v3');
 for(const [id,pattern] of [
  ['nasdaq100_growth_margin',/12-04 기준.*12-07 보고.*20% 보고.*46% 추정.*27% 추정.*전망 기준일 이후 공개/],
  ['nasdaq100_forward_pe',/09-30 기준.*23.26배.*추정.*발표일 미확인/],
  ['institutional_buying',/11-06 종료 주간 추정.*기관 고객 순매수 6\.1/],
  ['retail_buying',/12-04 종료 주간 추정.*개인 고객 순매도.*금액 미확인.*전망 기준일 이후 공개/],
  ['hbm_price',/08-31 보도.*370~510 USD\/36GB 스택.*환산.*상충.*계약 체결일 미확인/],
  ['hbm_price',/500,000~700,000원.*계약일 미확인/],
  ['hbm_price',/10-02 표기.*날짜 불일치.*중복 관측 제외/],
  ['hbm_price',/2,100 USD.*현물 참고.*장기계약가격 시계열과 분리/],
  ['nasdaq100_growth_margin',/10-16 공개.*기준일 미확인.*발표 전 EPS 성장률 전망 약 41%/],
  ['hbm_price',/2,103 USD 추정/],
  ['nasdaq100_forward_pe',/11-03 기준.*11-23 공개.*19\.0배.*5년 평균 24\.2배.*25\.3배.*정확 일자 미확인/],
  ['institutional_buying',/06-10 종료 주간.*06-12 보도.*-12\.57/],
  ['institutional_buying',/06-17 종료 주간.*06-26 후속 보도.*37\.63.*38\.37/],
  ['cnn_fear_greed',/12-30 기준 · 44\.4점.*45\.9와 불일치.*마감 이력 제외/],
  ['institutional_buying',/01-07 종료 주간.*01-16 후속 보도.*-26\.02.*01-09 보도 -26 /],
  ['institutional_buying',/01-07 종료 주간.*03-20 후속 보도.*-25\.89.*01-09 보도 -26 /],
  ['cnn_fear_greed',/12-30 03:40 ET.*49점/],
  ['cdx_ig',/2031-12 만기.*11-20 공개.*09-21 56\.3 bp .*본문 일별.*64\.2 bp .*656건.*공식 종가 아님/],
  ['cdx_hy',/2031-12 만기.*09-28 106\.8 가격 포인트.*104\.72 가격 포인트.*공식 종가 아님/],
  ['nasdaq100_forward_pe',/11-20 기준.*11-26 발표.*16\.75배/],
  ['nasdaq100_forward_pe',/12-02 공개.*21\.9배.*17\.3배.*정확 기준일 미확인/],
  ['nasdaq100_growth_margin',/11-26 공개.*기준일 미확인.*이익 성장률 43%.*평균 18%/],
  ['institutional_buying',/12-11 종료 주간 추정.*기관 고객 순매도 2\.1.*전망 기준일 이후 공개/],
  ['retail_buying',/12-22 보고서 기준.*개인 고객 순매도 34\.06.*주간 합산 제외.*전망 기준일 이후 공개/],
  ['gpu_price',/11-16 기준.*27,682 USD 보고.*80GB 표기 생략/],
  ['gpu_price',/12-13 기준.*27,999 USD 보고.*9건.*12-14 보도.*전망 기준일 이후 공개/],
  ['cnn_fear_greed',/12-30 기준 · 46점.*11:24 ET 장중 관측.*마감 이력 제외/],
  ['gpu_price',/eBay 중고 52,000 USD.*Amazon 신품 38,744\.92 USD.*체결가로 사용하지 않음.*전망 기준일 이후 조회/],
  ['cnn_fear_greed',/12-28 마감 52점.*전망 기준일 이후 공개/]
 ]){
  const ref=rows.find(r=>r.route.id===id).reference.comparisons.find(r=>pattern.test(r.detail));
  assert.ok(ref&&csv.includes(ref.detail),id);
  const item={...series(id),modelEligible:true};
  item.rows[0].sourceUrl=ref.url.split('#')[0]+'?utm_source=tracker#page=1';
  const result=weigh(new Map([[id,item]]),matches,date(29),true);
  assert.match(result.excluded.find(r=>r.id===id).reason,/대안 통계/);
 }
});

test('estimated public closes remain labelled and cannot vote even as a consistent series',async()=>{
 const {adaptPhase1}=await import('../src/market/phase15-model.mjs');
 const prices=series('sp500').rows.map(r=>({date:r.date,close:r.value,estimated:true}));
 const items=adaptPhase1({indices:new Map([['SPX',prices]]),today:new Date(date(29))});
 assert.equal(items.get('sp500').rows.at(-1).estimated,true);
 const result=weigh(items,matches,date(29),true);
 assert.match(result.excluded.find(r=>r.id==='sp500').reason,/보고값/);
});

test('secondary SPY ticker matches stay separate from historical prices and respect review day',async()=>{
 const {compositionReview}=await import('../scripts/phase25-etf-coverage.mjs');
 const read=(id,priceDate)=>compositionReview(id,null,{date:'2026-09-30',baseline:'2026-11-27',priceDate}).roster;
 assert.equal(read('SPY','2026-12-28'),null);
 assert.equal(read('QQQ','2026-12-29').tickerCount,101);
 assert.equal(read('SOXX','2026-12-29').otherPositions,1);
 assert.equal(read('DIA','2026-12-29'),null);
 const r=read('SPY','2026-12-29');
 assert.equal(r.oldTickerMatches+r.additionTickerMatches+r.renamedTickerMatches+r.unresolved.length,r.uniqueTickers);
 assert.deepEqual(r.unresolved.map(v=>v.ticker),["HOLX"]);
});

test('published estimates cannot silently become closes when projected to date and price',async()=>{
 const observations=['NDX','SPX'].flatMap(ticker=>Array.from({length:30},(_,i)=>({
  date:date(i),close:100+i,ticker,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',unit:'index_points',currency:'USD',price_basis:'index_close'
 })));
 const base={source:'Yahoo Finance',database_writes:0,writes_performed:0};
 const rates=['CL=F','^TNX'].map(ticker=>({trading_date:date(27),ticker,source_symbol:ticker,
  currency:'USD',price_basis:'unadjusted_close',close_price:5,estimated:ticker==='^TNX'}));
 const fetcher=async url=>{
  if(url.endsWith('benchmarks.json'))return Response.json({...base,observations,row_count:60,mode:'BENCHMARK_REVIEW_ONLY'});
  if(url.endsWith('public-review.json'))return Response.json({...base,mode:'MARKET_TRENDS_REVIEW_ONLY',row_count:2,
   generated_on:date(28),observations:rates});
  const recent=url.endsWith('recent-usdkrw-history.json');
  return Response.json({database_writes:0,format:recent?'PILOT_RECENT_FX_V1':'PILOT_PUBLIC_HISTORY_V1',
   source:recent?'Yahoo Finance KRW=X':'Yahoo Finance / Federal Reserve H.10 DEXKOUS',
   rows:[{ticker:'USDKRW',date:date(27),close:1300,provisional:true}]});
 };
 const read=()=>readForecast({context:true,today:new Date(date(30)),origin:'http://127.0.0.1:8765/market-forecast.html',fetcher});
 const {items,inputIssues,fx}=await read();
 assert.equal(items.get('wti').rows.length,1);
 for(const id of ['us10y','usdkrw']){
  assert.equal(items.get(id).rows.length,0);
  assert.match(inputIssues[id],/미확정/);
 }
 assert.deepEqual(fx.yahooEvidence,[]);
 observations[5].state='revision';
 await assert.rejects(read,/보고 종가/);
});

test('long public histories fit spreadsheet cells with ordered dates and recoverable links',()=>{
 for(const asOf of ['2026-12-29','2026-04-01']){
  const rows=inputRoutes({used:[],excluded:[]},true,{},asOf);
  const lines=routeCsv(rows,'NDX',asOf,'v3').trimEnd().split('\r\n');
  assert.equal(lines.length,48);
  const cells=lines.slice(1).map(line=>line.slice(1,-1).split('","').map(v=>v.replaceAll('""','"')));
  assert.ok(cells.every(row=>row.length===26&&row.every(v=>v.length<=32767)));
  for(const route of rows){
   const exported=cells.find(r=>r[3]===route.route.id);
   const {hold,change}=routeComparison(route);
   assert.ok(exported[route.reference?25:10].includes(hold??change),route.route.id);
  }
  const row=cells.find(r=>r[3]==='cnn_fear_greed'),urls=row[14].split(' ');
  const ref=rows.find(r=>r.route.id===row[3]).reference;
  assert.ok(row[25].startsWith(ref.note));
  let offset=0;
  for(const {source,detail,url} of ref.comparisons){
   const index=urls.indexOf(url);
   assert.ok(index>=0&&row[25].includes(source));
   const pos=row[25].indexOf(detail+' · ',offset);
   assert.ok(pos>=offset);
   offset=pos+detail.length+3;
   assert.ok(row[25].startsWith(url,offset)||row[25].startsWith('참고 링크 '+(index+1)+'번',offset));
  }
 }
});

test('publication diff matches by ticker and date and reports revisions independently of metadata',async()=>{
 const {compareTable}=await import('../scripts/phase25-publication-diff.mjs');
 const oil={ticker:'CL=F',trading_date:'2026-12-30',close_price:'78.30'};
 const gold={...oil,ticker:'GC=F',close_price:'3562'};
 const before={observations:[oil,gold],published_at:'first'};
 const after={observations:[gold,{...oil,close_price:'78.03'}],published_at:'second'};
 const result=compareTable(before,after,'observations');
 assert.deepEqual(result.metadata,['published_at']);
 assert.deepEqual(result.changes,[{ticker:'CL=F',date:oil.trading_date,status:'revised',fields:['close_price'],previous:'78.30',current:'78.03'}]);
 assert.throws(()=>compareTable(before,{observations:[oil,oil]},'observations'),/중복/);
});

test('supplemental evidence does not lift holds, interpolate CPI, or use a later report',()=>{
 const read=(id,day='2026-12-29')=>trackerReference(id,null,null,day);
 for(const id of ['cpi_headline','cpi_core','sox_forward_pe','hbm_price','retail_buying']){
  assert.ok(read(id).comparisonHold);
  assert.match(read(id).note,/별도 참고 · /);
 }
 assert.match(read('cpi_core').note,/두 관측월 차이 \+0.3%p · 전월 변화 아님/);
 assert.doesNotMatch(read('cpi_core','2026-12-09').note,/두 관측월 차이/);
 assert.doesNotMatch(read('gpu_price').note,/2026-12-27/);
 assert.ok(read('hbm_price').comparisons.some(r=>r.detail.includes('2026-07-12 보도')&&r.url.startsWith('https://')));
});

test('1.5 closes stay separate from the intraday BTC quote and CME settlement',()=>{
 for(const id of ['btc','nasdaq100_futures']){
  const r=trackerReference(id,null,null,'2026-12-29');
  assert.ok(r.comparisonHold);
  assert.match(r.note,id==='btc'?/일말 대비 -1.90%/:/월물·정산 기준 미확인/);
  assert.equal(r.comparisons.filter(c=>c.detail.includes('2026-12-31 대조 · 모델 입력 제외')).length,id==='btc'?2:6);
  const earlier=trackerReference(id,null,null,'2026-12-28');
  if(id==='btc'){
   assert.match(earlier.note,/2026-12-27 49236.99 \/ 2026-12-28 48965.03 USD\/BTC · 일말 대비 -0.55% .*종가 전 공개 미확인.*기준일 이후 확인/);
   assert.doesNotMatch(earlier.note,/-1.90%/);
   assert.ok(earlier.comparisonHold&&!earlier.changeLabel);
  }else assert.doesNotMatch(earlier.note,/월물·정산 기준/);
 }
});

test('1.5 release 7fd0efb4 keeps post-cutoff closes and unlike estimates out of changes',()=>{
 const ref=id=>trackerReference(id,null,null,'2026-12-29');
 for(const id of ['btc','nasdaq','dow','sox']){
  const r=ref(id);
  assert.equal(r.date,'2026-12-29');
  assert.ok(r.comparisons.some(c=>c.detail.includes('2026-12-30')&&c.detail.includes('전망 기준일 이후 · 모델 입력 제외')));
 }
 const dow=ref('dow');
 assert.ok(dow.comparisons.some(c=>c.detail.includes('1개월 -1.69%')&&c.detail.includes('전망 기준일 이후')));
 assert.equal(dow.changeLabel,'직전 거래일 대비 -0.05%');
 assert.match(ref('btc').note,/2026-12-22 대비 \+0.10%/);
 for(const id of ['sp500_growth_margin','nasdaq100_growth_margin','cnn_fear_greed','btc_etf','pension_buying']){
  const r=ref(id);
  assert.ok(r.comparisonHold&&!r.changeLabel);
  assert.match(r.note,/별도 참고 · /);
 }
 assert.match(ref('algo_buying').note,/별도 참고 · .*12-09 보도/);
 assert.match(ref('cnn_fear_greed').note,/52점 .*후속 보도 전일값 51점/);
 assert.match(ref('btc_etf').note,/공란 제외 742일 중 표시 합계 일치 690일/);
 assert.doesNotMatch(ref('sp500_forward_pe').display,/17.1/);
});

test('publication audit distinguishes event-only use, schedule and reason from numerical changes',async()=>{
 const {compareIndicators}=await import('../scripts/phase25-publication-diff.mjs');
 const a={id:'cpi_core',used:false,role:'미사용',observation:null,sessions:[],reason:'대기'};
 const b={...a,id:'cpi_headline'};
 const next={...a,role:'발표일만 사용',sessions:['2026-12-10'],reason:'발표 수치 제외'};
 const result=compareIndicators([a,b],[b,next]);
 assert.deepEqual(result.changedInputRoles,[a.id]);
 assert.deepEqual(result.changedSchedules,[a.id]);
 assert.deepEqual(result.changedReasons,[a.id]);
 assert.deepEqual(result.changedObservations,[]);
 assert.throws(()=>compareIndicators([a],[b,b]),/중복/);
});

test('ICI 합산판은 ETF 순발행과 분리하고 웹 대조판을 직접 입력으로 재사용하지 않는다',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const rows=inputRoutes({used:[],excluded:[]},false,{},'2026-12-29');
 const fund=rows.find(r=>r.route.id==='institutional_buying').reference;
 const combined=fund.comparisons.filter(c=>c.url.endsWith('/combined_flows'));
 assert.equal(combined.length,1);
 assert.match(combined[0].detail,/12-30 발표 · 추정.*12-16 -4\.113.*12-23 21\.117.*전주 대비 \+25\.230.*합산하지 않음.*전망 기준일 이후 공개/);
 assert.match(fund.changeLabel,/ETF 순발행/);
 assert.notEqual(fund.url,combined[0].url);
 assert.ok(alternativeInput({id:'institutional_buying',rows:[{sourceUrl:combined[0].url}]}));
 const crypto=rows.find(r=>r.route.id==='fear_greed').reference;
 for(const url of [crypto.url,crypto.comparisons[1].url])
  assert.ok(alternativeInput({id:'fear_greed',rows:[{sourceUrl:url}]}));
 assert.equal(alternativeInput({id:'fear_greed',rows:[{sourceUrl:crypto.comparisons[0].url}]}),false);
});

test('BNP 표별 평가일·전망 기간과 LCH HY 검색표의 공개일을 분리한다',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const rows=inputRoutes({used:[],excluded:[]},false,{},'2026-12-29');
 const refs=id=>rows.find(r=>r.route.id===id).reference.comparisons;
 const bnp=id=>refs(id).filter(c=>c.source.startsWith('BNP Paribas'));
 const ndx=bnp('nasdaq100_forward_pe'),sox=bnp('sox_forward_pe');
 assert.equal(ndx.length,5);
 assert.equal(sox.length,1);
 assert.match(sox[0].detail,/평가일 미확인.*13\.1배.*15년 평균 17\.9배/);
 assert.match(ndx.find(c=>c.url.endsWith('#page=2')).detail,/평가일 미확인.*17\.5배.*15년 평균 20\.8배/);
 assert.match(ndx.find(c=>c.url.endsWith('#page=12')).detail,/2026-11-26 평가.*19\.30배.*전망 기간 미확인/);
 assert.ok(ndx.some(c=>/2025-06 보고판.*평가일 미확인.*27\.31배/.test(c.detail)));
 const hy=refs('cdx_hy').find(c=>c.detail.includes('1.059074'));
 assert.match(hy.detail,/12-29 평가.*12-30 10:40 UTC.*원표 직접 재확인 미완료.*전망 기준일 이후 공개/);
 assert.ok(!refs('cdx_ig').some(c=>c.url===hy.url&&c.detail.includes('1.059074')));
 for(const [id,c] of [['nasdaq100_forward_pe',ndx[0]],['sox_forward_pe',sox[0]],['cdx_hy',hy]]){
  assert.ok(alternativeInput({id,rows:[{source:c.source}]}));
  assert.ok(alternativeInput({id,rows:[{sourceUrl:c.url}]}));
 }
});

test('DDR5 세션·CFM 전망·DS 재고금액의 기준과 원천을 분리한다',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const {samsungInventory}=await import('../src/phase25/memory-contract.mjs');
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-31');
 const get=id=>rows.find(r=>r.route.id===id).reference;
 const dram=get('dram_price');
 assert.equal(dram.date,'2026-12-31T11:00:00+08:00');
 assert.match(dram.display,/47\.729 USD/);
 assert.match(dram.note,/세션 평균.*일말 종가 미확인/);
 assert.equal(dram.changeLabel,'공개 호가 변동률 -1.38%');
 for(const [id,pattern] of [['dram_price',/DDR5 RDIMM.*2027-Q1 0%.*2027-Q2 0%/],['nand_price',/eSSD.*2027-Q1 0%.*2027-Q2 -5~0%/]]){
  const refs=get(id).comparisons.filter(r=>r.source.startsWith('CFM'));
  assert.equal(refs.length,2);
  assert.match(refs[0].detail,pattern);
  for(const r of refs)assert.ok(alternativeInput({id,rows:[{sourceUrl:r.url}]}));
  assert.ok(alternativeInput({id,rows:[{source:refs[0].source}]}));
 }
 const ds=samsungInventory(Date.parse('2026-12-31T03:00:00Z'));
 assert.deepEqual(ds.rows.map(r=>r.total),[28805919,30248252,38056737,40335449]);
 assert.equal(ds.changePct.toFixed(2),'5.99');
 assert.equal(ds.url,ds.rows.at(-1).source);
});

test('HBM4 고객별 추정가와 스택당 계약 보도는 HBM3E 입력과 분리한다',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const get=day=>trackerReference('hbm_price',null,null,day);
 const ref=get('2026-12-29');
 const {HBM4_CUSTOMER_PRICE_REFERENCE:customer,HBM4_PRIOR_CONTRACT_REPORT:prior,HBM4_INITIAL_LOT_REPORT:lot}=
  await import('../src/market/phase15-use-followup.mjs');
 const urls=[customer.url,customer.independent.url,prior.url,prior.corroboration.url,lot.url];
 const reports=ref.comparisons.filter(r=>urls.includes(r.url)&&r.detail.includes('HBM4'));
 assert.equal(reports.length,5);
 assert.match(reports[3].detail,/560 USD\/제품.*후속 요약.*새 계약 관측 아님.*2025-11-06/);
 assert.match(reports[4].detail,/약 580 USD.*검색표 참고.*계약서 미대조.*변동률.*2025-11-11/);
 const early=get('2025-11-06').comparisons;
 assert.ok(early.some(r=>r.detail.includes('580 USD')&&r.detail.includes('전망 기준일 이후 공개')));
 assert.ok(!early.find(r=>r.url===reports[3].url).detail.includes('전망 기준일 이후 공개'));
 assert.ok(alternativeInput({id:'hbm_price',rows:[{sourceUrl:'https://www.sedaily.com/NewsView/2H0C65C1I4'}]}));
 assert.match(reports[0].detail,/08-10 보고서.*NVIDIA 32 .*Broadcom 36 .*AMD 40 USD\/GB.*계약 체결일.*미확인/);
 assert.match(reports[1].detail,/전망.*31~32.*35~36 USD\/GB/);
 assert.match(reports[2].detail,/36GB 12-Hi.*560 USD\/스택.*계약일 미확인/);
 assert.ok(get('2026-08-12').comparisons.some(r=>r.detail.includes('AMD 40')&&r.detail.includes('전망 기준일 이후 공개')));
 assert.ok(ref.comparisonHold);
 for(const r of reports){
  for(const row of [{source:r.source},{sourceUrl:r.url}])assert.ok(alternativeInput({id:'hbm_price',rows:[row]}));
 }
});

test('SK하이닉스 분기별 완제품과 재공품은 연결 총액의 일부로 표시한다',async()=>{
 const {inventoryFiling}=await import('../src/phase25/memory-contract.mjs');
 const {company,amounts}=inventoryFiling(Date.parse('2026-12-31T03:00:00Z'));
 assert.deepEqual(company.rows.map(r=>r.total),[14289390,15974133,17985706,19355772]);
 assert.deepEqual(company.rows.map(r=>r.wip),[9207437,9627923,11078802,12223473]);
 assert.deepEqual(company.rows.map(r=>r.finished),[2406965,3070088,3065710,3185138]);
 assert.match(amounts,/19,355,772.*3,185,138.*12,223,473/);
});

test('공개 검색표 IG 청산가격과 GPU 중고 월별 표본은 기준일 이후 참고로만 구분한다',()=>{
 const rows=inputRoutes({used:[],excluded:[]},false,{},'2026-12-29');
 const refs=id=>rows.find(r=>r.route.id===id).reference.comparisons;
 assert.ok(refs('cdx_ig').some(r=>/12-29 평가.*12-30 10:40 UTC.*1\.018994.*재확인 미완료.*기준일 이후/.test(r.detail)));
 assert.ok(!refs('cdx_hy').some(r=>r.detail.includes('1.018994')));
 const sample=refs('gpu_price').filter(r=>r.source.startsWith('GPU Sold'));
 assert.equal(sample.length,1);
 assert.match(sample[0].detail,/보고 표본 기반 계산.*30,000 \(3건\).*25,880 \(1건\).*기준일 이후/);
});

test('Micron 전사 장부금액과 재고회전일수의 발표일과 제품별 상한을 분리한다',async()=>{
 const {supplierEvidence}=await import('../src/phase25/memory-contract.mjs');
 const {history,text}=supplierEvidence(Date.parse('2026-12-31'))[0];
 assert.equal(history.length,4);
 for(const r of history)assert.equal(r.finished+r.wip+r.raw,r.total);
 assert.match(text,/10,993.*5\.99%/);
 assert.equal(history.at(-2).dramDioUpperExclusive,null);
 assert.equal(history.at(-1).dioPublished,'2026-12-17');
 assert.equal(history.at(-1).filed,'2026-12-18');
});

test('GPU 표본 기간과 확인일을 분리하고 GPU·HBM 참고 자료는 출처명만 남아도 재입력에서 제외한다',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 for(const id of ['gpu_price','hbm_price']){
  const ref=trackerReference(id,null,null,'2026-12-29');
  for(const row of [ref,...ref.comparisons]){
   assert.ok(alternativeInput({id,rows:[{source:row.source}]}),row.source);
   assert.ok(alternativeInput({id,rows:[{sourceUrl:row.url}]}),row.url);
  }
 }
 const survey=day=>trackerReference('gpu_price',null,null,day).comparisons.filter(r=>r.source.startsWith('BuySellRam'));
 const rows=survey('2026-12-29');
 assert.equal(rows.length,1);
 assert.match(rows[0].detail,/11-26 기준.*08-27 ~ 2026-11-25.*용량 명시 없음.*29,275 USD\/카드 \(6건\).*합산 금지.*최초 공개일 미확인.*전망 기준일 이후 확인/);
 assert.doesNotMatch(survey('2026-12-31')[0].detail,/전망 기준일 이후 확인/);
});

test('HBM 연간 스택 추정·혼합 ASP·정성 보고는 단위와 공개 시점을 분리하고 거래값으로 집계하지 않는다',async()=>{
 const {HBM4_ANNUAL_PRICE_REFERENCE:annual,HBM_TF_ROADSHOW_REFERENCE:road,MICRON_HBM_CONTRACT_DIRECTION:mu}=
  await import('../src/market/phase15-use-followup.mjs');
 const get=day=>trackerReference('hbm_price',null,null,day);
 const ref=get('2026-12-29');
 const details=(url,day='2026-12-29')=>{
  const rows=get(day).comparisons.filter(r=>r.url===url);
  assert.equal(rows.length,1);
  return rows[0].detail;
 };
 assert.match(ref.display,/USD\/Gb/);
 assert.ok(ref.comparisonHold);
 assert.equal(ref.changeLabel,undefined);
 assert.match(details(annual.url),/USD\/스택.*600 추정.*1,300 전망.*신규 체결 제외/);
 assert.match(details(road.prior.url),/121% 전망/);
 assert.match(details(road.url),/USD\/Gb.*1\.67 추정.*3\.70 전망.*122%.*수정폭 계산 제외.*2\.05 이상.*3~5\.5 전망.*초기 제시 가격 5 이상/);
 assert.match(details(road.corroboration.url),/추가 관측 제외/);
 assert.match(details(road.url,'2026-11-17'),/기준일 이후 공개/);
 assert.doesNotMatch(details(road.url,'2026-11-18'),/기준일 이후 공개/);
 assert.match(details(mu.url,'2026-12-16'),/단가·계약일 미공개.*기준일 이후 공개/);
 assert.match(details(mu.callUrl),/2027-01-01 가격 재설정/);
 assert.match(details(mu.premiumUrl),/조건부/);
});

test('게시 행의 날짜·종가·출처가 충돌하면 화면과 v3 원행 대조 모두 보류한다',async()=>{
 const {verifyPublishedPair}=await import('../scripts/phase25-tracker-audit.mjs');
 const {reportedMarketClose,reportedClose}=await import('../src/phase25/public-inputs.mjs');
 const row={id:'sp500',source:series('sp500').binding.source,previousDate:date(1),date:date(2),
  estimated:false,fields:[102],signs:[1]};
 const observations=[1,2].map(i=>({ticker:'SPX',date:date(i),trading_date:date(i),close:100+i,
  close_price:String(100+i),source:'Yahoo Finance'}));
 const verify=rows=>verifyPublishedPair(row,new Map([['market-index-benchmarks',{observations:rows}]]),date(2));
 assert.equal(verify(observations).previousValue,101);
 assert.ok(observations.every(reportedMarketClose));
 for(const conflict of [{date:date(0)},{close:999},{source:'다른 공급자'},{close:[101]},{close_price:true},{currency:'KRW'},{source_symbol:'^NDX'},{price_basis:'adjusted_close'},{unit:'%'}]){
  const bad={...observations[0],...conflict};
  assert.equal(reportedMarketClose(bad),false);
  assert.throws(()=>verify([bad,observations[1]]),/입력 제한|원행 확인/);
 }
 assert.ok(reportedClose({date:date(1),close:1300,source:'Federal Reserve H.10 DEXKOUS'}));
});

test('H100 offer comparison uses only the dated Aliteq sample, never the repeat or executions',()=>{
 const read=day=>trackerReference('gpu_price',null,null,day);
 for(const day of [undefined,'2026-12-28']){
  assert.ok(read(day).comparisonHold);
  assert.equal(read(day).changeLabel,undefined);
 }
 assert.ok(read('2026-12-28').lateRelease);
 for(const day of ['2026-12-29','2026-12-30']){
  const r=read(day);
  assert.equal(r.date,'2026-12-25');
  assert.equal(r.published,'2026-12-29');
  assert.equal(r.publicationKind,'보도');
  assert.equal(r.changeLabel,'직전 보도 호가 대비 +21.82%');
  assert.equal(r.comparisonHold,undefined);
  assert.match(r.note,/매물 3건 평균 추정.*12-22 참고 39,247 → 2026-12-25 47,811.*체결가 아님/);
  assert.match(r.note,/CCIR 중고 체결 중앙값.*호가와 별도/);
 }
});

test('HBM stack estimates stay in their dated source note and do not lift the USD/Gb hold',()=>{
 const read=day=>trackerReference('hbm_price',null,null,day);
 const stack=ref=>ref.comparisons.find(c=>c.detail.includes('12-Hi 장기 계약가 추정')).detail;
 assert.doesNotMatch(stack(read('2026-10-01')),/직전 보도 추정치 대비/);
 const ref=read('2026-12-29');
 assert.match(stack(ref),/11-05 370 .*10-02 432.*직전 보도 추정치 대비 \+62 USD\/스택 · 실제 계약가 증감 아님/);
 assert.match(ref.display,/USD\/Gb/);
 assert.ok(ref.comparisonHold&&!ref.changeLabel);
});

test('1.5 CTA weekly estimates compare by publication date and exclude the separate short-term range',()=>{
 const read=day=>trackerReference('algo_buying',null,null,day);
 assert.ok(read('2026-12-21').comparisonHold);
 for(const day of ['2026-12-22','2026-12-29','2026-12-30']){
  const ref=read(day);
  assert.equal(ref.changeLabel,'1주 전망 보도값 차이 +6.29 십억 USD');
  assert.equal(ref.comparisonHold,undefined);
  assert.match(ref.note,/12-01 보도 -3.54 → 2026-12-22 보도 2.75.*실제 매매 증감 아님/);
  assert.match(ref.note,/별도 참고.*12-09 보도.*3.4/);
  const range=ref.comparisons.find(c=>c.detail.includes('2027-01-04까지'));
  assert.match(range.detail,/13~\+21.*별도/);
  assert.equal(range.detail.includes('기준일 이후'),day<'2026-12-30');
 }
});
test('Vanda matched periods do not replace the annual retail estimate',()=>{
 const read=day=>trackerReference('retail_buying',null,null,day);
 const vanda=day=>read(day).comparisons.find(c=>c.url.includes('1308506'));
 assert.match(vanda('2026-12-28').detail,/기준일 이후 공개/);
 assert.match(vanda('2026-12-29').detail,/175 → 2026-11-30 약 55.*약 -69%.*분리/);
 assert.ok(read('2026-12-29').comparisonHold);
});

test('CPI annual-rate comparisons use November reports without inventing an October release',()=>{
 for(const [id,expected] of [['cpi_headline','2025-11 2.7% 대비 +1.0%p'],['cpi_core','2025-11 2.6% 대비 +0.3%p']]){
  const read=day=>trackerReference(id,null,null,day);
  assert.doesNotMatch(read('2026-12-09').note,/1년 전 같은 달/);
  const ref=read('2026-12-10');
  assert.ok(ref.note.includes('1년 전 같은 달 상승률 '+expected));
  assert.match(ref.comparisonHold,/전월 공표 공백/);
  assert.deepEqual(routeComparison({reference:ref}),{hold:ref.comparisonHold});
 }
});

test('1.5 credit and valuation samples preserve dates, units and publication boundaries',()=>{
 const ref=(id,day)=>trackerReference(id,null,null,day);
 const hy=ref('hy_spread','2026-12-29');
 assert.equal(hy.changeLabel,'2026-12-24 대비 -1 bp');
 assert.match(hy.note,/3.53% → 2026-12-28 3.52%/);
 assert.ok(hy.comparisons.some(c=>c.url.includes('rd=2026-12-25')&&c.detail.includes('12-24 종가')));
 assert.ok(ref('hy_spread','2026-12-27').comparisonHold);
 const pe=ref('sp500_forward_pe','2026-11-13');
 assert.equal(pe.changeLabel,'2026-09-30 대비 -0.33배');
 assert.match(pe.note,/19.31배 → 18.98배/);
 assert.ok(ref('sp500_forward_pe','2026-11-12').comparisonHold);
 const sox=ref('sox_forward_pe','2026-12-22');
 assert.ok(sox.comparisons.some(c=>/29.6배 .*13.2배.*기준일 이후/.test(c.detail)));
 assert.ok(sox.comparisonHold&&!sox.changeLabel);
});

test('v3 게시 시계열의 단위·유형·주기 변경은 동일한 관측 쌍이라도 보류한다',()=>{
 const item=series('us10y');
 for(const change of [{unit:'bp'},{kind:'price'},{cadence:'월간'}]){
  const result=weigh(new Map([[item.id,{...item,...change}]]),matches,date(29),true);
  assert.equal(result.excluded.find(r=>r.id===item.id).reason,'게시 지표 유형·단위·주기 불일치');
 }
});

test('1.5 원행의 명시된 환율 방향·금리 단위·선물 규격을 투영 전에 확인한다',async()=>{
 const {reportedClose}=await import('../src/phase25/public-inputs.mjs');
 for(const [ticker,unit,wrong] of [['USDKRW','KRW/USD','USD/KRW'],['^TNX','%','bp'],['CL=F','USD/배럴','USD/톤']]){
  const row={ticker,date:date(1),close:100,unit};
  assert.ok(reportedClose(row));
  assert.equal(reportedClose({...row,unit:wrong}),false);
 }
});

test('대안 자료의 같은 단위·출처만으로 다른 부문이나 메모리 품목을 연결하지 않는다',async()=>{
 const {alternativeEditions,alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const {Z1_MARGIN_SOURCE}=await import('../src/market/phase15-z1-margin-policy.mjs');
 const {Z1_FLOWS}=await import('../src/market/phase15-z1-flow-policy.mjs');
 const {BOK_MEMORY_SOURCE,BOK_MEMORY_PROVIDER,BOK_MEMORY_SERIES}=await import('../src/market/phase15-bok-memory-policy.mjs');
 const flow=Z1_FLOWS.retail_buying;
 const row={date:'2026-09-30',value:2,source:'Federal Reserve Board',sourceUrl:Z1_MARGIN_SOURCE,
  seriesId:flow.series,basis:flow.basis,sourcePublishedOn:'2026-12-10'};
 const item={id:'retail_buying',estimated:true,unit:'USD 백만·분기(계절조정)',private:true,modelEligible:false,rows:[row]};
 assert.equal(alternativeEditions(item).series,flow.series);
 for(const fields of [{series:Z1_FLOWS.pension_buying.series},{basis:Z1_FLOWS.institutional_buying.basis},
   {alternativeDefinition:Z1_FLOWS.pension_buying.alternative},{releaseDate:'2026-12-11'}]){
  assert.equal(alternativeEditions({...item,rows:[{...row,...fields}]}),null);
 }
 const memory={...item,id:'dram_price',estimated:false,unit:'지수 (2020=100)',rows:[{
  source:BOK_MEMORY_PROVIDER,sourceUrl:BOK_MEMORY_SOURCE,date:'2026-10-01',value:100,series:BOK_MEMORY_SERIES.nand_price}]};
 assert.equal(alternativeEditions(memory),null);
 assert.ok(alternativeInput({id:'ppi_headline',rows:memory.rows}));
 assert.ok(alternativeInput({id:'sp500',binding:{seriesId:flow.series}}));
 assert.equal(alternativeInput({id:'fed_assets',rows:[{source:'Federal Reserve Board'}]}),false);
 assert.equal(alternativeInput({id:'dram_price',rows:[{series:BOK_MEMORY_SERIES.nand_price}]}),true);
});

test('v3는 같은 UTC 날짜의 뉴욕 장후 발표·검증을 당일 종가에 소급하지 않는다',()=>{
 for(const field of ['publishedAt','verifiedAvailableAt']){
  const item=series('us10y');
  const items=new Map([[item.id,item]]);
  const current=i=>weigh(items,matches,date(i),true).used[0].date;
  item.rows.at(-1)[field]=date(29)+'T21:00:00Z';
  assert.equal(current(29),date(29));
  item.rows.at(-1)[field]=date(29)+'T21:00:01Z';
  assert.equal(current(29),date(28));
  assert.equal(current(32),date(29));
 }
});

test('v3 조기 폐장 후 확인한 관측은 다음 실제 거래일에만 반영한다',()=>{
 const item=series('us10y');
 const items=new Map([[item.id,item]]);
 item.rows.push({source:'test',date:'2026-12-22',value:4.4},
  {source:'test',date:'2026-12-23',value:4.5},
  {source:'test',date:'2026-12-24',value:4.6,verifiedAvailableAt:'2026-12-24T13:10:00-05:00'});
 const used=day=>weigh(items,matches,day,true).used[0];
 assert.equal(used('2026-12-24').date,'2026-12-23');
 assert.equal(used('2026-12-28').date,'2026-12-24');
});

test('restored single-report evidence stays outside the model after CSV link shortening',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const {CURATED_REPORTS}=await import('../src/market/phase15-curated-report-policy.mjs');
 for(const [id,report] of Object.entries(CURATED_REPORTS)){
  const row={date:report.observation,source:report.provider,sourceUrl:report.url.split('?')[0]};
  assert.ok(alternativeInput({id,rows:[row]}),id);
 }
 const cbc=CURATED_REPORTS.dow;
 const row={date:cbc.observation,source:cbc.provider,sourceUrl:cbc.url.split('?')[0]};
 assert.equal(alternativeInput({id:'dow',rows:[{...row,sourceUrl:row.sourceUrl+'?idxno=2'}]}),false);
 assert.equal(alternativeInput({id:'dow',rows:[{...row,date:'2026-12-23'}]}),false);
});

test('single tracker facts remain references even if the owner CSV loses flags and query strings',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const {TRACKER_FACT_SPECS}=await import('../src/market/phase15-tracker-fact-policy.mjs');
 for(const [id,s] of Object.entries(TRACKER_FACT_SPECS)){
  assert.ok(alternativeInput({id,trackerFact:true}));
  if(!s.scalar)continue;
  const row={date:s.asOf,source:s.source,sourceUrl:s.sourceUrl.split('?')[0]};
  assert.ok(alternativeInput({id,rows:[row]}),id);
  assert.ok(alternativeInput({id:'sp500',rows:[row]}),id);
 }
});

test('FX verification reads the primary portfolio rows and rejects mismatched provider symbols',async()=>{
 const {verifyPublishedPair}=await import('../scripts/phase25-tracker-audit.mjs');
 const source='Federal Reserve H.10 DEXKOUS';
 const rows=[1,2].map(i=>({ticker:'USDKRW',date:date(i),close:1300+i,source_symbol:'DEXKOUS'}));
 const data={format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / '+source,database_writes:0,rows};
 const input={id:'usdkrw',source,estimated:false,previousDate:date(1),date:date(2),fields:[1302],signs:[1]};
 const verify=patch=>verifyPublishedPair(input,new Map([['portfolio-public-history',{...data,...patch}]]),date(2));
 assert.equal(verify({observations:[]}).previousValue,1301);
 assert.throws(()=>verify({source:'Yahoo Finance KRW=X'}),/형식 오류/);
 assert.throws(()=>verify({observations:rows,rows:[rows[0],{...rows[1],source_symbol:'KRW=X'}]}),/입력 제한/);
});

test('CNN tracker screenshot stays reference-only even without the line anchor',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const {cnnTracker}=await import('../src/phase25/cnn-tracker.mjs');
 for(const row of [{source:cnnTracker.source},{sourceUrl:cnnTracker.url},{sourceUrl:cnnTracker.url.split('#')[0]}]){
  assert.ok(alternativeInput({id:'cnn_fear_greed',rows:[row]}));
 }
});

test('misplaced overview, intraday quote and reconciliation metadata cannot vote after import',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const ndx=trackerReference('nasdaq100',null,null,'2026-12-29');
 const btc=trackerReference('btc',null,null,'2026-12-29');
 const etf=trackerReference('btc_etf',null,null,'2026-12-29');
 for(const [id,ref] of [['nasdaq100',ndx.comparisons[0]],['btc',btc]]){
  for(const field of ['url','sourceUrl','source']){
   const value=field==='source'?ref.source:' '+ref.url.replace('https:', 'HTTPS:')+'/?utm_source=test#history ';
   assert.ok(alternativeInput({id,rows:[{[field]:value}]}));
   assert.ok(alternativeInput({id,binding:{[field]:value}}));
  }
 }
 assert.ok(alternativeInput({id:'btc_etf',rows:[{source:etf.source}]}));
 assert.equal(alternativeInput({id:'nasdaq100',rows:[{sourceUrl:ndx.url}]}),false);
 const item=series('nasdaq100'),items=new Map([[item.id,item]]);
 assert.ok(weigh(items,matches,date(29),true).used.some(x=>x.id===item.id));
 item.rows.at(-1).sourceUrl=ndx.comparisons[0].url;
 assert.match(weigh(items,matches,date(29),true).excluded.find(x=>x.id===item.id).reason,/대안 통계/);
});

test('v3 excludes explicit estimate labels even when a reported-price flag survived projection',async()=>{
 const {reportedMarketClose}=await import('../src/phase25/public-inputs.mjs');
 const base={ticker:'SPX',date:date(29),close:100,estimated:false};
 for(const label of ['reported-close','reported-observation','보고/종가'])
  assert.ok(reportedMarketClose({...base,classification:label}));
 for(const marker of [{kind:'보고/추정'},{kind:'보고/2차 · 마감 미확정'},
  {classification:'forecast-range'},{classification:'press-reported-approximate-ranges'},
  {classification:'ESTIMATED'},{kind:'잠정값'}]){
  assert.equal(reportedMarketClose({...base,...marker}),false);
  const item=series('sp500');
  Object.assign(item.rows.at(-1),marker);
  const result=weigh(new Map([[item.id,item]]),matches,date(29),true);
  assert.equal(result.used.length,0);
  assert.match(result.excluded.find(d=>d.id===item.id).reason,/보고값/);
 }
});

test('공개 입력 이력에 혼입된 종목과 공급사 코드는 v3 비교 전에 제외한다',()=>{
 for(const [id,ticker,source_symbol] of [['sp500','SPX','^GSPC'],['nasdaq100','NDX','^NDX'],
  ['us10y','^TNX','^TNX'],['wti','CL=F','CL=F'],['usdkrw','USDKRW','DEXKOUS']]){
  const item=series(id),row=item.rows[5];
  const run=()=>weigh(new Map([[id,item]]),matches,date(29),true);
  Object.assign(row,{ticker,source_symbol});
  assert.equal(run().used.length,1,id);
  row.ticker='other';
  assert.equal(run().used.length,0,id);
  Object.assign(row,{ticker,source_symbol:id==='usdkrw'?'KRW=X':'other'});
  assert.equal(run().excluded.find(r=>r.id===id).reason,'게시 경로·종목 불일치');
 }
});

test('직접 입력 과거 사례의 관측 부족·단절·시차를 구분하고 미비교는 중립으로 둔다',()=>{
 const item=series('us10y');
 item.rows[5].breakBefore=true;
 const cases=[{end:date(0)},...matches,{end:date(35)}];
 const result=weigh(new Map([[item.id,item]]),cases,date(29),true);
 assert.equal(result.used[0].comparable,19);
 assert.deepEqual(result.used[0].windows,{total:22,short:1,discontinuous:1,stale:1});
 assert.deepEqual(result.used[0].shortHistory,{first:date(0),ends:[date(0)]});
 assert.deepEqual(result.weights.filter(w=>w===1),[1,1,1]);
});

test('게시 시작 전 사례와 관측 한 건만 있는 사례는 이후 종가로 채우지 않는다',async()=>{
 const {verifyConsensusWindows}=await import('../scripts/phase25-tracker-audit.mjs');
 const observations=[1,2].map(i=>({ticker:'NDX',date:date(i),close:100+i}));
 const files=new Map([['market-index-benchmarks',{observations}]]);
 const input={id:'nasdaq100',group:'index',source:'Yahoo Finance',signs:[1],comparable:1,
  shortHistory:{first:date(1),ends:[date(0),date(1)]}};
 const cases=[2,0,1].map(i=>({end:date(i)}));
 const ledger=[];
 const check=()=>verifyConsensusWindows({cases,coverage:{used:[input],groups:1,weights:[1.5,1,1]}},files,ledger);
 assert.equal(check(),3);
 assert.deepEqual(ledger.map(r=>r.slice(-4)),[
  [date(1),date(2),'비교',''],[undefined,undefined,'중립','게시 이력 시작 전'],
  [undefined,date(1),'중립','관측 1건 · 직전값 없음']
 ]);
 input.shortHistory.first=date(0);
 assert.throws(check,/과거 사례 종료일 불일치/);
});

test('환율의 직전 관측일과 종료일 차이는 실제 날짜로 남기고 비교 가중치를 유지한다',()=>{
 const fx=series('usdkrw');
 fx.rows=fx.rows.filter(r=>r.date!==date(8));
 const items=new Map([[fx.id,fx]]);
 const plain=weigh(items,matches,date(29),true);
 const linked=weigh(items,matches.map((m,i)=>({...m,indexPrior:date(i)})),date(29),true);
 assert.deepEqual(linked.weights,plain.weights);
 assert.deepEqual(linked.used[0].sessionOffsets,[
  {indexPrior:date(7),end:date(8),prior:date(6),last:date(7)},
  {indexPrior:date(8),end:date(9),prior:date(7),last:date(9)}
 ]);
});

test('date-only after-close reports cannot enter that close or shift an already delayed release twice',async()=>{
 const {reportedMarketClose}=await import('../src/phase25/public-inputs.mjs');
 assert.equal(reportedMarketClose({ticker:'SPX',date:date(29),close:100,afterClose:true}),false);
 const item=series('sp500'),items=new Map([[item.id,item]]);
 const row=item.rows.at(-1);
 row.afterClose=true;
 assert.equal(weigh(items,matches,date(29),true).used[0].date,date(28));
 assert.equal(weigh(items,matches,date(30),true).used[0].date,date(29));
 row.publishedOn=date(30);
 row.availableOn=date(31);
 assert.equal(weigh(items,matches,date(31),true).used[0].known,date(31));
});

test('public direction totals exclude missing pairs and separate flat votes',()=>{
 const item=series('us10y');
 item.rows[5].breakBefore=true;
 item.rows[8].value=item.rows[7].value;
 item.rows[12].value=180;
 const result=weigh(new Map([[item.id,item]]),matches,date(29),true);
 assert.deepEqual(result.used[0].directions,{same:17,opposite:1,flat:1});
 const history=result.used[0].caseDirections;
 assert.deepEqual(history[4],{end:date(5),status:'break'});
 assert.deepEqual(history[7],{end:date(8),from:date(7),to:date(8),status:'flat'});
 assert.equal(history[11].status,'opposite');
 assert.deepEqual(history.map(v=>v.end),matches.map(v=>v.end));
 assert.equal(result.used[0].comparable,19);
 assert.equal(result.weights.filter(w=>w===1).length,2);
});

test('게시판 변경은 각 전망 기준일 및 파일·종목·직전값까지 대조한다',async()=>{
 const {revisionBasis}=await import('../scripts/phase25-publication-diff.mjs');
 const file='prices.json',ticker='CL=F';
 const observation={date:'2026-12-29',previousDate:'2026-12-28',publishedPair:{file,ticker}};
 const definitions=[{id:'wti',used:true,observation}];
 const changes=['27','28','29','30'].map(d=>({date:'2026-12-'+d,ticker,status:'revised'}));
 const files={[file]:{changes},'other.json':{changes:[changes[1]]}};
 const read=asOf=>revisionBasis(files,{asOf,definitions});
 const r=read('2026-12-29');
 assert.deepEqual([r.currentPair,r.afterCutoff,r.otherHistory],[2,1,2]);
 assert.deepEqual(r.rows.map(x=>x.side),[null,'prior','current',null,null]);
 assert.equal(read('2026-12-30').afterCutoff,0);
 assert.throws(()=>read('2026-12-28'),/기준일 이후/);
});

test('source pairs use session cutoffs and keep subsequent checks out of v3',()=>{
 for(const [day,nqCount,cnnCount] of [['2026-12-28',5,8],['2026-12-29',6,9]]){
  const nq=trackerReference('nasdaq100_futures',null,null,day);
  const pairs=nq.comparisons.filter(c=>c.comparisonUrl);
  assert.equal(new Set(pairs.map(p=>p.url)).size,nqCount);
  assert.equal(pairs.length,nqCount);
  assert.ok(pairs.every(p=>p.detail.slice(0,10)<=day&&p.comparisonUrl.includes('littlebirdtrading.com')&&p.detail.includes('등락폭 아님')));
  assert.ok(nq.comparisons.some(c=>c.detail.includes(day+'까지 공통 관측 '+nqCount+'일')&&c.detail.includes('2026-12-17 1135.25 pt')));
  const cnn=trackerReference('cnn_fear_greed',null,null,day);
  assert.ok(cnn.comparisons.some(c=>c.detail.includes(day+'까지 공통 관측 '+cnnCount+'일 중 8일 불일치')&&c.detail.includes('방향 불일치 2구간')));
  assert.equal(cnn.comparisons.filter(c=>c.comparisonUrl?.includes('thestockcheck.com')&&c.detail.includes('전망 기준일 이후 확인')).length,9);
  assert.ok(cnn.comparisonHold&&nq.comparisonHold);
 }
});

test('v3 입력 변환 뒤에도 원행의 종가·거래일·통화·가격 기준이 일치해야 한다',async()=>{
 const {reportedClose}=await import('../src/phase25/public-inputs.mjs');
 for(const id of ['nasdaq100','sp500','us10y','wti','usdkrw']){
  const item=series(id);
  const run=()=>weigh(new Map([[id,item]]),matches,date(29),true);
  for(const i of [5,28,29]){
   const original=item.rows[i];
   const row={...original,close_price:String(original.value),trading_date:original.date};
   item.rows[i]=row;
   assert.equal(run().used.length,1,id);
   for(const change of [{close:1},{close_price:1},{close_price:[row.value]},
     {trading_date:date(10)},{currency:'EUR'},{price_basis:'adjusted_close'}]){
    item.rows[i]={...row,...change};
    assert.equal(run().used.length,0,id);
    assert.equal(reportedClose({...item.rows[i],ticker:item.binding.symbol}),false,id);
   }
   item.rows[i]=original;
  }
  assert.equal(reportedClose({ticker:item.binding.symbol,date:date(1),close:1,value:2}),false);
 }
});

test('기준일 이후 정정·참고 링크는 앞선 v3 판단을 바꾸지 않으며 날짜 충돌은 보류한다',()=>{
 for(const id of ['nasdaq100','sp500','us10y','wti','usdkrw']){
  const item=series(id),items=new Map([[id,item]]);
  const run=i=>weigh(items,matches,date(i),true);
  const before=run(29);
  assert.equal(before.used.length,1);
  for(const change of [{state:'revision'},{close:1},{sourceUrl:'https://fred.stlouisfed.org/data/DGS2'}]){
   item.rows.push({...item.rows[29],date:date(30),...change});
   assert.deepEqual(run(29),before);
   assert.equal(run(30).used.length,0);
   item.rows.pop();
  }
  item.rows.push({...item.rows[29],date:date(30),trading_date:date(29)});
  assert.equal(run(29).used.length,0);
 }
});

test('평가용 환율의 참고 링크는 H.10 입력과 분리하고 원천 충돌은 보류한다',()=>{
 const fx=series('usdkrw'),items=new Map([[fx.id,fx]]);
 const run=()=>weigh(items,matches,date(30),true);
 const before=run();
 assert.equal(before.used.length,1);
 const sourceUrl='https://fred.stlouisfed.org/data/DGS2';
 fx.rows.push({date:date(30),source:'Yahoo Finance KRW=X',value:1300,sourceUrl});
 assert.deepEqual(run(),before);
 assert.equal(fx.rows.length,31);
 fx.rows[29].sourceUrl=sourceUrl;
 assert.equal(run().used.length,0);
});

test('금리 대조는 후속 정정 이전의 관측쌍만 유지한다',()=>{
 const bond=series('us10y'),items=new Map([[bond.id,bond]]);
 bond.rows[29].state='revision';
 const pair=yieldPairReader(items);
 assert.deepEqual(pair(date(27),date(28)),{source:'test',bp:100});
 assert.equal(pair(date(28),date(29)),null);
 assert.equal(pair(date(26),date(28)),null);
});
