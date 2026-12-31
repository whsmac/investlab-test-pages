import {DAILY_REPORT_RECEIPTS} from '../src/market/phase15-daily-report-facts.mjs';
import {TRACKER_FACT_RECEIPTS} from '../src/market/phase15-tracker-fact-receipts.mjs';
import {DAILY_REVIEW_LOG} from '../src/market/phase15-daily-review-events.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
// Full page module integration with synthetic DOM and intercepted fixture fetch only.
// Not browser rendering, live data, auth/RLS verification, or deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {NQ_YAHOO_SOURCE} from '../src/market/phase15-nq-yahoo-local-history.mjs';
import {AUTH_STORAGE,CONFIG_STORAGE} from '../src/market/phase15-private-m2.mjs';
import {BOARD_M2_RECEIPTS,m2ReceiptPlan} from '../src/market/phase15-m2-receipts.mjs';
import {OFFICIAL_GAP_IDS,OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {RECURRING_PRIVATE_IDS,ALL_PRIVATE_IDS} from '../src/market/phase15-official-gap.mjs';
import {PENDING_OFFICIAL_IDS} from '../src/market/phase15-collection-policy.mjs';
import {SECTION_GUIDANCE} from '../src/market/phase15-interpretation.mjs';

import {Node,descendants,by,cls} from './helpers/phase15-dom-fixture.mjs';
const html=readFileSync(new URL('../market-trends.html',import.meta.url),'utf8');
const sample=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url),'utf8'));
// Simulated clock only: tests must remain executable as verified metadata is appended.
const m2Plan=m2ReceiptPlan(),fixtureNow=Math.max(Date.now(),Date.parse(m2Plan.at(-1).releaseDate+'T12:00:00Z'),...[...RECURRING_RECEIPTS,...CURATED_REPORT_RECEIPTS,...TRACKER_FACT_RECEIPTS,...DAILY_REPORT_RECEIPTS].map(r=>Date.parse(r.collectedAt)+1),Date.parse(DAILY_REVIEW_LOG.at(-1).completedAt)+1);
const date=n=>new Date(fixtureNow-n*86400000).toISOString().slice(0,10);
const series=Array.from({length:40},(_,i)=>({date:date(40-i),close:100+i}));
const prices=['^TNX','CL=F','GC=F','XLK'].flatMap((ticker,j)=>series.map((r,i)=>({ticker,source_symbol:ticker,trading_date:r.date,close_price:String(j===0?4+i/100:r.close),currency:'USD',price_basis:'unadjusted_close'})));
const benchmark=['SPX','NDX'].flatMap(ticker=>series.map(r=>({ticker,source_symbol:ticker==='SPX'?'^GSPC':'^NDX',date:r.date,close:String(r.close),unit:'index_points',currency:'USD',price_basis:'index_close'})));
const origin='https://whsmac.github.io/investlab-test-pages/';
const watchRows=['MSFT','GOOGL','AMZN','META','TSLA','SPCX'].map(ticker=>({ticker,trading_date:date(1),close_price:'100',currency:'USD',price_basis:'unadjusted_close'}));
const fixtures={
 'data/yahoo-public-review.json':{mode:'REVIEW_ONLY',source:'Yahoo Finance',database_insert_authorized:false,writes_performed:0,published_at:new Date(fixtureNow).toISOString(),observations:watchRows,row_count:watchRows.length},
 'data/market-trends-public-review.json':{mode:'MARKET_TRENDS_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,generated_on:date(0),observations:prices,row_count:prices.length},
 'data/market-index-benchmarks.json':{mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',generated_on:date(0),database_writes:0,writes_performed:0,observations:benchmark,row_count:benchmark.length},
 'data/portfolio-public-history.json':{format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / Federal Reserve H.10 DEXKOUS',database_writes:0,rows:[{ticker:'USDKRW',date:date(2),close:1400}]},
 'data/recent-usdkrw-history.json':{format:'PILOT_RECENT_FX_V1',source:'Yahoo Finance KRW=X',database_writes:0,rows:[{ticker:'USDKRW',date:date(1),close:1401}]},
 'docs/phase2/fomc-source-samples-20261215.json':sample
};
test('whole 1.5 module initial/refresh/period interactions, exact read-only fixture routes, no-auth fail closed',async t=>{
 t.mock.timers.enable({apis:['Date'],now:fixtureNow});
 const root=new Node('body');for(const m of html.matchAll(/id="([^"]+)"/g)){const n=new Node('fixture-container');n.id=m[1];root.append(n);}
 const documentEvents={},document={hidden:false,addEventListener:(k,f)=>documentEvents[k]=f,body:root,createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),getElementById:id=>by(root,n=>n.id===id)};
 const listeners={},window={addEventListener:(k,f)=>listeners[k]=f,localStorage:{getItem:()=>null}};
 const calls=[],pinnedNqCalls=[],fetcher=async(url,opt)=>{
  if(url===NQ_YAHOO_SOURCE.url){assert.equal(opt.credentials,'omit');assert.equal(opt.redirect,'error');pinnedNqCalls.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(5)};}
  assert.equal(typeof url,'string');assert.ok(url.startsWith(origin));assert.equal(opt?.credentials,'omit');assert.equal(opt?.redirect,'error');assert.ok(!opt?.method||opt.method==='GET');
  const path=url.slice(origin.length);assert.ok(Object.hasOwn(fixtures,path),'unexpected route '+path);calls.push(path);
  return {ok:true,headers:{get:()=> 'application/json'},json:async()=>structuredClone(fixtures[path])};
 };
 const globals={document,window,location:{href:origin+'market-trends.html'},fetch:fetcher},previous=Object.fromEntries(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 for(const [k,v] of Object.entries(globals))Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});
 const card=id=>document.getElementById('indicator-'+id);
 const detail=id=>by(card(id),n=>n.dataset.detailKey==='main');
 const select=label=>by(document.getElementById('indicatorPeriod'),n=>n.textContent===label).onclick();
 try{
  await import('../src/ui/phase15-market-trends.mjs');
  assert.equal(document.getElementById('m2PrivateHeading').textContent,'본인 연구 보관본 ('+ALL_PRIVATE_IDS.length+'개 항목)');
  assert.equal(document.getElementById('m2PrivateRead').textContent,'본인 저장 지표 '+ALL_PRIVATE_IDS.length+'개 열기');
  assert.doesNotMatch(html,/본인 (?:연구 보관본 \(10개|저장 지표 10개)/);

  assert.equal(document.getElementById('phase15ReferenceCoverage').textContent,'');
  assert.equal(calls.length,0);document.getElementById('accountHistoryRetry').onclick();assert.match(document.getElementById('accountHistoryStatus').textContent,/로그인 후/);assert.equal(calls.length,0);assert.equal(descendants(root).filter(n=>n.dataset.indicatorId).length,48);
  assert.equal(descendants(root).filter(n=>n.dataset.sectionId).length,11);
  assert.equal(document.getElementById('phase15Updates').children.length,60);
  for(const n of descendants(root).filter(n=>n.dataset.indicatorId)){
   assert.match(n.textContent,/지표 해석/);
   assert.match(document.getElementById('phase15-update-'+n.dataset.indicatorId).textContent,/갱신 확인.*일일 점검/);
  }
  for(const n of descendants(root).filter(n=>n.dataset.sectionId))assert.match(document.getElementById('phase15-update-'+n.dataset.sectionId).textContent,/갱신 확인/);
  assert.match(document.getElementById('phase15-update-update_status').textContent,/갱신 확인/);
  assert.equal(document.getElementById('phase15UpdateGuidance').textContent,SECTION_GUIDANCE.update_status);
  assert.match(html,/id="phase15UpdateGuidance"/);assert.ok(html.includes(SECTION_GUIDANCE.update_status));

  assert.equal(PENDING_OFFICIAL_IDS.filter(id=>card(id).textContent.includes('추가 수집 보류')).length,16);
  const holdDetails=id=>by(card(id),n=>n.dataset.detailKey==='hold-source');
  assert.equal(PENDING_OFFICIAL_IDS.filter(id=>holdDetails(id)).length,17);
  assert.match(holdDetails('hy_spread').textContent,/InvestLab 미수집/);
  assert.match(holdDetails('hy_spread').textContent,/트래커 값\/기준일 미대조/);
  assert.equal(by(holdDetails('hy_spread'),n=>n.tag==='a'&&n.href.includes('fred.stlouisfed.org')).rel,'noopener noreferrer');
  assert.equal(descendants(holdDetails('vix')).filter(n=>n.tag==='a').length,7);
  assert.ok(by(holdDetails('vix'),n=>n.tag==='a'&&n.href==='https://www.cboe.com/terms/'));
  assert.ok(by(holdDetails('vix'),n=>n.tag==='a'&&n.href==='https://finance.yahoo.com/quote/%5EVIX/'));
  assert.match(holdDetails('vix').textContent,/Hansuk 12\/28 개인 연구 온라인 이용 승인/);
  assert.equal(calls.length,0);
  assert.equal(holdDetails('on_rrp'),undefined);
  holdDetails('hy_spread').open=true;
  listeners.pageshow();
  for(let i=0;i<25&&!card('sp500').textContent.includes('정상');i++)await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls.slice().sort(),Object.keys(fixtures).sort());assert.equal(pinnedNqCalls.length,1);
  assert.match(card('sp500').textContent,/정상/);assert.match(card('sp500').textContent,/기존 파일 생성 기준일/);assert.match(card('us10y').textContent,/기존 파일 생성 기준일/);assert.match(card('sp500').textContent,/원천 발표일 미확인/);assert.doesNotMatch(card('sp500').textContent,/원천 발표일 \d{4}-/);assert.match(card('us10y').textContent,/bp/);assert.match(card('fed_target_range').textContent,/선별 FOMC 발표 표본/);
  assert.match(document.getElementById('market_summary').textContent,/두 지수 상승/);
  assert.match(document.getElementById('phase15Updates').textContent,/수집 기록 미확인/);
  const filter=document.getElementById('phase15UpdateFilter'),search=document.getElementById('phase15UpdateSearch'),list=document.getElementById('phase15Updates');
  filter.value='hold';filter.onchange();assert.equal(list.children.length,16);assert.match(document.getElementById('phase15UpdateCount').textContent,/16 \/ 전체 60/);
  assert.equal(by(list,n=>n.tag==='a'&&n.href==='#indicator-nasdaq100_futures').textContent,'CME 나스닥100 선물');
  search.value='ppi';search.oninput();assert.equal(list.children.filter(n=>n.dataset.itemId).length,0);assert.equal(calls.length,6);
  select('6개월');assert.equal(list.children.filter(n=>n.dataset.itemId).length,0);
  assert.equal(holdDetails('hy_spread').open,true);
  search.value='VIX';search.oninput();assert.equal(list.children.filter(n=>n.dataset.itemId).length,0);
  filter.value='all';filter.onchange();assert.equal(list.children.length,1);assert.equal(list.children[0].dataset.itemId,'vix');
  search.value='';search.oninput();assert.equal(list.children.length,60);assert.equal(calls.length,6);
  const dailySelect=document.getElementById('phase15DailyRun'),dailyStatus=document.getElementById('phase15DailyStatus');
  assert.ok(dailySelect.children.length>=4);dailySelect.value=DAILY_REVIEW_LOG[1].completedAt;dailySelect.onchange();
  assert.match(dailyStatus.textContent,/읽기\/관측값은 현재 기준/);assert.match(by(list,n=>n.dataset.itemId==='sox').textContent,/웹 보도 확인 · 이용조건 보류/);
  dailySelect.value=DAILY_REVIEW_LOG[2].completedAt;dailySelect.onchange();
  assert.match(by(list,n=>n.dataset.itemId==='sox').textContent,/신규\/정정\/보강 관측 저장 확인/);
  assert.match(dailyStatus.textContent,/저장 확인 19/);filter.value='daily-attention';filter.onchange();assert.equal(list.children.length,20);
  assert.ok(!list.children.some(n=>n.dataset.itemId==='sox'));assert.equal(calls.length,6);filter.value='all';filter.onchange();dailySelect.value=DAILY_REVIEW_LOG[3].completedAt;dailySelect.onchange();assert.match(dailyStatus.textContent,/저장 확인 21/);filter.value='daily-attention';filter.onchange();assert.equal(list.children.length,18);assert.ok(!list.children.some(n=>['cnn_fear_greed','sp500_forward_pe'].includes(n.dataset.itemId)));filter.value='all';filter.onchange();dailySelect.value=DAILY_REVIEW_LOG[4].completedAt;dailySelect.onchange();assert.match(dailyStatus.textContent,/저장 확인 23/);filter.value='daily-attention';filter.onchange();assert.equal(list.children.length,16);assert.ok(!list.children.some(n=>['cdx_ig','cdx_hy'].includes(n.dataset.itemId)));filter.value='all';filter.onchange();dailySelect.value='';dailySelect.onchange();

  assert.equal(descendants(document.getElementById('sectorComparison')).filter(n=>cls(n,'phase15-sector-compare-row')).length,11);
  for(const id of ['spy','qqq','dia','soxx'])assert.match(document.getElementById('heatmap_'+id).textContent,/과거 구성 판본/);
  assert.equal(document.getElementById('contracts_table').textContent.includes('발표된 범위 없음'),true);
  detail('sp500').open=true;detail('cpi_core').open=true;by(detail('cpi_core'),n=>n.dataset.detailKey==='references').open=true;
  select('1일');assert.equal(detail('sp500').open,true);assert.equal(detail('cpi_core').open,true);assert.equal(by(detail('cpi_core'),n=>n.dataset.detailKey==='references').open,true);
  const svg=by(detail('sp500'),n=>n.tag==='svg'),info=by(detail('sp500'),n=>cls(n,'chart-detail'));svg.events.keydown({key:'Home',preventDefault(){}});assert.match(info.textContent,new RegExp(date(2)));
  select('3년');assert.match(card('sp500').textContent,/기간 시작 관측값 부족/);assert.equal(calls.length,6);
  // B161 actual application wiring using synthetic VIX pair, no extra request.
  const selected=(name,text)=>{const blob=new Blob([text]);return {name,size:blob.size,text:()=>blob.text(),arrayBuffer:()=>blob.arrayBuffer()};};
  const batchFiles=document.getElementById('phase15LocalBatchFiles'),batchStatus=document.getElementById('phase15LocalBatchStatus');
  batchFiles.files=[selected('VIX_History.csv','DATE,OPEN,HIGH,LOW,CLOSE\n12/07/2026,12,16,11,14\n12/08/2026,13,17,12,15\n'),selected('VIXCLS.csv','observation_date,VIXCLS\n2026-12-07,14\n2026-12-08,15\n')];
  await document.getElementById('phase15LocalBatchOpen').onclick();
  assert.match(batchStatus.textContent,/2개 파일 \/ 1개 조회 경로/);
  assert.match(card('vix').textContent,/두 보관 CSV의 일치 종가만 복원/);assert.equal(calls.length,6);
  document.getElementById('phase15LocalBatchClear').onclick();
  assert.match(batchStatus.textContent,/해제/);assert.doesNotMatch(card('vix').textContent,/두 보관 CSV의 일치 종가만 복원/);assert.equal(calls.length,6);
  const watch=document.getElementById('watchlist');by(watch,n=>n.tag==='button'&&n.textContent==='본인 인증 후 관심종목 불러오기').onclick();
  for(let i=0;i<10&&!watch.textContent.includes('본인 인증 실패');i++)await new Promise(resolve=>setImmediate(resolve));
  assert.match(watch.textContent,/본인 인증 실패/);assert.equal(calls.length,6);
  await document.getElementById('m2PrivateRead').onclick();
  assert.match(document.getElementById('m2PrivateStatus').textContent,/실패/);assert.equal(by(card('m2'),n=>cls(n,'latest')).textContent,'—');assert.equal(calls.length,6);
  listeners.storage({key:null});assert.match(document.getElementById('m2PrivateStatus').textContent,/해제/);
  // Existing SDK facade only; simulated owner / document reads. No credentials or external SDK.
  const owner='11111111-1111-4111-8111-111111111111',identity={data:{user:{id:owner,is_anonymous:false}}};
  const saved=(key,d,base)=>({user_id:owner,module:'research_reference',document_key:key,revision:1,payload:{format:'INVESTLAB_BOARD_H6_RELEASES_V1',scope:'private-descriptive-only',sourceProvider:'Federal Reserve Board',rightsUrl:'https://www.federalreserve.gov/disclaimer.htm',seriesId:'H6/H6_M2/M2.M',unit:'USD billions',seasonalAdjustment:'SA',sourceTable:'Table 1',datePrecision:'day',modelEligible:false,historicalPointInTimeEligible:false,firstAvailableVerified:false,reviewDate:d,releases:[{releaseDate:d,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+d.replaceAll('-','')+'/',publishedAt:null,verifiedAvailableAt:null,rows:Array.from({length:17},(_,i)=>[new Date(Date.UTC(2026,Number(d.slice(5,7))-2-16+i,1)).toISOString().slice(0,7),(base+i).toFixed(1)])}]}});
  const docs=[saved('board_h6_releases_202312_202611','2026-11-24',100),saved(BOARD_M2_RECEIPTS[1].exact,'2026-12-22',110)];
  // Optional local-only one-time readback fixture. Never committed or read by normal tests.
  const receiptFile=process.env.PHASE15_PRIVATE_RECEIPT_FIXTURE;
  const receipts=receiptFile?JSON.parse(readFileSync(receiptFile,'utf8')).map(x=>({user_id:owner,module:'research_reference',document_key:x.key,revision:1,payload:x.payload})):[];
  const hasOld=receipts.some(x=>x.payload.itemId==='fed_assets'),hasPce=receipts.some(x=>x.payload.itemId==='pce_core');
  const hasNew=['retail_buying','pension_buying','institutional_buying','dram_price','nand_price','margin_debt','cdx_ig','cdx_hy','cnn_fear_greed','sp500_forward_pe'].filter(id=>receipts.some(x=>x.payload.itemId===id));
  let omitNext=false;
  const readCalls=[],allowedArchiveKeys=new Set([...ARCHIVE_KEYS,...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS,...CURATED_REPORT_RECEIPTS,...TRACKER_FACT_RECEIPTS,...DAILY_REPORT_RECEIPTS].map(k=>k.key));
  const client={auth:{getUser:async()=>identity},from(table){
   assert.equal(table,'investlab_phase2_documents');let kind='',keys=[],ownerScoped=false,moduleScoped=false;
   const q={select(){return q;},eq(k,v){
    if(k==='user_id'){assert.equal(v,owner);ownerScoped=true;}
    if(k==='module'){assert.equal(v,'research_reference');moduleScoped=true;}
    if(k==='document_key'){assert.ok(m2Plan.some(x=>x.exact===v));keys=[v];kind='m2';}
    return q;
   },like(){assert.fail('wildcard private read');},in(k,v){assert.equal(k,'document_key');assert.ok(v.length&&v.every(x=>allowedArchiveKeys.has(x)));keys=v;kind='other';return q;},
   async limit(){assert.ok(ownerScoped&&moduleScoped&&keys.length);readCalls.push([...keys]);
    return {data:kind==='m2'?docs.filter(d=>keys.includes(d.document_key)&&(!omitNext||d!==docs[1])):receipts.filter(d=>keys.includes(d.document_key))};
   }};return q;
  }};
  window.localStorage.getItem=k=>k===CONFIG_STORAGE?JSON.stringify({url:'https://gopofxyezhwpfxbecrxd.supabase.co',key:'sb_publishable_fixture'}):k===AUTH_STORAGE?'synthetic-session':null;
  window.supabase={createClient:()=>client};
  // Force a pending authentication and hide before it resolves.
  let resolveAuth;client.auth.getUser=()=>new Promise(resolve=>resolveAuth=resolve);
  const pending=document.getElementById('m2PrivateRead').onclick();
  for(let i=0;i<15&&!resolveAuth;i++)await new Promise(r=>setImmediate(r));
  assert.ok(resolveAuth);document.hidden=true;documentEvents.visibilitychange();resolveAuth(identity);await pending;
  assert.equal(readCalls.length,0);assert.match(document.getElementById('m2PrivateStatus').textContent,/탭 이탈/);
  assert.equal(by(card('m2'),n=>cls(n,'latest')).textContent,'—');
  document.hidden=false;documentEvents.visibilitychange();client.auth.getUser=async()=>identity;
  await document.getElementById('m2PrivateRead').onclick();
  const initialReads=m2Plan.length+new Set(ARCHIVE_KEYS.map(k=>k.id)).size+RECURRING_PRIVATE_IDS.length;
  if(!receiptFile)assert.equal(readCalls.length,initialReads+1);else assert.ok(readCalls.length>=initialReads);
  assert.deepEqual(readCalls.slice(0,m2Plan.length),m2Plan.map(x=>[x.exact]));
  const firstReadPlan=structuredClone(readCalls);
  assert.match(document.getElementById('m2PrivateStatus').textContent,new RegExp((1+(hasOld?9:0)+(hasPce?2:0)+hasNew.length)+'/'+ALL_PRIVATE_IDS.length+' 연결'));
  if(hasOld){for(const id of OFFICIAL_GAP_IDS)assert.notEqual(by(card(id),n=>cls(n,'latest')).textContent,'—');assert.match(card('cpi_headline').textContent,/BLS.gov cannot vouch/);assert.match(card('fed_target_range').textContent,/변경 효력일 2026-12-10/);assert.match(card('fed_assets').textContent,/1회 보강 보관본/);}if(hasPce){for(const id of ['pce_headline','pce_core']){assert.notEqual(by(card(id),n=>cls(n,'latest')).textContent,'—');assert.match(card(id).textContent,/Table 2.8.4/);}}
  for(const id of hasNew){assert.notEqual(by(card(id),n=>cls(n,'latest')).textContent,'—');if(['retail_buying','pension_buying','institutional_buying'].includes(id)){assert.match(card(id).textContent,/공식 대안 지표/);assert.match(card(id).textContent,/트래커 일간 매수 추정과 다름/);assert.match(card(id).textContent,/2026-09-30/);assert.match(card(id).textContent,/2026-12-10/);assert.match(card(id).textContent,/6개월 순수급 누적|3년 순수급 누적/);assert.match(card(id).textContent,/연기금과 기관을 합산하지 않음/);}else if(id==='margin_debt'){assert.match(card(id).textContent,/공식 대안 지표/);assert.match(card(id).textContent,/FINRA 월말 고객 차변잔고 아님/);assert.match(card(id).textContent,/2026-09-30/);assert.match(card(id).textContent,/2026-12-10/);}else if(['dram_price','nand_price'].includes(id)){assert.match(card(id).textContent,/공식 대안 지표/);assert.match(card(id).textContent,/잠정치/);assert.match(card(id).textContent,/2020=100/);assert.match(card(id).textContent,/2026-11/);}else assert.match(card(id).textContent,/개별 보도\/추정값/);if(['cdx_ig','cdx_hy','sp500_forward_pe'].includes(id)){assert.match(card(id).textContent,/보도·추정 대안 지표/);assert.doesNotMatch(card(id).textContent,/공식 대안 지표/);}if(id.startsWith('cdx_')){assert.match(by(card(id),n=>cls(n,'latest')).textContent,/bp/);assert.match(card(id).textContent,/2026-12-24/);assert.match(card(id).textContent,/Open-Sourced Rates Observatory/);}}
  const referenceStatus=document.getElementById('phase15ReferenceCoverage');
  const expectedSupplemental=receipts.filter(r=>DAILY_REPORT_RECEIPTS.some(m=>m.key===r.document_key)).length;
  assert.match(referenceStatus.textContent,new RegExp('보관판 '+expectedSupplemental+'/'+DAILY_REPORT_RECEIPTS.length+' 복원'));
  assert.match(referenceStatus.textContent,/수용 판정과 별도/);
  if(expectedSupplemental===DAILY_REPORT_RECEIPTS.length){
   assert.match(referenceStatus.textContent,/우선 지표 다점 보조 이력 15\/15/);
   assert.match(referenceStatus.textContent,/공개 발표표 11\/11/);
   const supplement=key=>by(card('hbm_price'),n=>n.dataset.detailKey===key);
   assert.match(card('hbm_price').textContent,/발표판 다점/);
   supplement('daily-facts').open=true;supplement('daily-timelines').open=true;
   select('6개월');
   assert.equal(supplement('daily-facts').open,true);assert.equal(supplement('daily-timelines').open,true);
  }else if(expectedSupplemental===0){
   assert.match(referenceStatus.textContent,/우선 지표 다점 보조 이력 0\/15/);
   assert.match(referenceStatus.textContent,/일부 보관판 미복원/);
  }
  // B162: synthetic tracker data only. Local file lifecycle invalidates a
  // completed comparison; actual private/archive and tracker are not contacted.
  const cumulative=document.getElementById('phase15CumulativeCompare');
  const compareSample=JSON.stringify({format:'INVESTLAB_PHASE15_CUMULATIVE_COMPARISON_V1',rows:[{id:'vix',label:'합성 검증',source:'합성 보도',unit:'포인트',kind:'reported-close',target:null,asOf:'2026-12-08',sourceDate:null,dateKind:'발표일 미확인',url:'https://example.test/fixture',values:[876543]}]});
  const openCompare=async()=>{by(cumulative,n=>n.id==='phase15-cumulative-local-file').files=[selected('synthetic.json',compareSample)];by(cumulative,n=>n.tag==='button'&&n.textContent==='일괄 대조').onclick();for(let i=0;i<15&&!cumulative.textContent.includes('누적 대조 완료');i++)await new Promise(r=>setImmediate(r));assert.match(cumulative.textContent,/누적 대조 완료/);};
  await openCompare();assert.match(cumulative.textContent,/장기 이력 별도 대조 \(7개/);
  batchFiles.files=[selected('VIX_History.csv','DATE,OPEN,HIGH,LOW,CLOSE\n12/07/2026,12,16,11,14\n12/08/2026,13,17,12,15\n'),selected('VIXCLS.csv','observation_date,VIXCLS\n2026-12-07,14\n2026-12-08,15\n')];
  await document.getElementById('phase15LocalBatchOpen').onclick();assert.doesNotMatch(cumulative.textContent,/누적 대조 완료/);
  await openCompare();assert.match(cumulative.textContent,/장기 이력 별도 대조 \(8개/);assert.match(cumulative.textContent,/고정 SHA\/원천 판본 미확인/);assert.doesNotMatch(cumulative.textContent,/876543/);
  document.getElementById('phase15LocalBatchClear').onclick();assert.doesNotMatch(cumulative.textContent,/누적 대조 완료/);
  assert.equal(calls.length,6);assert.deepEqual(readCalls,firstReadPlan);
  assert.match(by(card('m2'),n=>cls(n,'latest')).textContent,/126/);assert.match(card('m2').textContent,/보관 발표일·관측월 수정 이력/);
  document.hidden=true;documentEvents.visibilitychange();
  assert.equal(referenceStatus.textContent,'');assert.doesNotMatch(card('hbm_price').textContent,/보조 이력 .*건/);
  assert.equal(by(card('m2'),n=>cls(n,'latest')).textContent,'—');assert.doesNotMatch(card('m2').textContent,/보관 발표일·관측월 수정 이력/);
  if(hasOld){for(const id of OFFICIAL_GAP_IDS.filter(x=>x!=='fed_target_range'))assert.equal(by(card(id),n=>cls(n,'latest')).textContent,'—');assert.match(card('fed_target_range').textContent,/선별 FOMC 발표 표본/);assert.doesNotMatch(card('cpi_headline').textContent,/BLS.gov cannot vouch/);}if(hasPce)for(const id of ['pce_headline','pce_core'])assert.equal(by(card(id),n=>cls(n,'latest')).textContent,'—');for(const id of hasNew)assert.equal(by(card(id),n=>cls(n,'latest')).textContent,'—');
  assert.doesNotMatch(document.getElementById('phase15Updates').textContent,new RegExp(BOARD_M2_RECEIPTS[1].exact));
  assert.equal(calls.length,6);assert.deepEqual(readCalls,firstReadPlan);
  document.hidden=false;documentEvents.visibilitychange();omitNext=true;
  await document.getElementById('m2PrivateRead').onclick();
  assert.match(document.getElementById('m2PrivateStatus').textContent,/일부 복원/);
  assert.match(card('m2').textContent,/부분 자료/);assert.match(card('m2').textContent,/발표 2026-12-22/);
  assert.match(card('m2').textContent,/복원 관측 기준/);assert.match(by(card('m2'),n=>cls(n,'latest')).textContent,/116/);
  assert.doesNotMatch(document.getElementById('phase15Updates').textContent,new RegExp(BOARD_M2_RECEIPTS[1].exact));
  listeners.storage({key:AUTH_STORAGE});assert.equal(referenceStatus.textContent,'');assert.equal(by(card('m2'),n=>cls(n,'latest')).textContent,'—');
  assert.deepEqual(readCalls,[...firstReadPlan,...firstReadPlan]);assert.equal(calls.length,6);assert.equal(pinnedNqCalls.length,1);

  assert.match(by(card('vix'),n=>cls(n,'latest')).textContent,/15\.43/);assert.match(card('vix').textContent,/Yahoo/);assert.equal(PENDING_OFFICIAL_IDS.filter(id=>card(id).textContent.includes('추가 수집 보류')).length,16);
 }finally{
  for(const [k,d] of Object.entries(previous))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
 }
});

