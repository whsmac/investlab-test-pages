import test from 'node:test';
import assert from 'node:assert/strict';
import {basisStudy} from '../src/phase25/weekly-basis.mjs';
import {earningsReturns} from '../src/phase25/earnings-returns.mjs';
import {weeklyContext} from '../src/phase25/tracker-readiness.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const ids=trackerDefinitions.map(r=>r.id).filter(id=>!['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc'].includes(id));
const refs=['bank_reserves','tga'].map(id=>({id,weeklyComparison:{}}));
const paths=['NDX','SPX'].map(symbol=>({symbol,model:'yearReview',date:'2026-12-28',base:100,ids,path:Array(10).fill(110),
 sensitivity:refs.map(({id:key})=>({key,ids:[key],closes:Array(10).fill(112)}))}));
const weekly={first:'2026-12-02',through:'2026-12-16',start:'2026-12-16',end:'2026-12-23',n:2};
const rows=[weekly.first,'2026-12-09'].map((start,i)=>({start,end:i?weekly.through:'2026-12-09',extra:[],
 profile:{n:1,btc:1,fed_assets:1,us2y:0,policy:0,up:1,down:0}}));
test('only an opposed weekly basis removes its own correction',()=>{
 const basis=new Map(refs.map(({id},i)=>[id,new Map(rows.map(({start,end},j)=>[end,{start,sign:i?1:j?-1:0}]))]));
 const result=basisStudy(weekly,paths,rows,refs,basis);
 assert.equal(result.counts.flat,1);
 assert.equal(result.counts.tga,1);
 assert.deepEqual(result.changes.map(c=>c.id),['bank_reserves']);
 assert.ok(result.changes[0].horizons[0].ndx>0&&result.changes[0].horizons[0].ndx<=1);
 assert.equal(basisStudy(weekly,paths,rows,refs.slice(1),basis),null);
 assert.equal(basisStudy(weekly,paths,[...rows,...rows],refs,basis),null);
});
test('ambiguous Wednesday balances are excluded',()=>{
 const history=[weekly.first,weekly.through,weekly.end].map((date,value)=>({date,value,source:'Federal Reserve Board'}));
 const item={rows:history,unit:'USD 백만',estimated:false};
 const release={id:'tga',asOf:weekly.end,unit:item.unit,weekly:history.map(({date:asOf,value})=>({asOf,value}))};
 assert.equal(weeklyContext(item,release).aligned,1);
 assert.equal(weeklyContext({...item,rows:[...history,history[2]]},release),null);
});
test('closed quarters require continuous common prices across year boundaries',()=>{
 const prices=[];
 for(let t=Date.parse('2025-12-31');t<=Date.parse('2026-04-01');t+=86400000)
  prices.push({date:new Date(t).toISOString().slice(0,10),close:100+prices.length});
 const indices=new Map([['NDX',prices],['SPX',prices]]);
 const pair={quarter:'2026-Q1',ndx:{margin:'상승',growth:'상승'},spx:{margin:'보합',growth:'하락'}};
 const result=earningsReturns([pair],indices);
 assert.equal(result.rows[0].end,'2026-03-31');
 assert.ok(Math.abs(result.groups[0].mean-90)<1e-10);
 assert.equal(result.groups[1].label,'혼조·보합');
 assert.equal(earningsReturns([pair,pair],indices),null);
 prices[20].breakBefore=true;
 assert.equal(earningsReturns([pair],indices),null);
});
