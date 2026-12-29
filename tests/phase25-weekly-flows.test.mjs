import test from 'node:test';
import assert from 'node:assert/strict';
import {flowStudy,futuresStudy,relativeStudy,combinedStudy} from '../src/phase25/weekly-flows.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const days=[2,3,4,7,8,9,10,11,14,15,16,17,18,21,22,23,24,28].map(d=>'2026-12-'+String(d).padStart(2,'0'));
const indices=new Map(['NDX','SPX'].map(symbol=>[symbol,days.map((date,i)=>({date,close:100+i}))]));
const extra=['btc_etf','nasdaq100_futures'];
const held=['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc',...extra];
const ids=trackerDefinitions.map(r=>r.id).filter(id=>!held.includes(id));
const paths=['NDX','SPX'].map(symbol=>({symbol,model:'yearReview',date:days.at(-1),base:100,ids,path:Array(10).fill(110)}));
const weekly={n:2,first:days[0],through:days[10],start:days[10],end:days[15]};
const rows=[0,5].map(i=>({start:days[i],end:days[i+5],extra,breadth:i?-1:1,
 profile:{n:1,policy:0,up:1,down:1,btc:-1,us2y:0,fed_assets:1,btc_etf:1,nasdaq100_futures:i?-1:1}}));

test('ETF gates restore only that vote when breadth or BTC diverges',()=>{
 const result=flowStudy(weekly,paths,rows,indices);
 assert.deepEqual(result.counts,{inflow:0,outflow:0,price:1,split:1,flat:0});
 const [base,broad,both]=result.horizons[0].means;
 assert.ok(base.ndx>broad.ndx&&broad.ndx>both.ndx);
 assert.equal(result.outcomes.n,1);
 assert.equal(flowStudy(weekly,paths,[rows[0],rows[0]],indices),null);
 assert.equal(flowStudy(weekly,paths,[{...rows[0],breadth:undefined}],indices),null);
 assert.equal(flowStudy(weekly,paths,[{...rows[0],breadth:0}],indices).counts.flat,1);
});
test('futures disagreement does not reverse a vote or cross benchmark gaps',()=>{
 const result=futuresStudy(weekly,paths,rows,indices);
 assert.deepEqual(result.counts,{up:1,down:0,split:1,flat:0});
 const [base,same,removed]=result.horizons[0].means;
 assert.ok(same.ndx>base.ndx&&same.ndx>removed.ndx);
 const broken=structuredClone(indices);
 broken.get('SPX')[4].breakBefore=true;
 assert.equal(futuresStudy(weekly,paths,rows,broken),null);
 assert.equal(futuresStudy(weekly,paths.map(p=>({...p,ids:[...ids,'nasdaq100_futures']})),rows,indices),null);
});

test('joint changes reconcile on identical dates and leave the original votes unchanged',()=>{
 const pair=paths.map(p=>({...p,ids:p.ids.filter(id=>id!=='hy_spread')}));
 const sample=rows.map(r=>({...r,extra:[...extra,'hy_spread'],profile:{...r.profile,hy_spread:1,
  on_rrp:1,srf:-1,sofr:0,fed_treasuries:0}}));
 const credit={matched:new Map([[days[5],'tighter'],[days[10],'mixed']])};
 const result=combinedStudy(weekly,pair,sample,credit);
 assert.deepEqual(result.effects.map(e=>e.removed),[2,1,2]);
 assert.equal(sample[0].profile.nasdaq100_futures,1);
 for(const [i,t] of result.totals.entries())for(const [j,v] of t.delta.entries())
  assert.ok(Math.abs(result.effects.reduce((n,e)=>n+e.changes[i][j],0)-v)<1e-7);
 credit.matched.delete(days[10]);
 assert.equal(combinedStudy(weekly,pair,sample,credit).n,1);
 assert.equal(combinedStudy(weekly,paths,sample,credit),null);
});

import {weeklyMeans} from '../src/phase25/weekly-bridge.mjs';
import {weeklyPool} from '../src/phase25/weekly-pool.mjs';
test('direct means match full distributions with differing group sizes, flat votes and opposite paths',()=>{
 const groups=[{extra,profiles:[rows[0].profile]},{extra:[],profiles:[rows[1].profile]},
  {extra:['btc_etf'],profiles:[{...rows[1].profile,btc_etf:0,policy:1}]}];
 const pair=[{...paths[1],path:[100,101,102,103,95,95,95,95,95,90]},paths[0]];
 const sample={...weekly,n:3};
 const full=weeklyPool(sample,pair,groups),fast=weeklyMeans(sample,pair,groups);
 for(const [i,h] of full.horizons.entries())for(const k of ['ndx','spx'])
  assert.ok(Math.abs(h.means[k]-fast.horizons[i].means[k])<1e-9);
 assert.equal(weeklyMeans(weekly,pair,groups),null);
 assert.equal(weeklyMeans(sample,pair,[{extra:['btc'],profiles:[rows[1].profile]}]),null);
});

test('relative futures move requires aligned direction and strict excess magnitude',()=>{
 const nq=new Map([[days[0],{value:200}],[days[5],{value:210}],[days[10],{value:195}]]);
 const run=()=>relativeStudy(weekly,paths,rows,indices,nq);
 assert.deepEqual(run().counts,{up:0,down:0,weaker:1,split:1});
 nq.get(days[5]).value=211;
 assert.equal(run().counts.up,1);
 nq.delete(days[0]);
 assert.equal(run(),null);
});
