import test from 'node:test';
import assert from 'node:assert/strict';
import {loadExistingFx,mergeRecentFx,loadPublishedPortfolioRows,loadPublishedRecentFx} from '../src/market/load-published-portfolio-history.mjs';
import {adaptPhase1,periodView} from '../src/market/phase15-model.mjs';
const origin='https://whsmac.github.io/investlab-test-pages/market-trends.html',today=new Date('2026-12-26T00:00:00Z');
const fred=[{ticker:'USDKRW',date:'2026-12-22',close:1400},{ticker:'BITU',date:'2026-12-22',close:10}];
const portfolio={format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / Federal Reserve H.10 DEXKOUS',database_writes:0,rows:fred};
const recent={format:'PILOT_RECENT_FX_V1',source:'Yahoo Finance KRW=X',database_writes:0,rows:[{ticker:'USDKRW',date:'2026-12-22',close:1410},{ticker:'USDKRW',date:'2026-12-23',close:1420}]};
test('same existing public loader paths; retain FRED on overlap and only add later FX',async()=>{
 const calls=[];
 const result=await loadExistingFx({origin,today,fetcher:async(url,options)=>{calls.push([url,options.credentials]);return {ok:true,json:async()=>url.endsWith('portfolio-public-history.json')?portfolio:recent};}});
 assert.deepEqual(calls,[[new URL('./data/portfolio-public-history.json',origin).href,'omit'],[new URL('./data/recent-usdkrw-history.json',origin).href,'omit']]);
 assert.deepEqual(result.rows,[{date:'2026-12-22',close:1400,source:'Federal Reserve H.10 DEXKOUS'},{date:'2026-12-23',close:1420,source:'Yahoo Finance KRW=X'}]);
 assert.deepEqual(result.yahooEvidence.map(r=>r.value),[1410,1420]);
 assert.equal(fred.length,2);
 const item=adaptPhase1({fx:result,today}).get('usdkrw');assert.equal(item.status,'정상');assert.equal(item.rows.at(-1).source,'Yahoo Finance KRW=X');
 const crossing=periodView(item,item.rows,'1d');assert.equal(crossing.change,null);assert.equal(crossing.fxSourceTransition,true);assert.match(crossing.status,/원천 전환/);assert.equal(crossing.points[1].breakBefore,true);
});
test('existing fallback parse failure retains original; origin restriction prevents foreign reads',async()=>{
 const result=await loadExistingFx({origin,today,fetcher:async url=>({ok:true,json:async()=>url.endsWith('portfolio-public-history.json')?portfolio:{...recent,database_writes:1}})});
 assert.deepEqual(result.yahooEvidence,[]);assert.equal(result.fallbackFailed,true);assert.equal(result.rows.length,1);assert.equal(result.rows[0].close,1400);
 await assert.rejects(loadExistingFx({origin:'https://evil.invalid/market-trends.html',today,fetcher:()=>{throw Error('must not read');}}),/허용되지/);
});
test('legacy extracted reader and FX merge keep exact semantics and no write',async()=>{
 assert.equal((await loadPublishedPortfolioRows({fetcher:async()=>({ok:true,json:async()=>portfolio})})).length,2);
 assert.deepEqual(await loadPublishedRecentFx({fetcher:async()=>({ok:true,json:async()=>recent})}),recent);
 const merged=mergeRecentFx(fred,recent,'2026-12-26');
 assert.equal(merged.length,3);assert.equal(merged[0].close,1400);assert.equal(merged[2].close,1420);
 assert.throws(()=>mergeRecentFx(fred,{...recent,rows:[{ticker:'USDKRW',date:'2026-12-26',close:1400}]},'2026-12-26'),/관측값/);
});
test('period crossing source boundary is not a return; same-source observation pairs still compare and raw history unchanged',()=>{
 const rows=[{date:'2026-11-24',close:1390,source:'Federal Reserve H.10 DEXKOUS'},{date:'2026-12-17',close:1398,source:'Federal Reserve H.10 DEXKOUS'},{date:'2026-12-22',close:1400,source:'Federal Reserve H.10 DEXKOUS'},{date:'2026-12-23',close:1420,source:'Yahoo Finance KRW=X'},{date:'2026-12-24',close:1425,source:'Yahoo Finance KRW=X'}];
 const raw=structuredClone(rows),item=adaptPhase1({fx:{rows},today}).get('usdkrw');
 const one=periodView(item,item.rows,'1d');assert.equal(one.latest.date,'2026-12-24');assert.ok(Math.abs(one.change.value-5/1420*100)<1e-9);
 for(const period of ['1w','1m']){const v=periodView(item,item.rows,period);assert.equal(v.change,null);assert.equal(v.fxSourceTransition,true);assert.match(v.status,/동일 기준 변화 보류/);}
 assert.deepEqual(rows,raw);assert.equal(item.rows[3].breakBefore,undefined);
 const missing=periodView(item,[{date:'2026-12-23',value:1410},{date:'2026-12-24',value:1420,source:'Yahoo Finance KRW=X'}],'1d');
 assert.equal(missing.change,null);assert.equal(missing.fxSourceTransition,true);
});


test('same existing FX fetch also projects validated public portfolio prices only, without additional reads',async()=>{
 const calls=[];
 const row=(ticker,date,close,split_factor=1)=>({ticker,date,close,as_traded_close:close*split_factor,split_factor});
 const data={...portfolio,rows:[...fred,row('PLTR','2026-12-23',100),row('PLTR','2026-12-24',110),row('TSLA','2026-12-23',20),{...row('TSLA','2026-12-24',21),as_traded_close:999},row('BITU','2026-12-23',4),row('BITU','2026-12-23',5)]};
 const result=await loadExistingFx({origin,today,fetcher:async(url,options)=>{calls.push([url,options.credentials]);return {ok:true,json:async()=>url.endsWith('portfolio-public-history.json')?data:recent};}});
 assert.equal(calls.length,2);assert.equal(result.rows.length,2);
 assert.deepEqual([...result.portfolioPrices.series.keys()],['PLTR']);
 assert.deepEqual(result.portfolioPrices.series.get('PLTR'),[{date:'2026-12-23',close:100,adjustedClose:100,splitFactor:1},{date:'2026-12-24',close:110,adjustedClose:110,splitFactor:1}]);
 assert.equal(result.portfolioPrices.sourceUrl,new URL('./data/portfolio-public-history.json',origin).href);
 const {loadPhase15}=await import('../src/market/phase15-model.mjs');
 const app=await loadPhase15({today,loadTrends:async()=>null,loadIndices:async()=>null,loadFx:async()=>result,loadFomc:async()=>null});
 assert.equal(app.portfolioPrices,result.portfolioPrices);
});
