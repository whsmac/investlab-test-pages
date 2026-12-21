import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {validDay} from '../src/ledger/pilot-portfolio-history.mjs';

const source=readFileSync(new URL('../src/ui/pilot-investment-performance-page.mjs',import.meta.url),'utf8');
function setup(){
 const nodes=new Map(),renders=[];
 const get=id=>{
  if(!nodes.has(id))nodes.set(id,{textContent:'old',value:'',replaceChildren(){this.textContent='';}});
  return nodes.get(id);
 };
 get('historyStart').value='2020-01-01';get('historyEnd').value='2020-01-03';
 get('visualAccount').value='a';get('visualCurrency').value='MIXED';
 get('historyTradeTicker').onchange=()=>{throw Error('old callback');};
 let resolve,reject;
 const pending=new Promise((ok,fail)=>{resolve=ok;reject=fail;});
 const ctx={document:{getElementById:get},validDay,stopVisualPlayback(){},clearVisualPerformance(){get('visualHero').replaceChildren();},
  loadPortfolioHistoryMarket:()=>pending,renderPortfolioHistory:(...args)=>renders.push(args.slice(2))};
 const api=runInNewContext(source.slice(source.indexOf('const $='),source.indexOf('async function refresh()'))+
  "\ndata={};owner='test';revision='v1';({query,clear,revise(){revision='v2';}})",ctx);
 return {...api,get,resolve,reject,renders};
}
test('edited dates, account changes and ledger revisions invalidate pending results',async()=>{
 for(const change of [x=>x.get('historyStart').oninput(),x=>x.get('visualAccount').value='b',x=>x.revise(),x=>x.clear()]){
  const x=setup(),request=x.query();change(x);x.resolve(new Map());await request;
  assert.equal(x.renders.length,0);
 }
});
test('invalid periods and failed requests clear trade detail, callbacks and headlines',async()=>{
 for(const invalid of [true,false]){
  const x=setup();
  if(invalid)x.get('historyEnd').value='2019-12-31';
  const request=x.query();if(!invalid)x.reject(Error('unavailable'));await request;
  for(const id of ['historyTrades','historyTradePrices','historyQuantities','historyFx','visualHero','filterSummary'])assert.equal(x.get(id).textContent,'');
  assert.equal(x.get('historyTradeTicker').onchange,null);
  assert.ok(x.get('historyStatus').textContent);
 }
});
test('only latest request renders, mixed mode keeps USD prices and KRW totals',async()=>{
 const x=setup(),first=x.query();x.get('visualAccount').value='b';const second=x.query();
 x.resolve(new Map());await Promise.all([first,second]);
 assert.deepEqual(x.renders,[['2020-01-01','2020-01-03','b','KRW','USD']]);
});
