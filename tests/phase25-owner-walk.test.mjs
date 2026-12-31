import test from 'node:test';
import assert from 'node:assert/strict';
import {walkWindows,laggedPair,errorSummary,walkStudy,forwardCheck} from '../src/phase25/owner-walk.mjs';

test('lagged observations reject missing, late and broken pairs and expiry switches',()=>{
 const a='2026-12-21',b='2026-12-22',origin='2026-12-24';
 const map=new Map([[a,{value:3,expiration:'A'}],[b,{value:4,expiration:'A'}]]);
 const read=(credit=false)=>laggedPair(map,a,b,origin,credit);
 assert.equal(read(),1);
 assert.equal(read(true),1);
 for(const changes of [{breakBefore:true},{provisional:true},{state:'single'},{forecast:true},{footnotes:[{code:'P'}]},
  {sourcePublishedOn:b,releaseDate:origin},{publishedAt:'2026-12-23T23:00:00-05:00'},
  {publishedAt:'bad'},{sourcePublishedOn:origin},{state:'revision'},{value:null}]){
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

test('shift only for a strict evidence superset without changing the public basis',async()=>{
 const {preferEarlier}=await import('../src/phase25/walk-lag.mjs');
 const fixed={id:'sp500',source:'Yahoo',basis:'A',kind:'보고',fixed:true};
 const daily={id:'vix',source:'Zacks',kind:'보고',status:'발표 보고'};
 const extra={id:'cdx_ig',source:'irates',kind:'보고'};
 const current=[fixed,daily];
 const larger=[fixed,daily,extra];
 assert.equal(preferEarlier(current,larger),true);
 assert.equal(preferEarlier(current,current),false);
 assert.equal(preferEarlier(current,[...current,daily]),false);
 assert.equal(preferEarlier(current,[{...fixed,basis:'B'},daily,extra]),false);
 for(const patch of [{source:'other'},{kind:'추정'},{status:'이전 발표일 미확인'},{uncertain:true},{id:'sox'}]){
  assert.equal(preferEarlier(current,[fixed,{...daily,...patch},extra]),false);
 }
});

test('a selected lag carries its own evidence and source check even when its error is larger',async()=>{
 const {lagComparison}=await import('../src/phase25/walk-lag.mjs');
 const origin='2026-12-28',last='2026-12-29';
 const w={origin,last,start:'2026-12-22',end:'2026-12-23',earlier:{origin,last,start:'2026-12-21',end:'2026-12-22'}};
 const current={hold:{value:100},settlement:101,rows:[{id:'btc',source:'Coin Metrics',kind:'보고'}],
  consensus:{low:101,high:102,value:101,error:0},sourceCheck:{count:1}};
 const earlier={...current,rows:[...current.rows,{id:'vix',source:'Zacks',kind:'보고'}],
  consensus:{low:98,high:99,value:99,error:1.98},sourceCheck:{count:2}};
 const {choice}=lagComparison(w,current,earlier);
 assert.equal(choice.shifted,true);
 assert.equal(choice.start,w.earlier.start);
 assert.equal(choice.estimate,earlier.consensus);
 assert.equal(choice.sourceCheck,earlier.sourceCheck);
 assert.equal(choice.rows,earlier.rows);
});

test('choice calibration uses earlier results only and starts a new block after gaps',async()=>{
 const {choiceStudy}=await import('../src/phase25/walk-lag.mjs');
 const day=i=>new Date(Date.UTC(2026,9,i+1)).toISOString().slice(0,10);
 const series=Array.from({length:42},(_,i)=>{
  const hold={value:100+i},known=i<41;
  const daily={hold,publicOnly:hold,settlement:known?101+i:undefined,actual:known?1:null,consensus:hold,
   lag:{earlierRows:[],choice:{estimate:{value:101+i},rows:[],shifted:false}}};
  return {origin:day(i),last:known?day(i+1):undefined,results:['NDX','SPX'].map(symbol=>({symbol,daily}))};
 });
 const study=()=>choiceStudy(series,'NDX');
 assert.equal(study().next.weight,1);
 assert.equal(study().rows[0].through,day(20));
 series[21].results[0].daily.lag=null;
 assert.equal(study().next,null);
 assert.equal(study().rows.length,1);
 assert.equal(study().rows[0].origin,day(20));
 assert.equal(choiceStudy([...series,series[0]],'NDX'),null);
});

test('coverage selection ignores unverified additions and abstains across mixed directions',async()=>{
 const {coverageChoice,matchedRuns}=await import('../src/phase25/walk-coverage.mjs');
 const {preferEarlier}=await import('../src/phase25/walk-lag.mjs');
 const row=id=>({id,kind:'보고',source:'fixture'});
 const daily=ids=>({rows:ids.map(row),hold:{value:100,error:1},settlement:101,actual:1,
  receipts:{snapshot:{admitted:ids,bounds:{missing:47-ids.length},estimate:{value:101,error:0},stress:{low:99,high:102}}}});
 const a=daily(['sofr']),b=daily(['sofr']);
 b.rows.push(row('btc'));
 assert.equal(coverageChoice(a,b,preferEarlier).shifted,false);
 const c=daily(['sofr','btc']);
 const coverage=coverageChoice(a,c,preferEarlier);
 assert.equal(coverage.shifted,true);
 assert.equal(coverage.guarded.value,100);
 assert.equal(coverage.count,2);
 const run={origin:'2026-12-28',last:'2026-12-29',results:['NDX','SPX'].map(symbol=>
  ({symbol,daily:{...a,lag:{coverage,choice:c}}}))};
 assert.deepEqual(matchedRuns([run]),[run]);
 assert.equal(matchedRuns([run,run]),null);
 assert.equal(matchedRuns([{...run,last:undefined}]),null);
 run.results[1].daily.actual=null;
 assert.deepEqual(matchedRuns([run]),[]);
});

test('archive receipts cannot override a delayed release, verification, or changed pair definition',()=>{
 const a='2026-12-21',b='2026-12-22',origin='2026-12-24';
 const row={date:b,value:2,source:'report',unit:'%',collectedAt:'2026-12-22T20:00:00Z'};
 const check=patch=>laggedPair(new Map([[a,{...row,date:a,value:1}],[b,{...row,...patch}]]),a,b,origin);
 assert.equal(check({}),1);
 assert.equal(check({availableOn:'2026-12-23',publishedOn:b}),1);
 for(const patch of [{date:a},{availableOn:origin},{availableOn:a},{publishedOn:origin},{published:origin},
  {verifiedAvailableAt:'2026-12-24T05:00:00Z'},{releaseDate:a,sourcePublishedOn:b},
  {source:'other'},{unit:'bp'},{basis:'new'},{quoteModel:'other'}])assert.equal(check(patch),null);
});

test('missing Treasury editions cannot bridge the daily comparison limit',()=>{
 const a='2025-12-31',b='2026-12-15';
 assert.equal(laggedPair(new Map([[a,{value:1}],[b,{value:2}]]),a,b,'2026-12-16'),null);
});
