import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionAverages,meanDirections,expandedStudy} from '../src/phase25/weekly-daily.mjs';
import {marketAverage} from '../src/phase25/weekly-extension.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

test('session changes reverse rates, preserve BTC and exclude incomplete weeks',()=>{
 const days=['a','b','c','d'];
 const maps=Array.from({length:5},()=>new Map(days.map((day,i)=>[day,{value:i+1}])));
 const a=sessionAverages(maps,days.slice(0,3)),b=sessionAverages(maps,days);
 assert.deepEqual(meanDirections(a,b),{on_rrp:-1,srf:-1,sofr:-1,us2y:-1,btc:1});
 assert.equal(meanDirections(a,{...a,btc:a.btc+Number.EPSILON}).btc,0);
 const votes={hy_spread:-1,nasdaq100_futures:1,btc_etf:1};
 assert.equal(marketAverage(days,maps,votes).btc_etf,2.5);
 maps[0].get('b').breakBefore=true;
 assert.equal(marketAverage(days,maps,votes),null);
 assert.equal(sessionAverages(maps,days),null);
 maps[0].delete('b');
 assert.equal(sessionAverages(maps,days),null);
});
test('one vote per slot, prior-week lag, next-session closes and preselected spacing',()=>{
 const extra=['hy_spread','nasdaq100_futures','btc_etf'];
 const held=['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc',...extra];
 const ids=trackerDefinitions.map(r=>r.id).filter(id=>!held.includes(id));
 const paths=['NDX','SPX'].map(symbol=>({symbol,model:'yearReview',date:'2026-12-28',base:100,ids,path:Array(10).fill(110)}));
 const weekly={first:'2026-11-25',through:'2026-12-16',start:'2026-12-16',end:'2026-12-23',n:3};
 const days=Array.from({length:34},(_,i)=>new Date(Date.UTC(2026,10,25+i)).toISOString().slice(0,10));
 const indices=new Map(paths.map(({symbol})=>[symbol,days.map((date,i)=>({date,close:symbol==='SPX'?100:i===14?150:100+i}))]));
 const rows=[0,7,14].map(i=>({start:days[i],end:days[i+7],extra,
  profile:{n:1,up:1,down:0,policy:0,on_rrp:0,srf:0,sofr:0,fed_treasuries:1,fed_assets:1,us2y:0,btc:1,hy_spread:-1,nasdaq100_futures:1,btc_etf:1},
  average:{on_rrp:0,srf:0,sofr:0,us2y:0,btc:-1},
  marketMean:{hy_spread:10+i,nasdaq100_futures:10+i,btc_etf:20-i}}));
 const run=()=>expandedStudy(weekly,paths,rows,indices);
 const result=run(),btc=result.comparisons.find(c=>c.id==='btc');
 assert.equal(result.n,2);
 assert.equal(result.lag.n,1);
 assert.equal(btc.spaced.n,1);
 assert.deepEqual(btc.all.horizons[0].ndx,[2,0,0]);
 assert.deepEqual(btc.all.horizons[1].spx,[0,0,2]);
 assert.equal(result.changes.find(c=>c.id==='btc_etf').opposed,2);
 rows[1].marketMean=null;
 assert.equal(run(),null);
});

import {dailyStudy} from '../src/phase25/weekly-daily.mjs';
test('selection uses only completed earlier windows and counts an opposed week once',()=>{
 const extra=['hy_spread','nasdaq100_futures','btc_etf'];
 const held=['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc',...extra];
 const ids=trackerDefinitions.map(r=>r.id).filter(id=>!held.includes(id));
 const paths=['NDX','SPX'].map(symbol=>({symbol,model:'yearReview',date:'2026-12-28',base:100,ids,path:Array(10).fill(110)}));
 const weekly={first:'2026-09-02',through:'2026-12-16',start:'2026-12-16',end:'2026-12-23',n:4};
 const days=Array.from({length:110},(_,i)=>new Date(Date.UTC(2026,8,2+i)).toISOString().slice(0,10));
 const indices=new Map(paths.map(({symbol})=>[symbol,days.map((date,i)=>({date,close:200-i}))]));
 const profile={n:1,up:1,down:0,policy:0,on_rrp:1,srf:0,sofr:0,fed_treasuries:0,fed_assets:1,us2y:0,btc:1,hy_spread:0,nasdaq100_futures:0,btc_etf:0};
 const rows=[0,21,42,63].map(i=>({start:days[i],end:days[i+7],extra,profile,
  average:{on_rrp:-1,srf:0,sofr:0,us2y:0,btc:-1,hy_spread:0,nasdaq100_futures:0,btc_etf:0}}));
 const run=()=>dailyStudy(weekly,paths,rows,indices,true).selection;
 const s=run();
 assert.equal(s.n,1);
 assert.equal(s.changed,1);
 assert.equal(s.stats.filter(r=>r.switched).length,2);
 assert.deepEqual(s.combined[1].ndx,[0,1,1,1]);
 assert.ok(s.horizons[2].means[0].ndx>s.horizons[2].means[1].ndx);
 for(const series of indices.values())series[81].close=300;
 assert.deepEqual(run().horizons,s.horizons);
 assert.deepEqual(run().combined[1].ndx,[1,0,0,0]);
 for(const series of indices.values())for(const i of [13,34,55])series[i].close=300;
 assert.equal(run().confirmedWeeks,0);
 assert.equal(run().changed,1);
 for(const series of indices.values())series[18].close=series[8].close;
 assert.equal(run(),null);
});

import {roleEffects,contributions} from '../src/phase25/weekly-contribution.mjs';
test('role split preserves equal unknown mass and rejects incompatible calendars',()=>{
 const ids=trackerDefinitions.map(d=>d.id).filter(id=>!['btc','sofr'].includes(id));
 const paths=['NDX','SPX'].map(symbol=>({symbol,ids,scheduled:['sofr'],base:100,path:Array(10).fill(108)}));
 const sample=[{profile:{btc:1}},{profile:{btc:0}}];
 const pool={n:2,horizons:[1,5,10].map(session=>({session,means:{ndx:107.5,spx:107.5}}))};
 const details=contributions(paths,sample,pool);
 const sets=roleEffects(paths,details,2);
 assert.deepEqual(sets.map(s=>s.entries[0].known),[2,0]);
 assert.deepEqual(sets.map(s=>s.totals[0].changes[2]),[0.5,0]);
 paths[1].scheduled=[];
 assert.equal(roleEffects(paths,details,2),null);
});
