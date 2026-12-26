// Full page module integration with synthetic DOM and intercepted fixture fetch only.
// Not browser rendering, live data, auth/RLS verification, or deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PENDING_OFFICIAL_IDS} from '../src/market/phase15-collection-policy.mjs';

class Node{
 constructor(tag){this.tag=tag;this.attrs={};this.children=[];this.dataset={};this.style={};this.events={};this.className='';this._text='';this.open=false;this.classList={add:(...names)=>{this.className=[this.className,...names].filter(Boolean).join(' ');}};}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 set textContent(v){this._text=String(v);this.children=[];}
 append(...values){for(const v of values)this.children.push(v);}
 replaceChildren(...values){this._text='';this.children=[...values];}
 insertBefore(node,ref){this.children.splice(this.children.indexOf(ref),0,node);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,f){this.events[k]=f;}
 focus(){this.focused=true;}
 getBoundingClientRect(){return {left:0,width:400};}
 querySelectorAll(selector){
  const match={
   '[data-indicator-id]':n=>!!n.dataset.indicatorId,
   'details[open][data-detail-key]':n=>n.tag==='details'&&n.open&&!!n.dataset.detailKey,
   '[aria-pressed="true"]':n=>n.attrs['aria-pressed']==='true'
  }[selector];
  if(!match)throw Error('Unsupported fixture selector '+selector);
  return descendants(this).filter(match);
 }
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
const descendants=n=>n.children.flatMap(c=>[c,...descendants(c)]);
const by=(node,predicate)=>descendants(node).find(predicate);
const cls=(node,c)=>node.className.split(' ').includes(c);
const html=readFileSync(new URL('../market-trends.html',import.meta.url),'utf8');
const sample=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url),'utf8'));
const date=n=>new Date(Date.now()-n*86400000).toISOString().slice(0,10);
const series=Array.from({length:40},(_,i)=>({date:date(40-i),close:100+i}));
const prices=['^TNX','CL=F','GC=F','XLK'].flatMap((ticker,j)=>series.map((r,i)=>({ticker,source_symbol:ticker,trading_date:r.date,close_price:String(j===0?4+i/100:r.close),currency:'USD',price_basis:'unadjusted_close'})));
const benchmark=['SPX','NDX'].flatMap(ticker=>series.map(r=>({ticker,source_symbol:ticker==='SPX'?'^GSPC':'^NDX',date:r.date,close:String(r.close),unit:'index_points',currency:'USD',price_basis:'index_close'})));
const origin='https://whsmac.github.io/investlab-test-pages/';
const fixtures={
 'data/market-trends-public-review.json':{mode:'MARKET_TRENDS_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,generated_on:date(0),observations:prices,row_count:prices.length},
 'data/market-index-benchmarks.json':{mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,observations:benchmark,row_count:benchmark.length},
 'data/portfolio-public-history.json':{format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / Federal Reserve H.10 DEXKOUS',database_writes:0,rows:[{ticker:'USDKRW',date:date(2),close:1400}]},
 'data/recent-usdkrw-history.json':{format:'PILOT_RECENT_FX_V1',source:'Yahoo Finance KRW=X',database_writes:0,rows:[{ticker:'USDKRW',date:date(1),close:1401}]},
 'docs/phase2/fomc-source-samples-20261215.json':sample
};
test('whole 1.5 module initial/refresh/period interactions, exact read-only fixture routes, no-auth fail closed',async()=>{
 const root=new Node('body');for(const m of html.matchAll(/id="([^"]+)"/g)){const n=new Node('fixture-container');n.id=m[1];root.append(n);}
 const document={body:root,createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),getElementById:id=>by(root,n=>n.id===id)};
 const listeners={},window={addEventListener:(k,f)=>listeners[k]=f,localStorage:{getItem:()=>null}};
 const calls=[],fetcher=async(url,opt)=>{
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
  assert.equal(calls.length,0);assert.equal(descendants(root).filter(n=>n.dataset.indicatorId).length,48);
  assert.equal(descendants(root).filter(n=>n.dataset.sectionId).length,11);
  assert.equal(document.getElementById('phase15Updates').children.length,60);
  assert.equal(PENDING_OFFICIAL_IDS.filter(id=>card(id).textContent.includes('Hansuk 결정 대기')).length,10);
  listeners.pageshow();
  for(let i=0;i<25&&!card('sp500').textContent.includes('정상');i++)await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls.slice().sort(),Object.keys(fixtures).sort());
  assert.match(card('sp500').textContent,/정상/);assert.match(card('us10y').textContent,/bp/);assert.match(card('fed_target_range').textContent,/선별 FOMC 발표 표본/);
  assert.match(document.getElementById('market_summary').textContent,/두 지수 상승/);
  assert.match(document.getElementById('phase15Updates').textContent,/수집 기록 미확인/);
  assert.equal(descendants(document.getElementById('sectorComparison')).filter(n=>cls(n,'phase15-sector-compare-row')).length,11);
  for(const id of ['spy','qqq','dia','soxx'])assert.match(document.getElementById('heatmap_'+id).textContent,/과거 구성 판본/);
  assert.equal(document.getElementById('contracts_table').textContent.includes('발표된 범위 없음'),true);
  detail('sp500').open=true;detail('cpi_core').open=true;by(detail('cpi_core'),n=>n.dataset.detailKey==='references').open=true;
  select('1일');assert.equal(detail('sp500').open,true);assert.equal(detail('cpi_core').open,true);assert.equal(by(detail('cpi_core'),n=>n.dataset.detailKey==='references').open,true);
  const svg=by(detail('sp500'),n=>n.tag==='svg'),info=by(detail('sp500'),n=>cls(n,'chart-detail'));svg.events.keydown({key:'Home',preventDefault(){}});assert.match(info.textContent,new RegExp(date(2)));
  select('3년');assert.match(card('sp500').textContent,/기간 시작 관측값 부족/);assert.equal(calls.length,5);
  const watch=document.getElementById('watchlist');by(watch,n=>n.tag==='button'&&n.textContent==='본인 인증 후 임시 편집').onclick();
  for(let i=0;i<10&&!watch.textContent.includes('본인 인증 실패');i++)await new Promise(resolve=>setImmediate(resolve));
  assert.match(watch.textContent,/본인 인증 실패/);assert.equal(calls.length,5);
  await document.getElementById('m2PrivateRead').onclick();
  assert.match(document.getElementById('m2PrivateStatus').textContent,/실패/);assert.equal(by(card('m2'),n=>cls(n,'latest')).textContent,'—');assert.equal(calls.length,5);
  listeners.storage({key:null});assert.match(document.getElementById('m2PrivateStatus').textContent,/해제/);
  assert.equal(by(card('vix'),n=>cls(n,'latest')).textContent,'—');assert.equal(PENDING_OFFICIAL_IDS.filter(id=>card(id).textContent.includes('Hansuk 결정 대기')).length,10);
 }finally{
  for(const [k,d] of Object.entries(previous))if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];
 }
});
