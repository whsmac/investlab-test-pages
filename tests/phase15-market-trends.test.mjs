import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {INDICATORS,SECTIONS,PERIODS,byId,SNAPSHOT_FIELDS} from '../src/market/phase15-registry.mjs';
import {calendarStart,supportsPeriod,periodView,priceIndex,changeBetween,adaptPhase1,loadPhase15,phase15PublishedReadOrigin} from '../src/market/phase15-model.mjs';
const ids='on_rrp srf sofr fed_assets fed_treasuries bank_reserves tga fed_target_range m2 us2y us10y usdkrw wti btc nasdaq100_futures sp500 dow nasdaq nasdaq100 sox hy_spread cdx_ig cdx_hy vix cnn_fear_greed fear_greed margin_debt retail_buying algo_buying pension_buying institutional_buying btc_etf sp500_forward_pe nasdaq100_forward_pe sox_forward_pe sp500_growth_margin nasdaq100_growth_margin cpi_headline cpi_core ppi_headline ppi_core pce_headline pce_core dram_price nand_price hbm_price gpu_price'.split(' ');
const day=(date,value)=>({date,value});
const history=[day('2023-12-23',100),day('2025-12-23',120),day('2026-06-23',130),day('2026-11-23',150),day('2026-12-16',160),day('2026-12-22',170),day('2026-12-23',200)];
const today=new Date('2026-12-26T00:00:00Z');
test('47 tracker indicators exactly once plus gold; all 12 non-indicator inventory rows',()=>{
 const actual=INDICATORS.filter(x=>x.tracker).map(x=>x.id);
 assert.equal(actual.length,47);assert.deepEqual(actual.sort(),ids.sort());assert.equal(new Set(INDICATORS.map(x=>x.id)).size,48);assert.equal(byId.get('gold').tracker,false);
 assert.deepEqual(SECTIONS.map(s=>s.id).sort(),'market_summary fed_briefing heatmap_spy heatmap_qqq heatmap_dia heatmap_soxx watchlist update_status contracts_table contracts_band inventory glossary'.split(' ').sort());
 for(const d of INDICATORS){assert.equal(d.display,'market-trends.html');assert.deepEqual(d.requiredFields,SNAPSHOT_FIELDS);}
});
test('six exact calendar periods and end-of-month clamp',()=>{
 assert.deepEqual(PERIODS.map(p=>p.id),['1d','1w','1m','6m','1y','3y']);
 assert.equal(calendarStart('2024-03-31','1m'),'2024-02-29');assert.equal(calendarStart('2024-02-29','1y'),'2023-02-28');
 assert.equal(calendarStart('2026-12-23','3y'),'2023-12-23');assert.throws(()=>calendarStart('2026-02-30','1m'));
});
test('actual observation bases, price returns and normalized chart',()=>{
 const d=byId.get('sp500');
 for(const [i,p] of PERIODS.entries()){const v=periodView(d,history,p.id);assert.equal(v.baseline,history[5-i].date);assert.equal(v.change.unit,'%');assert.equal(v.status,'조회 가능');}
 assert.equal(periodView(d,history,'3y').change.value,100);
 assert.equal(priceIndex(history)[0].value,100);assert.equal(priceIndex(history).at(-1).value,200);
 const holiday=periodView(d,[day('2026-12-18',100),day('2026-12-21',110)],'1d');
 assert.equal(holiday.baseline,'2026-12-18');
});
test('missing coverage does not fabricate returns; weekly and monthly gate short periods',()=>{
 assert.equal(periodView(byId.get('sp500'),history.slice(-2),'3y').change,null);
 assert.equal(periodView(byId.get('sp500'),[history.at(-1)],'1d').change,null);
 assert.equal(periodView(byId.get('sp500'),[day('2026-11-01',100),day('2026-12-23',120)],'1d').change,null);
 assert.equal(supportsPeriod(byId.get('m2'),'1w'),false);
 assert.equal(supportsPeriod(byId.get('fed_assets'),'1d'),false);
 assert.equal(supportsPeriod(byId.get('cpi_headline'),'1m'),true);
 assert.equal(periodView(byId.get('m2'),history,'1d').status,'주기상 선택 불가');
});
test('type-specific changes and no false price-like returns for flows/range',()=>{
 assert.ok(Math.abs(changeBetween('rate',4.2,4.3).value-10)<1e-9);assert.equal(changeBetween('rate',4,5).unit,'bp');
 assert.deepEqual(changeBetween('points',25,30),{value:5,unit:'pt'});
 assert.deepEqual(changeBetween('multiple',22,24),{value:2,unit:'배'});
 assert.deepEqual(changeBetween('balance',50,60),{value:10,unit:'금액',percent:20});
 assert.equal(changeBetween('flow',10,20),null);assert.equal(changeBetween('range',4,5),null);
});
test('reference definitions preserve design; no unapproved VIX observations or derived thresholds',()=>{
 assert.deepEqual(byId.get('vix').references.map(r=>r.value),[20,30]);
 assert.match(byId.get('vix').binding.reason,/Yahoo Finance .*개인 정기 수집/);assert.equal(byId.get('vix').binding.route,undefined);
 for(const id of ['cnn_fear_greed','fear_greed'])assert.deepEqual(byId.get(id).references.map(r=>r.value),[25,75]);
 for(const d of INDICATORS.filter(d=>d.group==='inflation'))assert.equal(d.references[0].value,2);
 assert.equal(byId.get('sp500_forward_pe').references[0].dynamic,'10y-average');
 assert.equal(byId.get('hy_spread').referencePending,true);
});
test('single existing source per connected item; gaps remain missing; metadata never fabricated',()=>{
 const trends={series:new Map([['^TNX',[{date:'2026-12-23',close:4.25}]],['CL=F',[{date:'2026-12-23',close:70}]],['GC=F',[{date:'2026-12-01',close:2300}]],['VIX',[{date:'2026-12-23',close:15}]]]),stale:new Set(['GC=F']),generatedOn:'2026-12-24'};
 const indices=new Map([['SPX',[{date:'2026-12-23',close:5000}]],['NDX',[{date:'2026-12-23',close:20000}]]]);
 const map=adaptPhase1({trends,indices,today});
 assert.equal(map.get('us10y').rows[0].value,4.25);
 assert.equal(map.get('gold').status,'지연');assert.equal(map.get('sp500').rows[0].value,5000);
 assert.equal(map.get('vix').rows.length,0);assert.equal(map.get('us2y').rows.length,0);
 assert.equal(map.get('us10y').collectedAt,null);assert.equal(map.get('us10y').sourcePublishedOn,null);assert.equal(map.get('us10y').sourceReportGeneratedOn,'2026-12-24');
 assert.equal(map.get('us10y').version,null);assert.equal(map.get('usdkrw').status,'자료 없음');
});
test('independent existing readers invoked once per refresh; failure does not discard other source',async()=>{
 const calls=[];
 const result=await loadPhase15({today,loadTrends:async()=>{calls.push('trends');throw Error('fixture');},loadIndices:async()=>{calls.push('indices');return new Map([['SPX',[{date:'2026-12-23',close:5000}]]]);},loadFx:async()=>{calls.push('fx');return {rows:[]};},loadFomc:async()=>{calls.push('fomc');throw Error('fixture');}});
 assert.deepEqual(calls.sort(),['fomc','fx','indices','trends']);assert.equal(result.items.get('us10y').status,'읽기 실패');assert.equal(result.items.get('sp500').status,'정상');
 assert.equal(result.items.get('nasdaq100').status,'자료 없음');
});
test('market page links only own UI; no duplicated legacy tiles or acquisition paths',()=>{
 const page=readFileSync(new URL('../market-trends.html',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../src/ui/phase15-market-trends.mjs',import.meta.url),'utf8');
 assert.match(page,/id="indicatorGrid"/);assert.match(page,/id="sectorGrid"/);assert.match(page,/phase15-market-trends\.mjs/);
 assert.equal((page.match(/id="indicatorPeriod"/g)||[]).length,1);assert.doesNotMatch(page,/src="[^"]*phase2/);
 assert.match(ui,/MARKET_SECTORS/);assert.doesNotMatch(ui,/\bfetch\s*\(/);assert.doesNotMatch(ui,/localStorage|sessionStorage|supabase/i);
});

test('monthly global periods use exact calendar month, preserve month-end labels and break graph on missing interior month',()=>{
 const def=byId.get('m2'),rows=[day('2026-09-30',100),day('2026-10-31',110),day('2026-11-30',120)];
 const v=periodView(def,rows,'1m');assert.equal(v.baseline,'2026-10-31');assert.equal(v.change.value,10);
 const missing=periodView(def,[rows[0],rows[2]],'1m');
 assert.equal(missing.change,null);assert.equal(missing.status,'정확한 기간 시작 기준월 부족');
 const six=Array.from({length:7},(_,i)=>day(new Date(Date.UTC(2026,4+i,1)).toISOString().slice(0,10),100+i));
 const gap=periodView(def,six.filter((_,i)=>i!==3),'6m');
 assert.equal(gap.change,null);assert.equal(gap.status,'기간 중 월별 관측 공백');
 assert.equal(gap.points.find(r=>r.date==='2026-09-01').breakBefore,true);
 assert.equal(six[4].breakBefore,undefined);
 assert.equal(periodView(def,[...rows.slice(0,2),day('2026-11-01',119),rows[2]],'1m').latest,null);
});
test('weekly observations: exact 7-day base for one week and no bridging missing weekly observations',()=>{
 const def=byId.get('fed_assets'),rows=[day('2026-11-25',100),day('2026-12-02',110),day('2026-12-09',120),day('2026-12-16',130),day('2026-12-23',140)];
 assert.equal(periodView(def,rows,'1w').change.value,10);
 assert.equal(periodView(def,rows.filter(r=>r.date!=='2026-12-16'),'1w').change,null);
 const gap=periodView(def,rows.filter(r=>r.date!=='2026-12-09'),'1m');
 assert.equal(gap.change,null);assert.equal(gap.points.find(r=>r.date==='2026-12-16').breakBefore,true);
});
test('existing index report date carried through optional metadata without changing legacy loader Map or implying publication',async()=>{
 const {loadPublishedMarketIndices}=await import('../src/market/load-published-market-indices.mjs');
 const observations=['SPX','NDX'].flatMap(ticker=>Array.from({length:20},(_,i)=>({ticker,source_symbol:ticker==='SPX'?'^GSPC':'^NDX',date:new Date(Date.UTC(2026,11,4+i)).toISOString().slice(0,10),close:'100',unit:'index_points',currency:'USD',price_basis:'index_close'})));
 const payload={mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,generated_on:'2026-12-24',observations,row_count:observations.length};
 const calls=[],opts={origin:'https://whsmac.github.io/investlab-test-pages/market-trends.html',today,fetcher:async(url,opt)=>{calls.push(url);return {ok:true,headers:{get:()=> 'application/json'},json:async()=>payload};}};
 const legacy=await loadPublishedMarketIndices(opts);assert.ok(legacy instanceof Map);
 const result=await loadPublishedMarketIndices({...opts,includeMetadata:true});assert.deepEqual(result.series,legacy);assert.equal(calls.length,2);
 const sp=adaptPhase1({today,indices:result}).get('sp500');assert.equal(sp.sourceReportGeneratedOn,'2026-12-24');assert.equal(sp.sourcePublishedOn,null);assert.equal(sp.collectedAt,null);
 for(const generatedOn of ['2026-12-22','2026-02-30','2027-01-01',null]){const item=adaptPhase1({today,indices:{...result,generatedOn}}).get('sp500');assert.equal(item.sourceReportGeneratedOn,null);assert.equal(item.rows.length,20);}
});

test('D08 loopback uses canonical published reads with the exact pinned FOMC fallback only; other origins cannot trigger reads',async()=>{
 const canonical='https://whsmac.github.io/investlab-test-pages/market-trends.html';
 const local='http://127.0.0.1:8765/market-trends.html';
 assert.equal(phase15PublishedReadOrigin(canonical),canonical);
 assert.equal(phase15PublishedReadOrigin(local),canonical);
 assert.equal(phase15PublishedReadOrigin(local+'?utm_source=chatgpt.com'),canonical);
 const calls=[];
 const fetcher=async(url,opts)=>{calls.push(url);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');throw Error('fixture only');};
 await loadPhase15({origin:local,fetcher});
 assert.deepEqual(calls.sort(),['data/market-trends-public-review.json','data/market-index-benchmarks.json','data/portfolio-public-history.json','data/recent-usdkrw-history.json','docs/phase2/fomc-source-samples-20261215.json'].map(x=>new URL(x,canonical).href).concat(new URL('docs/phase2/fomc-source-samples-20261215.json',local).href).sort());
 const expected=[...calls];calls.length=0;
 await loadPhase15({origin:local+'?utm_source=chatgpt.com',fetcher});
 assert.deepEqual(calls.sort(),expected);
 for(const other of ['http://localhost:8765/market-trends.html','http://127.0.0.1:8766/market-trends.html','http://127.0.0.1:8765/market-trends.html?x=1',local+'?utm_source=chatgpt.com&x=1',local+'?utm_source=other',local+'?utm_source=chatgpt.com#fragment',local+'?utm_source=chatgpt.com&utm_source=chatgpt.com','https://other.invalid/market-trends.html']){
  calls.length=0;assert.equal(phase15PublishedReadOrigin(other),other);
  await loadPhase15({origin:other,fetcher});assert.equal(calls.length,0);
 }
});

test('D08 FOMC local fallback accepts only exact already approved bytes; published and other origins never use it',async()=>{
 const local='http://127.0.0.1:8765/market-trends.html',canonical='https://whsmac.github.io/investlab-test-pages/market-trends.html';
 const file=new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url);
 const original=readFileSync(file),calls=[];
 const fetcher=async(url,opts)=>{calls.push(url);assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');if(!url.startsWith('http://127.0.0.1:8765/'))throw Error('fixture public read failed');return new Response(original,{headers:{'content-type':'application/json'}});};
 const result=await loadPhase15({origin:local,today,fetcher});
 assert.equal(result.errors.fomc,undefined);assert.equal(result.items.get('fed_target_range').rows.length,7);
 assert.match(result.items.get('fed_target_range').detail,/로컬 고정 판본/);
 assert.equal(result.items.get('fed_target_range').effectiveCoverage.complete,false);
 assert.equal(result.items.get('fed_target_range').modelEligible,false);
 assert.equal(calls.filter(x=>x.startsWith('http://127.0.0.1:8765/')).length,1);
 calls.length=0;const linkResult=await loadPhase15({origin:local+'?utm_source=chatgpt.com',today,fetcher});
 assert.equal(linkResult.errors.fomc,undefined);assert.equal(linkResult.items.get('fed_target_range').rows.length,7);assert.ok(calls.every(url=>!url.includes('utm_source')));
 const corrupt=await loadPhase15({origin:local,today,fetcher:async(url)=>{if(!url.startsWith('http://127.0.0.1:8765/'))throw Error('fixture');return new Response(Buffer.concat([original,Buffer.from(' ')]),{headers:{'content-type':'application/json'}});}});
 assert.equal(corrupt.errors.fomc,true);assert.equal(corrupt.items.get('fed_target_range').rows.length,0);
 calls.length=0;const published=await loadPhase15({origin:canonical,today,fetcher});assert.equal(published.errors.fomc,true);assert.ok(calls.every(x=>x.startsWith('https://whsmac.github.io/')));
});


test('B111 existing reader failure categories remain independent, safe, and non-fabricating',async()=>{
 const calls=[];
 const result=await loadPhase15({today,
  loadTrends:async()=>{calls.push('trends');throw Error('시장 동향 자동수집 파일 미게시');},
  loadIndices:async()=>{calls.push('indices');throw Error('시장지수 HTTP 403');},
  loadFx:async()=>{calls.push('fx');return {rows:[],primaryFailed:true,fallbackFailed:true};},
  loadFomc:async()=>{calls.push('fomc');throw Error('https://example.invalid/?private=redacted');}
 });
 assert.deepEqual(calls.sort(),['fomc','fx','indices','trends']);
 assert.deepEqual(result.diagnostics,{'market-trends':'not-published','market-indices':'http-response','portfolio-fx':'fx-both',fomc:'unknown'});
 for(const id of ['us10y','wti','gold','sp500','nasdaq100','usdkrw','fed_target_range']){
  const item=result.items.get(id);assert.equal(item.status,'읽기 실패');assert.equal(item.rows.length,0);
  assert.equal(item.lastAsOf,null);assert.equal(item.collectedAt,null);assert.doesNotMatch(item.detail,/example.invalid|private=|redacted/);
 }
 assert.match(result.items.get('us10y').detail,/미게시 \(404 응답\)/);
 assert.match(result.items.get('sp500').detail,/HTTP 응답 오류/);
 assert.match(result.items.get('usdkrw').detail,/기본·보조 환율 경로 모두/);
 assert.match(result.items.get('fed_target_range').detail,/상세 원인 미확인/);
 const {projectUpdateLedger,itemUpdateSummary}=await import('../src/market/phase15-update-ledger.mjs');
 const ledger=projectUpdateLedger(result.items,{knownAt:today.toISOString()});
 const row=ledger.find(r=>r.id==='us10y');
 assert.equal(row.readStatus,'읽기 실패');assert.match(row.detail,/404 응답/);
 assert.match(itemUpdateSummary(row).read,/관측\/자료 기준일 미확인/);
 assert.doesNotMatch(JSON.stringify(row),/private=|example.invalid/);

});
test('B111 empty source, stale observations, rejected address and request failure are not interchangeable',async()=>{
 const result=await loadPhase15({today,
  loadTrends:async()=>{throw Error('허용되지 않은 TEST 페이지');},
  loadIndices:async()=>new Map([['NDX',[{date:'2026-12-01',close:100}]]]),
  loadFx:async()=>{throw new TypeError('private example never displayed');},
  loadFomc:async()=>{throw new SyntaxError('private malformed content');}
 });
 assert.deepEqual(result.diagnostics,{'market-trends':'address-rejected','portfolio-fx':'request-or-processing',fomc:'response-format'});
 assert.match(result.items.get('us10y').detail,/허용된 기존 주소/);
 assert.match(result.items.get('usdkrw').detail,/네트워크\/접근 원인 미확정/);
 assert.match(result.items.get('fed_target_range').detail,/형식 또는 판본 확인 실패/);
 assert.equal(result.items.get('sp500').status,'자료 없음');assert.match(result.items.get('sp500').detail,/관측값 미확인/);
 assert.equal(result.items.get('nasdaq100').status,'지연');assert.match(result.items.get('nasdaq100').detail,/7일 초과/);
 assert.doesNotMatch(JSON.stringify(result.diagnostics),/private/);
});
