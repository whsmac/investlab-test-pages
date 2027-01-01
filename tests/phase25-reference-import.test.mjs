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
