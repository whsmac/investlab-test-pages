import {directReader} from '../src/phase25/case-date.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {inputRoutes} from '../src/phase25/input-routes.mjs';
import {alternativeInput} from '../src/phase25/alternative-editions.mjs';
import {reportedClose} from '../src/phase25/public-inputs.mjs';
import {byId} from '../src/market/phase15-registry.mjs';

const ids=['nasdaq100','sp500','us10y','wti','usdkrw'];
const quote=(id,sourceUrl)=>({ticker:byId.get(id).binding.symbol,date:'2026-12-29',close:100,sourceUrl});

test('a ticker alone cannot turn a different tracker citation into a direct close',()=>{
 const links=new Map();
 for(const day of ['2026-12-28','2026-12-29','2026-12-30']){
  const rows=inputRoutes({used:[],excluded:[]},true,{},day);
  assert.equal(new Set(rows.map(row=>row.route.id)).size,47);
  for(const {route:{id},reference:r} of rows){
   if(!r)continue;
   const urls=[r.url,r.comparisonUrl,...(r.comparisons??[]).flatMap(c=>[c.url,c.comparisonUrl])];
   for(const url of urls.filter(Boolean)){
    links.set(url,id);
    if(/_(forward_pe|growth_margin)$/.test(id)){
     assert.ok(alternativeInput({id,binding:{url}}),url);
     assert.ok(alternativeInput({id,rows:[{sourceUrl:url.split('?')[0]}]}),url);
    }
   }
  }
 }
 assert.ok(links.size>0);
 for(const id of ids){
  assert.ok(reportedClose(quote(id)));
  for(const [url,owner] of links){
   if(owner===id)continue;
   const stripped=url.split(/[?#]/)[0]+'?utm_source=tracker#page=1';
   for(const sourceUrl of [url,stripped])
    assert.equal(reportedClose(quote(id,sourceUrl)),false,id+' '+sourceUrl);
  }
 }
});

test('URLs with different query identifiers and real provider feeds stay distinct',()=>{
 const history='https://beta.indexes.nasdaq.com/Index/History/NDX';
 assert.ok(reportedClose(quote('nasdaq100',history)));
 assert.equal(reportedClose(quote('sp500',history)),false);
 const other='https://www.statmuse.com/money/ask?q=unrelated';
 assert.equal(alternativeInput({id:'sp500',rows:[{sourceUrl:other}]}),false);
 assert.equal(alternativeInput({id:'fear_greed',rows:[{sourceUrl:'https://api.alternative.me/fng/'}]}),false);
 assert.equal(alternativeInput({id:'sp500_growth_margin',sourceUrl:'https://advantage.factset.com/other.pdf'}),false);
});

const sourceUrl='https://fred.stlouisfed.org/data/DGS2';
test('tickerless file provenance is checked independently of nested holdings',()=>{
 for(const header of [{mode:'BENCHMARK_REVIEW_ONLY'},{mode:'MARKET_TRENDS_REVIEW_ONLY'},
  {format:'PILOT_PUBLIC_HISTORY_V1'},{format:'PILOT_RECENT_FX_V1'}]){
  assert.ok(reportedClose({...header,rows:[{sourceUrl}]}));
  assert.equal(reportedClose({...header,sourceUrl}),false);
  assert.equal(reportedClose({...header,ticker:'OTHER',binding:{url:sourceUrl}}),false);
 }
});

test('historical pairs must match the implied instrument and raw close on both days',()=>{
 const input={id:'sp500',source:'Yahoo Finance',unit:'점',fields:[12],previousValue:11,signs:[1]};
 const from='2026-10-13',to='2026-10-14';
 function pair(index,extra){
  const rows=[from,to].map((date,i)=>({date,value:11-i,source:input.source,...(index===i?extra:{})}));
  return directReader(input,{...input,rows})({from,to,end:to,status:'opposite'});
 }
 for(const i of [0,1]){
  assert.ok(pair(i,{close:11-i}));
  for(const extra of [{sourceUrl},{close:24},{close_price:24},{source_symbol:'^NDX'}])
   assert.equal(pair(i,extra),undefined);
 }
});

test('GIW 판본 대조와 Nasdaq Trader 출처 대조는 기간과 정밀도를 분리한다',async()=>{
 const {routeCsv}=await import('../src/phase25/input-routes.mjs');
 const read=day=>inputRoutes({used:[],excluded:[]},true,{},day);
 const rows=read('2026-12-28');
 const compare=(rows,id)=>rows.find(r=>r.route.id===id).reference.comparisons.filter(c=>c.detail.includes('1.5 보관 대조'));
 const comp=compare(rows,'nasdaq'),sox=compare(rows,'sox');
 assert.equal(comp.length,3);
 assert.equal(sox.length,1);
 for(const r of [comp[0],sox[0]]){
  assert.match(r.detail,/2023-12-15 ~ 2026-12-24.*원값 759일 일치.*추가분은 비교 제외.*기준 종가 이후 수집/);
  assert.notEqual(r.url,r.comparisonUrl);
 }
 assert.match(comp[1].detail,/2026-12-22.*소수 둘째 자리 일치 245일 · 원값 일치 0일/);
 assert.match(comp[2].detail,/보고 종가 일치 245일.*FRED 후속 2일 제외/);
 assert.equal(compare(rows,'nasdaq100').length,0);
 assert.doesNotMatch(compare(read('2026-12-29'),'sox')[0].detail,/기준 종가 이후 수집/);
 const csv=routeCsv(rows,'NDX','2026-12-28','v3');
 for(const c of [...comp,...sox]){
  for(const text of [c.detail,c.url,c.comparisonUrl])assert.ok(csv.includes(text),text);
 }
});

test('1.5 점검 원문을 종목 코드만 바꿔 직접 종가로 복원하지 않는다',async()=>{
 const {reviewReceipts}=await import('../src/phase25/review-receipts.mjs');
 const urls=new Set(reviewReceipts.filter(r=>!ids.includes(r.id)).map(r=>r.url));
 assert.ok(urls.size);
 for(const url of urls){
  for(const id of ids){
   assert.equal(reportedClose(quote(id,url)),false,id+' '+url);
   const copy=new URL(url);
   copy.searchParams.set('utm_source','tracker');
   assert.equal(alternativeInput({id,binding:{url:copy.href}}),true,id+' '+url);
  }
 }
});

test('47개 지표 대조 내역의 출처 번호는 실제 원문을 가리키며 같은 주소를 반복하지 않는다',async()=>{
 const {comparisonSources}=await import('../scripts/phase25-reference-coverage.mjs');
 const rows=inputRoutes({used:[],excluded:[]},true,{},'2026-12-29');
 for(const {route:{id},reference} of rows){
  const {notes,urls}=comparisonSources(reference,id);
  const links=urls.split(' ').filter(Boolean);
  assert.equal(links.length,new Set(links).size);
  for(const c of reference?.comparisons??[]){
   assert.ok(notes.includes(c.detail),id);
   for(const [label,url] of [[c.source,c.url],[c.comparisonSource,c.comparisonUrl]]){
    if(!url)continue;
    assert.ok(links.includes(url),id);
    assert.ok(notes.includes(label+' ['+(links.indexOf(url)+1)+']'),id);
   }
  }
 }
 const bad={source:'a',url:'https://a.test',detail:'보고',comparisonSource:'b'};
 assert.throws(()=>comparisonSources({comparisons:[bad]},'nasdaq'),/대조 원문/);
});

test('발표 일정·물가 인용판·참고 그래프는 대조 원문으로만 연결한다',async()=>{
 const {routeEvidence}=await import('../src/phase25/input-routes.mjs');
 const {comparisonSources}=await import('../scripts/phase25-reference-coverage.mjs');
 const urls=new Set();
 for(const day of ['2026-12-28','2026-12-29']){
  const rows=inputRoutes({used:[],excluded:[]},true,{},day);
  for(const {route:{id},reference} of rows){
   if(ids.includes(id))continue;
   const {comparisons}=routeEvidence(id,reference,day,false);
   const source=comparisonSources(reference,id,comparisons);
   assert.ok(source.notes&&source.urls,id);
   if(/^(cpi|ppi|pce)_/.test(id))assert.match(source.notes,/관측월별 인용판/);
   for(const c of comparisons){
    assert.ok(source.notes.includes(c.detail),id);
    for(const url of [c.url,c.comparisonUrl].filter(Boolean)){
     assert.ok(source.urls.split(' ').includes(url),id);
     urls.add(url);
    }
   }
  }
 }
 for(const id of ids)for(const url of urls)
  assert.equal(reportedClose(quote(id,url)),false,id+' '+url);
});
