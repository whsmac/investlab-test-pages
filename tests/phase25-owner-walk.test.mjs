import test from 'node:test';
import assert from 'node:assert/strict';
import {walkWindows,laggedPair,errorSummary,walkStudy,forwardCheck} from '../src/phase25/owner-walk.mjs';

test('lagged observations reject missing, late and broken pairs and expiry switches',()=>{
 const a='2026-12-21',b='2026-12-22',origin='2026-12-24';
 const map=new Map([[a,{value:3,expiration:'A'}],[b,{value:4,expiration:'A'}]]);
 const read=(credit=false)=>laggedPair(map,a,b,origin,credit);
 assert.equal(read(),1);
 assert.equal(read(true),1);
 for(const changes of [{breakBefore:true},{provisional:true},{sourcePublishedOn:origin},{state:'revision'},{value:null}]){
  map.set(b,{value:4,...changes});
  assert.equal(read(),null);
 }
 map.set(b,{value:4,expiration:'B'});
 assert.equal(read(true),null);
 map.delete(a);
 assert.equal(read(),null);
});
test('mean errors use identical pairs and track ties separately',()=>{
 assert.equal(errorSummary([]),null);
 assert.deepEqual(errorSummary([[4,1],[2,2],[0,1]]),{base:2,test:4/3,better:1,worse:1,tied:1});
});
test('owner session cancellation stops the comparison before accessing data',async()=>{
 assert.equal(await walkStudy(null,{windows:[{}]},()=>false),null);
});
test('sequential choice cannot see its own error, ties use baseline',()=>{
 const past=Array(6).fill({base:2,extra:2,flat:2});
 assert.equal(forwardCheck(past),null);
 const r=forwardCheck([...past,{base:2,extra:1,flat:0},{base:1,extra:4,flat:3}]);
 assert.equal(r.count,2);
 assert.equal(r.expanded,1);
 assert.equal(r.baseline.test,3);
 assert.equal(r.baseline.worse,1);
 assert.equal(r.always.worse,1);
});

test('rolling input survives a missing daily archive and missing credit maps',()=>{
 const rows=Array.from({length:30},(_,i)=>({date:new Date(Date.UTC(2026,11,i+1)).toISOString().slice(0,10),close:100}));
 const indices=new Map([['SPX',rows],['NDX',rows]]);
 const source='Coin Metrics';
 const items=new Map([['btc',{private:true,estimated:false,modelEligible:false,unit:'USD/BTC',
  rows:rows.map(({date},i)=>({date,value:100+i,source}))}]]);
 const s=walkWindows(indices,items,[],[],{facts:[],reports:{}});
 assert.equal(s.windows.length,0);
 const w=s.dailyWindows.at(-1);
 assert.deepEqual(w.votes,[['btc',1]]);
 assert.match(w.issues.get('cdx_hy'),/보관판/);
 assert.match(w.issues.get('sofr'),/보관판/);
});

test('fixed lag shifts the entire block and uses neither a future close nor a union of votes',async()=>{
 const {lagComparison}=await import('../src/phase25/walk-lag.mjs');
 const w={origin:'2026-12-29',start:'2026-12-23',end:'2026-12-24',
  earlier:{origin:'2026-12-29',start:'2026-12-22',end:'2026-12-23'}};
 const current={hold:{value:100},rows:[{id:'btc'}],consensus:{low:101,high:103}};
 const earlier={...current,rows:[{id:'cdx_ig'},{id:'btc'}],consensus:{low:99,high:102}};
 const r=lagComparison(w,current,earlier);
 assert.deepEqual(r.extra,[{id:'cdx_ig'}]);
 assert.deepEqual(r.combined,{low:99,high:103,value:100,direction:0,error:null});
 assert.equal(lagComparison(w,current,{...earlier,settlement:104}),null);
 assert.equal(lagComparison({...w,earlier:{...w.earlier,end:w.end}},current,earlier),null);
 earlier.consensus.low=101.5;
 assert.equal(lagComparison(w,current,earlier).combined.value,101);
});
