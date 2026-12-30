import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readMissingWatchQuoteResult,watchQuoteView} from '../src/market/phase15-watchlist-quotes.mjs';
import {createWatchlistRead} from '../src/market/phase15-watchlist-read.mjs';
import {flowOverviewDetails} from '../src/market/phase15-flow-overview-reference.mjs';
import {reportPoints} from '../src/market/phase15-report-points.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
const id='11111111-1111-4111-8111-111111111111',now=Date.parse('2026-12-30T00:00:00Z');
function clientFor(watchlist,cache={}){
 return {auth:{getUser:async()=>({data:{user:{id}}})},from(table){return {select(fields){assert.ok(!fields.includes('api_key'));return {eq(k,v){assert.equal(v,id);return {maybeSingle:async()=>({data:table==='investlab_personal_quote_settings'?{user_id:id,quote_cache:cache}:{user_id:id,watchlist,updated_at:'2026-12-29T00:00:00Z'}})};}};}};}};
}
test('desktop inventory override matches the base two-ID specificity while mobile CSS stays unchanged',()=>{
 const css=readFileSync('src/ui/phase15-mobile.css','utf8');
 assert.match(css,/#il-markets-b198 #mb-screen\{max-width:none;[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(min-width:1100px\)\{\s*#il-markets-b198 #mb-screen\[data-page="inventory"\]\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/@media\(max-width:700px\)\{\s*#il-markets-b198 .il-tail .indicator-grid,#il-markets-b198 .il-tail .sector-grid\{grid-template-columns:minmax\(0,1fr\)/);
});
test('SPCX missing quote distinguishes observed HTTP status from unconfirmed pricing; no price is fabricated',async()=>{
 const client=clientFor(['SPCX','A','B','C','D','E']);
 const result=await readMissingWatchQuoteResult({client,userId:id,tickers:['SPCX','A','B','C','D','E'],now:()=>now,fetchQuotes:async()=>({quotes:new Map(),errors:[{ticker:'SPCX',error:'Yahoo HTTP 404'},{ticker:'A',error:'Yahoo HTTP 429'},{ticker:'B',error:'Yahoo HTTP 402'},{ticker:'C',error:'Yahoo HTTP 403'},{ticker:'D',error:'Yahoo 유효 세션 시세 미확인'}]})});
 assert.equal(result.quotes.size,0);assert.equal(result.limited,true);
 assert.deepEqual([...result.checks],[['SPCX','not-found'],['A','rate-limited'],['B','payment-required'],['C','access-limited'],['D','no-valid-quote'],['E','not-checked-rate-limit']]);
});
test('rate-limit stops subsequent automatic batches in a restored list; pending/unchecked remain distinct',async()=>{
 const tickers=['SPCX',...Array.from({length:11},(_,i)=>'A'+i)],client=clientFor(tickers);
 let calls=0;
 const r=createWatchlistRead({getClient:()=>client,quoteView:(t,q)=>watchQuoteView(t,q,now),getMissingQuotes:async({tickers})=>{calls++;return {quotes:new Map(),checks:new Map(tickers.map(t=>[t,'rate-limited'])),limited:true};}});
 await r.open({consent:true});await r.resolveMissingPrices();await r.resolveMissingPrices();
 assert.equal(calls,1);const view=r.view();assert.equal(view.items[0].quoteCheck,'rate-limited');assert.equal(view.items.at(-1).quoteCheck,'not-checked-rate-limit');assert.equal(view.items.at(-1).quoteChecked,false);
 assert.ok(view.items.every(x=>!x.latest&&!x.quote));
});
test('one verified CTA report point is usable as a reference, never promoted to a chart or daily observation; newest conflict is withheld',()=>{
 const item={...byId.get('algo_buying'),rows:[]};
 const entry=(date,value)=>({id:'algo_buying',date,published:date,url:'https://www.tickmill.com/blog/example',value});
 const packet=reports=>[{key:'dated-reports',proof:'exact-receipt',reports}];
 const recent=entry('2026-12-01',7);
 const one=packet([recent]);
 assert.equal(flowOverviewDetails(item,one).references[0].value,7);assert.equal(reportPoints(item,'6m',one,[]),null);
 const conflict=packet([entry('2026-11-17',3),recent,entry('2026-12-01',9)]);
 const detail=flowOverviewDetails(item,conflict);assert.equal(detail.references.length,0);assert.match(detail.issue,/충돌/);
 assert.deepEqual(item.rows,[]);
});
test('supplemental account report conflict is visible without earlier-report substitution',()=>{
 const item={...byId.get('algo_buying'),rows:[]};
 const f=(sourceDate,value)=>({id:'algo_buying',target:null,label:'미국 주식 향후 1주 CTA 순매수 전망 · 횡보',kind:'scenario-estimate',values:[value],unit:'USD 십억',asOf:null,sourceDate,dateKind:'보도일',source:'Goldman Sachs CTA 모델 · Neil K Sethi 보도',url:'https://example.com/cta',note:'조건부 전망'});
 const d=flowOverviewDetails(item,[],[],[f('2026-12-18',1),f('2026-12-22',2),f('2026-12-22',3)]);
 assert.equal(d.references.length,0);assert.match(d.issue,/1건/);
});

test('CTA latest reference considers both existing report lanes while keeping same-day sources independent',()=>{
 const item={...byId.get('algo_buying'),rows:[]};
 const f=(date,value)=>({id:'algo_buying',target:null,label:'미국 주식 향후 1주 CTA 순매수 전망 · 횡보',kind:'scenario-estimate',values:[value],unit:'USD 십억',asOf:null,sourceDate:date,dateKind:'보도일',source:'Goldman Sachs CTA 모델 · Neil K Sethi 보도',url:'https://example.com/cta'});
 const local=(date,value)=>({id:'algo_buying',date,published:date,url:'https://www.tickmill.com/blog/example',value});
 const packet=rows=>[{key:'dated-reports',proof:'exact-receipt',reports:rows}];
 const newer=flowOverviewDetails(item,packet([local('2026-12-23',7)]),[],[f('2026-12-22',1)]);
 assert.deepEqual(newer.references.map(r=>r.value),[7]);assert.equal(newer.issue,null);
 const conflicted=flowOverviewDetails(item,packet([local('2026-12-23',7),local('2026-12-23',8)]),[],[f('2026-12-22',1)]);
 assert.deepEqual(conflicted.references,[]);assert.match(conflicted.issue,/충돌/);
 const same=flowOverviewDetails(item,packet([local('2026-12-23',7)]),[],[f('2026-12-23',1)]);
 assert.equal(same.references.length,2);assert.notEqual(same.references[0].source,same.references[1].source);
 assert.ok(same.references.every(r=>r.note.includes('실제 순매수 아님')));
 const older=flowOverviewDetails(item,packet([local('2026-12-22',7)]),[],[f('2026-12-23',1)]);
 assert.deepEqual(older.references.map(r=>r.value),[1]);
});
